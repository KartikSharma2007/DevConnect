from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from django.db import models
from .models import Conversation, ConversationParticipant, Message
from .serializers import ConversationSerializer, ConversationDetailSerializer, MessageSerializer
from django.contrib.auth import get_user_model
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from apps.profiles.views import can_message_user
from apps.profiles.blocking import are_users_blocked

User = get_user_model()


class ConversationCreateView(APIView):
    """
    Create a new conversation with another user or get existing one.
    Enforces receiver's message privacy settings.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        user_id = request.data.get('user_id')
        if not user_id:
            return Response({'error': 'user_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        other_user = get_object_or_404(User, id=user_id)

        # Check if trying to message self
        if other_user == request.user:
            return Response({'error': 'Cannot start conversation with yourself'}, status=status.HTTP_400_BAD_REQUEST)

        # Check message permission
        can_message, reason = can_message_user(request.user, other_user)
        if not can_message:
            if reason == 'not_connected':
                return Response(
                    {'error': 'You can only message users you are connected with.'},
                    status=status.HTTP_403_FORBIDDEN
                )
            elif reason == 'blocked':
                return Response(
                    {'error': 'You cannot message this user.'},
                    status=status.HTTP_403_FORBIDDEN
                )
            return Response(
                {'error': 'You are not allowed to message this user.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Find existing conversation between these two users
        existing_conversation = Conversation.objects.filter(
            participants=request.user
        ).filter(
            participants=other_user
        ).first()

        if existing_conversation:
            serializer = ConversationDetailSerializer(existing_conversation, context={'request': request})
            return Response(serializer.data, status=status.HTTP_200_OK)

        # Create new conversation
        conversation = Conversation.objects.create()
        ConversationParticipant.objects.create(conversation=conversation, user=request.user)
        ConversationParticipant.objects.create(conversation=conversation, user=other_user)

        serializer = ConversationDetailSerializer(conversation, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class ConversationListView(generics.ListAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConversationSerializer

    def get_queryset(self):
        # Only show conversations that really have messages (empty ones created by
        # clicking "Message" stay hidden until someone sends the first message),
        # newest activity first.
        queryset = (
            Conversation.objects.filter(participants=self.request.user)
            .annotate(last_activity=models.Max('messages__timestamp'))
            .filter(last_activity__isnull=False)
            .order_by('-last_activity')
        )
        blocked_ids = set()
        for conversation in queryset:
            for participant in conversation.participants.exclude(id=self.request.user.id):
                if are_users_blocked(self.request.user, participant):
                    blocked_ids.add(conversation.id)
                    break
        return queryset.exclude(id__in=blocked_ids)


class ConversationDetailView(generics.RetrieveAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConversationDetailSerializer

    def get_queryset(self):
        queryset = Conversation.objects.filter(participants=self.request.user)
        blocked_ids = set()
        for conversation in queryset:
            for participant in conversation.participants.exclude(id=self.request.user.id):
                if are_users_blocked(self.request.user, participant):
                    blocked_ids.add(conversation.id)
                    break
        return queryset.exclude(id__in=blocked_ids)


class MessageListView(generics.ListAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = MessageSerializer
    pagination_class = None  # return every message as a plain list, oldest first

    def get_queryset(self):
        conversation_id = self.kwargs['conversation_id']
        # Check if user is participant in conversation
        conversation = get_object_or_404(Conversation, id=conversation_id, participants=self.request.user)
        other = conversation.participants.exclude(id=self.request.user.id).first()
        if other and are_users_blocked(self.request.user, other):
            raise PermissionDenied('Messaging with this user is unavailable.')
        return Message.objects.filter(conversation=conversation).select_related('sender').order_by('timestamp')


class SendMessageView(generics.CreateAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = MessageSerializer

    def perform_create(self, serializer):
        conversation_id = self.kwargs['conversation_id']
        conversation = get_object_or_404(Conversation, id=conversation_id, participants=self.request.user)
        other = conversation.participants.exclude(id=self.request.user.id).first()
        if other and are_users_blocked(self.request.user, other):
            raise PermissionDenied('Messaging with this user is unavailable.')
        serializer.save(conversation=conversation, sender=self.request.user)


class MarkMessageAsReadView(generics.UpdateAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = MessageSerializer
    http_method_names = ['patch']
    lookup_url_kwarg = 'message_id'
    lookup_field = 'id'

    def get_queryset(self):
        message_id = self.kwargs['message_id']
        return Message.objects.filter(id=message_id, conversation__participants=self.request.user)

    def perform_update(self, serializer):
        # Only allow marking as read if the user is not the sender
        instance = self.get_object()
        other = instance.conversation.participants.exclude(id=self.request.user.id).first()
        if other and are_users_blocked(self.request.user, other):
            raise PermissionDenied('Messaging with this user is unavailable.')
        if instance.sender != self.request.user:
            instance.is_read = True
            instance.save(update_fields=['is_read'])


class MessageDeleteView(APIView):
    """DELETE /conversations/<conversation_id>/messages/<message_id>/ - only the sender may delete."""
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request, conversation_id, message_id):
        message = get_object_or_404(
            Message,
            id=message_id,
            conversation_id=conversation_id,
            conversation__participants=request.user,
        )
        if message.sender_id != request.user.id:
            return Response({'error': 'You can only delete your own messages'},
                            status=status.HTTP_403_FORBIDDEN)

        participant_ids = list(
            ConversationParticipant.objects.filter(conversation_id=conversation_id)
            .values_list('user_id', flat=True)
        )
        message.delete()

        # Tell every participant's open chat so the bubble disappears for them too.
        channel_layer = get_channel_layer()
        if channel_layer:
            for uid in participant_ids:
                async_to_sync(channel_layer.group_send)(
                    f'user_{uid}_chat',
                    {'type': 'message_deleted',
                     'conversation_id': conversation_id,
                     'message_id': message_id},
                )
        return Response(status=status.HTTP_204_NO_CONTENT)