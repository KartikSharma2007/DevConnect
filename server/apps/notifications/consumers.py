import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth import get_user_model
from django.core.cache import cache
from .models import Notification
from apps.chat.middleware import session_is_active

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


class NotificationConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.user = self.scope["user"]
        if self.user.is_anonymous:
            # Reject the connection
            await self.close(code=4401)
        elif not await self._ensure_session_active():
            return
        else:
            # Accept the connection
            await self.accept()

            # Add user to their personal notification group
            await self.channel_layer.group_add(
                f"user_{self.user.id}_notifications",
                self.channel_name
            )

            # Update cache-based online status
            await set_user_online_cache(self.user.id)

            # Send unread count on connect
            unread_count = await self.get_unread_count()
            await self.send(text_data=json.dumps({
                "type": "unread_count",
                "count": unread_count
            }))

    async def disconnect(self, close_code):
        # Update cache-based online status
        if hasattr(self, 'user') and not self.user.is_anonymous:
            await set_user_offline_cache(self.user.id)

        # Remove from user's notification group
        await self.channel_layer.group_discard(
            f"user_{self.user.id}_notifications",
            self.channel_name
        )

    async def _ensure_session_active(self):
        session_id = self.scope.get("auth_session_id")
        if session_id is None or not await session_is_active(session_id):
            await self.close(code=4401)
            return False
        return True

    # Receive message from WebSocket
    async def receive(self, text_data):
        if not await self._ensure_session_active():
            return
        text_data_json = json.loads(text_data)
        message_type = text_data_json.get('type')

        if message_type == 'mark_as_read':
            notification_id = text_data_json.get('notification_id')
            if notification_id:
                await self.mark_notification_as_read(notification_id)
        elif message_type == 'mark_all_as_read':
            await self.mark_all_notifications_as_read()

    # Send notification to WebSocket
    async def notification_message(self, event):
        if not await self._ensure_session_active():
            return
        notification = event["notification"]
        await self.send(text_data=json.dumps({
            "type": "notification",
            "notification": notification
        }))

    # Send unread count update
    async def unread_count_update(self, event):
        if not await self._ensure_session_active():
            return
        count = event.get("count")
        if count is None:
            count = await self.get_unread_count()
        await self.send(text_data=json.dumps({
            "type": "unread_count",
            "count": count
        }))

    @database_sync_to_async
    def get_unread_count(self):
        return Notification.objects.filter(recipient=self.user, is_read=False).count()

    @database_sync_to_async
    def mark_notification_as_read(self, notification_id):
        try:
            notification = Notification.objects.get(id=notification_id, recipient=self.user)
            if not notification.is_read:
                notification.is_read = True
                notification.save()
                return True
        except Notification.DoesNotExist:
            pass
        return False

    @database_sync_to_async
    def mark_all_notifications_as_read(self):
        updated = Notification.objects.filter(recipient=self.user, is_read=False).update(is_read=True)
        return updated