from rest_framework import serializers
from .models import Connection, Follow
from django.contrib.auth import get_user_model
from apps.accounts.serializers import UserSerializer

User = get_user_model()


class ConnectionSerializer(serializers.ModelSerializer):
    sender = UserSerializer(read_only=True)
    receiver = UserSerializer(read_only=True)
    receiver_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='receiver',
        write_only=True
    )

    class Meta:
        model = Connection
        fields = ('id', 'sender', 'receiver', 'receiver_id', 'status', 'created_at', 'updated_at')
        read_only_fields = ('sender', 'status', 'created_at', 'updated_at')


class FollowSerializer(serializers.ModelSerializer):
    follower = UserSerializer(read_only=True)
    followed = UserSerializer(read_only=True)
    followed_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='followed',
        write_only=True
    )

    class Meta:
        model = Follow
        fields = ('id', 'follower', 'followed', 'followed_id', 'created_at')
        read_only_fields = ('follower', 'followed', 'created_at')