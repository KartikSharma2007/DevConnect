from rest_framework import generics, permissions, status, serializers
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db import models
from .models import Connection, Follow
from .serializers import ConnectionSerializer, FollowSerializer
from django.contrib.auth import get_user_model
from apps.accounts.serializers import UserSerializer
from apps.profiles.views import can_send_connection_request
from apps.notifications.models import Notification
from django.contrib.contenttypes.models import ContentType
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from apps.profiles.blocking import are_users_blocked

User = get_user_model()


class ConnectionListView(generics.ListAPIView):
    """
    List connection requests for the current user with pagination.
    Can filter by status, direction (sent/received), and search.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConnectionSerializer

    def get_queryset(self):
        user = self.request.user
        queryset = Connection.objects.filter(
            models.Q(sender=user) | models.Q(receiver=user)
        ).select_related('sender', 'receiver')

        # Filter by direction
        direction = self.request.query_params.get('direction', None)
        if direction == 'sent':
            queryset = queryset.filter(sender=user)
        elif direction == 'received':
            queryset = queryset.filter(receiver=user)

        # Filter by status
        status_filter = self.request.query_params.get('status', None)
        if status_filter is not None:
            queryset = queryset.filter(status=status_filter)

        # Search in usernames if provided
        search = self.request.query_params.get('search', None)
        if search is not None:
            queryset = queryset.filter(
                models.Q(sender__username__icontains=search) |
                models.Q(receiver__username__icontains=search)
            )

        return queryset.order_by('-created_at')


class ConnectionDetailView(generics.RetrieveAPIView):
    """
    Retrieve a specific connection request.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConnectionSerializer
    queryset = Connection.objects.all().select_related('sender', 'receiver')
    lookup_field = 'id'

    def get_queryset(self):
        # Users can only view their own connection requests
        return Connection.objects.filter(
            models.Q(sender=self.request.user) | models.Q(receiver=self.request.user)
        )


class ConnectionCreateView(generics.CreateAPIView):
    """
    Send a connection request.
    Enforces receiver's connection request privacy settings.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConnectionSerializer

    def perform_create(self, serializer):
        serializer.save(sender=self.request.user, status='request_sent')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Check if trying to connect to self
        receiver = serializer.validated_data.get('receiver')
        if receiver == request.user:
            return Response(
                {'error': 'Cannot send connection request to yourself'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if are_users_blocked(request.user, receiver):
            return Response(
                {'error': 'You cannot send a connection request to this user.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Check if connection already exists
        sender = request.user
        if Connection.objects.filter(
            models.Q(sender=sender, receiver=receiver) |
            models.Q(sender=receiver, receiver=sender)
        ).exists():
            return Response(
                {'error': 'Connection request already exists'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Check connection request permission
        can_send, reason = can_send_connection_request(sender, receiver)
        if not can_send:
            if reason == 'not_connected':
                return Response(
                    {'error': 'You need a mutual connection to send a request to this user.'},
                    status=status.HTTP_403_FORBIDDEN
                )
            if reason == 'connection_requests_disabled':
                return Response(
                    {'error': 'This user is not accepting connection requests at this time.'},
                    status=status.HTTP_403_FORBIDDEN
                )
            return Response(
                {'error': 'You are not allowed to send a connection request to this user.'},
                status=status.HTTP_403_FORBIDDEN
            )

        self.perform_create(serializer)
        connection = serializer.instance
        notification = Notification.objects.create(
            recipient=connection.receiver,
            actor=connection.sender,
            verb='connection_request',
            description=f'{connection.sender.username} sent you a connection request',
            target_content_type=ContentType.objects.get_for_model(connection),
            target_object_id=connection.id,
        )
        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                f"user_{connection.receiver.id}_notifications",
                {
                    "type": "notification_message",
                    "notification": {
                        "id": notification.id,
                        "verb": notification.verb,
                        "description": notification.description,
                        "timestamp": notification.timestamp.isoformat(),
                        "is_read": False,
                        "actor": {
                            "id": connection.sender.id,
                            "username": connection.sender.username,
                            "first_name": connection.sender.first_name,
                            "last_name": connection.sender.last_name,
                        },
                        "target_object_id": connection.id,
                    },
                },
            )
        headers = self.get_success_headers(serializer.data)
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
            headers=headers
        )


class PendingConnectionListView(generics.ListAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConnectionSerializer

    def get_queryset(self):
        return Connection.objects.filter(
            receiver=self.request.user,
            status='request_sent',
        ).select_related('sender', 'receiver').order_by('-created_at')


class AcceptConnectionView(generics.UpdateAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConnectionSerializer
    lookup_field = 'id'
    http_method_names = ['patch']

    def get_queryset(self):
        return Connection.objects.filter(receiver=self.request.user, status='request_sent')

    def update(self, request, *args, **kwargs):
        connection = self.get_object()
        if are_users_blocked(request.user, connection.sender):
            connection.delete()
            return Response({'error': 'This connection is blocked.'}, status=status.HTTP_403_FORBIDDEN)
        connection.status = 'connected'
        connection.save(update_fields=['status', 'updated_at'])
        Notification.objects.filter(
            recipient=request.user,
            verb='connection_request',
            target_object_id=connection.id,
        ).delete()
        receiver_notification = Notification.objects.create(
            recipient=request.user,
            actor=connection.sender,
            verb='system',
            description=f"You accepted {connection.sender.username}'s connection request.",
            target_content_type=ContentType.objects.get_for_model(connection),
            target_object_id=connection.id,
        )
        notification = Notification.objects.create(
            recipient=connection.sender,
            actor=connection.receiver,
            verb='connection_accepted',
            description=f'{connection.receiver.username} accepted your connection request',
            target_content_type=ContentType.objects.get_for_model(connection),
            target_object_id=connection.id,
        )
        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                f"user_{connection.sender.id}_notifications",
                {
                    "type": "notification_message",
                    "notification": {
                        "id": notification.id,
                        "verb": notification.verb,
                        "description": notification.description,
                        "timestamp": notification.timestamp.isoformat(),
                        "is_read": False,
                        "actor": {
                            "id": connection.receiver.id,
                            "username": connection.receiver.username,
                            "first_name": connection.receiver.first_name,
                            "last_name": connection.receiver.last_name,
                        },
                        "target_object_id": connection.id,
                    },
                },
            )
            async_to_sync(channel_layer.group_send)(
                f"user_{connection.receiver.id}_notifications",
                {
                    "type": "notification_message",
                    "notification": {
                        "id": receiver_notification.id,
                        "verb": receiver_notification.verb,
                        "description": receiver_notification.description,
                        "timestamp": receiver_notification.timestamp.isoformat(),
                        "is_read": False,
                        "actor": {
                            "id": connection.sender.id,
                            "username": connection.sender.username,
                            "first_name": connection.sender.first_name,
                            "last_name": connection.sender.last_name,
                        },
                        "target_object_id": connection.id,
                    },
                },
            )
        return Response(ConnectionSerializer(connection, context={'request': request}).data)


class RejectConnectionView(generics.UpdateAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConnectionSerializer
    lookup_field = 'id'
    http_method_names = ['patch']

    def get_queryset(self):
        return Connection.objects.filter(receiver=self.request.user, status='request_sent')

    def update(self, request, *args, **kwargs):
        connection = self.get_object()
        Notification.objects.filter(
            recipient=request.user,
            verb='connection_request',
            target_object_id=connection.id,
        ).delete()
        outcome = Notification.objects.create(
            recipient=request.user,
            actor=connection.sender,
            verb='system',
            description=f"You declined {connection.sender.username}'s connection request.",
            target_content_type=ContentType.objects.get_for_model(connection),
            target_object_id=connection.id,
        )
        connection.delete()
        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                f"user_{connection.receiver.id}_notifications",
                {
                    "type": "notification_message",
                    "notification": {
                        "id": outcome.id,
                        "verb": outcome.verb,
                        "description": outcome.description,
                        "timestamp": outcome.timestamp.isoformat(),
                        "is_read": False,
                        "actor": {
                            "id": connection.sender.id,
                            "username": connection.sender.username,
                            "first_name": connection.sender.first_name,
                            "last_name": connection.sender.last_name,
                        },
                        "target_object_id": connection.id,
                    },
                },
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class DeleteConnectionView(generics.DestroyAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    lookup_field = 'id'

    def get_queryset(self):
        return Connection.objects.filter(
            models.Q(sender=self.request.user) | models.Q(receiver=self.request.user),
            status__in=['accepted', 'connected'],
        )


class ConnectionRespondView(generics.UpdateAPIView):
    """
    Respond to a connection request (accept or reject).
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConnectionSerializer
    http_method_names = ['patch']
    lookup_field = 'id'

    def get_queryset(self):
        # Users can only respond to connection requests where they are the receiver
        return Connection.objects.filter(receiver=self.request.user)

    def perform_update(self, serializer):
        # Only allow updating the status field
        serializer.save()


class FollowListView(generics.ListAPIView):
    """
    List followers or following for a user with pagination.
    Supports searching by username.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = FollowSerializer

    def get_queryset(self):
        user_id = self.kwargs['user_id']
        user = get_object_or_404(User, id=user_id)

        # Determine if we want followers or following
        direction = self.request.query_params.get('direction', 'followers')
        if direction == 'following':
            queryset = Follow.objects.filter(follower=user).select_related('followed')
        else:  # followers
            queryset = Follow.objects.filter(followed=user).select_related('follower')

        # Search in usernames if provided
        search = self.request.query_params.get('search', None)
        if search is not None:
            if direction == 'following':
                queryset = queryset.filter(followed__username__icontains=search)
            else:  # followers
                queryset = queryset.filter(follower__username__icontains=search)

        return queryset


class FollowView(generics.CreateAPIView):
    """
    Follow or unfollow a user.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = FollowSerializer
    http_method_names = ['post', 'delete']

    def create(self, request, *args, **kwargs):
        """Follow a user"""
        followed_id = self.kwargs['user_id']
        followed = get_object_or_404(User, id=followed_id)
        follower = request.user

        # Check if trying to follow self
        if followed == follower:
            return Response(
                {'error': 'Cannot follow yourself'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if are_users_blocked(follower, followed):
            return Response(
                {'error': 'You cannot follow this user.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Check if already following
        follow, created = Follow.objects.get_or_create(
            follower=follower,
            followed=followed
        )

        if created:
            serializer = self.get_serializer(follow)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        else:
            return Response({'message': 'Already following'}, status=status.HTTP_200_OK)

    def delete(self, request, *args, **kwargs):
        """Unfollow a user"""
        followed_id = self.kwargs['user_id']
        followed = get_object_or_404(User, id=followed_id)
        follower = request.user

        try:
            follow = Follow.objects.get(follower=follower, followed=followed)
            follow.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except Follow.DoesNotExist:
            return Response({'error': 'Not following'}, status=status.HTTP_400_BAD_REQUEST)


class ConnectionCountView(generics.RetrieveAPIView):
    """
    Retrieve the number of connections (accepted requests) for a user.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = serializers.IntegerField  # We'll return a simple integer

    def get_object(self):
        # We don't need an object, just return the count
        user_id = self.kwargs['user_id']
        user = get_object_or_404(User, id=user_id)
        # Count accepted connections where the user is either sender or receiver
        count = Connection.objects.filter(
            models.Q(sender=user) | models.Q(receiver=user),
            status__in=['accepted', 'connected']
        ).count()
        return count

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response(serializer.data)


class MyConnectionCountView(generics.GenericAPIView):
    """
    Retrieve the number of connections (accepted requests) for the current user.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, *args, **kwargs):
        # Count accepted connections where the current user is either sender or receiver
        count = Connection.objects.filter(
            models.Q(sender=request.user) | models.Q(receiver=request.user),
            status__in=['accepted', 'connected']
        ).count()
        return Response({'count': count})