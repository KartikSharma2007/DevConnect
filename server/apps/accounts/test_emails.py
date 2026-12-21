"""
Tests for DevConnect's Brevo email flows. No real email is sent: Brevo's HTTP API is mocked.

Run with:  python manage.py test apps.accounts.test_emails
"""
import re
from datetime import timedelta
from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

User = get_user_model()
PASSWORD = 'Str0ng!Passw0rd#42'
NEW_PASSWORD = 'An0ther!Str0ng#Pass77'


@override_settings(
    BREVO_API_KEY='test-key',
    BREVO_SENDER_EMAIL='no-reply@devconnect.test',
    BREVO_SENDER_NAME='DevConnect',
    EMAIL_SEND_SYNC=True,                       # send inline so tests can assert right away
    FRONTEND_URL='https://app.devconnect.test',
    ALLOWED_HOSTS=['testserver'],
)
class BrevoEmailTests(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        patcher = patch('apps.accounts.emails.requests.post', return_value=Mock(status_code=201, text=''))
        self.post = patcher.start()
        self.addCleanup(patcher.stop)
        self.client = APIClient()

    # ---- helpers ---------------------------------------------------------
    def sent(self, tag=None):
        """Payloads sent to Brevo, optionally only those with a given tag."""
        payloads = [call.kwargs['json'] for call in self.post.call_args_list]
        return [p for p in payloads if tag is None or tag in p['tags']]

    def register(self, email='ava@example.com', username='ava', verify=True):
        res = self.client.post('/api/auth/register/', {
            'username': username, 'email': email, 'password': PASSWORD, 'password2': PASSWORD,
            'full_name': 'Ava Stone',
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertNotIn('token', res.data)
        self.assertTrue(res.data['verification_required'])
        user = User.objects.get(username=username)
        token = None
        if verify:
            verified = self.client.post(
                '/api/auth/verify-email/',
                {'token': self.verification_token()},
                format='json',
            )
            self.assertEqual(verified.status_code, 200, verified.content)
            from apps.accounts.models import UserSession
            from django.utils.crypto import get_random_string

            token = get_random_string(40)
            UserSession.objects.create(
                user=user,
                session_key=get_random_string(32),
                token_key=token,
                ip_address='127.0.0.1',
                user_agent='test',
            )
        return user, token

    def auth(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')

    # ---- signup + verification ------------------------------------------
    def test_signup_sends_welcome_and_verification_emails_through_brevo(self):
        user, token = self.register(verify=False)
        self.assertIsNone(token)

        welcome = self.sent('welcome')
        verify = self.sent('verify-email')
        self.assertEqual(len(welcome), 1)
        self.assertEqual(len(verify), 1)
        self.assertEqual(welcome[0]['to'][0]['email'], 'ava@example.com')
        self.assertEqual(welcome[0]['sender']['email'], 'no-reply@devconnect.test')
        self.assertIn('Welcome to DevConnect, Ava', welcome[0]['htmlContent'])
        self.assertIn('Verify your email', verify[0]['subject'])

        headers = self.post.call_args.kwargs['headers']
        self.assertEqual(headers['api-key'], 'test-key')
        self.assertEqual(self.post.call_args.args[0], 'https://api.brevo.com/v3/smtp/email')

        user.refresh_from_db()
        self.assertIsNotNone(user.email_verification_sent_at)
        self.assertFalse(user.email_verified)

    def verification_token(self):
        html = self.sent('verify-email')[-1]['htmlContent']
        match = re.search(r'/verify-email\?token=([^"&\s<]+)', html)
        self.assertIsNotNone(match, 'verification link missing from email')
        return match.group(1)

    def test_verification_link_verifies_the_email(self):
        user, token = self.register(verify=False)
        self.assertIsNone(token)
        res = self.client.post('/api/auth/verify-email/', {'token': self.verification_token()}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        user.refresh_from_db()
        self.assertTrue(user.email_verified)
        login = self.client.post('/api/auth/login/', {'username': user.email, 'password': PASSWORD}, format='json')
        self.assertEqual(login.status_code, 200, login.content)
        self.assertIn('token', login.data)

    def test_bad_verification_token_is_rejected(self):
        self.register(verify=False)
        res = self.client.post('/api/auth/verify-email/', {'token': 'not-a-real-token'}, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data['code'], 'invalid')
        res = self.client.post('/api/auth/verify-email/', {}, format='json')
        self.assertEqual(res.status_code, 400)

    def test_expired_verification_link(self):
        self.register(verify=False)
        token = self.verification_token()
        with patch('apps.accounts.emails.VERIFY_MAX_AGE_SECONDS', -1):
            res = self.client.post('/api/auth/verify-email/', {'token': token}, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data['code'], 'expired')

    def test_link_stops_working_if_email_was_changed(self):
        user, _ = self.register(verify=False)
        token = self.verification_token()
        user.email = 'someone-else@example.com'
        user.save()
        res = self.client.post('/api/auth/verify-email/', {'token': token}, format='json')
        self.assertEqual(res.status_code, 400)

    def test_resend_is_throttled_then_allowed(self):
        user, _ = self.register(verify=False)

        res = self.client.post('/api/auth/verify-email/resend/', {'email': user.email}, format='json')
        self.assertEqual(res.status_code, 200)          # generic response during cooldown
        self.assertEqual(len(self.sent('verify-email')), 1)
        unknown = self.client.post('/api/auth/verify-email/resend/', {'email': 'nobody@example.com'}, format='json')
        self.assertEqual(unknown.status_code, res.status_code)
        self.assertEqual(unknown.data, res.data)

        User.objects.filter(pk=user.pk).update(email_verification_sent_at=timezone.now() - timedelta(minutes=5))
        res = self.client.post('/api/auth/verify-email/resend/', {'email': user.email}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(len(self.sent('verify-email')), 2)

    def test_resend_refused_when_already_verified(self):
        user, token = self.register()
        User.objects.filter(pk=user.pk).update(email_verified=True)
        self.auth(token)
        self.assertEqual(self.client.post('/api/auth/me/verify-email/resend/').status_code, 400)

    def test_email_change_waits_for_new_address_verification(self):
        user, token = self.register()
        User.objects.filter(pk=user.pk).update(email_verified=True)
        self.auth(token)
        self.post.reset_mock()

        res = self.client.patch('/api/auth/me/update/', {'email': 'ava.new@example.com'}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        user.refresh_from_db()
        self.assertEqual(user.email, 'ava@example.com')
        self.assertEqual(user.pending_email, 'ava.new@example.com')
        self.assertTrue(user.email_verified)
        verify = self.sent('verify-email')
        self.assertEqual(len(verify), 1)
        self.assertEqual(verify[0]['to'][0]['email'], 'ava.new@example.com')
        self.assertEqual(
            self.client.post(
                '/api/auth/verify-email/',
                {'token': self.verification_token()},
                format='json',
            ).status_code,
            200,
        )
        user.refresh_from_db()
        self.assertEqual(user.email, 'ava.new@example.com')
        self.assertEqual(user.pending_email, '')
        self.assertTrue(user.email_verified)

    def test_duplicate_email_rejected_at_signup(self):
        self.register()
        res = self.client.post('/api/auth/register/', {
            'username': 'ava2', 'email': 'AVA@example.com', 'password': PASSWORD, 'password2': PASSWORD,
            'full_name': 'Other Ava',
        }, format='json')
        self.assertEqual(res.status_code, 400)

    # ---- forgot password -------------------------------------------------
    def test_forgot_password_sends_reset_link_and_reset_works(self):
        user, _ = self.register()
        self.post.reset_mock()

        res = self.client.post('/api/auth/password_reset/', {'email': 'ava@example.com'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertNotIn('debug_info', res.data)         # the reset token is never returned to the browser
        reset = self.sent('password-reset')
        self.assertEqual(len(reset), 1)
        self.assertEqual(reset[0]['to'][0]['email'], 'ava@example.com')

        match = re.search(r'/reset-password/([^/"\s]+)/([^"\s<]+)', reset[0]['htmlContent'])
        self.assertIsNotNone(match)
        uid, token = match.groups()

        # the real reset page sends uid, token and password only (no password2)
        res = self.client.post('/api/auth/password_reset_confirm/',
                               {'uid': uid, 'token': token, 'password': NEW_PASSWORD}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        user.refresh_from_db()
        self.assertTrue(user.check_password(NEW_PASSWORD))
        self.assertEqual(len(self.sent('password-changed')), 1)

        # a reset link only works once
        res = self.client.post('/api/auth/password_reset_confirm/',
                               {'uid': uid, 'token': token, 'password': PASSWORD}, format='json')
        self.assertEqual(res.status_code, 400)

    def test_forgot_password_does_not_reveal_unknown_emails(self):
        self.register()
        self.post.reset_mock()
        known = self.client.post('/api/auth/password_reset/', {'email': 'ava@example.com'}, format='json')
        unknown = self.client.post('/api/auth/password_reset/', {'email': 'nobody@example.com'}, format='json')
        self.assertEqual(known.status_code, unknown.status_code)
        self.assertEqual(known.data, unknown.data)
        self.assertEqual(len(self.sent('password-reset')), 1)    # only the real account got mail

    # ---- password change / deactivate / delete -----------------------------
    def test_password_change_sends_notice(self):
        _, token = self.register()
        self.auth(token)
        self.post.reset_mock()
        res = self.client.post('/api/auth/me/password/', {
            'current_password': PASSWORD, 'new_password': NEW_PASSWORD, 'confirm_password': NEW_PASSWORD,
        }, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        sent = self.sent('password-changed')
        self.assertEqual(len(sent), 1)
        self.assertIn('password was changed', sent[0]['htmlContent'])

    def test_wrong_current_password_sends_nothing(self):
        _, token = self.register()
        self.auth(token)
        self.post.reset_mock()
        res = self.client.post('/api/auth/me/password/', {
            'current_password': 'nope', 'new_password': NEW_PASSWORD, 'confirm_password': NEW_PASSWORD,
        }, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.sent(), [])

    def test_deactivate_sends_email(self):
        _, token = self.register()
        self.auth(token)
        self.post.reset_mock()
        res = self.client.patch(
            '/api/auth/me/deactivate/',
            {'password': PASSWORD},
            format='json',
        )
        self.assertEqual(res.status_code, 200)
        sent = self.sent('account-deactivated')
        self.assertEqual(len(sent), 1)
        self.assertEqual(sent[0]['to'][0]['email'], 'ava@example.com')

    def test_delete_account_sends_email_to_the_old_address(self):
        user, token = self.register()
        self.auth(token)
        self.post.reset_mock()
        res = self.client.delete('/api/auth/me/delete/', {'password': PASSWORD}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        self.assertFalse(User.objects.filter(pk=user.pk).exists())
        sent = self.sent('account-deleted')
        self.assertEqual(len(sent), 1)
        self.assertEqual(sent[0]['to'][0]['email'], 'ava@example.com')
        self.assertIn('Hi Ava', sent[0]['htmlContent'])

    def test_wrong_password_does_not_delete_or_email(self):
        user, token = self.register()
        self.auth(token)
        self.post.reset_mock()
        res = self.client.delete('/api/auth/me/delete/', {'password': 'wrong'}, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertTrue(User.objects.filter(pk=user.pk).exists())
        self.assertEqual(self.sent(), [])

    # ---- login alert (its templates were missing before) --------------------
    def test_login_alert_email_renders(self):
        self.register()
        self.post.reset_mock()
        res = self.client.post('/api/auth/login/', {'username': 'ava', 'password': PASSWORD}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        alerts = self.sent('login-alert')
        self.assertEqual(len(alerts), 1)
        self.assertIn('Device', alerts[0]['htmlContent'])

    # ---- provider problems must never break the app --------------------------
    def test_brevo_error_does_not_break_signup(self):
        self.post.return_value = Mock(status_code=401, text='{"message":"Key not found"}')
        with self.assertLogs('apps.accounts.emails', level='ERROR'):
            user, _ = self.register()
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

    def test_network_error_does_not_break_signup(self):
        self.post.side_effect = ConnectionError('boom')
        with self.assertLogs('apps.accounts.emails', level='ERROR'):
            user, _ = self.register()
        self.assertTrue(User.objects.filter(pk=user.pk).exists())


@override_settings(BREVO_API_KEY='', EMAIL_SEND_SYNC=True, EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
                   FRONTEND_URL='https://app.devconnect.test', ALLOWED_HOSTS=['testserver'])
class DevelopmentFallbackTests(TestCase):
    def test_without_api_key_mail_goes_to_the_django_backend(self):
        res = APIClient().post('/api/auth/register/', {
            'username': 'dev', 'email': 'dev@example.com', 'password': PASSWORD, 'password2': PASSWORD,
            'full_name': 'Dev User',
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        subjects = [m.subject for m in mail.outbox]
        self.assertIn('Welcome to DevConnect', subjects)
        self.assertIn('Verify your email address', subjects)
        self.assertTrue(all(m.alternatives for m in mail.outbox))    # HTML version attached