"""Development settings for RIADAH ERP."""

from .base import *  # noqa: F401, F403

DEBUG = True

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', 'django-insecure-dev-only-not-for-production')

ALLOWED_HOSTS = os.environ.get('DJANGO_ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',')

CHANNEL_LAYERS = {
    'default': {
        'BACKEND': os.environ.get('CHANNEL_LAYER_BACKEND', 'channels.layers.InMemoryChannelLayer'),
    },
}

# Allow overriding CORS origins via environment variable
if os.environ.get('CORS_ORIGIN'):
    CORS_ALLOWED_ORIGINS = os.environ.get('CORS_ORIGIN').split(',')

DATABASES['default']['NAME'] = 'riadah_dev_db'  # noqa: F405
