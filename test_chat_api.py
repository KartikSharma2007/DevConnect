#!/usr/bin/env python
import os
import sys
import django
import json

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
sys.path.append('/D/Documents/Visual Code/DevConnect/server')
django.setup()

from django.test import Client
from django.contrib.auth import get_user_model
from apps.chat.models import Conversation, Message
from django.urls import reverse

User = get_user_model()

def test_chat_api():
    client = Client()

    # Login as testuser1
    login_data = {
        'username': 'testuser1',
        'password': 'testpass123'
    }
    response = client.post('/api/auth/login/', login_data, content_type='application/json')
    print(f"Login response status: {response.status_code}")
    if response.status_code != 200:
        print(f"Login failed: {response.content}")
        return

    # Get auth token from cookies
    print("Logged in as testuser1")

    # Test conversation list
    response = client.get('/api/chat/conversations/')
    print(f"Conversation list status: {response.status_code}")
    if response.status_code == 200:
        conversations = response.json()
        print(f"Found {len(conversations)} conversations")
        if conversations:
            conv = conversations[0]
            print(f"First conversation: {conv}")
            conversation_id = conv['id']

            # Test conversation detail
            response = client.get(f'/api/chat/conversations/{conversation_id}/')
            print(f"Conversation detail status: {response.status_code}")
            if response.status_code == 200:
                conversation_detail = response.json()
                print(f"Conversation detail: {conversation_detail}")

                # Test message list
                response = client.get(f'/api/chat/conversations/{conversation_id}/messages/')
                print(f"Message list status: {response.status_code}")
                if response.status_code == 200:
                    messages = response.json()
                    print(f"Found {len(messages)} messages")
                    for msg in messages:
                        print(f"  - {msg['content']} (from {msg['sender']['username']})")

                    # Test sending a message
                    message_data = {
                        'content': 'This is a test message from API test!'
                    }
                    response = client.post(
                        f'/api/chat/conversations/{conversation_id}/messages/send/',
                        json.dumps(message_data),
                        content_type='application/json'
                    )
                    print(f"Send message status: {response.status_code}")
                    if response.status_code == 201:
                        new_message = response.json()
                        print(f"Sent message: {new_message}")
                    else:
                        print(f"Send message failed: {response.content}")
                else:
                    print(f"Message list failed: {response.content}")
            else:
                print(f"Conversation detail failed: {response.content}")
        else:
            print("No conversations found")
    else:
        print(f"Conversation list failed: {response.content}")

    # Test mark message as read
    # Get first unread message
    unread_message = Message.objects.filter(is_read=False).first()
    if unread_message:
        response = client.patch(f'/api/chat/messages/{unread_message.id}/read/')
        print(f"Mark message as read status: {response.status_code}")
        if response.status_code == 200:
            print("Message marked as read successfully")
        else:
            print(f"Mark message as read failed: {response.content}")

    # Logout
    response = client.post('/api/auth/logout/')
    print(f"Logout status: {response.status_code}")

if __name__ == '__main__':
    test_chat_api()