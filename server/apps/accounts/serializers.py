from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from django.core.mail import send_mail
from django.conf import settings

User = get_user_model()


class ContactMessageSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100, trim_whitespace=True)
    email = serializers.EmailField(max_length=254)
    topic = serializers.ChoiceField(choices=(
        'General question',
        'Account support',
        'Feedback or idea',
        'Report a problem',
        'Partnership',
    ))
    message = serializers.CharField(min_length=10, max_length=3000, trim_whitespace=True)


# ============================================
# Security Feature Serializers
# ============================================

class LoginActivitySerializer(serializers.ModelSerializer):
    """Serializer for login activity - read only."""
    device_name = serializers.SerializerMethodField()

    class Meta:
        model = 'LoginActivity'
        fields = ('id', 'timestamp', 'ip_address', 'user_agent', 'device_info', 'device_name', 'location', 'status', 'failure_reason')
        read_only_fields = fields

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from .models import LoginActivity
        self.Meta.model = LoginActivity

    def get_device_name(self, obj):
        device = obj.device_info or {}
        parts = []
        if device.get('browser'):
            parts.append(device['browser'])
        if device.get('os'):
            parts.append(device['os'])
        if device.get('device_type'):
            parts.append(device['device_type'].title())
        return ' / '.join(parts) if parts else 'Unknown Device'


class UserSessionSerializer(serializers.ModelSerializer):
    """Serializer for user sessions - read only with revoke action."""
    device_name = serializers.SerializerMethodField()
    is_current = serializers.SerializerMethodField()

    class Meta:
        model = 'UserSession'
        fields = ('id', 'created_at', 'last_activity', 'ip_address', 'user_agent', 'device_info', 'device_name', 'is_current', 'is_revoked')
        read_only_fields = fields

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from .models import UserSession
        self.Meta.model = UserSession

    def get_device_name(self, obj):
        device = obj.device_info or {}
        parts = []
        if device.get('browser'):
            parts.append(device['browser'])
        if device.get('os'):
            parts.append(device['os'])
        if device.get('device_type'):
            parts.append(device['device_type'].title())
        return ' / '.join(parts) if parts else 'Unknown Device'

    def get_is_current(self, obj):
        request = self.context.get('request')
        auth_session = getattr(request, 'auth', None)
        return getattr(auth_session, 'pk', None) == obj.pk


class TwoFactorSetupSerializer(serializers.Serializer):
    """Serializer for 2FA setup - generates secret and QR code."""
    secret = serializers.CharField(read_only=True)
    qr_code = serializers.CharField(read_only=True)  # base64 encoded PNG
    backup_codes = serializers.ListField(child=serializers.CharField(), read_only=True)


class TwoFactorVerifySerializer(serializers.Serializer):
    """Serializer for verifying 2FA OTP token."""
    token = serializers.CharField(max_length=6, min_length=6, help_text="6-digit TOTP code")
    backup_code = serializers.CharField(max_length=10, required=False, help_text="Backup code if TOTP unavailable")

    def validate_token(self, value):
        if not value.isdigit() or len(value) != 6:
            raise serializers.ValidationError("Token must be a 6-digit number.")
        return value


class TwoFactorDisableSerializer(serializers.Serializer):
    """Serializer for disabling 2FA - requires verification."""
    token = serializers.CharField(max_length=6, min_length=6, required=False, help_text="6-digit TOTP code")
    backup_code = serializers.CharField(max_length=10, required=False, help_text="Backup code if TOTP unavailable")
    password = serializers.CharField(write_only=True, required=True, help_text="Current password for confirmation")

    def validate(self, attrs):
        token = attrs.get('token')
        backup_code = attrs.get('backup_code')
        if not token and not backup_code:
            raise serializers.ValidationError("Either token or backup_code is required.")
        return attrs


class ConnectedApplicationSerializer(serializers.ModelSerializer):
    """Serializer for connected applications - read only, excludes secrets."""
    last_used_display = serializers.SerializerMethodField()

    class Meta:
        model = 'ConnectedApplication'
        fields = ('id', 'name', 'client_id', 'redirect_uris', 'scopes', 'created_at', 'last_used_at', 'last_used_display', 'is_revoked')
        read_only_fields = fields

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from .models import ConnectedApplication
        self.Meta.model = ConnectedApplication

    def get_last_used_display(self, obj):
        if obj.last_used_at:
            from django.utils.timesince import timesince
            return f"{timesince(obj.last_used_at)} ago"
        return "Never"


class ConnectedApplicationRevokeSerializer(serializers.Serializer):
    """Serializer for revoking a connected application."""
    confirm = serializers.BooleanField(default=False, help_text="Confirm revocation")

    def validate_confirm(self, value):
        if not value:
            raise serializers.ValidationError("You must confirm the revocation.")
        return value


class UserSerializer(serializers.ModelSerializer):
    profile = serializers.SerializerMethodField()
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    first_name = serializers.CharField(read_only=True)
    last_name = serializers.CharField(read_only=True)
    phone_number = serializers.CharField(read_only=True)
    date_of_birth = serializers.DateField(read_only=True)
    profile_photo = serializers.ImageField(read_only=True)
    cover_image = serializers.ImageField(read_only=True)
    email_verified = serializers.BooleanField(read_only=True)
    pending_email = serializers.EmailField(read_only=True)
    is_deactivated = serializers.BooleanField(read_only=True)
    deactivated_at = serializers.DateTimeField(read_only=True)
    needs_password_setup = serializers.BooleanField(read_only=True)
    has_usable_password = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = (
            'id', 'username', 'email', 'full_name', 'first_name', 'last_name',
            'phone_number', 'date_of_birth', 'profile_photo', 'cover_image',
            'email_verified', 'pending_email', 'is_deactivated', 'deactivated_at',
            'age', 'gender', 'is_staff', 'is_active', 'date_joined', 'profile',
            'needs_password_setup', 'has_usable_password'
        )
        read_only_fields = ('id', 'is_staff', 'is_active', 'date_joined', 'email_verified', 'is_deactivated', 'deactivated_at', 'needs_password_setup', 'has_usable_password')

    def get_profile(self, obj):
        from apps.profiles.serializers import ProfileSerializer
        if hasattr(obj, 'profile'):
            return ProfileSerializer(obj.profile).data
        return None

    def to_representation(self, obj):
        data = super().to_representation(obj)
        request = self.context.get('request')
        if request and request.user.is_authenticated and request.user.pk == obj.pk:
            return data

        # Anyone else only sees what the owner has chosen to make public
        profile = getattr(obj, 'profile', None)
        for field, flag in (('email', 'show_email_public'), ('phone_number', 'show_phone_public'),
                            ('age', 'show_age_public'), ('gender', 'show_gender_public')):
            if not getattr(profile, flag, False):
                data[field] = None
        for field in ('date_of_birth', 'email_verified', 'pending_email', 'is_deactivated', 'deactivated_at',
                      'needs_password_setup', 'has_usable_password'):
            data[field] = None
        return data


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True, required=True)
    full_name = serializers.CharField(required=True)

    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'password2', 'full_name', 'age', 'gender')
        extra_kwargs = {
            'full_name': {'required': True},
            'email': {'required': True},
            'age': {'required': False, 'allow_null': True},
            'gender': {'required': False, 'allow_blank': True},
        }

    def validate_email(self, value):
        # Emails are used for login, verification and password reset, so they must be unique
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({"password": "Password fields didn't match."})
        return attrs

    def create(self, validated_data):
        # Remove password2 from validated_data
        validated_data.pop('password2')
        # Remove legacy fields if present
        validated_data.pop('first_name', None)
        validated_data.pop('last_name', None)
        user = User.objects.create_user(**validated_data)
        return user


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        username_or_email = data['username']
        user = get_user_model().objects.filter(username=username_or_email).first()

        if not user:
            user = get_user_model().objects.filter(email__iexact=username_or_email).first()

        if user and user.check_password(data['password']):
            return user
        raise serializers.ValidationError("Unable to log in with provided credentials.")


class UserUpdateSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(required=False, allow_blank=True)
    phone_number = serializers.CharField(required=False, allow_blank=True)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    profile_photo = serializers.ImageField(required=False, allow_null=True)
    cover_image = serializers.ImageField(required=False, allow_null=True)
    pending_email = serializers.EmailField(read_only=True)

    class Meta:
        model = User
        fields = ('full_name', 'phone_number', 'date_of_birth', 'profile_photo', 'cover_image', 'email', 'pending_email', 'age', 'gender')
        extra_kwargs = {
            'email': {'required': True},
            'age': {'required': False, 'allow_null': True},
            'gender': {'required': False, 'allow_blank': True},
        }

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def update(self, instance, validated_data):
        full_name = validated_data.pop('full_name', None)
        if full_name is not None:
            instance.full_name = full_name

        new_email = validated_data.pop('email', None)
        email_changed = bool(new_email) and new_email.lower() != (instance.email or '').lower()
        pending_email_cleared = bool(new_email) and not email_changed and bool(instance.pending_email)
        if email_changed:
            instance.pending_email = new_email
            instance.email_verification_sent_at = None
        elif pending_email_cleared:
            instance.pending_email = ''

        instance = super().update(instance, validated_data)

        if email_changed:
            from . import emails
            instance.save(update_fields=['pending_email', 'email_verification_sent_at'])
            emails.send_verification_email(instance)
        elif pending_email_cleared:
            instance.save(update_fields=['pending_email'])
        return instance


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        # We don't reveal whether a user exists for security reasons
        # But we'll still validate the email format
        if not User.objects.filter(email=value).exists():
            # For security, don't reveal if user exists or not
            # Just proceed as if we sent an email
            pass
        return value


class PasswordResetConfirmSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, validators=[validate_password])
    # The reset page already checks the two fields match, so it only sends `password`.
    password2 = serializers.CharField(write_only=True, required=False)

    def validate(self, attrs):
        if 'password2' in attrs and attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({"password": "Password fields didn't match."})
        return attrs


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, required=True)
    new_password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    confirm_password = serializers.CharField(write_only=True, required=True)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({"confirm_password": "Password fields didn't match."})
        return attrs


class SocialAuthPasswordSetupSerializer(serializers.Serializer):
    """Serializer for setting up password after social auth signup."""
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    confirm_password = serializers.CharField(write_only=True, required=True)

    def validate(self, attrs):
        if attrs['password'] != attrs['confirm_password']:
            raise serializers.ValidationError({"confirm_password": "Password fields didn't match."})
        return attrs


# ============================================
# Settings Serializers
# ============================================

class SecuritySettingsSerializer(serializers.ModelSerializer):
    """Serializer for security settings - excludes sensitive fields."""

    class Meta:
        model = 'SecuritySettings'
        fields = (
            'two_factor_enabled',
            'two_factor_method',
            'last_login_ip',
            'last_login_user_agent',
            'last_login_at',
            'failed_login_attempts',
            'locked_until',
            'max_sessions',
            'session_timeout_minutes',
            'require_password_for_sensitive',
            'login_alerts',
            'new_device_alerts',
        )
        read_only_fields = (
            'last_login_ip',
            'last_login_user_agent',
            'last_login_at',
            'failed_login_attempts',
            'locked_until',
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Import model here to avoid circular imports
        from .models import SecuritySettings
        self.Meta.model = SecuritySettings


class NotificationPreferencesSerializer(serializers.ModelSerializer):
    """Serializer for notification preferences."""

    class Meta:
        model = 'NotificationPreferences'
        fields = '__all__'
        read_only_fields = ('user', 'created_at', 'updated_at')

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from .models import NotificationPreferences
        self.Meta.model = NotificationPreferences


class AppearanceSettingsSerializer(serializers.ModelSerializer):
    """Serializer for appearance settings."""

    class Meta:
        model = 'AppearanceSettings'
        fields = '__all__'
        read_only_fields = ('user', 'created_at', 'updated_at')

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from .models import AppearanceSettings
        self.Meta.model = AppearanceSettings


class DeveloperPreferencesSerializer(serializers.ModelSerializer):
    """Serializer for developer preferences - excludes sensitive fields."""

    class Meta:
        model = 'DeveloperPreferences'
        fields = (
            'default_editor',
            'terminal_shell',
            'code_theme',
            'show_line_numbers',
            'show_minimap',
            'word_wrap',
            'tab_size',
            'git_sign_commits',
            'default_branch',
            'favorite_templates',
            'recent_templates',
            'ai_code_assist_enabled',
            'ai_code_assist_model',
            'ai_code_assist_temperature',
            'ai_auto_complete',
            'ai_inline_suggestions',
        )
        read_only_fields = ('user', 'created_at', 'updated_at')

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from .models import DeveloperPreferences
        self.Meta.model = DeveloperPreferences


class HelpSupportSerializer(serializers.ModelSerializer):
    """Serializer for help & support preferences."""

    class Meta:
        model = 'HelpSupport'
        fields = '__all__'
        read_only_fields = ('user', 'created_at', 'updated_at')

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from .models import HelpSupport
        self.Meta.model = HelpSupport


class AllSettingsSerializer(serializers.Serializer):
    """Combined serializer for all settings categories."""
    account = UserUpdateSerializer(source='*')
    profile = serializers.SerializerMethodField()
    security = SecuritySettingsSerializer(source='security_settings')
    notifications = NotificationPreferencesSerializer(source='notification_preferences')
    appearance = AppearanceSettingsSerializer(source='appearance_settings')
    developer = DeveloperPreferencesSerializer(source='developer_preferences')
    help_support = HelpSupportSerializer()

    def get_profile(self, obj):
        from apps.profiles.serializers import ProfileSerializer
        if hasattr(obj, 'profile'):
            return ProfileSerializer(obj.profile).data
        return None