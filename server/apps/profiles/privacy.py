from django.db.models import Q
from apps.connections.models import Connection
from .blocking import are_users_blocked


def are_users_connected(user_a, user_b):
    if not getattr(user_a, 'is_authenticated', False) or not getattr(user_b, 'is_authenticated', False):
        return False
    return Connection.objects.filter(
        Q(sender=user_a, receiver=user_b) | Q(sender=user_b, receiver=user_a),
        status='connected',
    ).exists()


def share_mutual_connection(user_a, user_b):
    if not getattr(user_a, 'is_authenticated', False) or not getattr(user_b, 'is_authenticated', False):
        return False

    user_a_connections = Connection.objects.filter(
        Q(sender=user_a) | Q(receiver=user_a),
        status='connected',
    ).values_list('sender_id', 'receiver_id')
    mutual_ids = set()
    for sender_id, receiver_id in user_a_connections:
        mutual_ids.add(receiver_id if sender_id == user_a.pk else sender_id)
    mutual_ids.discard(user_a.pk)
    mutual_ids.discard(user_b.pk)
    if not mutual_ids:
        return False

    return Connection.objects.filter(
        Q(sender=user_b, receiver_id__in=mutual_ids) |
        Q(receiver=user_b, sender_id__in=mutual_ids),
        status='connected',
    ).exists()


def can_view_profile(viewer, profile):
    """Check whether a viewer can access a profile's full details."""
    if viewer and viewer.is_authenticated and viewer.pk == profile.user_id:
        return True, 'owner'

    if viewer and viewer.is_authenticated and are_users_blocked(viewer, profile.user):
        return False, 'blocked'

    if profile.profile_visibility == 'private':
        return False, 'profile_private'

    if profile.profile_visibility == 'connections_only':
        if not are_users_connected(viewer, profile.user):
            if not getattr(viewer, 'is_authenticated', False):
                return False, 'authentication_required'
            return False, 'not_connected'

    return True, 'allowed'
