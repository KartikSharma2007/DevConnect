from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.contrib.auth import get_user_model
from .models import Profile, UserSkill, Experience, Education, PortfolioProject

User = get_user_model()


@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    """
    Create a profile for a new user when the user is created.

    This signal handler ensures that every user has an associated profile.
    It is triggered after a User model instance is saved.

    Args:
        sender: The model class (User) that sent the signal
        instance: The actual User instance that was saved
        created: Boolean indicating if a new record was created
        **kwargs: Additional keyword arguments
    """
    if created:
        Profile.objects.create(user=instance)


@receiver(post_save, sender=User)
def save_user_profile(sender, instance, **kwargs):
    """
    Save the user's profile when the user is saved.

    This signal handler ensures that the profile is saved whenever
    the user model is saved, keeping the profile in sync with the user.

    Args:
        sender: The model class (User) that sent the signal
        instance: The actual User instance that was saved
        **kwargs: Additional keyword arguments
    """
    instance.profile.save()


def _refresh_profile_strength(sender, instance, **kwargs):
    """Recalculate the profile strength whenever a section item is added or removed."""
    profile = Profile.objects.filter(pk=instance.profile_id).first()
    if profile:
        profile.save()


for _model in (UserSkill, Experience, Education, PortfolioProject):
    post_save.connect(_refresh_profile_strength, sender=_model, weak=False,
                      dispatch_uid=f'profile_strength_save_{_model.__name__}')
    post_delete.connect(_refresh_profile_strength, sender=_model, weak=False,
                        dispatch_uid=f'profile_strength_delete_{_model.__name__}')