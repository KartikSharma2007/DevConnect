from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from apps.accounts.views import ContactMessageView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/contact/', ContactMessageView.as_view(), name='contact-message'),
    path('accounts/', include('allauth.urls')),
    path('api/auth/', include('apps.accounts.urls')),
    path('api/users/', include('apps.profiles.urls')),
    path('api/developers/', include('apps.profiles.urls')),  # For developer search endpoint
    path('api/connections/', include('apps.connections.urls')),
    path('api/chat/', include('apps.chat.urls')),
    path('api/projects/', include('apps.projects.urls')),
    path('api/notifications/', include('apps.notifications.urls')),
    path('api/posts/', include('apps.posts.urls')),
    path('api/reports/', include('apps.reports.urls')),
    path('api/blocks/', include('apps.profiles.block_urls')),
    path('api/search/', include('apps.search.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
