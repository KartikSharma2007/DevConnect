from django.urls import reverse
from rest_framework.test import APITestCase, APIClient

from apps.accounts.models import HelpSupport
from apps.chat.models import Conversation, ConversationParticipant, Message
from apps.profiles.models import BlockedUser, Profile, Skill
from apps.projects.models import Project
from django.contrib.auth import get_user_model

User = get_user_model()


class GlobalSearchTests(APITestCase):
    def setUp(self):
        self.viewer = User.objects.create_user(
            username='search-viewer',
            email='search-viewer@example.com',
            password='testpass123',
        )
        self.developer = User.objects.create_user(
            username='python-builder',
            email='python-builder@example.com',
            password='testpass123',
            full_name='Python Builder',
        )
        self.skill = Skill.objects.create(name='Python', category='programming')
        self.developer.profile.role = 'backend'
        self.developer.profile.location = 'Toronto'
        self.developer.profile.experience_level = 'advanced'
        self.developer.profile.save()
        self.developer.profile.user_skills.create(skill=self.skill, proficiency='advanced')

        self.project = Project.objects.create(
            title='Python API Toolkit',
            short_description='A toolkit for API development',
            category='web',
            status='recruiting',
            owner=self.developer,
        )
        self.project.technologies.add(self.skill)
        self.url = reverse('global-search')

    def test_search_finds_developers_projects_and_skills(self):
        response = self.client.get(self.url, {'q': 'python'})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['results']['developers'][0]['username'], 'python-builder')
        self.assertEqual(response.data['results']['projects'][0]['name'], 'Python API Toolkit')
        self.assertEqual(response.data['results']['skills'][0]['name'], 'Python')

    def test_search_matches_display_role_and_skill_category(self):
        response = self.client.get(self.url, {'q': 'Backend Developer'})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['results']['developers'][0]['role'], 'Backend Developer')

        response = self.client.get(self.url, {'q': 'programming'})
        self.assertEqual(response.data['results']['skills'][0]['name'], 'Python')

    def test_search_respects_private_profile_and_project_visibility(self):
        private_user = User.objects.create_user(
            username='private-python',
            email='private-python@example.com',
            password='testpass123',
        )
        private_user.profile.profile_visibility = 'private'
        private_user.profile.project_visibility = 'private'
        private_user.profile.save()
        private_project = Project.objects.create(
            title='Private Python Lab',
            short_description='Private project',
            category='web',
            owner=private_user,
        )
        private_project.technologies.add(self.skill)

        response = self.client.get(self.url, {'q': 'private'})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['results']['developers'], [])
        self.assertEqual(response.data['results']['projects'], [])

    def test_messages_are_limited_to_visible_participant_conversations(self):
        peer = self.developer
        conversation = Conversation.objects.create()
        ConversationParticipant.objects.create(conversation=conversation, user=self.viewer)
        ConversationParticipant.objects.create(conversation=conversation, user=peer)
        Message.objects.create(
            conversation=conversation,
            sender=peer,
            content='Please review the private release notes',
        )

        outsider = User.objects.create_user(
            username='outsider',
            email='outsider@example.com',
            password='testpass123',
        )
        hidden_conversation = Conversation.objects.create()
        ConversationParticipant.objects.create(conversation=hidden_conversation, user=peer)
        ConversationParticipant.objects.create(conversation=hidden_conversation, user=outsider)
        Message.objects.create(
            conversation=hidden_conversation,
            sender=peer,
            content='private release notes unavailable to viewer',
        )

        self.client.force_authenticate(user=self.viewer)
        response = self.client.get(self.url, {'q': 'private release notes'})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['results']['messages']), 1)
        self.assertEqual(
            response.data['results']['messages'][0]['conversation_id'],
            conversation.id,
        )

        response = self.client.get(self.url, {'q': 'python-builder'})
        self.assertEqual(
            response.data['results']['messages'][0]['conversation_id'],
            conversation.id,
        )

        BlockedUser.objects.create(blocker=peer.profile, blocked=self.viewer.profile)
        response = self.client.get(self.url, {'q': 'private release notes'})
        self.assertEqual(response.data['results']['messages'], [])

    def test_recent_searches_are_private_to_each_authenticated_user(self):
        self.client.force_authenticate(user=self.viewer)
        save_response = self.client.post(
            reverse('recent-searches'),
            {'query': 'Python API'},
            format='json',
        )

        self.assertEqual(save_response.status_code, 200)
        self.assertEqual(save_response.data['recent_searches'][0]['query'], 'Python API')
        self.assertTrue(HelpSupport.objects.filter(user=self.viewer).exists())
        entry_id = save_response.data['recent_searches'][0]['id']

        delete_response = self.client.delete(
            reverse('recent-search-detail', args=[entry_id]),
        )
        self.assertEqual(delete_response.status_code, 204)
        self.assertEqual(
            self.client.get(reverse('recent-searches')).data['recent_searches'],
            [],
        )

        self.client.post(reverse('recent-searches'), {'query': 'Python API'}, format='json')
        clear_response = self.client.delete(reverse('recent-searches'))
        self.assertEqual(clear_response.status_code, 204)
        self.assertEqual(
            self.client.get(reverse('recent-searches')).data['recent_searches'],
            [],
        )

        other_client = APIClient()
        other_client.force_authenticate(user=self.developer)
        other_response = other_client.get(reverse('recent-searches'))

        self.assertEqual(other_response.status_code, 200)
        self.assertEqual(other_response.data['recent_searches'], [])

    def test_search_rejects_queries_longer_than_limit(self):
        response = self.client.get(self.url, {'q': 'x' * 101})

        self.assertEqual(response.status_code, 400)
