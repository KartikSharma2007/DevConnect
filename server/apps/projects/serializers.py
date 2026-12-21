import json
from rest_framework import serializers
from .models import Project, ProjectMember, ProjectInvitation, ProjectJoinRequest, Task
from django.contrib.auth import get_user_model
from apps.accounts.serializers import UserSerializer
from apps.profiles.models import Skill

User = get_user_model()


ROLE_CHOICES = [
    'frontend', 'backend', 'fullstack', 'mobile', 'uiux', 'devops', 'ai', 'qa', 'pm', 'other',
]


def _parse_json_field(value):
    """Parse JSON string if value is a string, otherwise return as-is."""
    if isinstance(value, str):
        try:
            return json.loads(value)
        except (json.JSONDecodeError, TypeError):
            return value
    return value


class ProjectSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    # Read: list of names. Write: send skill ids in technology_ids / required_skill_ids.
    technologies = serializers.StringRelatedField(many=True, read_only=True)
    required_skills = serializers.StringRelatedField(many=True, read_only=True)
    technology_ids = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(), many=True, write_only=True, required=False, source='technologies'
    )
    required_skill_ids = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(), many=True, write_only=True, required=False, source='required_skills'
    )
    roles_needed = serializers.ListField(
        child=serializers.ChoiceField(choices=ROLE_CHOICES), required=False, max_length=10
    )
    tags = serializers.ListField(
        child=serializers.CharField(max_length=30), required=False, max_length=10
    )
    member_count = serializers.SerializerMethodField()
    task_count = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = (
            'id', 'title', 'short_description', 'full_description', 'image',
            'technologies', 'technology_ids', 'category', 'owner',
            'required_skills', 'required_skill_ids',
            'difficulty', 'status', 'github_url', 'live_url', 'demo_url',
            'team_size', 'time_commitment', 'roles_needed', 'tags',
            'start_date', 'end_date', 'is_open',
            'created_at', 'updated_at', 'member_count', 'task_count'
        )
        read_only_fields = ('owner', 'created_at', 'updated_at')

    def to_internal_value(self, data):
        # Handle FormData JSON strings for array fields
        mutable_data = data
        if hasattr(data, 'dict'):  # QueryDict
            mutable_data = data.dict()
        elif hasattr(data, 'copy'):  # FormData
            mutable_data = {k: v for k, v in data.items()}

        # Parse JSON strings for array fields
        array_fields = ['technology_ids', 'required_skill_ids', 'roles_needed', 'tags']
        for field in array_fields:
            if field in mutable_data:
                mutable_data[field] = _parse_json_field(mutable_data[field])

        # Parse boolean fields
        bool_fields = ['is_open']
        for field in bool_fields:
            if field in mutable_data and isinstance(mutable_data[field], str):
                mutable_data[field] = mutable_data[field].lower() == 'true'

        # Handle empty strings for date fields - convert to None
        date_fields = ['start_date', 'end_date']
        for field in date_fields:
            if field in mutable_data and mutable_data[field] == '':
                mutable_data[field] = None

        return super().to_internal_value(mutable_data)

    def validate(self, attrs):
        start = attrs.get('start_date', getattr(self.instance, 'start_date', None))
        end = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        if start and end and end < start:
            raise serializers.ValidationError({'end_date': 'End date cannot be before the start date.'})
        return attrs

    def get_member_count(self, obj):
        return obj.members.count()

    def get_task_count(self, obj):
        return obj.tasks.count()


class ProjectMemberSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = ProjectMember
        fields = ('id', 'project', 'user', 'role', 'joined_at')
        read_only_fields = ('project', 'user', 'joined_at')


class ProjectDetailSerializer(ProjectSerializer):
    """Single-project response: adds the team and what the current user's relationship to it is."""
    members = ProjectMemberSerializer(many=True, read_only=True)
    technology_list = serializers.SerializerMethodField()
    required_skill_list = serializers.SerializerMethodField()
    is_member = serializers.SerializerMethodField()
    my_join_status = serializers.SerializerMethodField()

    class Meta(ProjectSerializer.Meta):
        fields = ProjectSerializer.Meta.fields + (
            'members', 'technology_list', 'required_skill_list', 'is_member', 'my_join_status',
        )

    def get_technology_list(self, obj):
        return [{'id': s.id, 'name': s.name} for s in obj.technologies.all()]

    def get_required_skill_list(self, obj):
        return [{'id': s.id, 'name': s.name} for s in obj.required_skills.all()]

    def _user(self):
        request = self.context.get('request')
        return request.user if request and request.user.is_authenticated else None

    def get_is_member(self, obj):
        user = self._user()
        return bool(user) and obj.members.filter(user=user).exists()

    def get_my_join_status(self, obj):
        user = self._user()
        if not user:
            return None
        req = obj.join_requests.filter(user=user).first()
        return req.status if req else None


class ProjectInvitationSerializer(serializers.ModelSerializer):
    sender = UserSerializer(read_only=True)
    receiver = UserSerializer(read_only=True)
    receiver_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='receiver',
        write_only=True
    )

    class Meta:
        model = ProjectInvitation
        fields = ('id', 'project', 'sender', 'receiver', 'receiver_id', 'message', 'status', 'created_at', 'updated_at')
        read_only_fields = ('sender', 'status', 'created_at', 'updated_at')


class ProjectJoinRequestSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = ProjectJoinRequest
        fields = ('id', 'project', 'user', 'message', 'status', 'created_at', 'updated_at')
        read_only_fields = ('project', 'user', 'status', 'created_at', 'updated_at')


class TaskSerializer(serializers.ModelSerializer):
    assignee = UserSerializer(read_only=True)
    assignee_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(), source='assignee', write_only=True,
        required=False, allow_null=True
    )
    creator = UserSerializer(read_only=True)

    class Meta:
        model = Task
        fields = ('id', 'project', 'title', 'description', 'status', 'priority', 'assignee', 'assignee_id', 'creator', 'due_date', 'estimated_hours', 'actual_hours', 'created_at', 'updated_at')
        read_only_fields = ('project', 'creator', 'created_at', 'updated_at')

    def validate_assignee_id(self, user):
        if user is None:
            return user
        view = self.context.get('view')
        project_id = self.instance.project_id if self.instance else view.kwargs.get('project_id')
        if not ProjectMember.objects.filter(project_id=project_id, user=user).exists():
            raise serializers.ValidationError('Tasks can only be assigned to project members.')
        return user