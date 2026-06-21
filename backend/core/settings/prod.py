"""Production settings for RIADAH ERP."""

from .base import *  # noqa: F401, F403

if not SECRET_KEY:
    raise ValueError('DJANGO_SECRET_KEY must be set in production environment')

DEBUG = False

ALLOWED_HOSTS = os.environ.get('DJANGO_ALLOWED_HOSTS', 'localhost').split(',')

CHANNEL_LAYERS = {
    'default': {
        'BACKEND': os.environ.get('CHANNEL_LAYER_BACKEND', 'channels_redis.core.RedisChannelLayer'),
        'CONFIG': {
            'hosts': [os.environ.get('REDIS_URL', 'redis://localhost:6379')],
        },
    },
}

# Production CORS - override via environment variable
if os.environ.get('CORS_ORIGIN'):
    CORS_ALLOWED_ORIGINS = os.environ.get('CORS_ORIGIN').split(',')
else:
    CORS_ALLOWED_ORIGINS = [
        "https://your-render-domain.onrender.com",
        "https://your-custom-domain.com",
    ]

CACHES['default'] = {
    'BACKEND': os.environ.get('CACHE_BACKEND', 'django_redis.cache.RedisCache'),
    'LOCATION': os.environ.get('CACHE_LOCATION', 'redis://localhost:6379/1'),
    'TIMEOUT': int(os.environ.get('CACHE_TIMEOUT', 300)),
    'OPTIONS': {'CLIENT_CLASS': 'django_redis.client.DefaultClient'},
}
