"""
Online status utilities using Redis cache.
"""
from django.core.cache import cache
from django.conf import settings

# Cache key prefix for online status
ONLINE_STATUS_PREFIX = 'user_online_'
# Time in seconds to consider a user online after last activity
ONLINE_TIMEOUT = getattr(settings, 'USER_ONLINE_TIMEOUT', 300)  # 5 minutes default


def get_online_cache_key(user_id):
    """Get the cache key for a user's online status."""
    return f'{ONLINE_STATUS_PREFIX}{user_id}'


def set_user_online(user_id):
    """Mark a user as online in cache."""
    cache.set(get_online_cache_key(user_id), True, ONLINE_TIMEOUT)


def set_user_offline(user_id):
    """Mark a user as offline in cache."""
    cache.delete(get_online_cache_key(user_id))


def is_user_online(user_id):
    """Check if a user is currently online."""
    return cache.get(get_online_cache_key(user_id), False)


def get_online_users(user_ids):
    """
    Check online status for multiple users at once.
    Returns a dict mapping user_id -> is_online (bool).
    """
    if not user_ids:
        return {}

    keys = [get_online_cache_key(uid) for uid in user_ids]
    results = cache.get_many(keys)

    return {
        user_id: bool(results.get(get_online_cache_key(user_id), False))
        for user_id in user_ids
    }