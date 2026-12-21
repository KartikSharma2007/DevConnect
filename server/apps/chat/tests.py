from django.test import TestCase
from django.contrib.auth import get_user_model
import json

User = get_user_model()

class ChatAPITest(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        # Create test users
        self.user1 = User.objects.create_user(
            username='testuser1',
            email='test1@example.com',
            password='testpass123',
            full_name='Test User1'
        )
        self.user2 = User.objects.create_user(
            username='testuser2',
            email='test2@example.com',
            password='testpass123',
            full_name='Test User2'
        )
        User.objects.filter(pk__in=[self.user1.pk, self.user2.pk]).update(email_verified=True)
        self.user1.refresh_from_db()
        self.user2.refresh_from_db()

        # Create conversation
        from apps.chat.models import Conversation, ConversationParticipant
        self.conversation = Conversation.objects.create()
        ConversationParticipant.objects.create(conversation=self.conversation, user=self.user1)
        ConversationParticipant.objects.create(conversation=self.conversation, user=self.user2)

        # Create test messages
        from apps.chat.models import Message
        Message.objects.create(
            conversation=self.conversation,
            sender=self.user1,
            content='Hello from testuser1!'
        )
        Message.objects.create(
            conversation=self.conversation,
            sender=self.user2,
            content='Hi testuser1! How are you?'
        )

    def login(self, username, password):
        response = self.client.post(
            '/api/auth/login/',
            {'username': username, 'password': password},
            content_type='application/json'
        )
        return response

    def test_conversation_list(self):
        # Login as user1
        login_response = self.login('testuser1', 'testpass123')
        self.assertEqual(login_response.status_code, 200, f"Login failed: {login_response.content}")

        # Extract token from response
        login_data = login_response.json()
        token = login_data['token']

        # Get conversation list with authorization header
        response = self.client.get(
            '/api/chat/conversations/',
            HTTP_AUTHORIZATION='Token ' + token
        )
        self.assertEqual(response.status_code, 200, f"Expected 200, got {response.status_code}: {response.content}")
        conversations = response.json()
        # Handle paginated response
        if isinstance(conversations, dict) and 'results' in conversations:
            conversations = conversations['results']
        # Check that our conversation is in the list
        conversation_ids = [conv['id'] for conv in conversations]
        self.assertIn(self.conversation.id, conversation_ids, f"Conversation {self.conversation.id} not found in {conversation_ids}")

    def test_send_message(self):
        # Login as user1
        login_response = self.login('testuser1', 'testpass123')
        self.assertEqual(login_response.status_code, 200)

        # Extract token from response
        login_data = login_response.json()
        token = login_data['token']

        # Send message with authorization header
        message_data = {
            'content': 'This is a test message!'
        }
        response = self.client.post(
            f'/api/chat/conversations/{self.conversation.id}/messages/send/',
            json.dumps(message_data),
            content_type='application/json',
            HTTP_AUTHORIZATION='Token ' + token
        )
        self.assertEqual(response.status_code, 201)
        new_message = response.json()
        self.assertEqual(new_message['content'], 'This is a test message!')
        self.assertEqual(new_message['sender']['username'], 'testuser1')

    def test_mark_message_as_read(self):
        # Login as user2 (not the sender)
        login_response = self.login('testuser2', 'testpass123')
        self.assertEqual(login_response.status_code, 200, f"Login failed: {login_response.content}")

        # Extract token from response
        login_data = login_response.json()
        token = login_data['token']

        # Get first message sent by user1
        from apps.chat.models import Message
        first_message = Message.objects.filter(sender=self.user1).first()
        self.assertIsNotNone(first_message, "No message found sent by user1")
        self.assertFalse(first_message.is_read, "Message should initially be unread")

        # Mark message as read with authorization header
        response = self.client.patch(
            f'/api/chat/messages/{first_message.id}/read/',
            HTTP_AUTHORIZATION='Token ' + token
        )
        self.assertEqual(response.status_code, 200, f"Expected 200, got {response.status_code}: {response.content}")

        # Verify message is marked as read
        first_message.refresh_from_db()
        self.assertTrue(first_message.is_read, "Message should be marked as read")

    def test_conversation_creation_enforces_message_privacy(self):
        from django.urls import reverse
        from rest_framework.test import APIClient
        from apps.connections.models import Connection

        client = APIClient()
        client.force_authenticate(user=self.user1)
        url = reverse('conversation-create')
        data = {'user_id': self.user2.id}

        blocked = client.post(url, data, format='json')
        self.assertEqual(blocked.status_code, 403)

        self.user2.profile.message_permission = 'anyone'
        self.user2.profile.save(update_fields=['message_permission'])
        allowed_anyone = client.post(url, data, format='json')
        self.assertEqual(allowed_anyone.status_code, 200)

        self.user2.profile.message_permission = 'connections_only'
        self.user2.profile.save(update_fields=['message_permission'])
        Connection.objects.create(sender=self.user1, receiver=self.user2, status='connected')
        allowed_connection = client.post(url, data, format='json')
        self.assertEqual(allowed_connection.status_code, 200)