from rest_framework import generics, permissions, status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.pagination import PageNumberPagination
from django.shortcuts import get_object_or_404
from django.db.models import Q, Count, Case, When, IntegerField
from .models import (
    Skill, Interest, UserSkill, UserInterest, Profile,
    Experience, Education, PortfolioProject, Certification, BlockedUser,
)
from .serializers import (
    SkillSerializer, InterestSerializer, UserSkillSerializer, UserInterestSerializer,
    ProfileSerializer, ProfileUpdateSerializer, ProfileFullSerializer,
    ExperienceSerializer, EducationSerializer, PortfolioProjectSerializer, CertificationSerializer,
    BlockedUserSerializer, BlockedUserCreateSerializer,
)
from .online_status import is_user_online, get_online_users
from django.contrib.auth import get_user_model
from apps.connections.models import Connection
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticatedOrReadOnly
from rest_framework.response import Response
from django.db import transaction
from .blocking import are_users_blocked, cleanup_after_block
from .privacy import are_users_connected, can_view_profile, share_mutual_connection

User = get_user_model()

def can_send_connection_request(sender, receiver):
    """
    Check if sender can send connection request to receiver based on privacy settings.
    Returns tuple (can_send: bool, reason: str)
    """
    if sender == receiver:
        return False, 'self_connection'
    if are_users_blocked(sender, receiver):
        return False, 'blocked'

    profile = getattr(receiver, 'profile', None)
    permission = profile.connection_request_permission if profile else 'connections_only'

    if permission == 'none':
        return False, 'connection_requests_disabled'

    if permission == 'anyone':
        return True, 'allowed'

    if permission == 'connections_only':
        if share_mutual_connection(sender, receiver):
            return True, 'allowed'
        return False, 'not_connected'

    return False, 'connection_requests_disabled'


def can_message_user(sender, receiver):
    """
    Check if sender can message receiver based on privacy settings.
    Returns tuple (can_message: bool, reason: str)
    """
    if sender == receiver:
        return False, 'self_message'

    if are_users_blocked(sender, receiver):
        return False, 'blocked'

    profile = getattr(receiver, 'profile', None)
    permission = profile.message_permission if profile else 'connections_only'

    if permission == 'anyone':
        return True, 'allowed'

    if permission == 'connections_only':
        if are_users_connected(sender, receiver):
            return True, 'allowed'
        return False, 'not_connected'

    return False, 'not_connected'


def can_view_projects(viewer, profile):
    """
    Check if viewer can view projects based on project_visibility setting.
    """
    if profile is None:
        return False

    # Owner can always view
    if getattr(viewer, 'is_authenticated', False) and viewer == profile.user:
        return True
    if getattr(viewer, 'is_authenticated', False) and are_users_blocked(viewer, profile.user):
        return False

    visibility = profile.project_visibility

    if visibility == 'private':
        return False

    if visibility == 'connections_only':
        if not are_users_connected(viewer, profile.user):
            return False

    return True


class DeveloperPagination(PageNumberPagination):
    """Allow the frontend to ask for more developers per page (?page_size=100)."""
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class ProfileListView(generics.ListAPIView):
    """
    List profiles with pagination and advanced filtering.

    This view provides a comprehensive interface for browsing developer profiles with:
    - Pagination (using DRF's PageNumberPagination)
    - Search functionality across multiple fields (username, name, bio, location, etc.)
    - Filtering by role, experience level, availability
    - Skill and interest-based filtering
    - Ordering by date joined (newest first)

    Permissions:
    - Authenticated users can access all features
    - Unauthenticated users have read-only access
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = ProfileSerializer
    pagination_class = DeveloperPagination

    def get_queryset(self):
        viewer = self.request.user if self.request.user.is_authenticated else None
        queryset = Profile.objects.select_related('user').prefetch_related('user_skills__skill', 'user_interests__interest')

        # Apply privacy filtering: exclude private profiles from list view
        # Private profiles are only visible to owner
        queryset = queryset.exclude(profile_visibility='private')

        # For connections_only profiles, only show to authenticated users who are connected
        if not viewer or not viewer.is_authenticated:
            # Unauthenticated users can only see public profiles
            queryset = queryset.filter(profile_visibility='public')
        else:
            # Authenticated users: show public + connections_only where they're connected
            # Get connected user IDs
            connected_user_ids = Connection.objects.filter(
                Q(sender=viewer, status='connected') | Q(receiver=viewer, status='connected')
            ).values_list('sender_id', 'receiver_id')

            # Flatten the connected user IDs
            connected_ids = set()
            for sender_id, receiver_id in connected_user_ids:
                if sender_id != viewer.id:
                    connected_ids.add(sender_id)
                if receiver_id != viewer.id:
                    connected_ids.add(receiver_id)

            # Filter: public profiles OR connections_only profiles where viewer is connected
            from django.db.models import Q as QQ
            queryset = queryset.filter(
                QQ(profile_visibility='public') |
                QQ(profile_visibility='connections_only', user_id__in=connected_ids)
            )

        # Search in various fields if provided
        search = self.request.query_params.get('search')
        if search is None:
            search = self.request.query_params.get('q')
        if search is not None:
            normalized_search = search.casefold()
            matching_roles = [
                value for value, label in Profile.ROLE_CHOICES
                if normalized_search in label.casefold()
            ]
            matching_experience = [
                value for value, label in Profile.EXPERIENCE_LEVEL_CHOICES
                if normalized_search in label.casefold()
            ]
            matching_availability = [
                value for value, label in Profile.AVAILABILITY_CHOICES
                if normalized_search in label.casefold()
            ]
            queryset = queryset.filter(
                Q(user__username__icontains=search) |
                Q(user__full_name__icontains=search) |
                Q(headline__icontains=search) |
                Q(bio__icontains=search) |
                Q(location__icontains=search) |
                Q(role__icontains=search) |
                Q(role__in=matching_roles) |
                Q(experience_level__icontains=search) |
                Q(experience_level__in=matching_experience) |
                Q(availability__icontains=search) |
                Q(availability__in=matching_availability) |
                Q(user_skills__skill__name__icontains=search) |
                Q(user_skills__skill__category__icontains=search)
            ).distinct()

        # Filter by role if provided
        role = self.request.query_params.get('role', None)
        if role is not None:
            queryset = queryset.filter(role=role)

        # Filter by experience level if provided
        experience_level = self.request.query_params.get('experience_level', None)
        if experience_level is not None:
            queryset = queryset.filter(experience_level=experience_level)

        # Filter by availability if provided
        availability = self.request.query_params.get('availability', None)
        if availability is not None:
            queryset = queryset.filter(availability=availability)

        # Filter by skills if provided
        skill_ids = self.request.query_params.getlist('skill_ids', [])
        if skill_ids:
            # Convert to integers, ignoring invalid values
            valid_skill_ids = []
            for skill_id in skill_ids:
                try:
                    valid_skill_ids.append(int(skill_id))
                except ValueError:
                    pass
            if valid_skill_ids:
                queryset = queryset.filter(user_skills__skill_id__in=valid_skill_ids).distinct()

        # Filter by interests if provided
        interest_ids = self.request.query_params.getlist('interest_ids', [])
        if interest_ids:
            # Convert to integers, ignoring invalid values
            valid_interest_ids = []
            for interest_id in interest_ids:
                try:
                    valid_interest_ids.append(int(interest_id))
                except ValueError:
                    pass
            if valid_interest_ids:
                queryset = queryset.filter(user_interests__interest_id__in=valid_interest_ids).distinct()

        # Exclude profiles that have blocked the viewer
        if viewer and hasattr(viewer, 'profile'):
            blocked_by_ids = BlockedUser.objects.filter(
                blocked=viewer.profile
            ).values_list('blocker_id', flat=True)
            queryset = queryset.exclude(id__in=blocked_by_ids)

            # Also exclude profiles the viewer has blocked
            blocked_ids = BlockedUser.objects.filter(
                blocker=viewer.profile
            ).values_list('blocked_id', flat=True)
            queryset = queryset.exclude(id__in=blocked_ids)

        return queryset.order_by('-user__date_joined')


class ProfileDetailView(generics.RetrieveAPIView):
    """
    Retrieve a specific profile by user ID.
    Enforces privacy settings.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = ProfileFullSerializer

    def get_object(self):
        user_id = self.kwargs['user_id']
        user = get_object_or_404(User, id=user_id)
        profile = get_object_or_404(Profile, user=user)

        # Reject anonymous access before invoking any viewer-dependent privacy checks.
        viewer = self.request.user
        if not viewer.is_authenticated and profile.profile_visibility == 'private':
            raise NotFound(detail='Profile not found')

        can_view, reason = can_view_profile(viewer, profile)

        if not can_view:
            # Don't reveal that profile exists if private or blocked
            if reason in ['profile_private', 'blocked', 'not_connected']:
                raise NotFound(detail='Profile not found')
            elif reason == 'authentication_required':
                raise PermissionDenied(detail='Authentication required to view this profile')
            else:
                raise PermissionDenied(detail='You do not have permission to view this profile')

        return profile


class ProfileUpdateView(generics.RetrieveUpdateAPIView):
    """
    Retrieve and update the current user's profile.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = ProfileUpdateSerializer

    def get_object(self):
        return self.request.user.profile

    def retrieve(self, request, *args, **kwargs):
        # Return the full profile (skills, experience, education, projects, ...)
        return Response(ProfileFullSerializer(self.get_object(), context={'request': request}).data)

    def update(self, request, *args, **kwargs):
        partial = True
        instance = self.get_object()
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f'[ProfileUpdateView] Request data keys: {list(request.data.keys())}')
        logger.info(f'[ProfileUpdateView] Request FILES keys: {list(request.FILES.keys())}')
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        instance.refresh_from_db()
        logger.info(f'[ProfileUpdateView] After save, instance.avatar: {instance.avatar}')

        # Sync avatar to User.profile_photo if avatar was updated
        if 'avatar' in request.data and instance.avatar:
            user = request.user
            # Copy the avatar file to user's profile_photo
            user.profile_photo = instance.avatar
            user.save(update_fields=['profile_photo'])
            logger.info(f'[ProfileUpdateView] Synced avatar to user.profile_photo: {user.profile_photo}')

        return Response(ProfileFullSerializer(instance, context={'request': request}).data)


def _section_views(model, serializer):
    """Build list/create and detail/update/delete views for a profile section owned by the current user."""

    class SectionListCreateView(generics.ListCreateAPIView):
        permission_classes = (permissions.IsAuthenticated,)
        serializer_class = serializer
        pagination_class = None

        def get_queryset(self):
            return model.objects.filter(profile=self.request.user.profile)

        def perform_create(self, serializer):
            serializer.save(profile=self.request.user.profile)

    class SectionDetailView(generics.RetrieveUpdateDestroyAPIView):
        permission_classes = (permissions.IsAuthenticated,)
        serializer_class = serializer

        def get_queryset(self):
            return model.objects.filter(profile=self.request.user.profile)

    SectionListCreateView.__name__ = f'{model.__name__}ListCreateView'
    SectionDetailView.__name__ = f'{model.__name__}DetailView'
    return SectionListCreateView, SectionDetailView


ExperienceListCreateView, ExperienceDetailView = _section_views(Experience, ExperienceSerializer)
EducationListCreateView, EducationDetailView = _section_views(Education, EducationSerializer)
PortfolioProjectListCreateView, PortfolioProjectDetailView = _section_views(PortfolioProject, PortfolioProjectSerializer)
CertificationListCreateView, CertificationDetailView = _section_views(Certification, CertificationSerializer)


class SkillListView(generics.ListAPIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = SkillSerializer
    queryset = Skill.objects.all().order_by('name')
    pagination_class = None  # the whole catalogue is small; the profile editor needs all of it


class InterestListView(generics.ListAPIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = InterestSerializer
    queryset = Interest.objects.all().order_by('name')
    pagination_class = None


class UserSkillManageView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        """Add a skill to the user's profile"""
        serializer = UserSkillSerializer(data=request.data)
        if serializer.is_valid():
            skill = serializer.validated_data['skill']
            profile = request.user.profile
            # Check if the user already has this skill
            if UserSkill.objects.filter(profile=profile, skill=skill).exists():
                return Response({'error': 'Skill already added'}, status=status.HTTP_400_BAD_REQUEST)
            user_skill = UserSkill.objects.create(profile=profile, skill=skill, proficiency=serializer.validated_data['proficiency'])
            return Response(UserSkillSerializer(user_skill).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, skill_id):
        """Remove a skill from the user's profile"""
        try:
            user_skill = UserSkill.objects.get(profile=request.user.profile, skill_id=skill_id)
            user_skill.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except UserSkill.DoesNotExist:
            return Response({'error': 'Skill not found'}, status=status.HTTP_404_NOT_FOUND)


class UserInterestManageView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        """Add an interest to the user's profile"""
        serializer = UserInterestSerializer(data=request.data)
        if serializer.is_valid():
            interest = serializer.validated_data['interest']
            profile = request.user.profile
            # Check if the user already has this interest
            if UserInterest.objects.filter(profile=profile, interest=interest).exists():
                return Response({'error': 'Interest already added'}, status=status.HTTP_400_BAD_REQUEST)
            user_interest = UserInterest.objects.create(profile=profile, interest=interest)
            return Response(UserInterestSerializer(user_interest).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, interest_id):
        """Remove an interest from the user's profile"""
        try:
            user_interest = UserInterest.objects.get(profile=request.user.profile, interest_id=interest_id)
            user_interest.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except UserInterest.DoesNotExist:
            return Response({'error': 'Interest not found'}, status=status.HTTP_404_NOT_FOUND)


class DeveloperMatchView(APIView):
    """
    View for finding developer matches based on various criteria.

    This view implements a sophisticated matching algorithm that can find developers
    based on skills, interests, role, experience level, or a combination of these factors.
    The matching algorithm supports different modes:
    - Skills matching: Find developers with specific skills
    - Interests matching: Find developers with specific interests
    - Role matching: Find developers with a specific role
    - Experience matching: Find developers with a specific experience level
    - Combined matching: Score-based matching that considers all specified criteria

    Permissions:
    - Only authenticated users can access this endpoint
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        """
        Find developer matches based on query parameters.

        Args:
            request: HTTP request object containing query parameters

        Query Parameters:
            skill_ids (list): List of skill IDs to match on
            interest_ids (list): List of interest IDs to match on
            role (string): Specific role to match
            experience_level (string): Specific experience level to match
            limit (integer): Maximum number of matches to return (default 10)
            matching_type (string): Matching algorithm to use:
                - 'skills': Match by skills only
                - 'interests': Match by interests only
                - 'role': Match by role only
                - 'experience': Match by experience level only
                - 'combined': Combined scoring algorithm (default)

        Returns:
            Response: JSON object containing:
                - matches: List of matching profiles
                - count: Number of matches found
                - criteria: The search criteria used
        """
        # Get the current user's profile
        user_profile = request.user.profile

        # Get query parameters
        skill_ids = request.query_params.getlist('skill_ids', [])
        interest_ids = request.query_params.getlist('interest_ids', [])
        role = request.query_params.get('role', None)
        experience_level = request.query_params.get('experience_level', None)
        limit = int(request.query_params.get('limit', 10))
        matching_type = request.query_params.get('matching_type', 'combined')

        # Convert string IDs to integers
        # Validate and convert skill and interest IDs from strings to integers
        try:
            skill_ids = [int(id) for id in skill_ids if id.isdigit()]
            interest_ids = [int(id) for id in interest_ids if id.isdigit()]
        except ValueError:
            return Response({'error': 'Invalid skill or interest ID format'},
                          status=status.HTTP_400_BAD_REQUEST)

        # Start with all profiles except the current user's
        # Exclude the current user from match results
        profiles = Profile.objects.exclude(user=request.user)

        # Apply filters based on matching type
        if matching_type == 'skills' and skill_ids:
            # Match by skills - profiles that have at least one of the specified skills
            # Using distinct() to avoid duplicates when a profile has multiple matching skills
            profiles = profiles.filter(user_skills__skill_id__in=skill_ids).distinct()

        elif matching_type == 'interests' and interest_ids:
            # Match by interests - profiles that have at least one of the specified interests
            # Using distinct() to avoid duplicates when a profile has multiple matching interests
            profiles = profiles.filter(user_interests__interest_id__in=interest_ids).distinct()

        elif matching_type == 'role' and role:
            # Match by role - profiles with the specified role
            profiles = profiles.filter(role=role)

        elif matching_type == 'experience' and experience_level:
            # Match by experience level - profiles with the specified experience level
            profiles = profiles.filter(experience_level=experience_level)

        elif matching_type == 'combined':
            # Combined matching with scoring
            # This approach uses a scoring algorithm to rank profiles based on how many
            # of the specified criteria they match
            from django.db.models import Q, Count, Case, When, IntegerField

            # Build query for matching
            # Start with an empty Q object and OR together all matching criteria
            query = Q()

            # Add skill matching
            # If skill IDs are provided, add a condition for matching any of those skills
            if skill_ids:
                query |= Q(user_skills__skill_id__in=skill_ids)

            # Add interest matching
            # If interest IDs are provided, add a condition for matching any of those interests
            if interest_ids:
                query |= Q(user_interests__interest_id__in=interest_ids)

            # Add role matching
            # If a role is specified, add a condition for matching that role
            if role:
                query |= Q(role=role)

            # Add experience level matching
            # If an experience level is specified, add a condition for matching that level
            if experience_level:
                query |= Q(experience_level=experience_level)

            # Apply the query
            # Filter profiles to only those matching at least one criterion
            if query:
                profiles = profiles.filter(query).distinct()

            # If we have specific skills or interests, we can rank by match count
            # This provides a more sophisticated matching that prioritizes profiles
            # matching more of the specified criteria
            if skill_ids or interest_ids:
                # Annotate with match count for sorting
                # Count how many skills and interests each profile matches
                profiles = profiles.annotate(
                    skill_match_count=Count(
                        Case(
                            When(user_skills__skill_id__in=skill_ids, then=1),
                            output_field=IntegerField()
                        )
                    ) if skill_ids else 0,
                    interest_match_count=Count(
                        Case(
                            When(user_interests__interest_id__in=interest_ids, then=1),
                            output_field=IntegerField()
                        )
                    ) if interest_ids else 0
                ).distinct()

                # Order by match count (descending)
                # Profiles with more matches appear first in the results
                order_fields = []
                if skill_ids:
                    order_fields.append('-skill_match_count')
                if interest_ids:
                    order_fields.append('-interest_match_count')
                if order_fields:
                    profiles = profiles.order_by(*order_fields)

        # Limit results
        # Apply the limit parameter to restrict the number of results returned
        profiles = profiles[:limit]

        # Serialize the results
        # Convert the queryset to JSON using the ProfileSerializer
        # Pass the request context for building absolute URLs if needed
        serializer = ProfileSerializer(profiles, many=True, context={'request': request})
        return Response({
            'matches': serializer.data,
            'count': len(serializer.data),
            'criteria': {
                'skill_ids': skill_ids,
                'interest_ids': interest_ids,
                'role': role,
                'experience_level': experience_level,
                'matching_type': matching_type
            }
        })


class BlockedUserListView(generics.ListAPIView):
    """
    List all users blocked by the current user.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = BlockedUserSerializer
    pagination_class = None

    def get_queryset(self):
        return BlockedUser.objects.filter(blocker=self.request.user.profile).select_related('blocked__user')


class BlockedUserCreateView(generics.CreateAPIView):
    """
    Block a user.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = BlockedUserCreateSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        blocked_user_id = serializer.validated_data['blocked_user_id']
        reason = serializer.validated_data.get('reason', '')

        from .models import Profile, BlockedUser
        blocker_profile = request.user.profile
        blocked_profile = get_object_or_404(Profile, user_id=blocked_user_id)

        with transaction.atomic():
            blocked_user, created = BlockedUser.objects.get_or_create(
                blocker=blocker_profile,
                blocked=blocked_profile,
                defaults={'reason': reason},
            )
            cleanup_after_block(request.user, blocked_profile.user)

        return Response(BlockedUserSerializer(blocked_user).data, status=status.HTTP_201_CREATED)


class BlockedUserDeleteView(generics.DestroyAPIView):
    """
    Unblock a user.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = BlockedUserSerializer

    def get_queryset(self):
        return BlockedUser.objects.filter(blocker=self.request.user.profile)

    def get_object(self):
        blocked_user_id = self.kwargs['blocked_user_id']
        return get_object_or_404(self.get_queryset(), blocked__user_id=blocked_user_id)


class BlockRelationView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, user_id):
        if request.user.id == user_id:
            return Response({'error': 'You cannot block yourself.'}, status=status.HTTP_400_BAD_REQUEST)
        blocked_profile = get_object_or_404(Profile, user_id=user_id)
        if are_users_blocked(request.user, blocked_profile.user):
            return Response({'error': 'This user is already blocked.'}, status=status.HTTP_409_CONFLICT)
        blocker_profile = request.user.profile
        reason = (request.data.get('reason') or '').strip()
        with transaction.atomic():
            blocked_user, created = BlockedUser.objects.get_or_create(
                blocker=blocker_profile,
                blocked=blocked_profile,
                defaults={'reason': reason},
            )
            if not created:
                return Response({'error': 'This user is already blocked.'}, status=status.HTTP_409_CONFLICT)
            cleanup_after_block(request.user, blocked_profile.user)
        return Response(BlockedUserSerializer(blocked_user, context={'request': request}).data, status=status.HTTP_201_CREATED)

    def delete(self, request, user_id):
        blocker_profile = request.user.profile
        block = BlockedUser.objects.filter(
            blocker=blocker_profile,
            blocked__user_id=user_id,
        ).first()
        if not block:
            return Response({'error': 'This user is not blocked.'}, status=status.HTTP_404_NOT_FOUND)
        block.delete()
        return Response({'message': 'User unblocked successfully.'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def check_blocked_status(request, user_id):
    try:
        target = get_object_or_404(User, id=user_id)
    except Exception:
        return Response({'error': 'Invalid user.'}, status=status.HTTP_400_BAD_REQUEST)
    return Response({
        'blocked': are_users_blocked(request.user, target),
        'i_blocked_them': BlockedUser.objects.filter(
            blocker=request.user.profile,
            blocked=target.profile,
        ).exists(),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticatedOrReadOnly])
def check_online_status(request, user_id):
    """
    Check if a specific user is currently online.
    Returns: { "user_id": int, "is_online": bool }
    """
    target = get_object_or_404(User, id=user_id)
    if request.user.is_authenticated and are_users_blocked(request.user, target):
        online = False
    else:
        online = is_user_online(user_id)
    return Response({'user_id': user_id, 'is_online': online})


@api_view(['POST'])
@permission_classes([IsAuthenticatedOrReadOnly])
def check_multiple_online_status(request):
    """
    Check online status for multiple users at once.
    Expects: { "user_ids": [1, 2, 3] }
    Returns: { "1": true, "2": false, "3": true }
    """
    user_ids = request.data.get('user_ids', [])
    if not isinstance(user_ids, list):
        return Response({'error': 'user_ids must be a list'}, status=400)

    online_status = get_online_users(user_ids)
    if request.user.is_authenticated:
        blocked_ids = set()
        for target_id in user_ids:
            try:
                target = User.objects.get(id=target_id)
                if are_users_blocked(request.user, target):
                    blocked_ids.add(str(target_id))
            except (User.DoesNotExist, TypeError, ValueError):
                continue
        for target_id in blocked_ids:
            online_status[target_id] = False
    return Response(online_status)