from django.test import TestCase
from django.contrib.auth import get_user_model
from .models import Connection, Follow

User = get_user_model()


class ConnectionModelTest(TestCase):
    def setUp(self):
        self.sender = User.objects.create_user(
            username='sender',
            email='sender@example.com',
            password='testpass123'
        )
        self.receiver = User.objects.create_user(
            username='receiver',
            email='receiver@example.com',
            password='testpass123'
        )

    def test_connection_creation(self):
        connection = Connection.objects.create(
            sender=self.sender,
            receiver=self.receiver,
            status='request_sent'
        )
        self.assertEqual(connection.sender, self.sender)
        self.assertEqual(connection.receiver, self.receiver)
        self.assertEqual(connection.status, 'request_sent')
        self.assertIsNotNone(connection.created_at)
        self.assertIsNotNone(connection.updated_at)

    def test_connection_str_representation(self):
        connection = Connection.objects.create(
            sender=self.sender,
            receiver=self.receiver,
            status='connected'
        )
        expected_str = f"{self.sender.username} -> {self.receiver.username} ({connection.status})"
        self.assertEqual(str(connection), expected_str)

    def test_connection_unique_together(self):
        Connection.objects.create(
            sender=self.sender,
            receiver=self.receiver,
            status='request_sent'
        )
        # Trying to create another Connection with same sender and receiver should fail
        with self.assertRaises(Exception):
            Connection.objects.create(
                sender=self.sender,
                receiver=self.receiver,
                status='request_received'
            )

    def test_connection_status_choices(self):
        connection = Connection.objects.create(
            sender=self.sender,
            receiver=self.receiver
        )
        # Test default status
        self.assertEqual(connection.status, 'not_connected')

        # Test all status choices
        for status_choice, _ in Connection.STATUS_CHOICES:
            connection.status = status_choice
            connection.save()
            self.assertEqual(connection.status, status_choice)


class FollowModelTest(TestCase):
    def setUp(self):
        self.follower = User.objects.create_user(
            username='follower',
            email='follower@example.com',
            password='testpass123'
        )
        self.followed = User.objects.create_user(
            username='followed',
            email='followed@example.com',
            password='testpass123'
        )

    def test_follow_creation(self):
        follow = Follow.objects.create(
            follower=self.follower,
            followed=self.followed
        )
        self.assertEqual(follow.follower, self.follower)
        self.assertEqual(follow.followed, self.followed)
        self.assertIsNotNone(follow.created_at)

    def test_follow_str_representation(self):
        follow = Follow.objects.create(
            follower=self.follower,
            followed=self.followed
        )
        expected_str = f"{self.follower.username} follows {self.followed.username}"
        self.assertEqual(str(follow), expected_str)

    def test_follow_unique_together(self):
        Follow.objects.create(
            follower=self.follower,
            followed=self.followed
        )
        # Trying to create another Follow with same follower and followed should fail
        with self.assertRaises(Exception):
            Follow.objects.create(
                follower=self.follower,
                followed=self.followed
            )


class ConnectionMethodsTest(TestCase):
    def setUp(self):
        self.sender = User.objects.create_user(
            username='sender',
            email='sender@example.com',
            password='testpass123'
        )
        self.receiver = User.objects.create_user(
            username='receiver',
            email='receiver@example.com',
            password='testpass123'
        )

    def test_connection_relationships(self):
        connection = Connection.objects.create(
            sender=self.sender,
            receiver=self.receiver,
            status='connected'
        )

        # Test that connection appears in user's sent and received requests
        self.assertIn(connection, self.sender.sent_connection_requests.all())
        self.assertIn(connection, self.receiver.received_connection_requests.all())

    def test_follow_relationships(self):
        follow = Follow.objects.create(
            follower=self.sender,
            followed=self.receiver
        )

        # Test that follow appears in user's following and followers
        self.assertIn(follow, self.sender.following.all())
        self.assertIn(follow, self.receiver.followers.all())


class ConnectionRequestPrivacyTests(TestCase):
    def test_connections_only_requires_a_mutual_connection(self):
        from rest_framework.test import APIClient

        sender = User.objects.create_user(username='sender-private', email='sender-private@example.com')
        receiver = User.objects.create_user(username='receiver-private', email='receiver-private@example.com')
        mutual = User.objects.create_user(username='mutual-friend', email='mutual-friend@example.com')
        client = APIClient()
        client.force_authenticate(user=sender)
        url = '/api/connections/send/'
        data = {'receiver_id': receiver.id}

        denied = client.post(url, data, format='json')
        self.assertEqual(denied.status_code, 403)

        Connection.objects.create(sender=sender, receiver=mutual, status='connected')
        Connection.objects.create(sender=mutual, receiver=receiver, status='connected')

        allowed = client.post(url, data, format='json')
        self.assertEqual(allowed.status_code, 201)