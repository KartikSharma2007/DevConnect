from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import ScopedRateThrottle
from django.core import signing
from rest_framework.authtoken.models import Token
from rest_framework.pagination import PageNumberPagination
from django.contrib.auth import login, logout
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.template.loader import render_to_string
from django.core.mail import send_mail
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from apps.notifications.models import Notification
from . import emails
import json
import secrets
import jwt
import user_agents
from .serializers import (
    RegisterSerializer, LoginSerializer, UserSerializer, UserUpdateSerializer,
    ContactMessageSerializer,
    PasswordResetRequestSerializer, PasswordResetConfirmSerializer, PasswordChangeSerializer,
    SocialAuthPasswordSetupSerializer,
    SecuritySettingsSerializer, NotificationPreferencesSerializer, AppearanceSettingsSerializer,
    DeveloperPreferencesSerializer, HelpSupportSerializer, AllSettingsSerializer,
    LoginActivitySerializer, UserSessionSerializer, TwoFactorSetupSerializer,
    TwoFactorVerifySerializer, TwoFactorDisableSerializer,
    ConnectedApplicationSerializer, ConnectedApplicationRevokeSerializer
)
from .models import (
    SecuritySettings, NotificationPreferences, AppearanceSettings,
    DeveloperPreferences, HelpSupport, LoginActivity, UserSession, ConnectedApplication
)
from apps.profiles.models import Profile
from apps.profiles.privacy import can_view_profile
from django.contrib.auth import get_user_model
from django.contrib.sessions.models import Session

User = get_user_model()


class ContactMessageView(APIView):
    permission_classes = (permissions.AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = 'contact'

    def post(self, request):
        serializer = ContactMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not emails.send_contact_message(**serializer.validated_data):
            return Response(
                {'detail': 'We could not deliver your message. Please try again later.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(
            {'detail': 'Your message has been submitted to our team.'},
            status=status.HTTP_202_ACCEPTED,
        )


TWO_FACTOR_SALT = 'devconnect.2fa-login'
TWO_FACTOR_MAX_AGE = 300  # seconds
# Only wrong credentials count towards the account lockout
LOCKOUT_REASONS = ('Wrong password', 'Invalid 2FA code', 'Invalid backup code')


def lockout_response(user):
    """Return a 429 response while the account is locked, otherwise None."""
    security = SecuritySettings.objects.filter(user=user).first()
    if not security or not security.locked_until:
        return None
    if security.locked_until <= timezone.now():
        security.locked_until = None
        security.failed_login_attempts = 0
        security.save(update_fields=['locked_until', 'failed_login_attempts'])
        return None
    return Response({
        'error': 'Account temporarily locked due to too many failed attempts. Try again later.',
        'locked_until': security.locked_until.isoformat(),
    }, status=status.HTTP_429_TOO_MANY_REQUESTS)


def reactivate_if_needed(user):
    if user.is_deactivated:
        user.is_deactivated = False
        user.deactivated_at = None
        user.is_active = True
        user.save()


# ============================================
# Utility Functions
# ============================================

def parse_user_agent(user_agent_string):
    """Parse user agent string to extract browser, OS, and device info."""
    if not user_agent_string:
        return {'browser': 'Unknown', 'os': 'Unknown', 'device_type': 'unknown'}
    try:
        ua = user_agents.parse(user_agent_string)
        return {
            'browser': f"{ua.browser.family} {ua.browser.version_string}" if ua.browser.family else 'Unknown',
            'os': f"{ua.os.family} {ua.os.version_string}" if ua.os.family else 'Unknown',
            'device_type': 'mobile' if ua.is_mobile else ('tablet' if ua.is_tablet else ('pc' if ua.is_pc else 'bot' if ua.is_bot else 'unknown')),
            'device_brand': ua.device.brand or '',
            'device_model': ua.device.model or '',
        }
    except Exception:
        return {'browser': 'Unknown', 'os': 'Unknown', 'device_type': 'unknown'}


def get_client_ip(request):
    """Get client IP address from request, handling proxies."""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        ip = x_forwarded_for.split(',')[0].strip()
    else:
        ip = request.META.get('REMOTE_ADDR', '')
    return ip


def get_location_from_ip(ip_address):
    """Get approximate location from IP address (placeholder for GeoIP integration)."""
    # In production, integrate with a GeoIP service like MaxMind or IPStack
    # For now, return a placeholder
    if ip_address in ['127.0.0.1', '::1', 'localhost']:
        return 'Localhost'
    return 'Unknown Location'


def track_login_activity(user, request, status='success', failure_reason=None):
    """Record a login activity event."""
    ip_address = get_client_ip(request)
    user_agent = request.META.get('HTTP_USER_AGENT', '')
    device_info = parse_user_agent(user_agent)
    location = get_location_from_ip(ip_address)

    LoginActivity.objects.create(
        user=user,
        ip_address=ip_address,
        user_agent=user_agent,
        device_info=device_info,
        location=location,
        status=status,
        failure_reason=failure_reason or '',
    )

    # Update security settings with last login info
    if status == 'success':
        security_settings, _ = SecuritySettings.objects.get_or_create(user=user)

        # Check if this is a new device/location for login alerts
        is_new_device = False
        if security_settings.new_device_alerts:
            # Check if we've seen this IP + user agent combination before
            previous_login = LoginActivity.objects.filter(
                user=user,
                status='success',
                ip_address=ip_address,
                user_agent=user_agent
            ).exclude(
                ip_address=security_settings.last_login_ip,
                user_agent=security_settings.last_login_user_agent
            ).exists()

            # Also check if it's a completely new IP
            if not previous_login and security_settings.last_login_ip:
                is_new_device = True
            elif not security_settings.last_login_ip:
                # First login ever
                is_new_device = True

        security_settings.last_login_ip = ip_address
        security_settings.last_login_user_agent = user_agent
        security_settings.last_login_at = timezone.now()
        security_settings.failed_login_attempts = 0
        security_settings.locked_until = None
        security_settings.save(update_fields=[
            'last_login_ip', 'last_login_user_agent', 'last_login_at',
            'failed_login_attempts', 'locked_until'
        ])

        # Send login alert emails
        if security_settings.login_alerts:
            send_login_alert_email(user, device_info, location, ip_address, is_new_device)
    elif failure_reason in LOCKOUT_REASONS:
        security_settings, _ = SecuritySettings.objects.get_or_create(user=user)
        security_settings.failed_login_attempts += 1
        # Lock after 5 failed attempts for 15 minutes
        if security_settings.failed_login_attempts >= 5:
            security_settings.locked_until = timezone.now() + timezone.timedelta(minutes=15)
        security_settings.save(update_fields=['failed_login_attempts', 'locked_until'])


def send_login_alert_email(user, device_info, location, ip_address, is_new_device=False):
    """Send login alert email to user (never raises)."""
    parts = [device_info.get('browser'), device_info.get('os'), (device_info.get('device_type') or '').capitalize()]
    device_name = ' • '.join(p for p in parts if p) or 'Unknown device'
    emails.send_login_alert_email(user, device_name, location, ip_address, is_new_device)


def create_user_session(user, request):
    """Create a Django session record and a separate per-device API token."""
    session_key = request.session.session_key
    if session_key and UserSession.objects.filter(session_key=session_key).exists():
        request.session.cycle_key()
        session_key = request.session.session_key
    if not session_key:
        request.session.save()
        session_key = request.session.session_key

    ip_address = get_client_ip(request)
    user_agent = request.META.get('HTTP_USER_AGENT', '')
    device_info = parse_user_agent(user_agent)

    # Mark any existing current session as not current
    UserSession.objects.filter(user=user, is_current=True).update(is_current=False)

    session = UserSession.objects.create(
        user=user,
        session_key=session_key,
        token_key=secrets.token_hex(20),
        ip_address=ip_address,
        user_agent=user_agent,
        device_info=device_info,
        is_current=True,
    )
    Token.objects.filter(user=user).delete()
    return session


def update_user_session_activity(user, request):
    """Update last activity for current session."""
    session_key = request.session.session_key
    if session_key:
        UserSession.objects.filter(
            user=user,
            session_key=session_key,
            is_revoked=False
        ).update(last_activity=timezone.now())


def revoke_user_session(session):
    session.revoke()
    Session.objects.filter(session_key=session.session_key).delete()


def invalidate_user_sessions(user, except_session_id=None):
    """Invalidate all user sessions except the specified one."""
    queryset = UserSession.objects.filter(user=user, is_revoked=False)
    if except_session_id:
        queryset = queryset.exclude(pk=except_session_id)
    session_keys = list(queryset.values_list('session_key', flat=True))
    count = queryset.update(is_revoked=True)
    Session.objects.filter(session_key__in=session_keys).delete()
    return count


def check_2fa_required(user):
    """Check if 2FA is enabled for user."""
    try:
        return user.security_settings.two_factor_enabled
    except SecuritySettings.DoesNotExist:
        return False


def verify_2fa_token(user, token, backup_code=None):
    """Verify 2FA token or backup code."""
    try:
        security_settings = user.security_settings
    except SecuritySettings.DoesNotExist:
        return False

    if backup_code:
        return security_settings.verify_backup_code(backup_code)

    return security_settings.verify_totp(token)


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    # Public endpoint: skip token/session auth so a stale saved token can't cause "Invalid token."
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        Notification.objects.create(
            recipient=user,
            actor=None,
            verb='system',
            description='Welcome to DevConnect! Complete your profile and start connecting with developers.',
        )
        emails.send_welcome_email(user)
        emails.send_verification_email(user)
        return Response({
            'user': UserSerializer(user, context=self.get_serializer_context()).data,
            'email': user.email,
            'verification_required': True,
            'message': 'Check your email and verify your address before signing in.',
        }, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    # Public endpoint: skip token/session auth so a stale saved token can't cause "Invalid token."
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)
    serializer_class = LoginSerializer
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = 'login'

    def post(self, request):
        identifier = str(request.data.get('username') or '').strip()
        account = (User.objects.filter(username=identifier).first()
                   or User.objects.filter(email__iexact=identifier).first())
        if account and (locked := lockout_response(account)):
            return locked

        serializer = self.serializer_class(data=request.data)
        if not serializer.is_valid():
            if account and request.data.get('password'):
                track_login_activity(account, request, status='failed', failure_reason='Wrong password')
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        user = serializer.validated_data

        if not user.email_verified:
            track_login_activity(user, request, status='failed', failure_reason='Email not verified')
            return Response({
                'error': 'Verify your email address before signing in.',
                'code': 'email_not_verified',
            }, status=status.HTTP_403_FORBIDDEN)

        # Ask for the second factor before doing anything else with the account
        if check_2fa_required(user):
            track_login_activity(user, request, status='failed', failure_reason='2FA required')
            return Response({
                'require_2fa': True,
                'challenge': signing.dumps(user.pk, salt=TWO_FACTOR_SALT),
                'message': 'Two-factor authentication required'
            }, status=status.HTTP_200_OK)

        reactivate_if_needed(user)

        login(request, user, backend='django.contrib.auth.backends.ModelBackend')

        # Track successful login
        track_login_activity(user, request, status='success')

        session = create_user_session(user, request)
        return Response({
            'user': UserSerializer(user, context={'request': request}).data,
            'token': session.token_key
        }, status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        if isinstance(request.auth, UserSession):
            revoke_user_session(request.auth)
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class TwoFactorLoginVerifyView(APIView):
    """
    POST /api/auth/login/2fa/
    Verify 2FA token during login flow.
    """
    # Public endpoint: skip token/session auth so a stale saved token can't cause "Invalid token."
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = 'login'

    def post(self, request):
        token = request.data.get('token')
        backup_code = request.data.get('backup_code')

        if not token and not backup_code:
            return Response(
                {'error': 'Authentication code or backup code required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # The signed challenge proves the password step was passed
        try:
            user_id = signing.loads(str(request.data.get('challenge') or ''),
                                    salt=TWO_FACTOR_SALT, max_age=TWO_FACTOR_MAX_AGE)
        except signing.BadSignature:
            return Response(
                {'error': 'Your sign-in session expired. Please log in again.', 'code': '2fa_expired'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response(
                {'error': 'User not found.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if locked := lockout_response(user):
            return locked

        try:
            security_settings = user.security_settings
        except SecuritySettings.DoesNotExist:
            return Response(
                {'error': '2FA not configured.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Verify token
        if backup_code:
            if not security_settings.verify_backup_code(backup_code):
                track_login_activity(user, request, status='failed', failure_reason='Invalid backup code')
                return Response(
                    {'error': 'Invalid backup code.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        else:
            if not security_settings.verify_totp(token):
                track_login_activity(user, request, status='failed', failure_reason='Invalid 2FA code')
                return Response(
                    {'error': 'Invalid authentication code. Please try again.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        # 2FA verified - complete login
        reactivate_if_needed(user)
        login(request, user, backend='django.contrib.auth.backends.ModelBackend')

        # Track successful login
        track_login_activity(user, request, status='success')

        session = create_user_session(user, request)
        return Response({
            'user': UserSerializer(user, context={'request': request}).data,
            'token': session.token_key
        }, status=status.HTTP_200_OK)


class GetMeView(generics.RetrieveAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class UpdateUserView(generics.UpdateAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = UserUpdateSerializer
    http_method_names = ['patch']

    def get_object(self):
        return self.request.user

    def update(self, request, *args, **kwargs):
        partial = True
        instance = self.get_object()
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f'[UpdateUserView] Request data keys: {list(request.data.keys())}')
        logger.info(f'[UpdateUserView] Request FILES keys: {list(request.FILES.keys())}')
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        instance.refresh_from_db()
        logger.info(f'[UpdateUserView] After save, instance.profile_photo: {instance.profile_photo}')

        # Sync profile_photo to Profile.avatar if profile_photo was updated
        if 'profile_photo' in request.data and instance.profile_photo:
            try:
                profile = instance.profile
                profile.avatar = instance.profile_photo
                profile.save(update_fields=['avatar'])
                logger.info(f'[UpdateUserView] Synced profile_photo to profile.avatar: {profile.avatar}')
            except Profile.DoesNotExist:
                pass

        return Response(serializer.data)


class UserDetailView(generics.RetrieveAPIView):
    """
    Retrieve a user's profile by username.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = UserSerializer
    lookup_field = 'username'
    queryset = User.objects.all()

    def get_object(self):
        user = super().get_object()
        profile = getattr(user, 'profile', None)
        if profile:
            can_view, reason = can_view_profile(self.request.user, profile)
            if not can_view:
                from rest_framework.exceptions import NotFound, PermissionDenied
                if reason in ('profile_private', 'blocked', 'not_connected'):
                    raise NotFound(detail='Profile not found')
                raise PermissionDenied(detail='Authentication required to view this profile')
        return user


class StatsView(APIView):
    permission_classes = (permissions.IsAdminUser,)

    def get(self, request):
        from apps.projects.models import Project
        from apps.connections.models import Connection
        from apps.chat.models import Message
        from django.contrib.auth import get_user_model
        User = get_user_model()

        stats = {
            'users': User.objects.count(),
            'projects': Project.objects.count(),
            'connections': Connection.objects.filter(status='connected').count(),
            'messages': Message.objects.count(),
        }
        return Response(stats)


class GoogleLoginView(APIView):
    # Public endpoint: skip token/session auth so a stale saved token can't cause "Invalid token."
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        credential = request.data.get('credential')
        if not credential:
            return Response({
                'error': 'No credential provided'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            # Verify the Google ID token
            import google.auth.transport.requests
            from google.oauth2 import id_token
            import logging

            logger = logging.getLogger(__name__)

            expected_client_id = (settings.GOOGLE_CLIENT_ID or '').strip()
            if not expected_client_id:
                logger.error('GOOGLE_CLIENT_ID is not set on the server (check Server/.env)')
                return Response({
                    'error': 'Google login is not configured',
                    'detail': 'GOOGLE_CLIENT_ID is empty on the server. Add GOOGLE_CLIENT_ID=<your client id> to Server/.env and restart Django.'
                }, status=status.HTTP_400_BAD_REQUEST)

            # In production, you should ALWAYS verify the token
            idinfo = id_token.verify_oauth2_token(
                credential,
                google.auth.transport.requests.Request(),
                expected_client_id,
                clock_skew_in_seconds=10
            )

            # Get or create user based on Google ID
            email = idinfo.get('email')
            if not email:
                return Response({
                    'error': 'No email provided by Google'
                }, status=status.HTTP_400_BAD_REQUEST)
            if idinfo.get('email_verified') is not True:
                return Response({
                    'error': 'Google must confirm ownership of this email address.',
                    'code': 'google_email_unverified',
                }, status=status.HTTP_403_FORBIDDEN)

            # Try to get existing user by email
            matching_users = User.objects.filter(email__iexact=email)
            if matching_users.count() > 1:
                return Response({
                    'error': 'This email is associated with multiple accounts. Contact support before signing in.',
                    'code': 'ambiguous_account_email',
                }, status=status.HTTP_409_CONFLICT)
            user = matching_users.first()
            if user and not user.email_verified:
                return Response({
                    'error': 'Verify this email through DevConnect before signing in with Google.',
                    'code': 'email_not_verified',
                }, status=status.HTTP_403_FORBIDDEN)

            if not user:
                # Create new user from Google info
                username = email.split('@')[0]
                # Ensure username is unique
                base_username = username
                counter = 1
                while User.objects.filter(username=username).exists():
                    username = f"{base_username}{counter}"
                    counter += 1

                # NOTE: first_name/last_name are read-only properties on this User model
                # (derived from full_name), so we must set full_name instead.
                full_name = (idinfo.get('name') or
                             f"{idinfo.get('given_name', '')} {idinfo.get('family_name', '')}".strip())
                user = User.objects.create_user(
                    username=username,
                    email=email,
                    full_name=full_name,
                    email_verified=True,
                    needs_password_setup=True,  # User needs to set up password after social login
                    has_usable_password=False,   # No usable password yet
                )
                user.set_unusable_password()
                user.save()
                Notification.objects.get_or_create(
                    recipient=user,
                    verb='system',
                    description='Welcome to DevConnect! Complete your profile and start connecting with developers.',
                )
                emails.send_welcome_email(user)
            else:
                # Existing user - check if they need password setup
                # (e.g., they signed up with Google but never set a password)
                if user.needs_password_setup and not user.has_usable_password:
                    pass  # Keep the flags as-is

            # Google proves the first factor only: still ask for the 2FA code
            if check_2fa_required(user):
                return Response({
                    'require_2fa': True,
                    'challenge': signing.dumps(user.pk, salt=TWO_FACTOR_SALT),
                    'message': 'Two-factor authentication required'
                }, status=status.HTTP_200_OK)

            reactivate_if_needed(user)

            # Log the user in
            login(request, user, backend='django.contrib.auth.backends.ModelBackend')
            track_login_activity(user, request, status='success')
            session = create_user_session(user, request)

            return Response({
                'user': UserSerializer(user, context={'request': request}).data,
                'token': session.token_key
            }, status=status.HTTP_200_OK)

        except ValueError as e:
            # Invalid token - log the actual error for debugging
            import logging
            logger = logging.getLogger(__name__)
            error_msg = str(e)
            logger.error(f'Google ID token verification failed: {error_msg}')

            # Provide more helpful error messages based on the error
            if 'Wrong number of segments' in error_msg:
                detail = 'Invalid token format. Please try signing in again.'
            elif 'Token expired' in error_msg or 'expired' in error_msg.lower():
                detail = 'Google token has expired. Please sign in again.'
            elif 'audience' in error_msg.lower() or 'client_id' in error_msg.lower():
                # Show which two IDs differ (client IDs are public values, safe to show)
                try:
                    token_aud = jwt.decode(credential, options={'verify_signature': False}).get('aud')
                except Exception:
                    token_aud = 'unknown'
                logger.error(f'Google client ID mismatch. token aud={token_aud} server GOOGLE_CLIENT_ID={settings.GOOGLE_CLIENT_ID}')
                detail = (
                    'Google OAuth client ID mismatch. '
                    f'Frontend (VITE_GOOGLE_CLIENT_ID) sent: {token_aud} | '
                    f'Backend (GOOGLE_CLIENT_ID) expects: {settings.GOOGLE_CLIENT_ID}. '
                    'Make both the same, then restart Django and Vite.'
                )
            elif 'issuer' in error_msg.lower():
                detail = 'Invalid token issuer. Please try signing in again.'
            else:
                detail = f'Invalid Google token: {error_msg}'

            return Response({
                'error': 'Invalid token',
                'detail': detail
            }, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            import logging
            logger = logging.getLogger(__name__)
            logger.exception(f'Google login failed with unexpected error: {str(e)}')
            return Response({
                'error': 'Authentication failed'
            }, status=status.HTTP_400_BAD_REQUEST)


class PasswordResetRequestView(APIView):
    # Public endpoint: skip token/session auth so a stale saved token can't cause "Invalid token."
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)
    serializer_class = PasswordResetRequestSerializer

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']

        # Always answer the same way so nobody can use this form to find out which emails have accounts.
        user = User.objects.filter(email__iexact=email).first()
        if user:
            emails.send_password_reset_email(user)

        return Response({
            'message': 'If an account exists with this email, you will receive password reset instructions.'
        }, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    # Public endpoint: skip token/session auth so a stale saved token can't cause "Invalid token."
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)
    serializer_class = PasswordResetConfirmSerializer

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data['token']
        password = serializer.validated_data['password']

        # The token should be in the format: uidb64_token
        # But since we're getting it from the frontend as a single token param,
        # we need to parse it appropriately
        # Actually, let's expect the frontend to send uid and token separately
        # Or we can expect a single token that we need to parse

        # Let's assume the frontend sends: { token: "uidb64_token" }
        # We need to split it
        try:
            # This is a simplified approach - in reality, you'd send uid and token separately
            # Or use the standard password reset flow from Django
            import base64
            # For now, let's expect the frontend to handle the uid properly
            # and send it as a separate parameter

            # Actually, let's check what the frontend is sending
            # Based on the error, it's sending to /api/auth/password_reset/ with just email
            # And expecting to /api/auth/password_reset_confirm/ with token and password

            # Let's get uid from request data as well
            uid = request.data.get('uid')
            if not uid:
                return Response({
                    'error': 'UID is required for password reset confirmation.'
                }, status=status.HTTP_400_BAD_REQUEST)

            # Decode the uid
            user_id = urlsafe_base64_decode(uid).decode()
            user = User.objects.get(pk=user_id)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return Response({
                'error': 'Invalid reset link.'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Check if token is valid
        if not default_token_generator.check_token(user, token):
            return Response({
                'error': 'Invalid reset link.'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Set the new password
        user.set_password(password)
        # A Google account that resets its password now has a usable one
        user.has_usable_password = True
        user.needs_password_setup = False
        user.save()
        Token.objects.filter(user=user).delete()
        invalidate_user_sessions(user)
        emails.send_password_changed_email(user, get_client_ip(request))

        return Response({
            'message': 'Password has been reset successfully.'
        }, status=status.HTTP_200_OK)


class PasswordChangeView(APIView):
    """
    Change password for authenticated user.
    Requires current password, new password, and confirmation.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = PasswordChangeSerializer

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)

        current_password = serializer.validated_data['current_password']
        new_password = serializer.validated_data['new_password']

        # Verify current password
        if not request.user.check_password(current_password):
            return Response({
                'error': 'Current password is incorrect.'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Set the new password
        request.user.set_password(new_password)
        request.user.save()
        Token.objects.filter(user=request.user).delete()
        invalidate_user_sessions(request.user)
        emails.send_password_changed_email(request.user, get_client_ip(request))

        return Response({
            'message': 'Password changed successfully.'
        }, status=status.HTTP_200_OK)


class SocialAuthPasswordSetupView(APIView):
    """
    Set up password for users who signed up via social auth (Google, GitHub).
    This is for users who don't have a usable password yet.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = SocialAuthPasswordSetupSerializer

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)

        password = serializer.validated_data['password']

        # Check if user already has a usable password
        if request.user.has_usable_password:
            return Response({
                'error': 'Password is already set. Use change password instead.'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Set the new password
        request.user.set_password(password)
        request.user.has_usable_password = True
        request.user.needs_password_setup = False
        request.user.save(update_fields=['password', 'has_usable_password', 'needs_password_setup'])

        return Response({
            'message': 'Password set up successfully. You can now log in with email and password.'
        }, status=status.HTTP_200_OK)


class DeleteUserView(APIView):
    """
    Delete the authenticated user's account.
    This is a destructive action that cannot be undone.
    Requires password confirmation for security.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request):
        password = request.data.get('password')
        reason = request.data.get('reason', '')

        if not password:
            return Response({
                'error': 'Password is required to delete account.'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Verify password
        if not request.user.check_password(password):
            return Response({
                'error': 'Incorrect password.'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Log the deletion reason if provided (for analytics/audit)
        if reason:
            import logging
            logger = logging.getLogger(__name__)
            logger.info(f'Account deletion requested by user {request.user.username} (ID: {request.user.id}). Reason: {reason}')

        # Keep what the email needs: the user row is gone after delete()
        email_address = request.user.email
        display_name = request.user.get_full_name()

        # Delete the user (this will cascade delete related objects)
        request.user.delete()
        emails.send_account_deleted_email(email_address, display_name)
        return Response({
            'message': 'Account deleted successfully.'
        }, status=status.HTTP_200_OK)


class DeactivateUserView(APIView):
    """
    Deactivate the authenticated user's account.
    This is a reversible action - user can reactivate by logging in.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def patch(self, request):
        user = request.user
        if not user.has_usable_password:
            return Response({'error': 'Set up a password before deactivating your account.'},
                            status=status.HTTP_400_BAD_REQUEST)
        password = request.data.get('password')
        if not password or not user.check_password(password):
            return Response({'error': 'Incorrect password.' if password else 'Password is required.'},
                            status=status.HTTP_400_BAD_REQUEST)

        user.is_deactivated = True
        user.deactivated_at = timezone.now()
        user.is_active = False  # This will prevent login
        user.save()
        Token.objects.filter(user=user).delete()
        invalidate_user_sessions(user)
        emails.send_account_deactivated_email(user)
        return Response({
            'message': 'Account deactivated successfully. You can reactivate by logging in.'
        }, status=status.HTTP_200_OK)


class VerifyEmailView(APIView):
    """
    POST /api/auth/verify-email/   { "token": "..." }
    Confirms an email address from the link in the verification email.
    Public on purpose: people open the link from their inbox, often on another device.
    """
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        token = (request.data.get('token') or '').strip()
        if not token:
            return Response({'error': 'Verification token is required.', 'code': 'invalid'}, status=status.HTTP_400_BAD_REQUEST)

        user, error = emails.read_verification_token(token)
        if error == 'expired':
            return Response({'error': 'This verification link has expired. Request a new one from your settings.', 'code': 'expired'}, status=status.HTTP_400_BAD_REQUEST)
        if error:
            return Response({'error': 'This verification link is not valid.', 'code': 'invalid'}, status=status.HTTP_400_BAD_REQUEST)

        if user.pending_email:
            if User.objects.filter(email__iexact=user.pending_email).exclude(pk=user.pk).exists():
                return Response({
                    'error': 'This email address is already associated with another account.',
                    'code': 'email_in_use',
                }, status=status.HTTP_409_CONFLICT)
            user.email = user.pending_email
            user.pending_email = ''
        user.email_verified = True
        user.email_verification_token = ''
        user.save(update_fields=['email', 'pending_email', 'email_verified', 'email_verification_token'])
        return Response({'message': 'Email verified successfully.', 'email': user.email}, status=status.HTTP_200_OK)


class PublicResendVerificationEmailView(APIView):
    """Request a verification link without an authenticated session."""
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        email = request.data.get('email')
        if not isinstance(email, str) or not email.strip():
            return Response({'error': 'Email address is required.'}, status=status.HTTP_400_BAD_REQUEST)

        requested_email = email.strip()
        user = User.objects.filter(email__iexact=requested_email).first()
        if not user:
            user = User.objects.filter(pending_email__iexact=requested_email).first()
        if user and (not user.email_verified or user.pending_email) and not emails.seconds_until_resend(user):
            emails.send_verification_email(user)

        return Response({
            'message': 'If this address belongs to an unverified DevConnect account, a verification link will be sent.',
        }, status=status.HTTP_200_OK)


class ResendVerificationEmailView(APIView):
    """POST /api/auth/me/verify-email/resend/  Send a fresh verification link to the signed-in user."""
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        user = request.user
        if user.email_verified and not user.pending_email:
            return Response({'error': 'Your email is already verified.'}, status=status.HTTP_400_BAD_REQUEST)
        target_email = user.pending_email or user.email
        if not target_email:
            return Response({'error': 'Add an email address first.'}, status=status.HTTP_400_BAD_REQUEST)

        wait = emails.seconds_until_resend(user)
        if wait:
            return Response({'error': f'Please wait {wait} seconds before requesting another email.', 'retry_after': wait},
                            status=status.HTTP_429_TOO_MANY_REQUESTS)

        emails.send_verification_email(user)
        return Response({'message': f'Verification email sent to {target_email}.'}, status=status.HTTP_200_OK)


class ReactivateUserView(APIView):
    """
    Reactivate a deactivated user account.
    """
    # Public endpoint: skip token/session auth so a stale saved token can't cause "Invalid token."
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        # This would typically be called during login
        # For now, we'll just return a message
        return Response({
            'message': 'Account reactivation is handled during login.'
        }, status=status.HTTP_200_OK)


# ============================================
# Settings Views
# ============================================

class BaseSettingsView(APIView):
    """Base class for settings views with common functionality."""
    permission_classes = (permissions.IsAuthenticated,)

    def get_settings_object(self, model_class):
        """Get or create settings object for the current user."""
        obj, created = model_class.objects.get_or_create(user=self.request.user)
        return obj


class AccountSettingsView(generics.RetrieveUpdateAPIView):
    """
    GET/PATCH /api/auth/me/settings/account/
    User account settings (username, email, name, age, gender).
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = UserUpdateSerializer
    http_method_names = ['get', 'patch']

    def get_object(self):
        return self.request.user

    def get(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = UserSerializer(instance, context={'request': request})
        return Response(serializer.data)

    def update(self, request, *args, **kwargs):
        partial = True
        instance = self.get_object()
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f'[UpdateUserView] Request data keys: {list(request.data.keys())}')
        logger.info(f'[UpdateUserView] Request FILES keys: {list(request.FILES.keys())}')
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        instance.refresh_from_db()
        logger.info(f'[UpdateUserView] After save, instance.profile_photo: {instance.profile_photo}')

        # Sync profile_photo to Profile.avatar if profile_photo was updated
        if 'profile_photo' in request.data and instance.profile_photo:
            try:
                profile = instance.profile
                profile.avatar = instance.profile_photo
                profile.save(update_fields=['avatar'])
                logger.info(f'[UpdateUserView] Synced profile_photo to profile.avatar: {profile.avatar}')
            except Profile.DoesNotExist:
                pass

        return Response(serializer.data)


class ProfileSettingsView(generics.RetrieveUpdateAPIView):
    """
    GET/PATCH /api/auth/me/settings/profile/
    User profile settings (avatar, bio, headline, links, skills, experiences, education, projects, resume).
    """
    permission_classes = (permissions.IsAuthenticated,)
    http_method_names = ['get', 'patch']

    def get_object(self):
        from apps.profiles.models import Profile
        profile, created = Profile.objects.get_or_create(user=self.request.user)
        return profile

    def get_serializer_class(self):
        from apps.profiles.serializers import ProfileUpdateSerializer, ProfileFullSerializer
        if self.request.method == 'GET':
            return ProfileFullSerializer
        return ProfileUpdateSerializer

    def get(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, context={'request': request})
        return Response(serializer.data)

    def patch(self, request, *args, **kwargs):
        instance = self.get_object()

        # Handle FormData for file uploads
        is_form_data = isinstance(request.data, dict) and any(
            isinstance(v, (type(request.FILES),)) or hasattr(v, 'read') for v in request.data.values()
        ) or request.content_type and 'multipart/form-data' in request.content_type

        serializer = self.get_serializer(instance, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()

        # Return full profile data after update
        from apps.profiles.serializers import ProfileFullSerializer
        return Response(ProfileFullSerializer(instance, context={'request': request}).data)


class SecuritySettingsView(BaseSettingsView):
    """
    GET/PATCH /api/auth/me/settings/security/
    Security settings (2FA, login activity, sessions).
    """
    serializer_class = SecuritySettingsSerializer

    def get(self, request):
        settings_obj = self.get_settings_object(SecuritySettings)
        serializer = self.serializer_class(settings_obj, context={'request': request})
        return Response(serializer.data)

    def patch(self, request):
        settings_obj = self.get_settings_object(SecuritySettings)
        serializer = self.serializer_class(settings_obj, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class NotificationPreferencesView(BaseSettingsView):
    """
    GET/PATCH /api/auth/me/settings/notifications/
    Notification preferences (email, in-app, push).
    """
    serializer_class = NotificationPreferencesSerializer

    def get(self, request):
        settings_obj = self.get_settings_object(NotificationPreferences)
        serializer = self.serializer_class(settings_obj, context={'request': request})
        return Response(serializer.data)

    def patch(self, request):
        settings_obj = self.get_settings_object(NotificationPreferences)
        serializer = self.serializer_class(settings_obj, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AppearanceSettingsView(BaseSettingsView):
    """
    GET/PATCH /api/auth/me/settings/appearance/
    Appearance settings (theme, font, density, language, timezone).
    """
    serializer_class = AppearanceSettingsSerializer

    def get(self, request):
        settings_obj = self.get_settings_object(AppearanceSettings)
        serializer = self.serializer_class(settings_obj, context={'request': request})
        return Response(serializer.data)

    def patch(self, request):
        settings_obj = self.get_settings_object(AppearanceSettings)
        serializer = self.serializer_class(settings_obj, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class DeveloperPreferencesView(BaseSettingsView):
    """
    GET/PATCH /api/auth/me/settings/developer/
    Developer preferences (API keys, webhooks, CLI, AI features).
    """
    serializer_class = DeveloperPreferencesSerializer

    def get(self, request):
        settings_obj = self.get_settings_object(DeveloperPreferences)
        serializer = self.serializer_class(settings_obj, context={'request': request})
        return Response(serializer.data)

    def patch(self, request):
        settings_obj = self.get_settings_object(DeveloperPreferences)
        serializer = self.serializer_class(settings_obj, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class HelpSupportView(BaseSettingsView):
    """
    GET/PATCH /api/auth/me/settings/help-support/
    Help & support preferences (tickets, docs, feedback).
    """
    serializer_class = HelpSupportSerializer

    def get(self, request):
        settings_obj = self.get_settings_object(HelpSupport)
        serializer = self.serializer_class(settings_obj, context={'request': request})
        return Response(serializer.data)

    def patch(self, request):
        settings_obj = self.get_settings_object(HelpSupport)
        serializer = self.serializer_class(settings_obj, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AllSettingsView(APIView):
    """
    GET /api/auth/me/settings/
    Returns all settings categories at once.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        user = request.user

        # Get or create all settings objects
        security_settings, _ = SecuritySettings.objects.get_or_create(user=user)
        notification_settings, _ = NotificationPreferences.objects.get_or_create(user=user)
        appearance_settings, _ = AppearanceSettings.objects.get_or_create(user=user)
        developer_settings, _ = DeveloperPreferences.objects.get_or_create(user=user)
        help_settings, _ = HelpSupport.objects.get_or_create(user=user)

        # Get profile
        from apps.profiles.models import Profile
        profile, _ = Profile.objects.get_or_create(user=user)

        data = {
            'account': UserSerializer(user, context={'request': request}).data,
            'profile': None,
            'security': SecuritySettingsSerializer(security_settings, context={'request': request}).data,
            'notifications': NotificationPreferencesSerializer(notification_settings, context={'request': request}).data,
            'appearance': AppearanceSettingsSerializer(appearance_settings, context={'request': request}).data,
            'developer': DeveloperPreferencesSerializer(developer_settings, context={'request': request}).data,
            'help_support': HelpSupportSerializer(help_settings, context={'request': request}).data,
        }

        # Add full profile data with all nested sections
        from apps.profiles.serializers import ProfileFullSerializer
        data['profile'] = ProfileFullSerializer(profile, context={'request': request}).data

        return Response(data)


# ============================================
# Security Feature Views
# ============================================

class LoginActivityListView(generics.ListAPIView):
    """
    GET /api/auth/me/security/login-activity/
    List user's login activity with pagination.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = LoginActivitySerializer
    pagination_class = None  # Can add custom pagination if needed

    def get_queryset(self):
        return LoginActivity.objects.filter(user=self.request.user).order_by('-timestamp')


class UserSessionListView(generics.ListAPIView):
    """
    GET /api/auth/me/security/sessions/
    List user's active sessions with current session marked.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = UserSessionSerializer
    pagination_class = None

    def get_queryset(self):
        return UserSession.objects.filter(user=self.request.user, is_revoked=False).order_by('-last_activity')


class UserSessionRevokeView(APIView):
    """
    DELETE /api/auth/me/security/sessions/<session_id>/
    Revoke a specific session.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request, session_id):
        try:
            session = UserSession.objects.get(
                id=session_id,
                user=request.user,
                is_revoked=False
            )
        except UserSession.DoesNotExist:
            return Response({'error': 'Session not found'}, status=status.HTTP_404_NOT_FOUND)

        # Don't allow revoking current session through this endpoint
        if session.pk == getattr(request.auth, 'pk', None):
            return Response({'error': 'Cannot revoke current session. Use revoke-all-others instead.'}, status=status.HTTP_400_BAD_REQUEST)

        revoke_user_session(session)
        return Response({'message': 'Session revoked successfully'}, status=status.HTTP_200_OK)


class UserSessionRevokeAllView(APIView):
    """
    DELETE /api/auth/me/security/sessions/revoke-all/
    Revoke all other sessions except current.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request):
        count = invalidate_user_sessions(request.user, except_session_id=getattr(request.auth, 'pk', None))
        return Response({
            'message': f'Revoked {count} other session(s)',
            'revoked_count': count
        }, status=status.HTTP_200_OK)


class TwoFactorSetupView(APIView):
    """
    POST /api/auth/me/security/2fa/setup/
    Generate TOTP secret and QR code for 2FA enrollment.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        security_settings, _ = SecuritySettings.objects.get_or_create(user=request.user)

        if security_settings.two_factor_enabled:
            return Response({
                'error': 'Two-factor authentication is already enabled. Disable it first to set up again.'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Generate new secret
        secret = security_settings.generate_totp_secret()
        security_settings.set_totp_secret(secret)
        security_settings.two_factor_method = 'totp'
        security_settings.save(update_fields=['two_factor_secret', 'two_factor_method'])

        # Generate QR code
        qr_code = security_settings.generate_qr_code()

        # Generate backup codes
        backup_codes = security_settings.generate_backup_codes()

        serializer = TwoFactorSetupSerializer({
            'secret': secret,
            'qr_code': qr_code,
            'backup_codes': backup_codes
        })

        return Response(serializer.data, status=status.HTTP_200_OK)


class TwoFactorVerifyView(APIView):
    """
    POST /api/auth/me/security/2fa/verify/
    Verify TOTP code and enable 2FA.
    Also used during login for 2FA verification.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        serializer = TwoFactorVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data.get('token')
        backup_code = serializer.validated_data.get('backup_code')

        # Check if this is during login flow
        is_login_flow = '2fa_user_id' in request.session
        user = request.user

        if is_login_flow:
            user_id = request.session.get('2fa_user_id')
            try:
                user = User.objects.get(id=user_id)
            except User.DoesNotExist:
                return Response({'error': 'Invalid session'}, status=status.HTTP_400_BAD_REQUEST)

        # Verify token
        verified = False
        if backup_code:
            verified = verify_2fa_token(user, token=None, backup_code=backup_code)
        elif token:
            verified = verify_2fa_token(user, token=token)

        if not verified:
            # Track failed 2FA attempt
            if is_login_flow:
                track_login_activity(user, request, status='failed', failure_reason='Invalid 2FA code')
            return Response({'error': 'Invalid verification code'}, status=status.HTTP_400_BAD_REQUEST)

        # Enable 2FA if not already enabled
        security_settings, _ = SecuritySettings.objects.get_or_create(user=user)
        if not security_settings.two_factor_enabled:
            security_settings.two_factor_enabled = True
            security_settings.save(update_fields=['two_factor_enabled'])

        # If login flow, complete login
        if is_login_flow:
            del request.session['2fa_user_id']
            login(request, user, backend='django.contrib.auth.backends.ModelBackend')
            track_login_activity(user, request, status='success')
            session = create_user_session(user, request)
            return Response({
                'user': UserSerializer(user, context={'request': request}).data,
                'token': session.token_key,
                'message': 'Two-factor authentication verified successfully'
            }, status=status.HTTP_200_OK)

        return Response({'message': 'Two-factor authentication enabled successfully'}, status=status.HTTP_200_OK)


class TwoFactorDisableView(APIView):
    """
    POST /api/auth/me/security/2fa/disable/
    Disable 2FA after verification.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        serializer = TwoFactorDisableSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data.get('token')
        backup_code = serializer.validated_data.get('backup_code')
        password = serializer.validated_data['password']

        # Verify current password
        if not request.user.check_password(password):
            return Response({'error': 'Current password is incorrect'}, status=status.HTTP_400_BAD_REQUEST)

        # Verify 2FA
        verified = False
        if backup_code:
            verified = verify_2fa_token(request.user, token=None, backup_code=backup_code)
        elif token:
            verified = verify_2fa_token(request.user, token=token)

        if not verified:
            return Response({'error': 'Invalid verification code'}, status=status.HTTP_400_BAD_REQUEST)

        # Disable 2FA
        security_settings, _ = SecuritySettings.objects.get_or_create(user=request.user)
        security_settings.two_factor_enabled = False
        security_settings.two_factor_secret = ''
        security_settings.backup_codes = []
        security_settings.save(update_fields=['two_factor_enabled', 'two_factor_secret', 'backup_codes'])

        return Response({'message': 'Two-factor authentication disabled successfully'}, status=status.HTTP_200_OK)


class ConnectedApplicationListView(generics.ListAPIView):
    """
    GET /api/auth/me/security/applications/
    List user's connected applications.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConnectedApplicationSerializer
    pagination_class = None

    def get_queryset(self):
        return ConnectedApplication.objects.filter(user=self.request.user, is_revoked=False).order_by('-created_at')


class ConnectedApplicationRevokeView(APIView):
    """
    DELETE /api/auth/me/security/applications/<app_id>/
    Revoke a connected application.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request, app_id):
        try:
            app = ConnectedApplication.objects.get(
                id=app_id,
                user=request.user,
                is_revoked=False
            )
        except ConnectedApplication.DoesNotExist:
            return Response({'error': 'Application not found'}, status=status.HTTP_404_NOT_FOUND)

        serializer = ConnectedApplicationRevokeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        app.revoke()
        return Response({'message': 'Application access revoked successfully'}, status=status.HTTP_200_OK)


# ============================================
# Security Feature Views
# ============================================

class LoginActivityPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class LoginActivityListView(generics.ListAPIView):
    """
    GET /api/auth/me/security/login-activity/
    List user's login activity with pagination.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = LoginActivitySerializer
    pagination_class = LoginActivityPagination

    def get_queryset(self):
        return LoginActivity.objects.filter(user=self.request.user).order_by('-timestamp')


class UserSessionListView(generics.ListAPIView):
    """
    GET /api/auth/me/security/sessions/
    List user's active sessions with current session marked.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = UserSessionSerializer
    pagination_class = None

    def get_queryset(self):
        return UserSession.objects.filter(
            user=self.request.user,
            is_revoked=False
        ).order_by('-last_activity')


class UserSessionRevokeView(APIView):
    """
    DELETE /api/auth/me/security/sessions/<session_id>/
    Revoke a specific session.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request, session_id):
        try:
            session = UserSession.objects.get(
                user=request.user,
                id=session_id,
                is_revoked=False
            )
        except UserSession.DoesNotExist:
            return Response(
                {'error': 'Session not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Don't allow revoking current session through this endpoint
        if session.pk == getattr(request.auth, 'pk', None):
            return Response(
                {'error': 'Cannot revoke current session. Use "Logout from all devices" instead.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        revoke_user_session(session)
        return Response({'message': 'Session revoked successfully'}, status=status.HTTP_200_OK)


class UserSessionRevokeAllView(APIView):
    """
    DELETE /api/auth/me/security/sessions/revoke-all/
    Revoke all sessions except current.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request):
        count = invalidate_user_sessions(request.user, except_session_id=getattr(request.auth, 'pk', None))
        return Response({
            'message': f'Revoked {count} session(s) successfully',
            'revoked_count': count
        }, status=status.HTTP_200_OK)


class LogoutAllDevicesView(APIView):
    """
    POST /api/auth/me/security/logout-all/
    Logout from all devices (revoke all sessions including current).
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        # Revoke all sessions
        count = invalidate_user_sessions(request.user)
        Token.objects.filter(user=request.user).delete()
        # Logout from request
        logout(request)
        return Response({
            'message': 'Logged out from all devices successfully',
            'revoked_sessions': count
        }, status=status.HTTP_200_OK)


class TwoFactorSetupView(APIView):
    """
    POST /api/auth/me/security/2fa/setup/
    Initialize 2FA setup - generates secret and QR code.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        user = request.user
        security_settings, _ = SecuritySettings.objects.get_or_create(user=user)

        if security_settings.two_factor_enabled:
            return Response(
                {'error': '2FA is already enabled. Disable it first to reconfigure.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Generate new secret
        secret = security_settings.generate_totp_secret()
        security_settings.set_totp_secret(secret)
        security_settings.two_factor_method = 'totp'
        security_settings.save(update_fields=['two_factor_secret', 'two_factor_method'])

        # Generate QR code
        qr_code = security_settings.generate_qr_code()

        # Generate backup codes
        backup_codes = security_settings.generate_backup_codes()

        return Response({
            'secret': secret,
            'qr_code': qr_code,
            'backup_codes': backup_codes,
        }, status=status.HTTP_200_OK)


class TwoFactorVerifyView(APIView):
    """
    POST /api/auth/me/security/2fa/verify/
    Verify 2FA token and enable 2FA.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        serializer = TwoFactorVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user
        security_settings, _ = SecuritySettings.objects.get_or_create(user=user)

        if security_settings.two_factor_enabled:
            return Response(
                {'error': '2FA is already enabled.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        token = serializer.validated_data.get('token')
        backup_code = serializer.validated_data.get('backup_code')

        # Verify token
        if backup_code:
            if not security_settings.verify_backup_code(backup_code):
                return Response(
                    {'error': 'Invalid backup code.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        else:
            if not security_settings.verify_totp(token):
                return Response(
                    {'error': 'Invalid authentication code. Please try again.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        # Enable 2FA
        security_settings.two_factor_enabled = True
        security_settings.save(update_fields=['two_factor_enabled'])

        return Response({
            'message': 'Two-factor authentication enabled successfully',
            'two_factor_enabled': True,
        }, status=status.HTTP_200_OK)


class TwoFactorDisableView(APIView):
    """
    POST /api/auth/me/security/2fa/disable/
    Disable 2FA after verification.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        serializer = TwoFactorDisableSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user
        security_settings, _ = SecuritySettings.objects.get_or_create(user=user)

        if not security_settings.two_factor_enabled:
            return Response(
                {'error': '2FA is not enabled.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Verify current password
        password = serializer.validated_data['password']
        if not user.check_password(password):
            return Response(
                {'error': 'Incorrect password.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Verify 2FA token or backup code
        token = serializer.validated_data.get('token')
        backup_code = serializer.validated_data.get('backup_code')

        if backup_code:
            if not security_settings.verify_backup_code(backup_code):
                return Response(
                    {'error': 'Invalid backup code.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        elif token:
            if not security_settings.verify_totp(token):
                return Response(
                    {'error': 'Invalid authentication code.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        else:
            return Response(
                {'error': 'Authentication code or backup code required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Disable 2FA
        security_settings.two_factor_enabled = False
        security_settings.two_factor_secret = ''
        security_settings.backup_codes = []
        security_settings.save(update_fields=['two_factor_enabled', 'two_factor_secret', 'backup_codes'])

        return Response({
            'message': 'Two-factor authentication disabled successfully',
            'two_factor_enabled': False,
        }, status=status.HTTP_200_OK)


class TwoFactorStatusView(APIView):
    """
    GET /api/auth/me/security/2fa/status/
    Get 2FA status.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        try:
            security_settings = request.user.security_settings
        except SecuritySettings.DoesNotExist:
            security_settings = SecuritySettings.objects.create(user=request.user)

        return Response({
            'enabled': security_settings.two_factor_enabled,
            'method': security_settings.two_factor_method,
            'backup_codes_remaining': len(security_settings.backup_codes) if security_settings.backup_codes else 0,
        })


class ConnectedApplicationListView(generics.ListAPIView):
    """
    GET /api/auth/me/security/applications/
    List connected applications.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ConnectedApplicationSerializer
    pagination_class = None

    def get_queryset(self):
        return ConnectedApplication.objects.filter(
            user=self.request.user,
            is_revoked=False
        ).order_by('-created_at')


class ConnectedApplicationRevokeView(APIView):
    """
    DELETE /api/auth/me/security/applications/<app_id>/
    Revoke a connected application.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request, app_id):
        try:
            app = ConnectedApplication.objects.get(
                user=request.user,
                id=app_id,
                is_revoked=False
            )
        except ConnectedApplication.DoesNotExist:
            return Response(
                {'error': 'Application not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        app.revoke()
        return Response({'message': 'Application access revoked successfully'}, status=status.HTTP_200_OK)