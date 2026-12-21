from urllib.parse import parse_qs

from channels.auth import AuthMiddlewareStack
from channels.db import database_sync_to_async
from django.contrib.auth.models import AnonymousUser
from apps.accounts.models import UserSession


@database_sync_to_async
def _session_from_token(key):
    return UserSession.objects.select_related('user').filter(
        token_key=key,
        is_revoked=False,
        user__is_active=True,
        user__email_verified=True,
    ).first()


@database_sync_to_async
def _session_for_django_session(user_id, session_key):
    return UserSession.objects.filter(
        user_id=user_id,
        session_key=session_key,
        is_revoked=False,
        user__is_active=True,
        user__email_verified=True,
    ).values_list('id', flat=True).first()


@database_sync_to_async
def session_is_active(session_id):
    return UserSession.objects.filter(
        pk=session_id,
        is_revoked=False,
        user__is_active=True,
        user__email_verified=True,
    ).exists()


class TokenAuthMiddleware:
    """
    Authenticate WebSocket connections with the same DRF token the REST API uses.

    Browsers cannot set an Authorization header on a WebSocket, so the client
    connects with  ws://host/ws/chat/?token=<token>.  Falls back to whatever the
    session-based AuthMiddlewareStack already put in the scope.
    """

    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        query = parse_qs(scope.get('query_string', b'').decode())
        token = (query.get('token') or [None])[0]
        if token:
            session = await _session_from_token(token.strip())
            scope['user'] = session.user if session else AnonymousUser()
            if session:
                scope['auth_session_id'] = session.pk
        else:
            user = scope.get('user')
            django_session = scope.get('session')
            session_key = getattr(django_session, 'session_key', None)
            if user and user.is_authenticated and session_key:
                session_id = await _session_for_django_session(user.pk, session_key)
                if session_id:
                    scope['auth_session_id'] = session_id
                else:
                    scope['user'] = AnonymousUser()
        return await self.inner(scope, receive, send)


def TokenAuthMiddlewareStack(inner):
    return AuthMiddlewareStack(TokenAuthMiddleware(inner))