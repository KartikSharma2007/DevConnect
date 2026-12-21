from django.contrib.auth.models import AbstractUser
from django.db import models
from django.conf import settings
from django.utils import timezone
from django.utils.crypto import get_random_string
import json
import base64
import hashlib
import hmac
import time
import os
import re
from cryptography.fernet import Fernet
from django.core.signing import Signer
from django.core.exceptions import ValidationError


def get_encryption_key():
    """Get or generate encryption key from settings."""
    key = getattr(settings, 'FIELD_ENCRYPTION_KEY', None)
    if not key:
        # Generate a key from SECRET_KEY for consistency
        secret = settings.SECRET_KEY.encode()
        key = base64.urlsafe_b64encode(hashlib.sha256(secret).digest())
    if isinstance(key, str):
        key = key.encode()
    return key


def encrypt_field(value):
    """Encrypt a field value using Fernet symmetric encryption."""
    if not value:
        return value
    key = get_encryption_key()
    f = Fernet(key)
    if isinstance(value, str):
        value = value.encode()
    return f.encrypt(value).decode()


def decrypt_field(value):
    """Decrypt a field value using Fernet symmetric encryption."""
    if not value:
        return value
    key = get_encryption_key()
    f = Fernet(key)
    if isinstance(value, str):
        value = value.encode()
    return f.decrypt(value).decode()


def generate_totp_secret():
    """Generate a random TOTP secret (base32 encoded)."""
    return base64.b32encode(get_random_string(20).encode()).decode().rstrip('=')


def generate_backup_codes(count=10, length=8):
    """Generate backup codes for 2FA."""
    return [get_random_string(length).upper() for _ in range(count)]


# Alias: add_totp_methods() defines a method with the same name as the function above
new_backup_codes = generate_backup_codes


def hash_backup_code(code):
    """Hash a backup code for storage."""
    return hashlib.sha256(code.encode()).hexdigest()


def verify_backup_code(code, hashed):
    """Verify a backup code against its hash."""
    return hash_backup_code(code) == hashed


def verify_totp_code(secret, code, window=1):
    """Verify a TOTP code against the secret."""
    if not secret or not code:
        return False
    try:
        # Decrypt secret if needed
        secret = decrypt_field(secret) if len(secret) > 32 else secret

        # Current time step (30 seconds per step)
        time_step = int(time.time()) // 30

        # Check current and adjacent time steps (window)
        for i in range(-window, window + 1):
            counter = time_step + i
            counter_bytes = counter.to_bytes(8, 'big')
            hmac_hash = hmac.new(base64.b32decode(secret + '===='), counter_bytes, hashlib.sha1).digest()
            offset = hmac_hash[-1] & 0x0F
            otp = (int.from_bytes(hmac_hash[offset:offset+4], 'big') & 0x7FFFFFFF) % 1000000
            if f"{otp:06d}" == str(code).zfill(6):
                return True
        return False
    except Exception:
        return False


def parse_user_agent(user_agent):
    """Parse user agent string to extract browser, OS, and device info."""
    if not user_agent:
        return {'browser': 'Unknown', 'os': 'Unknown', 'device': 'Unknown'}

    ua = user_agent.lower()
    browser = 'Unknown'
    os = 'Unknown'
    device = 'Desktop'

    # Detect browser
    if 'edg/' in ua:
        browser = 'Microsoft Edge'
    elif 'chrome/' in ua and 'chromium' not in ua:
        browser = 'Chrome'
    elif 'firefox/' in ua:
        browser = 'Firefox'
    elif 'safari/' in ua and 'chrome' not in ua:
        browser = 'Safari'
    elif 'opera/' in ua or 'opr/' in ua:
        browser = 'Opera'
    elif 'msie' in ua or 'trident/' in ua:
        browser = 'Internet Explorer'

    # Detect OS
    if 'windows nt 10.0' in ua:
        os = 'Windows 10/11'
    elif 'windows nt 6.3' in ua:
        os = 'Windows 8.1'
    elif 'windows nt 6.2' in ua:
        os = 'Windows 8'
    elif 'windows nt 6.1' in ua:
        os = 'Windows 7'
    elif 'macintosh' in ua or 'mac os x' in ua:
        os = 'macOS'
    elif 'linux' in ua and 'android' not in ua:
        os = 'Linux'
    elif 'android' in ua:
        os = 'Android'
        device = 'Mobile'
    elif 'iphone' in ua or 'ipad' in ua:
        os = 'iOS'
        device = 'Mobile' if 'iphone' in ua else 'Tablet'

    # Detect device type
    if 'mobile' in ua:
        device = 'Mobile'
    elif 'tablet' in ua or 'ipad' in ua:
        device = 'Tablet'

    return {'browser': browser, 'os': os, 'device': device}


def get_client_ip(request):
    """Extract client IP address from request."""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        ip = x_forwarded_for.split(',')[0].strip()
    else:
        ip = request.META.get('REMOTE_ADDR', '')
    return ip


def user_upload_to(instance, filename):
    """Generate upload path for user images."""
    ext = filename.split('.')[-1].lower()
    return f'users/{instance.id}/profile.{ext}'


def user_cover_upload_to(instance, filename):
    """Generate upload path for user cover images."""
    ext = filename.split('.')[-1].lower()
    return f'users/{instance.id}/cover.{ext}'


class User(AbstractUser):
    GENDER_CHOICES = [
        ('male', 'Male'),
        ('female', 'Female'),
        ('non_binary', 'Non-binary'),
        ('prefer_not_to_say', 'Prefer not to say'),
        ('other', 'Other'),
    ]

    # Profile fields
    full_name = models.CharField(max_length=150, blank=True, help_text="User's full name")
    phone_number = models.CharField(max_length=20, blank=True, help_text="User's phone number")
    date_of_birth = models.DateField(null=True, blank=True, help_text="User's date of birth")
    profile_photo = models.ImageField(upload_to=user_upload_to, null=True, blank=True, help_text="User's profile photo")
    cover_image = models.ImageField(upload_to=user_cover_upload_to, null=True, blank=True, help_text="User's cover image")

    # Email verification
    email_verified = models.BooleanField(default=False, help_text="Whether the user's email has been verified")
    pending_email = models.EmailField(blank=True, help_text="Email address awaiting verification")
    email_verification_token = models.CharField(max_length=100, blank=True, help_text="Token for email verification")
    email_verification_sent_at = models.DateTimeField(null=True, blank=True, help_text="When verification email was last sent")

    # Account status
    is_deactivated = models.BooleanField(default=False, help_text="Whether the account is deactivated")
    deactivated_at = models.DateTimeField(null=True, blank=True, help_text="When the account was deactivated")

    # Social auth password setup tracking
    needs_password_setup = models.BooleanField(default=False, help_text="Whether user needs to set up a password after social login")
    has_usable_password = models.BooleanField(default=True, help_text="Whether user has a usable password set")

    # Legacy fields (kept for compatibility)
    age = models.PositiveIntegerField(null=True, blank=True, help_text="User's age")
    gender = models.CharField(max_length=20, choices=GENDER_CHOICES, blank=True, help_text="User's gender")

    class Meta:
        verbose_name = "User"
        verbose_name_plural = "Users"

    def __str__(self):
        return self.username

    @property
    def first_name(self):
        """Get first name from full_name for backward compatibility."""
        if self.full_name:
            return self.full_name.split(' ')[0]
        return ''

    @property
    def last_name(self):
        """Get last name from full_name for backward compatibility."""
        if self.full_name and ' ' in self.full_name:
            return ' '.join(self.full_name.split(' ')[1:])
        return ''

    def get_full_name(self):
        """Return the full_name or fall back to username."""
        return self.full_name or self.username

    def get_short_name(self):
        """Return first name from full_name."""
        return self.first_name


class SecuritySettings(models.Model):
    """Security settings for user account."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='security_settings')

    # Two-factor authentication
    two_factor_enabled = models.BooleanField(default=False)
    two_factor_method = models.CharField(
        max_length=20,
        choices=[
            ('totp', 'TOTP Authenticator App'),
            ('sms', 'SMS'),
            ('email', 'Email'),
        ],
        default='totp',
        blank=True
    )
    two_factor_secret = models.CharField(max_length=32, blank=True)  # Encrypted TOTP secret
    backup_codes = models.JSONField(default=list, blank=True)  # Encrypted backup codes

    # Login activity tracking
    last_login_ip = models.GenericIPAddressField(null=True, blank=True)
    last_login_user_agent = models.TextField(blank=True)
    last_login_at = models.DateTimeField(null=True, blank=True)
    failed_login_attempts = models.PositiveIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)

    # Session management
    max_sessions = models.PositiveIntegerField(default=5)
    session_timeout_minutes = models.PositiveIntegerField(default=60 * 24 * 7)  # 1 week default

    # Security preferences
    require_password_for_sensitive = models.BooleanField(default=True)
    login_alerts = models.BooleanField(default=True)
    new_device_alerts = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Security Settings"
        verbose_name_plural = "Security Settings"

    def __str__(self):
        return f"Security Settings for {self.user.username}"


class NotificationPreferences(models.Model):
    """Notification preferences for all event types."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notification_preferences')

    # Email notifications
    email_enabled = models.BooleanField(default=True)

    # Project notifications
    email_project_invites = models.BooleanField(default=True)
    email_project_updates = models.BooleanField(default=True)
    email_project_comments = models.BooleanField(default=True)
    email_project_deadlines = models.BooleanField(default=True)

    # Connection notifications
    email_connection_requests = models.BooleanField(default=True)
    email_connection_accepted = models.BooleanField(default=True)
    email_connection_messages = models.BooleanField(default=True)

    # Chat/Message notifications
    email_direct_messages = models.BooleanField(default=True)
    email_group_messages = models.BooleanField(default=True)
    email_message_mentions = models.BooleanField(default=True)

    # Social notifications
    email_likes = models.BooleanField(default=False)
    email_comments = models.BooleanField(default=True)
    email_mentions = models.BooleanField(default=True)
    email_follows = models.BooleanField(default=False)

    # System notifications
    email_security_alerts = models.BooleanField(default=True)
    email_account_changes = models.BooleanField(default=True)
    email_newsletter = models.BooleanField(default=False)
    email_marketing = models.BooleanField(default=False)
    email_weekly_digest = models.BooleanField(default=True)

    # In-app notifications (same categories)
    inapp_project_invites = models.BooleanField(default=True)
    inapp_project_updates = models.BooleanField(default=True)
    inapp_project_comments = models.BooleanField(default=True)
    inapp_project_deadlines = models.BooleanField(default=True)

    inapp_connection_requests = models.BooleanField(default=True)
    inapp_connection_accepted = models.BooleanField(default=True)
    inapp_connection_messages = models.BooleanField(default=True)

    inapp_direct_messages = models.BooleanField(default=True)
    inapp_group_messages = models.BooleanField(default=True)
    inapp_message_mentions = models.BooleanField(default=True)

    inapp_likes = models.BooleanField(default=True)
    inapp_comments = models.BooleanField(default=True)
    inapp_mentions = models.BooleanField(default=True)
    inapp_follows = models.BooleanField(default=True)

    inapp_security_alerts = models.BooleanField(default=True)
    inapp_account_changes = models.BooleanField(default=True)
    inapp_newsletter = models.BooleanField(default=False)
    inapp_marketing = models.BooleanField(default=False)
    inapp_weekly_digest = models.BooleanField(default=True)

    # Push notifications (mobile)
    push_enabled = models.BooleanField(default=False)
    push_project_invites = models.BooleanField(default=True)
    push_direct_messages = models.BooleanField(default=True)
    push_mentions = models.BooleanField(default=True)
    push_security_alerts = models.BooleanField(default=True)

    # Frequency settings
    email_frequency = models.CharField(
        max_length=20,
        choices=[
            ('immediate', 'Immediate'),
            ('hourly', 'Hourly digest'),
            ('daily', 'Daily digest'),
            ('weekly', 'Weekly digest'),
            ('never', 'Never'),
        ],
        default='immediate'
    )
    quiet_hours_start = models.TimeField(null=True, blank=True, help_text="Start of quiet hours (24h format)")
    quiet_hours_end = models.TimeField(null=True, blank=True, help_text="End of quiet hours (24h format)")
    quiet_hours_timezone = models.CharField(max_length=50, default='UTC')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Notification Preferences"
        verbose_name_plural = "Notification Preferences"

    def __str__(self):
        return f"Notification Preferences for {self.user.username}"


class AppearanceSettings(models.Model):
    """User appearance and display preferences."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='appearance_settings')

    THEME_CHOICES = [
        ('light', 'Light'),
        ('dark', 'Dark'),
        ('system', 'System'),
    ]
    theme = models.CharField(max_length=10, choices=THEME_CHOICES, default='system')

    FONT_SIZE_CHOICES = [
        ('small', 'Small'),
        ('medium', 'Medium'),
        ('large', 'Large'),
        ('xlarge', 'Extra Large'),
    ]
    font_size = models.CharField(max_length=10, choices=FONT_SIZE_CHOICES, default='medium')

    DENSITY_CHOICES = [
        ('compact', 'Compact'),
        ('comfortable', 'Comfortable'),
        ('spacious', 'Spacious'),
    ]
    density = models.CharField(max_length=15, choices=DENSITY_CHOICES, default='comfortable')

    # Language and locale
    language = models.CharField(max_length=10, default='en', help_text="ISO 639-1 language code")

    # Timezone
    timezone = models.CharField(max_length=50, default='UTC', help_text="IANA timezone identifier")

    # Date/Time format preferences
    DATE_FORMAT_CHOICES = [
        ('MM/DD/YYYY', 'MM/DD/YYYY'),
        ('DD/MM/YYYY', 'DD/MM/YYYY'),
        ('YYYY-MM-DD', 'YYYY-MM-DD'),
    ]
    date_format = models.CharField(max_length=20, choices=DATE_FORMAT_CHOICES, default='YYYY-MM-DD')

    TIME_FORMAT_CHOICES = [
        ('12h', '12-hour (AM/PM)'),
        ('24h', '24-hour'),
    ]
    time_format = models.CharField(max_length=5, choices=TIME_FORMAT_CHOICES, default='24h')

    # Accessibility
    reduced_motion = models.BooleanField(default=False)
    high_contrast = models.BooleanField(default=False)
    screen_reader_optimized = models.BooleanField(default=False)

    # Sidebar preferences
    sidebar_collapsed = models.BooleanField(default=False)
    show_online_status = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Appearance Settings"
        verbose_name_plural = "Appearance Settings"

    def __str__(self):
        return f"Appearance Settings for {self.user.username}"


class DeveloperPreferences(models.Model):
    """Developer-specific preferences and integrations."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='developer_preferences')

    # API Keys (stored encrypted)
    api_keys = models.JSONField(default=dict, blank=True, help_text="Encrypted API keys by service name")

    # Webhook URLs
    webhook_urls = models.JSONField(default=dict, blank=True, help_text="Webhook URLs by event type")
    webhook_secret = models.CharField(max_length=64, blank=True, help_text="Secret for webhook verification")

    # CLI Configuration
    cli_config = models.JSONField(default=dict, blank=True, help_text="CLI tool configuration")
    cli_token = models.CharField(max_length=64, blank=True, help_text="CLI authentication token")

    # AI Features
    ai_code_assist_enabled = models.BooleanField(default=True)
    ai_code_assist_model = models.CharField(max_length=50, default='claude-3-5-sonnet')
    ai_code_assist_temperature = models.FloatField(default=0.3)
    ai_auto_complete = models.BooleanField(default=True)
    ai_inline_suggestions = models.BooleanField(default=True)

    # Development environment
    default_editor = models.CharField(
        max_length=20,
        choices=[
            ('vscode', 'VS Code'),
            ('vim', 'Vim/Neovim'),
            ('intellij', 'IntelliJ IDEA'),
            ('sublime', 'Sublime Text'),
            ('other', 'Other'),
        ],
        default='vscode'
    )
    terminal_shell = models.CharField(
        max_length=20,
        choices=[
            ('bash', 'Bash'),
            ('zsh', 'Zsh'),
            ('fish', 'Fish'),
            ('powershell', 'PowerShell'),
            ('cmd', 'Command Prompt'),
        ],
        default='bash'
    )

    # Code display preferences
    code_theme = models.CharField(max_length=30, default='github-dark')
    show_line_numbers = models.BooleanField(default=True)
    show_minimap = models.BooleanField(default=False)
    word_wrap = models.BooleanField(default=False)
    tab_size = models.PositiveIntegerField(default=4)

    # Git preferences
    git_sign_commits = models.BooleanField(default=False)
    git_gpg_key = models.TextField(blank=True)
    default_branch = models.CharField(max_length=50, default='main')

    # Project templates
    favorite_templates = models.JSONField(default=list, blank=True)
    recent_templates = models.JSONField(default=list, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Developer Preferences"
        verbose_name_plural = "Developer Preferences"

    def __str__(self):
        return f"Developer Preferences for {self.user.username}"


class HelpSupport(models.Model):
    """Help and support preferences."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='help_support')

    # Ticket system preferences
    preferred_contact_method = models.CharField(
        max_length=20,
        choices=[
            ('email', 'Email'),
            ('in_app', 'In-app chat'),
            ('discord', 'Discord'),
            ('slack', 'Slack'),
        ],
        default='email'
    )
    auto_create_ticket_from_errors = models.BooleanField(default=True)
    ticket_notifications_email = models.BooleanField(default=True)
    ticket_notifications_inapp = models.BooleanField(default=True)

    # Documentation preferences
    docs_version = models.CharField(max_length=20, default='latest')
    docs_language = models.CharField(max_length=10, default='en')
    show_beta_features_docs = models.BooleanField(default=False)
    auto_open_docs_on_error = models.BooleanField(default=False)

    # Feedback and surveys
    feedback_consent = models.BooleanField(default=True)
    survey_participation = models.BooleanField(default=True)
    beta_program_opt_in = models.BooleanField(default=False)
    usage_analytics_consent = models.BooleanField(default=True)
    crash_reporting_consent = models.BooleanField(default=True)

    # Support preferences
    support_tier = models.CharField(
        max_length=20,
        choices=[
            ('community', 'Community'),
            ('standard', 'Standard'),
            ('priority', 'Priority'),
            ('enterprise', 'Enterprise'),
        ],
        default='community'
    )
    preferred_support_hours = models.CharField(max_length=50, blank=True)

    # Knowledge base
    favorite_articles = models.JSONField(default=list, blank=True)
    recent_searches = models.JSONField(default=list, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Help & Support"
        verbose_name_plural = "Help & Support"

    def __str__(self):
        return f"Help & Support for {self.user.username}"


class LoginActivity(models.Model):
    """Track user login activity for security monitoring."""
    STATUS_CHOICES = [
        ('success', 'Success'),
        ('failed', 'Failed'),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='login_activities')
    timestamp = models.DateTimeField(auto_now_add=True)
    ip_address = models.GenericIPAddressField()
    user_agent = models.TextField()
    device_info = models.JSONField(default=dict, blank=True)  # parsed from user agent: browser, os, device_type
    location = models.CharField(max_length=255, blank=True)  # approximate location from IP
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='success')
    failure_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        verbose_name = "Login Activity"
        verbose_name_plural = "Login Activities"
        ordering = ['-timestamp']
        indexes = [
            models.Index(fields=['user', '-timestamp']),
            models.Index(fields=['ip_address']),
            models.Index(fields=['status']),
        ]

    def __str__(self):
        return f"{self.user.username} - {self.status} - {self.timestamp}"


class UserSession(models.Model):
    """Track active user sessions for session management."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='user_sessions')
    session_key = models.CharField(max_length=40, unique=True)  # Django session key
    token_key = models.CharField(max_length=40, unique=True, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_activity = models.DateTimeField(auto_now=True)
    ip_address = models.GenericIPAddressField()
    user_agent = models.TextField()
    device_info = models.JSONField(default=dict, blank=True)
    is_current = models.BooleanField(default=False)
    is_revoked = models.BooleanField(default=False)

    class Meta:
        verbose_name = "User Session"
        verbose_name_plural = "User Sessions"
        ordering = ['-last_activity']
        indexes = [
            models.Index(fields=['user', '-last_activity']),
            models.Index(fields=['session_key']),
            models.Index(fields=['is_revoked']),
        ]

    def __str__(self):
        return f"{self.user.username} - {self.session_key[:8]}... - {'Current' if self.is_current else 'Active'}"

    def revoke(self):
        """Revoke this session."""
        self.is_revoked = True
        self.save(update_fields=['is_revoked', 'last_activity'])


class ConnectedApplication(models.Model):
    """OAuth connected applications for the user."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='connected_applications')
    name = models.CharField(max_length=100)
    client_id = models.CharField(max_length=100, unique=True)
    client_secret = models.CharField(max_length=255)  # Encrypted
    redirect_uris = models.JSONField(default=list, blank=True)
    scopes = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField(null=True, blank=True)
    is_revoked = models.BooleanField(default=False)

    class Meta:
        verbose_name = "Connected Application"
        verbose_name_plural = "Connected Applications"
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at']),
            models.Index(fields=['client_id']),
            models.Index(fields=['is_revoked']),
        ]

    def __str__(self):
        return f"{self.name} ({self.user.username})"

    def set_client_secret(self, secret):
        """Encrypt and store client secret."""
        self.client_secret = encrypt_field(secret)

    def get_client_secret(self):
        """Decrypt and return client secret."""
        return decrypt_field(self.client_secret)

    def revoke(self):
        """Revoke this application."""
        self.is_revoked = True
        self.save(update_fields=['is_revoked'])


# Add TOTP methods to SecuritySettings model
def add_totp_methods():
    """Add TOTP-related methods to SecuritySettings model."""
    global generate_totp_secret
    from django.utils.crypto import constant_time_compare
    import base64
    import hmac
    import hashlib
    import time
    import qrcode
    from io import BytesIO

    # Save reference to module-level function to avoid name collision
    _generate_totp_secret = generate_totp_secret

    def generate_totp_secret(self):
        """Generate a new TOTP secret."""
        return _generate_totp_secret()

    def get_totp_secret(self):
        """Get decrypted TOTP secret."""
        if self.two_factor_secret:
            return decrypt_field(self.two_factor_secret)
        return None

    def set_totp_secret(self, secret):
        """Encrypt and store TOTP secret."""
        self.two_factor_secret = encrypt_field(secret)

    def verify_totp(self, token, window=1):
        """
        Verify a TOTP token.
        window: number of 30-second windows to check before/after current time
        """
        secret = self.get_totp_secret()
        if not secret:
            return False

        # Decode base32 secret
        try:
            key = base64.b32decode(secret.upper() + '=' * (-len(secret) % 8))
        except Exception:
            return False

        current_time = int(time.time() // 30)
        for i in range(-window, window + 1):
            counter = current_time + i
            counter_bytes = counter.to_bytes(8, 'big')
            hmac_hash = hmac.new(key, counter_bytes, hashlib.sha1).digest()
            offset = hmac_hash[-1] & 0x0F
            code = ((hmac_hash[offset] & 0x7F) << 24 |
                    (hmac_hash[offset + 1] & 0xFF) << 16 |
                    (hmac_hash[offset + 2] & 0xFF) << 8 |
                    (hmac_hash[offset + 3] & 0xFF))
            code = code % 1000000
            expected_token = f"{code:06d}"
            if constant_time_compare(token, expected_token):
                return True
        return False

    def generate_qr_code(self, issuer="DevConnect"):
        """Generate QR code for TOTP enrollment."""
        secret = self.get_totp_secret()
        if not secret:
            return None

        # Generate provisioning URI
        account_name = self.user.email or self.user.username
        uri = f"otpauth://totp/{issuer}:{account_name}?secret={secret}&issuer={issuer}"

        # Generate QR code
        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_L,
            box_size=10,
            border=4,
        )
        qr.add_data(uri)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white")

        # Convert to base64
        buffer = BytesIO()
        img.save(buffer, format='PNG')
        return base64.b64encode(buffer.getvalue()).decode()

    def generate_backup_codes(self, count=10):
        """Generate new backup codes."""
        codes = new_backup_codes(count)
        self.backup_codes = [hash_backup_code(c) for c in codes]
        return codes

    def verify_backup_code(self, code):
        """Verify and consume a backup code."""
        hashed = hash_backup_code(code)
        for i, stored in enumerate(self.backup_codes):
            if stored == hashed:
                # Remove the used backup code
                self.backup_codes.pop(i)
                self.save(update_fields=['backup_codes'])
                return True
        return False

    # Attach methods to SecuritySettings class
    SecuritySettings.generate_totp_secret = generate_totp_secret
    SecuritySettings.get_totp_secret = get_totp_secret
    SecuritySettings.set_totp_secret = set_totp_secret
    SecuritySettings.verify_totp = verify_totp
    SecuritySettings.generate_qr_code = generate_qr_code
    SecuritySettings.generate_backup_codes = generate_backup_codes
    SecuritySettings.verify_backup_code = verify_backup_code


# Initialize TOTP methods
add_totp_methods()