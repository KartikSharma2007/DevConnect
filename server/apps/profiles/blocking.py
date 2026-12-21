from django.db.models import Q
from apps.connections.models import Connection, Follow
from apps.notifications.models import Notification
from apps.chat.models import Conversation, ConversationParticipant
from apps.projects.models import ProjectMember, ProjectJoinRequest, ProjectInvitation


def get_profile(user):
    if hasattr(user, 'profile'):
        return user.profile
    return None


def are_users_blocked(user_a, user_b):
    from .models import BlockedUser
    profile_a = get_profile(user_a)
    profile_b = get_profile(user_b)
    if not profile_a or not profile_b:
        return False
    return BlockedUser.objects.filter(
        Q(blocker=profile_a, blocked=profile_b) |
        Q(blocker=profile_b, blocked=profile_a)
    ).exists()


def cleanup_after_block(blocker, blocked):
    users = Q(sender=blocker, receiver=blocked) | Q(sender=blocked, receiver=blocker)
    Connection.objects.filter(users).delete()
    Follow.objects.filter(
        Q(follower=blocker, followed=blocked) |
        Q(follower=blocked, followed=blocker)
    ).delete()
    Notification.objects.filter(
        Q(recipient=blocker, actor=blocked) |
        Q(recipient=blocked, actor=blocker),
        verb__in=['connection_request', 'connection_accepted', 'project_invitation', 'project_join_request', 'project_acceptance']
    ).delete()
    ProjectMember.objects.filter(project__owner=blocked, user=blocker).delete()
    ProjectMember.objects.filter(project__owner=blocker, user=blocked).delete()
    shared_project_ids = ProjectMember.objects.filter(user=blocker).values_list('project_id', flat=True).intersection(
        ProjectMember.objects.filter(user=blocked).values_list('project_id', flat=True)
    )
    ProjectMember.objects.filter(
        project_id__in=shared_project_ids,
        user__in=[blocker, blocked],
    ).delete()
    ProjectJoinRequest.objects.filter(
        Q(project__owner=blocker, user=blocked) |
        Q(project__owner=blocked, user=blocker)
    ).delete()
    ProjectInvitation.objects.filter(
        Q(sender=blocker, receiver=blocked) |
        Q(sender=blocked, receiver=blocker)
    ).delete()
