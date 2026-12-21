from rest_framework import serializers
from .models import Conversation, ConversationParticipant, Message
from django.contrib.auth import get_user_model
from apps.profiles.serializers import ProfileSerializer

User = get_user_model()


class ConversationSerializer(serializers.ModelSerializer):
    participants = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ('id', 'participants', 'last_message', 'unread_count', 'created_at', 'updated_at')

    def get_participants(self, obj):
        profiles = [p.profile for p in obj.participants.all() if hasattr(p, 'profile')]
        return ProfileSerializer(profiles, many=True, context=self.context).data

    def get_last_message(self, obj):
        last_message = obj.messages.order_by('-timestamp').first()
        if last_message:
            return {
                'id': last_message.id,
                'content': last_message.content,
                'timestamp': last_message.timestamp.isoformat(),
                'sender_id': last_message.sender.id,
                'sender_username': last_message.sender.username,
                'is_read': last_message.is_read,
            }
        return None

    def get_unread_count(self, obj):
        user = self.context['request'].user
        return obj.messages.filter(is_read=False).exclude(sender=user).count()


class ConversationDetailSerializer(serializers.ModelSerializer):
    participants = serializers.SerializerMethodField()
    messages = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ('id', 'participants', 'messages', 'created_at', 'updated_at')

    def get_participants(self, obj):
        profiles = [p.profile for p in obj.participants.all() if hasattr(p, 'profile')]
        return ProfileSerializer(profiles, many=True, context=self.context).data

    def get_messages(self, obj):
        messages = obj.messages.order_by('timestamp')
        return MessageSerializer(messages, many=True, context=self.context).data


class MessageSerializer(serializers.ModelSerializer):
    sender = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = ('id', 'conversation', 'sender', 'content', 'timestamp', 'is_read')
        read_only_fields = ('id', 'conversation', 'sender', 'timestamp', 'is_read')

    def get_sender(self, obj):
        return {
            'id': obj.sender.id,
            'username': obj.sender.username,
            'first_name': obj.sender.first_name,
            'last_name': obj.sender.last_name,
        }