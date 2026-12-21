import os

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

import django
django.setup()

from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from apps.chat.middleware import TokenAuthMiddlewareStack
import apps.chat.routing as chat_routing
import apps.notifications.routing as notifications_routing

django_asgi_app = get_asgi_application()

application = ProtocolTypeRouter({
    "http": django_asgi_app,
    "websocket": TokenAuthMiddlewareStack(
        URLRouter(
            chat_routing.websocket_urlpatterns + notifications_routing.websocket_urlpatterns
        )
    ),
})