from rest_framework import serializers
from .models import Notification
from django.contrib.auth import get_user_model
from apps.accounts.serializers import UserSerializer

User = get_user_model()


class NotificationSerializer(serializers.ModelSerializer):
    recipient = UserSerializer(read_only=True)
    actor = UserSerializer(read_only=True)

    class Meta:
        model = Notification
        fields = ('id', 'recipient', 'actor', 'verb', 'description',
                  'timestamp', 'is_read', 'target_content_type', 'target_object_id')
        read_only_fields = ('recipient', 'actor', 'verb', 'description',
                          'timestamp', 'target_content_type', 'target_object_id')


class NotificationUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ('is_read',)