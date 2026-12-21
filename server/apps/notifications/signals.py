from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model
from django.contrib.contenttypes.models import ContentType
from .models import Notification
from apps.projects.models import ProjectMember, Project
from apps.profiles.models import UserSkill
from apps.posts.models import Post
from apps.chat.models import Message
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync

User = get_user_model()


@receiver(post_save, sender=ProjectMember)
def project_member_created(sender, instance, created, **kwargs):
    """
    Create a notification when a user joins a project.
    """
    if created:
        # Notify followers of the user who joined the project
        from apps.notifications.models import Notification
        from apps.notifications.views import NotificationListView  # Avoid circular import

        user = instance.user
        project = instance.project

        # Get followers of the user who joined
        follower_relationships = user.followers.all()  # This assumes we have a follower relation

        # For now, we'll create a general notification - in a real app, we'd target specific followers
        # But for the activity feed, we want to show this to people who follow the user

        # Create notification for the actor (the user who joined)
        Notification.objects.create(
            recipient=user,  # In a real feed, this would go to followers
            actor=user,
            verb='project_join',
            description=f'{user.username} joined the project "{project.title}"',
            target_content_type=ContentType.objects.get_for_model(project),
            target_object_id=project.id
        )


@receiver(post_save, sender=UserSkill)
def user_skill_updated(sender, instance, created, **kwargs):
    """
    Create a notification when a user adds or updates a skill.
    """
    if created:  # Only notify on new skill addition, not updates
        user = instance.profile.user
        skill = instance.skill

        Notification.objects.create(
            recipient=user,  # Would go to followers in real implementation
            actor=user,
            verb='skill_added',
            description=f'{user.username} added skill: {skill.name}',
            target_content_type=ContentType.objects.get_for_model(skill),
            target_object_id=skill.id
        )


@receiver(post_save, sender=Post)
def post_created(sender, instance, created, **kwargs):
    """
    Create a notification when a user creates a post (especially project launches/updates).
    """
    if created and instance.post_type in ['launch', 'project_update']:
        user = instance.author

        # If post is tied to a project, include project info
        if instance.target:
            target = instance.target
            if hasattr(target, 'title'):  # It's a project
                Notification.objects.create(
                    recipient=user,  # Would go to followers
                    actor=user,
                    verb='project_shipped',
                    description=f'{user.username} shipped an update to "{target.title}"',
                    target_content_type=ContentType.objects.get_for_model(target),
                    target_object_id=target.id
                )
            else:
                Notification.objects.create(
                    recipient=user,
                    actor=user,
                    verb='post_created',
                    description=f'{user.username} posted a {instance.get_post_type_display()}',
                    target_content_type=ContentType.objects.get_for_model(instance),
                    target_object_id=instance.id
                )
        else:
            Notification.objects.create(
                recipient=user,
                actor=user,
                verb='post_created',
                description=f'{user.username} posted a {instance.get_post_type_display()}',
                target_content_type=ContentType.objects.get_for_model(instance),
                target_object_id=instance.id
            )


@receiver(post_save, sender=Message)
def message_sent(sender, instance, created, **kwargs):
    """
    Send real-time notification when a new message is sent (for the recipient).
    Note: We do NOT create a Notification record for new_message to keep chat messages
    out of the Notifications/Alerts page. They appear as toast notifications and
    update the Messages tab badge instead.
    """
    if created:
        conversation = instance.conversation
        # Get the other participant(s) in the conversation
        participants = conversation.participants.exclude(id=instance.sender.id)

        # Update conversation's updated_at to ensure it appears at top of list
        conversation.save(update_fields=['updated_at'])

        # Push the message itself to every participant's chat socket (shape matches the REST serializer)
        chat_layer = get_channel_layer()
        if chat_layer:
            payload = {
                "id": instance.id,
                "conversation": conversation.id,
                "conversation_id": conversation.id,
                "sender": {
                    "id": instance.sender.id,
                    "username": instance.sender.username,
                    "first_name": instance.sender.first_name,
                    "last_name": instance.sender.last_name,
                },
                "sender_id": instance.sender.id,
                "sender_username": instance.sender.username,
                "content": instance.content,
                "timestamp": instance.timestamp.isoformat(),
                "is_read": instance.is_read,
            }
            for uid in conversation.participants.values_list("id", flat=True):
                async_to_sync(chat_layer.group_send)(
                    f"user_{uid}_chat", {"type": "chat_message", "message": payload}
                )

        for recipient in participants:
            # Send real-time notification via WebSocket for toast + badge update
            channel_layer = get_channel_layer()
            if channel_layer:
                async_to_sync(channel_layer.group_send)(
                    f"user_{recipient.id}_notifications",
                    {
                        "type": "notification_message",
                        "notification": {
                            "id": f"msg_{instance.id}",  # Virtual ID for toast display
                            "verb": "new_message",
                            "description": f'{instance.sender.username}: {instance.content[:100]}{"..." if len(instance.content) > 100 else ""}',
                            "timestamp": instance.timestamp.isoformat(),
                            "is_read": False,
                            "actor": {
                                "id": instance.sender.id,
                                "username": instance.sender.username,
                                "first_name": instance.sender.first_name,
                                "last_name": instance.sender.last_name,
                            },
                            "target": {
                                "id": conversation.id,
                                "type": "conversation",
                            }
                        }
                    }
                )