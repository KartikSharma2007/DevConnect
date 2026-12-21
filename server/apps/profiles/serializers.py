from pathlib import Path
from rest_framework import serializers
from .models import (
    Skill, Interest, UserSkill, UserInterest, Profile,
    Experience, Education, PortfolioProject, Certification,
)
from django.contrib.auth import get_user_model
from apps.connections.models import Connection
from django.db import models
from apps.projects.models import Project

User = get_user_model()
MAX_RESUME_SIZE = 5 * 1024 * 1024


class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Skill
        fields = ('id', 'name', 'category')


class InterestSerializer(serializers.ModelSerializer):
    class Meta:
        model = Interest
        fields = ('id', 'name', 'category')


class UserSkillSerializer(serializers.ModelSerializer):
    skill = SkillSerializer(read_only=True)
    skill_id = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(), source='skill', write_only=True
    )

    class Meta:
        model = UserSkill
        fields = ('id', 'skill', 'skill_id', 'proficiency')


class UserInterestSerializer(serializers.ModelSerializer):
    interest = InterestSerializer(read_only=True)
    interest_id = serializers.PrimaryKeyRelatedField(
        queryset=Interest.objects.all(), source='interest', write_only=True
    )

    class Meta:
        model = UserInterest
        fields = ('id', 'interest', 'interest_id')


class ProfileSerializer(serializers.ModelSerializer):
    # We'll show the user's basic info
    user = serializers.SerializerMethodField()
    skills = UserSkillSerializer(source='user_skills', many=True, read_only=True)
    interests = UserInterestSerializer(source='user_interests', many=True, read_only=True)
    connectionsCount = serializers.SerializerMethodField()
    connections = serializers.SerializerMethodField()

    class Meta:
        model = Profile
        fields = (
            'id', 'user', 'avatar', 'headline', 'bio', 'location', 'role', 'experience_level',
            'github_url', 'linkedin_url', 'portfolio_url', 'website_url', 'availability',
            'profile_completion', 'skills', 'interests', 'connectionsCount', 'connections',
            'profile_visibility', 'message_permission', 'show_email_public',
            'show_phone_public', 'show_age_public', 'show_gender_public',
            'show_online_status', 'connection_request_permission',
            'project_visibility', 'search_engine_visibility'
        )
        read_only_fields = ('id', 'user', 'profile_completion')

    def get_connectionsCount(self, obj):
        return Connection.objects.filter(
            models.Q(sender=obj.user) | models.Q(receiver=obj.user),
            status__in=['accepted', 'connected']
        ).count()

    def get_connections(self, obj):
        relations = Connection.objects.filter(
            models.Q(sender=obj.user) | models.Q(receiver=obj.user),
            status__in=['accepted', 'connected'],
        ).select_related('sender', 'receiver', 'sender__profile', 'receiver__profile')
        peers = []
        seen = set()
        for relation in relations:
            peer = relation.receiver if relation.sender_id == obj.user.id else relation.sender
            if peer.id in seen:
                continue
            seen.add(peer.id)
            peer_profile = getattr(peer, 'profile', None)
            peers.append({
                'id': peer.id,
                'username': peer.username,
                'full_name': peer.full_name or ' '.join(filter(None, [peer.first_name, peer.last_name])).strip(),
                'avatar': peer_profile.avatar.url if peer_profile and peer_profile.avatar else None,
            })
        return peers

    def get_user(self, obj):
        request = self.context.get('request')
        can_show_email = bool(obj.show_email_public)
        if request and request.user.is_authenticated:
            can_show_email = can_show_email or request.user == obj.user
        return {
            'id': obj.user.id,
            'username': obj.user.username,
            'first_name': obj.user.first_name,
            'last_name': obj.user.last_name,
            'email': obj.user.email if can_show_email else None,
        }


def _validate_date_range(attrs, instance, start_field='start_date', end_field='end_date'):
    start = attrs.get(start_field, getattr(instance, start_field, None))
    end = attrs.get(end_field, getattr(instance, end_field, None))
    if start and end and end < start:
        raise serializers.ValidationError({end_field: 'End date cannot be before the start date.'})


def _clean_domain(value):
    """Reduce 'https://www.Example.com/path' to 'example.com'."""
    value = (value or '').strip().lower()
    for prefix in ('https://', 'http://'):
        if value.startswith(prefix):
            value = value[len(prefix):]
    value = value.split('/')[0].split('?')[0].split('#')[0]
    if value.startswith('www.'):
        value = value[4:]
    return value[:120]


class ExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Experience
        fields = ('id', 'title', 'company', 'company_domain', 'employment_type', 'location',
                  'start_date', 'end_date', 'is_current', 'description')

    def validate_company_domain(self, value):
        return _clean_domain(value)

    def validate(self, attrs):
        if attrs.get('is_current'):
            attrs['end_date'] = None
        _validate_date_range(attrs, self.instance)
        return attrs


class EducationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Education
        fields = ('id', 'school', 'school_domain', 'degree', 'field_of_study', 'start_date', 'end_date', 'grade', 'description')

    def validate_school_domain(self, value):
        return _clean_domain(value)

    def validate(self, attrs):
        _validate_date_range(attrs, self.instance)
        return attrs


class PortfolioProjectSerializer(serializers.ModelSerializer):
    technologies = serializers.ListField(
        child=serializers.CharField(max_length=40), required=False, max_length=20
    )
    image = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = PortfolioProject
        fields = ('id', 'title', 'description', 'technologies', 'project_url', 'repo_url', 'image', 'start_date', 'end_date')

    def to_internal_value(self, data):
        # Handle FormData where technologies might be sent as a JSON string
        if hasattr(data, 'get') and data.get('technologies'):
            tech_value = data.get('technologies')
            if isinstance(tech_value, str):
                try:
                    import json
                    data = data.copy()
                    data['technologies'] = json.loads(tech_value)
                except (json.JSONDecodeError, AttributeError):
                    pass
        return super().to_internal_value(data)

    def validate(self, attrs):
        _validate_date_range(attrs, self.instance)
        return attrs


class CertificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certification
        fields = ('id', 'name', 'issuing_organization', 'issuer_domain', 'issue_date', 'expiry_date', 'credential_id', 'credential_url')

    def validate_issuer_domain(self, value):
        return _clean_domain(value)

    def validate(self, attrs):
        _validate_date_range(attrs, self.instance, 'issue_date', 'expiry_date')
        return attrs


class BlockedUserSerializer(serializers.ModelSerializer):
    blocked_user = serializers.SerializerMethodField()

    class Meta:
        model = 'BlockedUser'
        fields = ('id', 'blocked_user', 'reason', 'created_at')
        read_only_fields = ('id', 'blocked_user', 'created_at')

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from .models import BlockedUser
        self.Meta.model = BlockedUser

    def get_blocked_user(self, obj):
        return {
            'id': obj.blocked.user.id,
            'username': obj.blocked.user.username,
            'full_name': obj.blocked.user.get_full_name(),
            'avatar': obj.blocked.avatar.url if obj.blocked.avatar else None,
        }


class BlockedUserCreateSerializer(serializers.Serializer):
    blocked_user_id = serializers.IntegerField()
    reason = serializers.CharField(required=False, allow_blank=True)

    def validate_blocked_user_id(self, value):
        from .models import Profile, BlockedUser
        from .blocking import are_users_blocked
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            blocker_profile = request.user.profile
            try:
                blocked_profile = Profile.objects.get(user_id=value)
            except Profile.DoesNotExist:
                raise serializers.ValidationError("User not found.")
            if blocked_profile == blocker_profile:
                raise serializers.ValidationError("You cannot block yourself.")
            if are_users_blocked(request.user, blocked_profile.user):
                raise serializers.ValidationError("This user is already blocked.")
        return value


from apps.projects.serializers import ProjectSerializer


class ProfileFullSerializer(ProfileSerializer):
    """Full profile with every LinkedIn-style section (used for a single profile, not for lists)."""
    experiences = ExperienceSerializer(many=True, read_only=True)
    education = EducationSerializer(many=True, read_only=True)
    portfolio_projects = PortfolioProjectSerializer(many=True, read_only=True)
    certifications = CertificationSerializer(many=True, read_only=True)
    checklist = serializers.SerializerMethodField()
    # Owned collaborative projects (from projects app)
    owned_projects = serializers.SerializerMethodField()

    class Meta(ProfileSerializer.Meta):
        fields = ProfileSerializer.Meta.fields + (
            'experiences', 'education', 'portfolio_projects', 'certifications', 'checklist', 'owned_projects',
        )

    def get_checklist(self, obj):
        # Only the owner needs the "what's missing" list
        request = self.context.get('request')
        if request and request.user.is_authenticated and request.user == obj.user:
            return obj.completion_checklist()
        return []

    def get_owned_projects(self, obj):
        """Get projects owned by this user."""
        projects = Project.objects.filter(owner=obj.user).select_related('owner').prefetch_related('technologies', 'required_skills')
        return ProjectSerializer(projects, many=True, context=self.context).data


class ProfileUpdateSerializer(serializers.ModelSerializer):
    resume = serializers.FileField(required=False, allow_null=True)
    skills = serializers.ListField(
        child=serializers.DictField(
            child=serializers.CharField(max_length=100)
        ),
        required=False,
        write_only=True,
        help_text="List of {name, proficiency} objects"
    )
    experiences = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        write_only=True,
        help_text="List of experience objects"
    )
    education = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        write_only=True,
        help_text="List of education objects"
    )
    portfolio_projects = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        write_only=True,
        help_text="List of project objects"
    )

    class Meta:
        model = Profile
        fields = (
            'avatar', 'resume', 'headline', 'bio', 'location', 'role', 'experience_level',
            'github_url', 'linkedin_url', 'portfolio_url', 'website_url', 'availability',
            'profile_visibility', 'message_permission', 'show_email_public',
            'show_phone_public', 'show_age_public', 'show_gender_public',
            'show_online_status', 'connection_request_permission',
            'project_visibility', 'search_engine_visibility',
            'skills', 'experiences', 'education', 'portfolio_projects'
        )

    def validate_resume(self, value):
        if value is None:
            return value
        if Path(value.name).suffix.lower() != '.pdf':
            raise serializers.ValidationError('Resume must be a PDF file.')
        if value.size > MAX_RESUME_SIZE:
            raise serializers.ValidationError('Resume must be 5 MB or smaller.')

        position = value.tell()
        try:
            value.seek(0)
            signature = value.read(5)
        finally:
            value.seek(position)
        if signature != b'%PDF-':
            raise serializers.ValidationError('The uploaded file is not a valid PDF.')
        return value

    def update(self, instance, validated_data):
        # Extract nested fields
        skills_data = validated_data.pop('skills', None)
        experiences_data = validated_data.pop('experiences', None)
        education_data = validated_data.pop('education', None)
        projects_data = validated_data.pop('portfolio_projects', None)

        # Update profile fields
        instance = super().update(instance, validated_data)

        # Handle skills
        if skills_data is not None:
            self._update_skills(instance, skills_data)

        # Handle experiences
        if experiences_data is not None:
            self._update_experiences(instance, experiences_data)

        # Handle education
        if education_data is not None:
            self._update_education(instance, education_data)

        # Handle portfolio projects
        if projects_data is not None:
            self._update_projects(instance, projects_data)

        return instance

    def _update_skills(self, profile, skills_data):
        from .models import Skill, UserSkill
        # Get or create skills and update UserSkill
        for skill_data in skills_data:
            name = skill_data.get('name', '').strip()
            proficiency = skill_data.get('proficiency', 'intermediate')
            if not name:
                continue
            skill, _ = Skill.objects.get_or_create(name__iexact=name, defaults={'name': name, 'category': 'other'})
            if skill.name.lower() != name.lower():
                skill.name = name
                skill.save()
            UserSkill.objects.update_or_create(
                profile=profile,
                skill=skill,
                defaults={'proficiency': proficiency}
            )
        # Remove skills not in the list
        provided_names = {s.get('name', '').strip().lower() for s in skills_data if s.get('name')}
        UserSkill.objects.filter(profile=profile).exclude(skill__name__in=provided_names).delete()

    def _update_experiences(self, profile, experiences_data):
        from .models import Experience
        # Clear existing and create new
        profile.experiences.all().delete()
        for exp_data in experiences_data:
            title = exp_data.get('title', '').strip()
            company = exp_data.get('company', '').strip()
            if not title or not company:
                continue
            exp = Experience.objects.create(
                profile=profile,
                title=title,
                company=company,
                employment_type=exp_data.get('employment_type', ''),
                location=exp_data.get('location', ''),
                start_date=exp_data.get('start_date') or None,
                end_date=exp_data.get('end_date') or None,
                is_current=exp_data.get('is_current', False),
                description=exp_data.get('description', ''),
            )
            if exp.is_current:
                exp.end_date = None
                exp.save()

    def _update_education(self, profile, education_data):
        from .models import Education
        # Clear existing and create new
        profile.education.all().delete()
        for edu_data in education_data:
            school = edu_data.get('school', '').strip()
            if not school:
                continue
            Education.objects.create(
                profile=profile,
                school=school,
                degree=edu_data.get('degree', ''),
                field_of_study=edu_data.get('field_of_study', ''),
                start_date=edu_data.get('start_date') or None,
                end_date=edu_data.get('end_date') or None,
                grade=edu_data.get('grade', ''),
                description=edu_data.get('description', ''),
            )

    def _update_projects(self, profile, projects_data):
        from .models import PortfolioProject
        # Clear existing and create new
        profile.portfolio_projects.all().delete()
        for proj_data in projects_data:
            title = proj_data.get('title', '').strip()
            if not title:
                continue
            technologies = proj_data.get('technologies', [])
            if isinstance(technologies, str):
                technologies = [t.strip() for t in technologies.split(',') if t.strip()]
            PortfolioProject.objects.create(
                profile=profile,
                title=title,
                description=proj_data.get('description', ''),
                technologies=technologies,
                project_url=proj_data.get('project_url', ''),
                repo_url=proj_data.get('repo_url', ''),
                image=proj_data.get('image', None),
                start_date=proj_data.get('start_date') or None,
                end_date=proj_data.get('end_date') or None,
            )


class SkillInterestSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    category = serializers.CharField(required=False, allow_blank=True)

    # This is for listing skills and interests for selection