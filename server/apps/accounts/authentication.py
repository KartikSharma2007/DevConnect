from datetime import timedelta

from django.utils import timezone
from rest_framework.authentication import (
    BaseAuthentication,
    SessionAuthentication,
    get_authorization_header,
)
from rest_framework.exceptions import AuthenticationFailed

from .models import UserSession


def _touch_session(session):
    now = timezone.now()
    if session.last_activity < now - timedelta(minutes=1):
        UserSession.objects.filter(pk=session.pk, is_revoked=False).update(last_activity=now)
        session.last_activity = now


class SessionTokenAuthentication(BaseAuthentication):
    keyword = 'Token'

    def authenticate(self, request):
        parts = get_authorization_header(request).split()
        if not parts or parts[0].lower() != self.keyword.lower().encode():
            return None
        if len(parts) != 2:
            raise AuthenticationFailed('Invalid token header.')
        try:
            token_key = parts[1].decode('ascii')
        except UnicodeDecodeError as exc:
            raise AuthenticationFailed('Invalid token header.') from exc

        try:
            session = UserSession.objects.select_related('user').get(
                token_key=token_key,
                is_revoked=False,
            )
        except UserSession.DoesNotExist as exc:
            raise AuthenticationFailed('Invalid or revoked token.') from exc

        if not session.user.is_active or not session.user.email_verified:
            raise AuthenticationFailed('This account is not permitted to sign in.')

        _touch_session(session)
        return session.user, session

    def authenticate_header(self, request):
        return self.keyword


class RevocableSessionAuthentication(SessionAuthentication):
    def authenticate(self, request):
        result = super().authenticate(request)
        if result is None:
            return None

        user, _ = result
        session_key = request.session.session_key
        try:
            session = UserSession.objects.get(
                user=user,
                session_key=session_key,
                is_revoked=False,
            )
        except UserSession.DoesNotExist as exc:
            raise AuthenticationFailed('This session has been revoked.') from exc

        _touch_session(session)
        return user, session
