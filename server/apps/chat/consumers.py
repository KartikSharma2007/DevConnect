import json

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.contrib.auth import get_user_model
from django.core.cache import cache

from .models import Conversation, ConversationParticipant, Message
from apps.profiles.blocking import are_users_blocked
from .middleware import session_is_active

User = get_user_model()

# Cache key prefix for online status (matching profiles/online_status.py)
ONLINE_STATUS_PREFIX = 'user_online_'
ONLINE_TIMEOUT = 300  # 5 minutes


def get_online_cache_key(user_id):
    """Get the cache key for a user's online status."""
    return f'{ONLINE_STATUS_PREFIX}{user_id}'


@database_sync_to_async
def set_user_online_cache(user_id):
    """Mark a user as online in cache."""
    cache.set(get_online_cache_key(user_id), True, ONLINE_TIMEOUT)


@database_sync_to_async
def set_user_offline_cache(user_id):
    """Mark a user as offline in cache."""
    cache.delete(get_online_cache_key(user_id))


def chat_group(user_id):
    """Personal channel group that receives every chat event meant for this user."""
    return f"user_{user_id}_chat"


class ChatConsumer(AsyncWebsocketConsumer):
    """
    Real-time channel for chat. Messages are *created* through the REST API
    (or via a 'message' frame below); a post_save signal on Message pushes them
    to every participant's personal group, so there is a single broadcast path.
    """

    async def connect(self):
        self.user = self.scope["user"]
        if self.user.is_anonymous:
            await self.close(code=4401)
            return
        if not await self._ensure_session_active():
            return

        await self.accept()
        await self.channel_layer.group_add(chat_group(self.user.id), self.channel_name)
        await self.channel_layer.group_add("online_users", self.channel_name)
        await self.channel_layer.group_send(
            "online_users", {"type": "user_online", "user_id": self.user.id}
        )
        # Update cache-based online status
        await set_user_online_cache(self.user.id)

    async def disconnect(self, close_code):
        user = getattr(self, "user", None)
        if user is None or user.is_anonymous:
            return
        await self.channel_layer.group_discard(chat_group(user.id), self.channel_name)
        await self.channel_layer.group_discard("online_users", self.channel_name)
        await self.channel_layer.group_send(
            "online_users", {"type": "user_offline", "user_id": user.id}
        )
        # Update cache-based online status
        await set_user_offline_cache(user.id)

    async def _ensure_session_active(self):
        session_id = self.scope.get("auth_session_id")
        if session_id is None or not await session_is_active(session_id):
            await self.close(code=4401)
            return False
        return True

    # ---------------------------------------------------------------- incoming
    async def receive(self, text_data):
        if not await self._ensure_session_active():
            return
        try:
            data = json.loads(text_data)
        except (TypeError, ValueError):
            return
        kind = data.get("type", "message")

        if kind == "message":
            conversation_id = data.get("conversation_id")
            content = (data.get("message") or "").strip()
            if conversation_id and content:
                # Saving fires the post_save signal, which broadcasts to everyone.
                await self.save_message(conversation_id, self.user.id, content)
        elif kind in ("typing_start", "typing_stop"):
            await self.relay_to_others(
                data.get("conversation_id"),
                {
                    "type": kind,
                    "conversation_id": data.get("conversation_id"),
                    "user_id": self.user.id,
                    "username": self.user.username,
                },
            )
        elif kind == "message_read":
            message_id = data.get("message_id")
            conversation_id = data.get("conversation_id")
            if message_id and conversation_id:
                await self.mark_message_as_read(message_id, self.user.id)
                await self.relay_to_others(
                    conversation_id,
                    {
                        "type": "message_read",
                        "conversation_id": conversation_id,
                        "message_id": message_id,
                        "user_id": self.user.id,
                    },
                )

    async def relay_to_others(self, conversation_id, event):
        if not conversation_id:
            return
        for uid in await self.other_participant_ids(conversation_id, self.user.id):
            recipient = await self.get_user(uid)
            if recipient and await self.users_are_blocked(self.user.id, uid):
                continue
            await self.channel_layer.group_send(chat_group(uid), event)

    # ------------------------------------------------- group event -> websocket
    async def chat_message(self, event):
        if not await self._ensure_session_active():
            return
        await self.send(text_data=json.dumps({"type": "message", "message": event["message"]}))

    async def message_deleted(self, event):
        if not await self._ensure_session_active():
            return
        await self.send(text_data=json.dumps({
            "type": "message_deleted",
            "conversation_id": event["conversation_id"],
            "message_id": event["message_id"],
        }))

    async def typing_start(self, event):
        if not await self._ensure_session_active():
            return
        await self.send(text_data=json.dumps({
            "type": "typing_start",
            "conversation_id": event["conversation_id"],
            "user_id": event["user_id"],
            "username": event.get("username", ""),
        }))

    async def typing_stop(self, event):
        if not await self._ensure_session_active():
            return
        await self.send(text_data=json.dumps({
            "type": "typing_stop",
            "conversation_id": event["conversation_id"],
            "user_id": event["user_id"],
        }))

    async def message_read(self, event):
        if not await self._ensure_session_active():
            return
        await self.send(text_data=json.dumps({
            "type": "message_read",
            "conversation_id": event["conversation_id"],
            "message_id": event["message_id"],
            "user_id": event["user_id"],
        }))

    async def user_online(self, event):
        if event["user_id"] != self.user.id and await self._ensure_session_active():
            await self.send(text_data=json.dumps({"type": "user_online", "user_id": event["user_id"]}))

    async def user_offline(self, event):
        if event["user_id"] != self.user.id and await self._ensure_session_active():
            await self.send(text_data=json.dumps({"type": "user_offline", "user_id": event["user_id"]}))

    # ---------------------------------------------------------------- database
    @database_sync_to_async
    def other_participant_ids(self, conversation_id, user_id):
        return list(
            ConversationParticipant.objects
            .filter(conversation_id=conversation_id)
            .exclude(user_id=user_id)
            .values_list("user_id", flat=True)
        ) if ConversationParticipant.objects.filter(
            conversation_id=conversation_id, user_id=user_id
        ).exists() else []

    @database_sync_to_async
    def get_user(self, user_id):
        return User.objects.filter(id=user_id).first()

    @database_sync_to_async
    def users_are_blocked(self, sender_id, receiver_id):
        sender = User.objects.filter(id=sender_id).first()
        receiver = User.objects.filter(id=receiver_id).first()
        return bool(sender and receiver and are_users_blocked(sender, receiver))

    @database_sync_to_async
    def save_message(self, conversation_id, user_id, content):
        participant = ConversationParticipant.objects.filter(
            conversation_id=conversation_id, user_id=user_id
        ).select_related('conversation', 'user').first()
        if participant:
            other = ConversationParticipant.objects.filter(
                conversation_id=conversation_id
            ).exclude(user_id=user_id).select_related('user').first()
            if other and are_users_blocked(participant.user, other.user):
                return None
            return Message.objects.create(
                conversation_id=conversation_id, sender_id=user_id, content=content
            )
        return None

    @database_sync_to_async
    def mark_message_as_read(self, message_id, user_id):
        message = Message.objects.filter(
            id=message_id, conversation__participants=user_id
        ).exclude(sender_id=user_id).select_related('sender', 'conversation').first()
        if not message:
            return 0
        other = message.conversation.participants.exclude(id=user_id).first()
        if other and are_users_blocked(message.sender, other):
            return 0
        message.is_read = True
        message.save(update_fields=['is_read'])
        return 1