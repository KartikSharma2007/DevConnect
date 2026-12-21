from django.test import TestCase
from django.core import mail
from django.test import override_settings
from django.urls import reverse
from django.contrib.auth import get_user_model
from rest_framework.authtoken.models import Token
from django.utils.crypto import get_random_string
from rest_framework.test import APITestCase
from unittest.mock import patch
from urllib.parse import urlparse

User = get_user_model()

class UserModelTest(TestCase):
    def test_user_creation(self):
        user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123',
            full_name='Test User'
        )
        self.assertEqual(user.username, 'testuser')
        self.assertEqual(user.email, 'test@example.com')
        self.assertEqual(user.full_name, 'Test User')
        self.assertEqual(user.first_name, 'Test')
        self.assertEqual(user.last_name, 'User')
        self.assertTrue(user.check_password('testpass123'))

    def test_token_creation(self):
        user = User.objects.create_user(
            username='testuser2',
            email='test2@example.com',
            password='testpass123'
        )
        # Create token manually for testing
        token = Token.objects.create(user=user)
        self.assertEqual(token.user, user)
        self.assertIsNotNone(token.key)


class UserProfileTest(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123'
        )

    def test_user_profile_relationship(self):
        from apps.profiles.models import Profile
        # Profile should be created automatically via signal
        profile = Profile.objects.get(user=self.user)
        self.assertEqual(profile.user, self.user)
        self.assertEqual(profile.bio, '')
        self.assertEqual(profile.location, '')


class ContactMessageTests(APITestCase):
    @override_settings(
        EMAIL_SEND_SYNC=True,
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
        CONTACT_EMAIL='swaptttt@gmail.com',
        BREVO_API_KEY='',
    )
    def test_contact_message_is_sent_to_the_configured_inbox(self):
        response = self.client.post(reverse('contact-message'), {
            'name': 'Alice Example',
            'email': 'alice@example.com',
            'topic': 'General question',
            'message': 'I would like to know more about DevConnect.',
        }, format='json')

        self.assertEqual(response.status_code, 202)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ['swaptttt@gmail.com'])
        self.assertIn('Alice Example', mail.outbox[0].body)
        self.assertIn('alice@example.com', mail.outbox[0].body)

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    def test_contact_message_rejects_invalid_email_without_sending(self):
        response = self.client.post(reverse('contact-message'), {
            'name': 'Alice Example',
            'email': 'not-an-email',
            'topic': 'General question',
            'message': 'I would like to know more about DevConnect.',
        }, format='json')

        self.assertEqual(response.status_code, 400)
        self.assertEqual(len(mail.outbox), 0)

    @patch('apps.accounts.views.emails.send_contact_message', return_value=False)
    def test_contact_message_reports_delivery_failure(self, send_contact_message):
        response = self.client.post(reverse('contact-message'), {
            'name': 'Alice Example',
            'email': 'alice@example.com',
            'topic': 'General question',
            'message': 'I would like to know more about DevConnect.',
        }, format='json')

        self.assertEqual(response.status_code, 503)
        send_contact_message.assert_called_once()


class AuthViewsTest(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123'
        )
        self.user.email_verified = True
        self.user.save(update_fields=['email_verified'])

    def test_user_registration(self):
        from django.urls import reverse
        from rest_framework.test import APIClient

        client = APIClient()
        url = reverse('register')
        data = {
            'username': 'newuser',
            'email': 'newuser@example.com',
            'password': 'securepass123',
            'password2': 'securepass123',
            'full_name': 'New User'
        }
        response = client.post(url, data, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertIn('user', response.data)
        self.assertNotIn('token', response.data)
        self.assertTrue(response.data['verification_required'])
        self.assertFalse(response.data['user']['email_verified'])
        self.assertFalse(Token.objects.filter(user__username='newuser').exists())
        self.assertEqual(response.data['user']['username'], 'newuser')

    def test_unverified_user_cannot_login_until_the_email_is_verified(self):
        from django.urls import reverse
        from rest_framework.test import APIClient

        user = User.objects.create_user(
            username='pending-user',
            email='pending@example.com',
            password='testpass123',
        )
        client = APIClient()
        url = reverse('login')
        data = {'username': user.email, 'password': 'testpass123'}

        response = client.post(url, data, format='json')
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data['code'], 'email_not_verified')
        self.assertNotIn('token', response.data)

        user.email_verified = True
        user.save(update_fields=['email_verified'])
        response = client.post(url, data, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('token', response.data)

    def test_user_login(self):
        from django.urls import reverse
        from rest_framework.test import APIClient

        client = APIClient()
        url = reverse('login')
        data = {
            'username': 'testuser',
            'password': 'testpass123'
        }
        response = client.post(url, data, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('user', response.data)
        self.assertIn('token', response.data)
        self.assertEqual(response.data['user']['username'], 'testuser')

    def test_private_user_detail_is_hidden_from_anonymous_visitors(self):
        from django.urls import reverse
        from rest_framework.test import APIClient

        profile = self.user.profile
        profile.profile_visibility = 'private'
        profile.bio = 'Private profile details'
        profile.save(update_fields=['profile_visibility', 'bio'])

        anonymous_response = APIClient().get(
            reverse('user-detail', kwargs={'username': self.user.username})
        )
        self.assertEqual(anonymous_response.status_code, 404)

        owner_client = APIClient()
        login_response = owner_client.post(reverse('login'), {
            'username': self.user.username,
            'password': 'testpass123',
        }, format='json')
        owner_client.credentials(HTTP_AUTHORIZATION=f"Token {login_response.data['token']}")
        owner_response = owner_client.get(
            reverse('user-detail', kwargs={'username': self.user.username})
        )
        self.assertEqual(owner_response.status_code, 200)
        self.assertEqual(owner_response.data['profile']['bio'], 'Private profile details')

    def test_separate_logins_receive_independently_revocable_tokens(self):
        from django.urls import reverse
        from rest_framework.test import APIClient

        client_a = APIClient()
        client_b = APIClient()
        login_url = reverse('login')
        credentials = {'username': self.user.username, 'password': 'testpass123'}
        token_a = client_a.post(login_url, credentials, format='json').data['token']
        token_b = client_b.post(login_url, credentials, format='json').data['token']
        self.assertNotEqual(token_a, token_b)

        client_a.credentials(HTTP_AUTHORIZATION=f'Token {token_a}')
        client_b.credentials(HTTP_AUTHORIZATION=f'Token {token_b}')
        sessions = client_a.get(reverse('user-sessions'))
        self.assertEqual(sessions.status_code, 200)
        self.assertEqual(sum(session['is_current'] for session in sessions.data), 1)
        self.assertNotIn('session_key', sessions.data[0])
        self.assertNotIn('token_key', sessions.data[0])
        other_session = next(session for session in sessions.data if not session['is_current'])

        revoked = client_a.delete(reverse('revoke-session', kwargs={'session_id': other_session['id']}))
        self.assertEqual(revoked.status_code, 200)
        self.assertEqual(client_b.get(reverse('me')).status_code, 401)
        self.assertEqual(client_a.get(reverse('me')).status_code, 200)
        logout_all = client_a.post(reverse('logout-all-devices'), format='json')
        self.assertEqual(logout_all.status_code, 200)
        self.assertEqual(client_a.get(reverse('me')).status_code, 401)

    @override_settings(GOOGLE_CLIENT_ID='test-google-client')
    def test_google_sign_in_rejects_an_unverified_existing_account_email(self):
        from django.urls import reverse
        from rest_framework.test import APIClient
        from types import ModuleType
        from unittest.mock import Mock, patch

        user = User.objects.create_user(
            username='unverified-owner',
            email='owner@example.com',
            password='testpass123',
        )
        google = ModuleType('google')
        google.__path__ = []
        auth = ModuleType('google.auth')
        auth.__path__ = []
        transport = ModuleType('google.auth.transport')
        transport.__path__ = []
        requests = ModuleType('google.auth.transport.requests')
        requests.Request = Mock()
        oauth2 = ModuleType('google.oauth2')
        oauth2.__path__ = []
        id_token = ModuleType('google.oauth2.id_token')
        id_token.verify_oauth2_token = Mock(return_value={
            'email': user.email,
            'email_verified': True,
            'sub': 'google-user-id',
        })
        google.auth = auth
        auth.transport = transport
        transport.requests = requests
        google.oauth2 = oauth2
        oauth2.id_token = id_token

        modules = {
            'google': google,
            'google.auth': auth,
            'google.auth.transport': transport,
            'google.auth.transport.requests': requests,
            'google.oauth2': oauth2,
            'google.oauth2.id_token': id_token,
        }
        with patch.dict('sys.modules', modules):
            response = APIClient().post(
                reverse('google_login'),
                {'credential': 'valid-test-credential'},
                format='json',
            )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data['code'], 'email_not_verified')
        user.refresh_from_db()
        self.assertFalse(user.email_verified)

    def test_user_logout(self):
        from django.urls import reverse
        from rest_framework.test import APIClient

        client = APIClient()
        # First login to get token
        login_url = reverse('login')
        login_data = {
            'username': 'testuser',
            'password': 'testpass123'
        }
        login_response = client.post(login_url, login_data, format='json')
        token = login_response.data['token']

        # Set token for authorization
        client.credentials(HTTP_AUTHORIZATION='Token ' + token)

        # Now logout
        logout_url = reverse('logout')
        response = client.post(logout_url, format='json')
        self.assertEqual(response.status_code, 204)

        from apps.accounts.models import UserSession
        self.assertTrue(UserSession.objects.get(token_key=token).is_revoked)


class DeactivateUserViewTest(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient
        from django.core.cache import cache
        cache.clear()

        self.user = User.objects.create_user(
            username='deactivate-user',
            email='deactivate@example.com',
            password='testpass123'
        )
        self.user.email_verified = True
        self.user.save(update_fields=['email_verified'])
        from apps.accounts.models import UserSession
        self.token = get_random_string(40)
        UserSession.objects.create(
            user=self.user,
            session_key=get_random_string(32),
            token_key=self.token,
            ip_address='127.0.0.1',
            user_agent='test',
            is_current=True,
        )
        self.client = APIClient()
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.token)

    def test_deactivation_requires_password(self):
        from django.urls import reverse

        response = self.client.patch(reverse('deactivate-user'), {}, format='json')

        self.assertEqual(response.status_code, 400)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_deactivated)
        self.assertTrue(self.user.is_active)

    def test_deactivation_rejects_incorrect_password(self):
        from django.urls import reverse

        response = self.client.patch(
            reverse('deactivate-user'),
            {'password': 'wrong-password'},
            format='json'
        )

        self.assertEqual(response.status_code, 400)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_deactivated)
        self.assertTrue(self.user.is_active)

    def test_deactivation_with_correct_password_revokes_access(self):
        from django.urls import reverse
        from apps.accounts.models import UserSession

        UserSession.objects.create(
            user=self.user,
            session_key='deactivate-session',
            ip_address='127.0.0.1',
            user_agent='test',
            is_current=True
        )

        response = self.client.patch(
            reverse('deactivate-user'),
            {'password': 'testpass123'},
            format='json'
        )

        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.is_deactivated)
        self.assertIsNotNone(self.user.deactivated_at)
        self.assertFalse(self.user.is_active)
        self.assertFalse(Token.objects.filter(user=self.user).exists())
        self.assertFalse(UserSession.objects.filter(user=self.user, is_revoked=False).exists())

        login_response = self.client.post(
            reverse('login'),
            {'username': self.user.username, 'password': 'testpass123'},
            format='json'
        )
        self.assertEqual(login_response.status_code, 200)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_deactivated)
        self.assertTrue(self.user.is_active)

    def test_deactivation_requires_password_setup_for_social_accounts(self):
        from django.urls import reverse

        self.user.has_usable_password = False
        self.user.save(update_fields=['has_usable_password'])

        response = self.client.patch(
            reverse('deactivate-user'),
            {'password': 'testpass123'},
            format='json'
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.data['error'],
            'Set up a password before deactivating your account.'
        )


class PasswordResetRequestTests(APITestCase):
    @override_settings(DEBUG=True, FRONTEND_URL='http://localhost:5173')
    def test_reset_tokens_are_emailed_not_returned_and_link_remains_usable(self):
        user = User.objects.create_user(
            username='reset-user',
            email='reset@example.com',
            password='old-password-123',
            full_name='Reset User',
        )

        response = self.client.post(
            reverse('password_reset'),
            {'email': user.email},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data,
            {'message': 'If an account exists with this email, you will receive password reset instructions.'},
        )
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [user.email])

        reset_url = next(
            line for line in mail.outbox[0].body.splitlines()
            if line.startswith('http://localhost:5173/reset-password/')
        )
        path_parts = urlparse(reset_url).path.strip('/').split('/')
        uid, token = path_parts[-2:]
        confirm_response = self.client.post(
            reverse('password_reset_confirm'),
            {
                'uid': uid,
                'token': token,
                'password': 'new-secure-password-456!',
                'password2': 'new-secure-password-456!',
            },
            format='json',
        )

        self.assertEqual(confirm_response.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.check_password('new-secure-password-456!'))

        unknown_response = self.client.post(
            reverse('password_reset'),
            {'email': 'unknown@example.com'},
            format='json',
        )
        self.assertEqual(unknown_response.status_code, 200)
        self.assertEqual(unknown_response.data, response.data)
        self.assertEqual(len(mail.outbox), 1)
