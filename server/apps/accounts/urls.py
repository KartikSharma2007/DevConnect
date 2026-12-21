from django.urls import path
from . import views

urlpatterns = [
    path('register/', views.RegisterView.as_view(), name='register'),
    path('login/', views.LoginView.as_view(), name='login'),
    path('login/2fa/', views.TwoFactorLoginVerifyView.as_view(), name='login-2fa-verify'),
    path('logout/', views.LogoutView.as_view(), name='logout'),
    path('me/', views.GetMeView.as_view(), name='me'),
    path('me/update/', views.UpdateUserView.as_view(), name='update-user'),
    path('me/password/', views.PasswordChangeView.as_view(), name='change-password'),
    path('me/password/setup/', views.SocialAuthPasswordSetupView.as_view(), name='setup-social-password'),
    path('me/delete/', views.DeleteUserView.as_view(), name='delete-user'),
    path('me/deactivate/', views.DeactivateUserView.as_view(), name='deactivate-user'),
    path('me/reactivate/', views.ReactivateUserView.as_view(), name='reactivate-user'),
    path('users/<str:username>/', views.UserDetailView.as_view(), name='user-detail'),
    path('stats/', views.StatsView.as_view(), name='stats'),
    path('verify-email/', views.VerifyEmailView.as_view(), name='verify-email'),
    path('verify-email/resend/', views.PublicResendVerificationEmailView.as_view(), name='resend-verification-email-public'),
    path('me/verify-email/resend/', views.ResendVerificationEmailView.as_view(), name='resend-verification-email'),
    path('password_reset/', views.PasswordResetRequestView.as_view(), name='password_reset'),
    path('password_reset_confirm/', views.PasswordResetConfirmView.as_view(), name='password_reset_confirm'),
    path('google/login/', views.GoogleLoginView.as_view(), name='google_login'),

    # Settings endpoints
    path('me/settings/', views.AllSettingsView.as_view(), name='all-settings'),
    path('me/settings/account/', views.AccountSettingsView.as_view(), name='account-settings'),
    path('me/settings/profile/', views.ProfileSettingsView.as_view(), name='profile-settings'),
    path('me/settings/security/', views.SecuritySettingsView.as_view(), name='security-settings'),
    path('me/settings/notifications/', views.NotificationPreferencesView.as_view(), name='notification-settings'),
    path('me/settings/appearance/', views.AppearanceSettingsView.as_view(), name='appearance-settings'),
    path('me/settings/developer/', views.DeveloperPreferencesView.as_view(), name='developer-settings'),
    path('me/settings/help-support/', views.HelpSupportView.as_view(), name='help-support-settings'),

    # Security feature endpoints
    # Login Activity
    path('me/security/login-activity/', views.LoginActivityListView.as_view(), name='login-activity'),

    # Session Management
    path('me/security/sessions/', views.UserSessionListView.as_view(), name='user-sessions'),
    path('me/security/sessions/<int:session_id>/', views.UserSessionRevokeView.as_view(), name='revoke-session'),
    path('me/security/sessions/revoke-all/', views.UserSessionRevokeAllView.as_view(), name='revoke-all-sessions'),

    # Two-Factor Authentication
    path('me/security/2fa/setup/', views.TwoFactorSetupView.as_view(), name='2fa-setup'),
    path('me/security/2fa/verify/', views.TwoFactorVerifyView.as_view(), name='2fa-verify'),
    path('me/security/2fa/disable/', views.TwoFactorDisableView.as_view(), name='2fa-disable'),
    path('me/security/2fa/status/', views.TwoFactorStatusView.as_view(), name='2fa-status'),

    # Connected Applications
    path('me/security/applications/', views.ConnectedApplicationListView.as_view(), name='connected-applications'),
    path('me/security/applications/<int:app_id>/', views.ConnectedApplicationRevokeView.as_view(), name='revoke-application'),

    # Logout from all devices
    path('me/security/logout-all/', views.LogoutAllDevicesView.as_view(), name='logout-all-devices'),
]