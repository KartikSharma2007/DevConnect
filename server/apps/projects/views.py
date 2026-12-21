from rest_framework import generics, permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.http import Http404
from django.db import models
from django.db.models import Q
from .models import Project, ProjectMember, ProjectInvitation, ProjectJoinRequest, Task
from .serializers import ProjectSerializer, ProjectDetailSerializer, ProjectMemberSerializer, ProjectInvitationSerializer, ProjectJoinRequestSerializer, TaskSerializer
from django.contrib.auth import get_user_model
from apps.profiles.views import can_view_projects
from apps.profiles.blocking import are_users_blocked

User = get_user_model()


def _response_status(request):
    """Read the accept / reject answer from the request (status is read-only in the serializers)."""
    from rest_framework.exceptions import ValidationError
    value = request.data.get('status')
    if value not in ('accepted', 'rejected'):
        raise ValidationError({'status': "Must be 'accepted' or 'rejected'."})
    return value


class ProjectPagination(PageNumberPagination):
    """Lets the frontend ask for more projects per page (?page_size=60)."""
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class ProjectListView(generics.ListAPIView):
    """
    List all projects with pagination.
    Supports filtering by category, status, difficulty, and search.
    Enforces project visibility based on owner's profile privacy settings.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = ProjectSerializer
    pagination_class = ProjectPagination

    def get_queryset(self):
        viewer = self.request.user if self.request.user.is_authenticated else None
        queryset = Project.objects.select_related('owner', 'owner__profile').prefetch_related('technologies', 'required_skills')

        # Apply project visibility filter based on owner's profile settings
        if not viewer or not viewer.is_authenticated:
            # Unauthenticated users can only see projects from owners with public project_visibility
            queryset = queryset.filter(owner__profile__project_visibility='public')
        else:
            # Authenticated users: see public + connections_only where connected
            from apps.connections.models import Connection
            connected_user_ids = Connection.objects.filter(
                Q(sender=viewer, status='connected') | Q(receiver=viewer, status='connected')
            ).values_list('sender_id', 'receiver_id')

            connected_ids = set()
            for sender_id, receiver_id in connected_user_ids:
                if sender_id != viewer.id:
                    connected_ids.add(sender_id)
                if receiver_id != viewer.id:
                    connected_ids.add(receiver_id)

            from django.db.models import Q as QQ
            queryset = queryset.filter(
                QQ(owner__profile__project_visibility='public') |
                QQ(owner__profile__project_visibility='connections_only', owner_id__in=connected_ids) |
                QQ(owner=viewer)  # Always show own projects
            )

        # Filter by category
        category = self.request.query_params.get('category', None)
        if category is not None:
            queryset = queryset.filter(category=category)

        # Filter by status
        status_param = self.request.query_params.get('status', None)
        if status_param is not None:
            queryset = queryset.filter(status=status_param)

        # Filter by difficulty
        difficulty = self.request.query_params.get('difficulty', None)
        if difficulty is not None:
            queryset = queryset.filter(difficulty=difficulty)

        # Filter by owner
        owner_id = self.request.query_params.get('owner_id', None)
        if owner_id is not None:
            queryset = queryset.filter(owner_id=owner_id)

        # Search in title and description
        search = self.request.query_params.get('search')
        if search is None:
            search = self.request.query_params.get('q')
        if search is not None:
            queryset = queryset.filter(
                Q(title__icontains=search) |
                Q(short_description__icontains=search) |
                Q(full_description__icontains=search) |
                Q(technologies__name__icontains=search) |
                Q(technologies__category__icontains=search) |
                Q(required_skills__name__icontains=search) |
                Q(required_skills__category__icontains=search) |
                Q(status__icontains=search)
            ).distinct()

        # Exclude projects from users who have blocked the viewer
        if viewer and hasattr(viewer, 'profile'):
            from apps.profiles.models import BlockedUser
            blocked_by_ids = BlockedUser.objects.filter(
                blocked=viewer.profile
            ).values_list('blocker__user_id', flat=True)
            queryset = queryset.exclude(owner_id__in=blocked_by_ids)

            # Also exclude projects from users the viewer has blocked
            blocked_ids = BlockedUser.objects.filter(
                blocker=viewer.profile
            ).values_list('blocked__user_id', flat=True)
            queryset = queryset.exclude(owner_id__in=blocked_ids)

        return queryset.order_by('-created_at')


class ProjectDetailView(generics.RetrieveAPIView):
    """
    Retrieve a specific project.
    Enforces project visibility based on owner's profile privacy settings.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = ProjectDetailSerializer
    lookup_field = 'id'

    def get_queryset(self):
        viewer = self.request.user if self.request.user.is_authenticated else None
        queryset = Project.objects.select_related('owner', 'owner__profile').prefetch_related(
            'technologies', 'required_skills', 'members__user'
        )

        if not viewer or not viewer.is_authenticated:
            queryset = queryset.filter(owner__profile__project_visibility='public')
        else:
            from apps.connections.models import Connection
            connected_user_ids = Connection.objects.filter(
                Q(sender=viewer, status='connected') | Q(receiver=viewer, status='connected')
            ).values_list('sender_id', 'receiver_id')

            connected_ids = set()
            for sender_id, receiver_id in connected_user_ids:
                if sender_id != viewer.id:
                    connected_ids.add(sender_id)
                if receiver_id != viewer.id:
                    connected_ids.add(receiver_id)

            from django.db.models import Q as QQ
            queryset = queryset.filter(
                QQ(owner__profile__project_visibility='public') |
                QQ(owner__profile__project_visibility='connections_only', owner_id__in=connected_ids) |
                QQ(owner=viewer)
            )

        # Exclude blocked users
        if viewer and hasattr(viewer, 'profile'):
            from apps.profiles.models import BlockedUser
            blocked_by_ids = BlockedUser.objects.filter(
                blocked=viewer.profile
            ).values_list('blocker__user_id', flat=True)
            queryset = queryset.exclude(owner_id__in=blocked_by_ids)

            blocked_ids = BlockedUser.objects.filter(
                blocker=viewer.profile
            ).values_list('blocked__user_id', flat=True)
            queryset = queryset.exclude(owner_id__in=blocked_ids)

        return queryset


class ProjectCreateView(generics.CreateAPIView):
    """
    Create a new project.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProjectSerializer

    def perform_create(self, serializer):
        try:
            project = serializer.save(owner=self.request.user)
            # The owner is the first member of the team
            ProjectMember.objects.get_or_create(project=project, user=self.request.user, defaults={'role': 'owner'})
        except Exception as e:
            # Log the error for debugging
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Error creating project: {e}", exc_info=True)
            raise


class ProjectUpdateView(generics.UpdateAPIView):
    """
    Update a project (only owner can update).
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProjectSerializer
    lookup_field = 'id'

    def get_queryset(self):
        # Users can only update their own projects
        return Project.objects.filter(owner=self.request.user)


class ProjectDeleteView(generics.DestroyAPIView):
    """
    Delete a project (only owner can delete).
    """
    permission_classes = (permissions.IsAuthenticated,)
    lookup_field = 'id'

    def get_queryset(self):
        # Users can only delete their own projects
        return Project.objects.filter(owner=self.request.user)


class ProjectMemberListView(generics.ListAPIView):
    """
    List all members of a specific project with pagination.
    Supports searching by username.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = ProjectMemberSerializer

    def get_queryset(self):
        project_id = self.kwargs['project_id']
        project = get_object_or_404(
            Project.objects.select_related('owner__profile'),
            id=project_id,
        )
        viewer = self.request.user
        if viewer.is_authenticated and are_users_blocked(viewer, project.owner):
            raise Http404

        owner_profile = getattr(project.owner, 'profile', None)
        can_view = viewer == project.owner or can_view_projects(viewer, owner_profile)
        is_member = viewer.is_authenticated and ProjectMember.objects.filter(
            project=project,
            user=viewer,
        ).exists()
        if not can_view and not is_member:
            raise Http404

        queryset = ProjectMember.objects.filter(project=project).select_related('user').order_by('joined_at', 'pk')

        # Search in username if provided
        search = self.request.query_params.get('search', None)
        if search is not None:
            queryset = queryset.filter(user__username__icontains=search)

        return queryset


class ProjectMemberCreateView(generics.CreateAPIView):
    """
    Add a member to a project.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProjectMemberSerializer

    def create(self, request, *args, **kwargs):
        project = get_object_or_404(Project, id=self.kwargs['project_id'])
        if project.owner_id != request.user.id:
            return Response(
                {'error': 'Only the project owner can add members.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        receiver_id = request.data.get('receiver_id')
        if receiver_id:
            receiver = get_object_or_404(User, id=receiver_id)
            if are_users_blocked(request.user, receiver):
                return Response({'error': 'This user is blocked.'}, status=status.HTTP_403_FORBIDDEN)
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        project_id = self.kwargs['project_id']
        project = get_object_or_404(Project, id=project_id)
        if are_users_blocked(self.request.user, project.owner):
            self.permission_denied(self.request, message="This project is unavailable.")

        from rest_framework.exceptions import ValidationError
        receiver_id = str(self.request.data.get('receiver_id') or '')
        if not receiver_id.isdigit():
            raise ValidationError({'receiver_id': 'Choose a user to add.'})
        receiver = get_object_or_404(User, id=receiver_id)
        if project.members.filter(user=receiver).exists():
            raise ValidationError({'receiver_id': 'This user is already a member.'})
        if serializer.validated_data.get('role') == 'owner':
            raise ValidationError({'role': 'A project can only have one owner.'})
        serializer.save(project=project, user=receiver)


class ProjectInvitationListView(generics.ListAPIView):
    """
    List all invitations for a specific project with pagination.
    Supports searching by sender/receiver username.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProjectInvitationSerializer

    def get_queryset(self):
        project_id = self.kwargs['project_id']
        project = get_object_or_404(Project, id=project_id)
        if project.owner_id != self.request.user.id:
            self.permission_denied(
                self.request,
                message='Only the project owner can view invitations.',
            )
        queryset = ProjectInvitation.objects.filter(project=project).select_related('sender', 'receiver')

        # Search in sender/receiver username if provided
        search = self.request.query_params.get('search', None)
        if search is not None:
            queryset = queryset.filter(
                models.Q(sender__username__icontains=search) |
                models.Q(receiver__username__icontains=search)
            )

        return queryset


class ProjectInvitationCreateView(generics.CreateAPIView):
    """
    Send a project invitation.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProjectInvitationSerializer

    def create(self, request, *args, **kwargs):
        project = get_object_or_404(Project, id=self.kwargs['project_id'])
        if project.owner_id != request.user.id:
            return Response(
                {'error': 'Only the project owner can send invitations.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        project_id = self.kwargs['project_id']
        project = get_object_or_404(Project, id=project_id)
        serializer.save(project=project, sender=self.request.user)


class ProjectInvitationUpdateView(generics.UpdateAPIView):
    """
    Respond to a project invitation (accept or reject).
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProjectInvitationSerializer
    http_method_names = ['patch']
    lookup_field = 'id'

    def get_queryset(self):
        # Users can only update invitations where they are the receiver
        return ProjectInvitation.objects.filter(receiver=self.request.user)

    def perform_update(self, serializer):
        invitation = serializer.instance
        if are_users_blocked(self.request.user, invitation.sender):
            self.permission_denied(self.request, message="This project user is blocked.")
        invitation = serializer.save(status=_response_status(self.request))
        if invitation.status == 'accepted':
            ProjectMember.objects.get_or_create(project=invitation.project, user=invitation.receiver)


class ProjectJoinRequestListView(generics.ListAPIView):
    """
    List all join requests for a specific project with pagination.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProjectJoinRequestSerializer

    def get_queryset(self):
        project_id = self.kwargs['project_id']
        project = get_object_or_404(Project, id=project_id)
        if project.owner_id != self.request.user.id:
            self.permission_denied(
                self.request,
                message='Only the project owner can view join requests.',
            )
        return ProjectJoinRequest.objects.filter(project=project).select_related('user')


class ProjectJoinRequestCreateView(generics.CreateAPIView):
    """
    Create a join request for a project.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProjectJoinRequestSerializer

    def perform_create(self, serializer):
        from rest_framework.exceptions import ValidationError
        project_id = self.kwargs['project_id']
        project = get_object_or_404(Project, id=project_id)
        if are_users_blocked(self.request.user, project.owner):
            raise ValidationError({'error': 'This project user is blocked.'})
        if not project.is_open:
            raise ValidationError({'error': 'This project is not accepting join requests.'})
        if project.members.filter(user=self.request.user).exists():
            raise ValidationError({'error': 'You are already a member of this project.'})
        if ProjectJoinRequest.objects.filter(project=project, user=self.request.user).exists():
            raise ValidationError({'error': 'You have already sent a join request for this project.'})
        serializer.save(project=project, user=self.request.user)


class ProjectJoinRequestUpdateView(generics.UpdateAPIView):
    """
    Respond to a project join request (accept or reject).
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProjectJoinRequestSerializer
    http_method_names = ['patch']
    lookup_field = 'id'

    def get_queryset(self):
        # Users can only update join requests for their own projects
        return ProjectJoinRequest.objects.filter(project__owner=self.request.user)

    def perform_update(self, serializer):
        join_request_instance = serializer.instance
        if are_users_blocked(self.request.user, join_request_instance.user):
            self.permission_denied(self.request, message="This project user is blocked.")
        join_request = serializer.save(status=_response_status(self.request))
        if join_request.status == 'accepted':
            ProjectMember.objects.get_or_create(project=join_request.project, user=join_request.user)


# Task Views
class TaskListView(generics.ListCreateAPIView):
    """
    List all tasks for a specific project or create a new task in a project.
    """
    serializer_class = TaskSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        project_id = self.kwargs['project_id']
        project = get_object_or_404(Project, id=project_id)
        if are_users_blocked(self.request.user, project.owner):
            return Task.objects.none()
        # Only allow project members to view tasks
        if not ProjectMember.objects.filter(project=project, user=self.request.user).exists():
            # If the user is not a member, return empty queryset (or we could raise permission denied)
            return Task.objects.none()
        return Task.objects.filter(project=project).select_related('assignee', 'creator')

    def perform_create(self, serializer):
        project_id = self.kwargs['project_id']
        project = get_object_or_404(Project, id=project_id)
        if are_users_blocked(self.request.user, project.owner):
            self.permission_denied(self.request, message="This project is unavailable.")
        # Only allow project members to create tasks
        if not ProjectMember.objects.filter(project=project, user=self.request.user).exists():
            self.permission_denied(
                self.request,
                message="You must be a member of the project to create tasks."
            )
        serializer.save(project=project, creator=self.request.user)


class TaskDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Retrieve, update or delete a specific task.
    """
    serializer_class = TaskSerializer
    permission_classes = (permissions.IsAuthenticated,)
    lookup_field = 'id'

    def get_queryset(self):
        project_id = self.kwargs['project_id']
        project = get_object_or_404(Project, id=project_id)
        if are_users_blocked(self.request.user, project.owner):
            return Task.objects.none()
        # Only allow project members to access tasks
        if not ProjectMember.objects.filter(project=project, user=self.request.user).exists():
            return Task.objects.none()
        return Task.objects.filter(project=project).select_related('assignee', 'creator')

    def perform_update(self, serializer):
        # Only allow project members to update tasks
        task = self.get_object()
        if not ProjectMember.objects.filter(project=task.project, user=self.request.user).exists():
            self.permission_denied(
                self.request,
                message="You must be a member of the project to update tasks."
            )
        serializer.save()

    def perform_destroy(self, instance):
        # Only allow project owner or task creator to delete tasks
        if not (instance.project.owner == self.request.user or instance.creator == self.request.user):
            self.permission_denied(
                self.request,
                message="Only the project owner or task creator can delete tasks."
            )
        instance.delete()