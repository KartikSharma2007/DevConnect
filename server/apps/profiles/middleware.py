"""
Middleware to update user's online status on each authenticated request.
"""
from .online_status import set_user_online


class OnlineStatusMiddleware:
    """
    Updates the user's online status in cache on each authenticated request.
    This provides a simple "last seen" based online status.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Update online status for authenticated users
        if request.user.is_authenticated:
            set_user_online(request.user.id)

        response = self.get_response(request)
        return response