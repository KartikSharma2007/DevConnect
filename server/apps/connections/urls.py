from django.urls import path
from . import views

urlpatterns = [
    # Connection endpoints
    path('', views.ConnectionListView.as_view(), name='connection-list'),
    path('<int:id>/', views.ConnectionDetailView.as_view(), name='connection-detail'),
    path('send/', views.ConnectionCreateView.as_view(), name='connection-send'),
    path('pending/', views.PendingConnectionListView.as_view(), name='connection-pending'),
    path('<int:id>/accept/', views.AcceptConnectionView.as_view(), name='connection-accept'),
    path('<int:id>/reject/', views.RejectConnectionView.as_view(), name='connection-reject'),
    path('<int:id>/delete/', views.DeleteConnectionView.as_view(), name='connection-delete'),
    path('<int:id>/respond/', views.ConnectionRespondView.as_view(), name='connection-respond'),
    path('users/<int:user_id>/connections/count/', views.ConnectionCountView.as_view(), name='connection-count'),
    path('me/connections/count/', views.MyConnectionCountView.as_view(), name='my-connection-count'),

    # Follow endpoints
    path('users/<int:user_id>/follows/', views.FollowListView.as_view(), name='follow-list'),
    path('users/<int:user_id>/follow/', views.FollowView.as_view(), name='follow-user'),
]