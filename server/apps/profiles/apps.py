from django.apps import AppConfig


class ProfilesConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.profiles'

    def ready(self):
        """
        Import signal handlers when the application is ready.

        This method is called when the Django application is fully loaded.
        We import the signals module here to ensure that our signal handlers
        are properly registered with Django's signal dispatcher.
        """
        import apps.profiles.signals