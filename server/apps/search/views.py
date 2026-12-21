import uuid

from django.contrib.auth import get_user_model
from django.db.models import Count, Max, Q
from rest_framework import permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import HelpSupport
from apps.chat.models import Conversation, Message
from apps.profiles.models import BlockedUser, Skill
from apps.profiles.views import ProfileListView
from apps.projects.views import ProjectListView

User = get_user_model()
MAX_QUERY_LENGTH = 100
RESULT_LIMIT = 6
RECENT_SEARCH_LIMIT = 10


def _validated_query(value):
    if not isinstance(value, str):
        raise ValidationError({'q': 'Search query must be text.'})

    query = value.strip()
    if len(query) > MAX_QUERY_LENGTH:
        raise ValidationError({'q': f'Search query must be {MAX_QUERY_LENGTH} characters or fewer.'})
    if any(not character.isprintable() for character in query):
        raise ValidationError({'q': 'Search query contains unsupported characters.'})
    return query


def _absolute_image_url(image, request):
    if not image:
        return None
    return request.build_absolute_uri(image.url)


def _profile_queryset(request):
    view = ProfileListView()
    view.request = request
    return view.get_queryset().filter(user__is_active=True)


def _project_queryset(request):
    view = ProjectListView()
    view.request = request
    return view.get_queryset().filter(owner__is_active=True)


def _developer_result(profile, request):
    user = profile.user
    full_name = user.full_name or ' '.join(
        part for part in (user.first_name, user.last_name) if part
    ) or user.username
    skills = [
        user_skill.skill.name
        for user_skill in profile.user_skills.all()[:4]
    ]
    return {
        'type': 'developer',
        'id': user.id,
        'username': user.username,
        'name': full_name,
        'role': profile.get_role_display() if profile.role else '',
        'headline': profile.headline,
        'skills': skills,
        'location': profile.location,
        'experience': profile.get_experience_level_display() if profile.experience_level else '',
        'availability': profile.get_availability_display() if profile.availability else '',
        'avatar': _absolute_image_url(profile.avatar or user.profile_photo, request),
        'to': f'/developers/{user.username}',
    }


def _project_result(project, request):
    return {
        'type': 'project',
        'id': project.id,
        'name': project.title,
        'description': project.short_description,
        'technologies': [skill.name for skill in project.technologies.all()[:4]],
        'required_skills': [skill.name for skill in project.required_skills.all()[:4]],
        'status': project.get_status_display(),
        'thumbnail': _absolute_image_url(project.image, request),
        'to': f'/projects/{project.id}',
    }


def _visible_conversations(user):
    blocked_ids = list(
        BlockedUser.objects.filter(blocker__user=user).values_list('blocked__user_id', flat=True)
    )
    blocked_ids.extend(
        BlockedUser.objects.filter(blocked__user=user).values_list('blocker__user_id', flat=True)
    )

    conversations = (
        Conversation.objects.filter(participants=user)
        .annotate(last_activity=Max('messages__timestamp'))
        .filter(last_activity__isnull=False)
    )
    if blocked_ids:
        conversations = conversations.exclude(participants__id__in=blocked_ids).distinct()
    return conversations


def _message_results(user, query, request):
    conversations = _visible_conversations(user)
    matching_username_conversations = conversations.filter(
        participants__in=User.objects.filter(username__icontains=query).exclude(id=user.id)
    ).values_list('id', flat=True)
    messages = (
        Message.objects.filter(conversation__in=conversations)
        .filter(
            Q(content__icontains=query) |
            Q(conversation_id__in=matching_username_conversations)
        )
        .select_related('sender', 'conversation')
        .prefetch_related('conversation__participants__profile')
        .order_by('-timestamp')
        .distinct()[:RESULT_LIMIT]
    )

    results = []
    for message in messages:
        other = next(
            (participant for participant in message.conversation.participants.all() if participant.id != user.id),
            None,
        )
        other_name = ''
        other_username = ''
        other_avatar = None
        if other:
            other_name = other.full_name or ' '.join(
                part for part in (other.first_name, other.last_name) if part
            ) or other.username
            other_username = other.username
            other_profile = getattr(other, 'profile', None)
            if other_profile:
                other_avatar = _absolute_image_url(other_profile.avatar or other.profile_photo, request)

        results.append({
            'type': 'message',
            'id': message.id,
            'conversation_id': message.conversation_id,
            'sender': message.sender.get_full_name() or message.sender.username,
            'username': other_username,
            'name': other_name,
            'snippet': message.content[:160],
            'timestamp': message.timestamp.isoformat(),
            'avatar': other_avatar,
            'to': f'/messages/{message.conversation_id}',
        })
    return results


def _recent_searches(user):
    if not user or not user.is_authenticated:
        return []
    settings = HelpSupport.objects.filter(user=user).only('recent_searches').first()
    if not settings:
        return []
    return settings.recent_searches


class GlobalSearchView(APIView):
    """Search public/visible developers, projects, skills, and the requester's chats."""
    permission_classes = (permissions.AllowAny,)

    def get(self, request):
        query = _validated_query(request.query_params.get('q', ''))
        results = {
            'developers': [],
            'projects': [],
            'skills': [],
            'messages': [],
        }
        suggestions = {'developers': [], 'projects': []}

        if query:
            profiles = (
                _profile_queryset(request)
                .exclude(user=request.user) if request.user.is_authenticated
                else _profile_queryset(request)
            )
            results['developers'] = [
                _developer_result(profile, request)
                for profile in profiles[:RESULT_LIMIT]
            ]
            projects = _project_queryset(request)
            results['projects'] = [
                _project_result(project, request)
                for project in projects[:RESULT_LIMIT]
            ]
            results['skills'] = [
                {
                    'type': 'skill',
                    'id': skill.id,
                    'name': skill.name,
                    'category': skill.get_category_display() if skill.category else 'Skill',
                    'to': f'/developers?search={skill.name}',
                }
                for skill in Skill.objects.filter(
                    Q(name__icontains=query) | Q(category__icontains=query)
                ).order_by('name')[:RESULT_LIMIT]
            ]
            if request.user.is_authenticated:
                results['messages'] = _message_results(request.user, query, request)
        else:
            profiles = _profile_queryset(request)
            if request.user.is_authenticated:
                profiles = profiles.exclude(user=request.user)
            suggestions['developers'] = [
                _developer_result(profile, request)
                for profile in profiles.order_by('-profile_completion')[:4]
            ]
            suggestions['projects'] = [
                _project_result(project, request)
                for project in _project_queryset(request)
                .filter(status__in=['recruiting', 'active'], is_open=True)
                .order_by('-updated_at')[:4]
            ]

        popular_searches = [
            {
                'id': skill.id,
                'query': skill.name,
                'category': skill.get_category_display() if skill.category else 'Skill',
            }
            for skill in Skill.objects.annotate(
                developer_count=Count(
                    'profiles',
                    filter=Q(profiles__profile_visibility='public'),
                    distinct=True,
                )
            ).filter(developer_count__gt=0).order_by('-developer_count', 'name')[:6]
        ]

        return Response({
            'query': query,
            'results': results,
            'suggestions': suggestions,
            'popular_searches': popular_searches,
            'recent_searches': _recent_searches(request.user),
        })


class RecentSearchView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        return Response({'recent_searches': _recent_searches(request.user)})

    def post(self, request):
        query = _validated_query(request.data.get('query'))
        if not query:
            raise ValidationError({'query': 'A non-empty search query is required.'})

        settings, _ = HelpSupport.objects.get_or_create(user=request.user)
        recent = list(settings.recent_searches)
        recent = [
            item for item in recent
            if item.get('query', '').casefold() != query.casefold()
        ]
        recent.insert(0, {'id': uuid.uuid4().hex, 'query': query})
        settings.recent_searches = recent[:RECENT_SEARCH_LIMIT]
        settings.save(update_fields=['recent_searches', 'updated_at'])
        return Response({'recent_searches': settings.recent_searches}, status=status.HTTP_200_OK)

    def delete(self, request):
        settings = HelpSupport.objects.filter(user=request.user).first()
        if settings:
            settings.recent_searches = []
            settings.save(update_fields=['recent_searches', 'updated_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)


class RecentSearchDetailView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request, entry_id):
        settings = HelpSupport.objects.filter(user=request.user).first()
        if not settings:
            return Response(status=status.HTTP_404_NOT_FOUND)

        recent = list(settings.recent_searches)
        remaining = [item for item in recent if item.get('id') != entry_id]
        if len(remaining) == len(recent):
            return Response(status=status.HTTP_404_NOT_FOUND)

        settings.recent_searches = remaining
        settings.save(update_fields=['recent_searches', 'updated_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)
