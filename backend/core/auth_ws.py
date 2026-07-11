"""
JWT-based WebSocket authentication middleware for Django Channels.
Supports two authentication methods:
1. (Legacy) Query parameter: ws://host/ws/notifications/?token=JWT_TOKEN
2. (Preferred) First-message auth: client sends {"type": "auth", "token": "..."}
   after WebSocket opens. The consumer handles verification.
"""

from channels.db import database_sync_to_async
from channels.middleware import BaseMiddleware
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

User = get_user_model()


@database_sync_to_async
def get_user_from_token(token_key):
    """Validate JWT and return user, or None if invalid."""
    if not token_key:
        return None
    try:
        # Validate the token
        validated_token = JWTAuthentication().get_validated_token(token_key)
        user_id = validated_token.get('user_id')
        if not user_id:
            return None
        return User.objects.filter(id=user_id, is_active=True).first()
    except (InvalidToken, TokenError, Exception):
        return None


class JWTWSAuthMiddleware(BaseMiddleware):
    """
    Middleware that authenticates WebSocket connections using a JWT token
    passed as a query parameter (?token=...).
    """

    async def __call__(self, scope, receive, send):
        # NOTE (known limitation): Passing JWT via query string means the token
        # can appear in server access logs and browser history. For production,
        # prefer cookie-based WebSocket authentication. This mechanism is kept
        # for backward compatibility with the existing frontend implementation.
        # Extract token from query string
        query_string = scope.get('query_string', b'').decode('utf-8')
        token = None
        for param in query_string.split('&'):
            if param.startswith('token='):
                token = param.split('=', 1)[1]
                break

        if token:
            scope['user'] = await get_user_from_token(token)
            scope['ws_auth_pending'] = False
        else:
            # No token in URL — client will send it via first message
            scope['user'] = None
            scope['ws_auth_pending'] = True
        return await super().__call__(scope, receive, send)


def JWTWSAuthMiddlewareStack(inner):
    """Convenience function for ASGI application stacking."""
    return JWTWSAuthMiddleware(inner)