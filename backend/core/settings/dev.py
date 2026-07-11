"""Development settings for RIADAH ERP."""

from django.core.exceptions import ImproperlyConfigured
from .base import *  # noqa: F401, F403

DEBUG = os.environ.get('DJANGO_DEBUG', 'True').lower() == 'true'

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY')
if SECRET_KEY is None:
    raise ImproperlyConfigured(
        'DJANGO_SECRET_KEY environment variable must be set. '
        'Generate one with: python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"'
    )

ALLOWED_HOSTS = os.environ.get('DJANGO_ALLOWED_HOSTS', 'localhost,127.0.0.1,0.0.0.0,testserver').split(',')

CHANNEL_LAYERS = {
    'default': {
        'BACKEND': os.environ.get('CHANNEL_LAYER_BACKEND', 'channels.layers.InMemoryChannelLayer'),
    },
}

# Allow overriding CORS origins via environment variable
if os.environ.get('CORS_ALLOWED_ORIGINS'):
    CORS_ALLOWED_ORIGINS = os.environ.get('CORS_ALLOWED_ORIGINS').split(',')

# Development-specific: allow all origins for static files (frontend on different port)
WHITENOISE_ALLOW_ALL_ORIGINS = True

# Development-specific: disable SSL-only settings (would break http://localhost)
SECURE_SSL_REDIRECT = False
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
if os.environ.get('DB_ENGINE', '') == '':
    DATABASES['default']['NAME'] = 'riadah_dev_db'  # noqa: F405