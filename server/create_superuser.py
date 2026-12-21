import os
import sys
import django

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
sys.path.append('/D/Documents/Visual Code/DevConnect/server')
django.setup()

from django.contrib.auth import get_user_model
User = get_user_model()

# Update alice_dev to be a superuser
try:
    u = User.objects.get(username='alice_dev')
    u.is_staff = True
    u.is_superuser = True
    u.save()
    print('Successfully updated alice_dev to superuser')
except User.DoesNotExist:
    print('User alice_dev does not exist')