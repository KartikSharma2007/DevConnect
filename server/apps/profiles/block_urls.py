from django.urls import path
from .views import (
    BlockedUserListView,
    BlockRelationView,
    check_blocked_status,
)

urlpatterns = [
    path('', BlockedUserListView.as_view(), name='block-list'),
    path('<int:user_id>/', BlockRelationView.as_view(), name='block-relation'),
    path('check/<int:user_id>/', check_blocked_status, name='block-check'),
]
