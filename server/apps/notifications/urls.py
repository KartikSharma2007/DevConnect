from django.urls import path
from . import views

urlpatterns = [
    # Notification endpoints
    path('', views.NotificationListView.as_view(), name='notification-list'),
    path('<int:id>/', views.NotificationDetailView.as_view(), name='notification-detail'),
    path('<int:id>/update/', views.NotificationUpdateView.as_view(), name='notification-update'),
    path('<int:id>/delete/', views.NotificationDeleteView.as_view(), name='notification-delete'),
    path('unread-count/', views.NotificationUnreadCountView.as_view(), name='notification-unread-count'),
    path('mark-all-as-read/', views.NotificationMarkAllAsReadView.as_view(), name='notification-mark-all-as-read'),
]