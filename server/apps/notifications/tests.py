from django.test import TestCase
from django.contrib.auth import get_user_model
from .models import Notification

User = get_user_model()

class NotificationModelTest(TestCase):
    def setUp(self):
        # Create test user
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123',
            full_name='Test User'
        )

    def test_notification_creation(self):
        notification = Notification.objects.create(
            recipient=self.user,
            verb='connection_request',
            description='You have a new connection request'
        )
        self.assertEqual(notification.recipient, self.user)
        self.assertEqual(notification.verb, 'connection_request')
        self.assertEqual(notification.description, 'You have a new connection request')
        self.assertFalse(notification.is_read)
        self.assertIsNotNone(notification.timestamp)

    def test_notification_str_representation(self):
        notification = Notification.objects.create(
            recipient=self.user,
            verb='connection_request',
            description='You have a new connection request'
        )
        expected_str = f"Notification for {self.user.username}: connection_request"
        self.assertEqual(str(notification), expected_str)

    def test_notification_ordering(self):
        # Create two notifications
        import time
        notification1 = Notification.objects.create(
            recipient=self.user,
            verb='connection_request',
            description='First notification'
        )
        # Small delay to ensure different timestamps
        time.sleep(0.01)
        notification2 = Notification.objects.create(
            recipient=self.user,
            verb='new_message',
            description='Second notification'
        )

        # Get notifications ordered by timestamp (descending)
        notifications = Notification.objects.all()
        self.assertEqual(notifications.first(), notification2)
        self.assertEqual(notifications.last(), notification1)

    def test_mark_notification_as_read(self):
        notification = Notification.objects.create(
            recipient=self.user,
            verb='connection_request',
            description='You have a new connection request'
        )
        self.assertFalse(notification.is_read)

        notification.is_read = True
        notification.save()

        notification.refresh_from_db()
        self.assertTrue(notification.is_read)
