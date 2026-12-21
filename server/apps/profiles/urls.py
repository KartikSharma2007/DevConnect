from django.urls import path
from . import views
from apps.connections.views import MyConnectionCountView

urlpatterns = [
    # Profile endpoints
    path('', views.ProfileListView.as_view(), name='profile-list'),
    path('<int:user_id>/profile/', views.ProfileDetailView.as_view(), name='profile-detail'),
    path('me/profile/', views.ProfileUpdateView.as_view(), name='profile-update'),

    # Skill and interest lists
    path('skills/', views.SkillListView.as_view(), name='skill-list'),
    path('interests/', views.InterestListView.as_view(), name='interest-list'),

    # User skill management
    path('me/profile/skills/', views.UserSkillManageView.as_view(), name='user-skill-manage'),
    path('me/profile/skills/<int:skill_id>/', views.UserSkillManageView.as_view(), name='user-skill-remove'),

    # User interest management
    path('me/profile/interests/', views.UserInterestManageView.as_view(), name='user-interest-manage'),
    path('me/profile/interests/<int:interest_id>/', views.UserInterestManageView.as_view(), name='user-interest-remove'),

    # Profile sections (LinkedIn-style): experience, education, projects, certifications
    path('me/profile/experiences/', views.ExperienceListCreateView.as_view(), name='experience-list'),
    path('me/profile/experiences/<int:pk>/', views.ExperienceDetailView.as_view(), name='experience-detail'),
    path('me/profile/education/', views.EducationListCreateView.as_view(), name='education-list'),
    path('me/profile/education/<int:pk>/', views.EducationDetailView.as_view(), name='education-detail'),
    path('me/profile/projects/', views.PortfolioProjectListCreateView.as_view(), name='portfolio-project-list'),
    path('me/profile/projects/<int:pk>/', views.PortfolioProjectDetailView.as_view(), name='portfolio-project-detail'),
    path('me/profile/certifications/', views.CertificationListCreateView.as_view(), name='certification-list'),
    path('me/profile/certifications/<int:pk>/', views.CertificationDetailView.as_view(), name='certification-detail'),

    # Developer matching
    path('me/profile/matches/', views.DeveloperMatchView.as_view(), name='developer-matches'),

    # Blocked users
    path('me/profile/blocked/', views.BlockedUserListView.as_view(), name='blocked-user-list'),
    path('me/profile/blocked/', views.BlockedUserCreateView.as_view(), name='blocked-user-create'),
    path('me/profile/blocked/<int:blocked_user_id>/', views.BlockedUserDeleteView.as_view(), name='blocked-user-delete'),

    # Connections count for current user
    path('me/connections/count/', MyConnectionCountView.as_view(), name='my-connection-count'),

    # Developer search (for frontend compatibility - expects /api/developers/search/)
    # When included at /api/developers/, full path is /api/developers/search/
    path('search/', views.ProfileListView.as_view(), name='developer-search'),

    # Online status endpoints
    path('<int:user_id>/profile/online/', views.check_online_status, name='check-online-status'),
    path('profile/online/bulk/', views.check_multiple_online_status, name='check-multiple-online-status'),
]