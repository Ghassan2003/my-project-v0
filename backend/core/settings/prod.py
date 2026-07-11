"""Production settings for RIADAH ERP."""

from .base import *  # noqa: F401, F403

# Email — must use real SMTP in production (override console default from base.py)
EMAIL_BACKEND = os.environ.get(
    'EMAIL_BACKEND',
    'django.core.mail.backends.smtp.EmailBackend'
)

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

# Production CORS - load from environment variable only
_cors_origins = os.environ.get('CORS_ALLOWED_ORIGINS', '')
if _cors_origins:
    CORS_ALLOWED_ORIGINS = [origin.strip() for origin in _cors_origins.split(',') if origin.strip()]
else:
    CORS_ALLOWED_ORIGINS = []

# Security hardening (SSL-only — overrides base.py non-SSL-safe defaults)
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

CACHES['default'] = {
    'BACKEND': os.environ.get('CACHE_BACKEND', 'django_redis.cache.RedisCache'),
    'LOCATION': os.environ.get('CACHE_LOCATION', 'redis://localhost:6379/1'),
    'TIMEOUT': int(os.environ.get('CACHE_TIMEOUT', 300)),
    'OPTIONS': {'CLIENT_CLASS': 'django_redis.client.DefaultClient'},
}
