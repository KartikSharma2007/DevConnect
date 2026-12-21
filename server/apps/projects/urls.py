from django.urls import path
from . import views

urlpatterns = [
    # Project endpoints
    path('', views.ProjectListView.as_view(), name='project-list'),
    path('<int:id>/', views.ProjectDetailView.as_view(), name='project-detail'),
    path('create/', views.ProjectCreateView.as_view(), name='project-create'),
    path('<int:id>/update/', views.ProjectUpdateView.as_view(), name='project-update'),
    path('<int:id>/delete/', views.ProjectDeleteView.as_view(), name='project-delete'),

    # Project member endpoints
    path('<int:project_id>/members/', views.ProjectMemberListView.as_view(), name='project-member-list'),
    path('<int:project_id>/members/add/', views.ProjectMemberCreateView.as_view(), name='project-member-add'),

    # Project invitation endpoints
    path('<int:project_id>/invitations/', views.ProjectInvitationListView.as_view(), name='project-invitation-list'),
    path('<int:project_id>/invitations/send/', views.ProjectInvitationCreateView.as_view(), name='project-invitation-send'),
    path('invitations/<int:id>/respond/', views.ProjectInvitationUpdateView.as_view(), name='project-invitation-respond'),

    # Project join request endpoints
    path('<int:project_id>/join-requests/', views.ProjectJoinRequestListView.as_view(), name='project-join-request-list'),
    path('<int:project_id>/join-requests/create/', views.ProjectJoinRequestCreateView.as_view(), name='project-join-request-create'),
    path('join-requests/<int:id>/respond/', views.ProjectJoinRequestUpdateView.as_view(), name='project-join-request-respond'),

    # Task endpoints
    path('<int:project_id>/tasks/', views.TaskListView.as_view(), name='task-list'),
    path('<int:project_id>/tasks/<int:id>/', views.TaskDetailView.as_view(), name='task-detail'),
]