from rest_framework import generics, permissions, status
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db import models
from .models import Notification
from .serializers import NotificationSerializer, NotificationUpdateSerializer
from django.contrib.auth import get_user_model

User = get_user_model()


class NotificationListView(generics.ListAPIView):
    """
    List notifications for the current user with pagination.
    Supports filtering by read/unread status and searching by verb/description.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = NotificationSerializer

    def get_queryset(self):
        queryset = Notification.objects.filter(recipient=self.request.user)

        # Filter by read/unread status if provided
        is_read = self.request.query_params.get('is_read', None)
        if is_read is not None:
            if is_read.lower() == 'true':
                queryset = queryset.filter(is_read=True)
            elif is_read.lower() == 'false':
                queryset = queryset.filter(is_read=False)

        # Search in verb and description if provided
        search = self.request.query_params.get('search', None)
        if search is not None:
            queryset = queryset.filter(
                models.Q(verb__icontains=search) |
                models.Q(description__icontains=search)
            )

        return queryset


class NotificationDetailView(generics.RetrieveAPIView):
    """
    Retrieve a specific notification.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = NotificationSerializer
    lookup_field = 'id'

    def get_queryset(self):
        # Users can only view their own notifications
        return Notification.objects.filter(recipient=self.request.user)


class NotificationUpdateView(generics.UpdateAPIView):
    """
    Update a notification (mark as read/unread).
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = NotificationUpdateSerializer
    http_method_names = ['patch']
    lookup_field = 'id'

    def get_queryset(self):
        # Users can only update their own notifications
        return Notification.objects.filter(recipient=self.request.user)


class NotificationUnreadCountView(generics.GenericAPIView):
    """
    Get the count of unread notifications for the current user.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, *args, **kwargs):
        unread_count = Notification.objects.filter(
            recipient=request.user,
            is_read=False
        ).count()
        return Response({'unread_count': unread_count})


class NotificationMarkAllAsReadView(generics.GenericAPIView):
    """
    Mark all notifications as read for the current user.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        Notification.objects.filter(
            recipient=request.user,
            is_read=False
        ).update(is_read=True)
        return Response({'message': 'All notifications marked as read'})


class NotificationDeleteView(generics.DestroyAPIView):
    """
    Delete a notification.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = NotificationSerializer
    lookup_field = 'id'

    def get_queryset(self):
        # Users can only delete their own notifications
        return Notification.objects.filter(recipient=self.request.user)