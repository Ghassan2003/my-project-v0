"""
WebSocket consumers for real-time notifications - ERP System.
Handles WebSocket connections per user and delivers notifications
as they are created via Django's channel layer.
"""

import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from django.contrib.auth import get_user_model

User = get_user_model()
logger = logging.getLogger(__name__)


@database_sync_to_async
def _validate_jwt_token(token_key):
    """Validate a JWT token string and return the user, or None."""
    if not token_key:
        return None
    try:
        validated_token = JWTAuthentication().get_validated_token(token_key)
        user_id = validated_token.get('user_id')
        if not user_id:
            return None
        return User.objects.filter(id=user_id, is_active=True).first()
    except (InvalidToken, TokenError):
        return None
    except Exception:
        logger.exception("Unexpected error validating JWT token in notification consumer")
        return None


class NotificationConsumer(AsyncWebsocketConsumer):
    """
    WebSocket consumer that delivers real-time notifications to authenticated users.

    Each user connects to a personal group (notifications_{user_id}).
    When a new notification is created for that user, it is pushed
    to the group and delivered to all active WebSocket connections.
    """

    async def connect(self):
        """Accept the WebSocket connection for authenticated users only."""
        self.user = None
        self._authenticated = False

        if self.scope.get('ws_auth_pending'):
            # No token in URL — accept and wait for first-message auth
            await self.accept()
            logger.info("WebSocket connected (awaiting first-message auth)")
            return

        # Legacy URL-based auth path
        user = self.scope.get('user')
        if not user or user.is_anonymous:
            await self.close(code=4001)
            return

        self.user = user
        self._authenticated = True
        await self._join_and_confirm()

    async def receive(self, text_data):
        """Handle incoming messages, including first-message JWT auth."""
        if self._authenticated:
            return  # No further text messages expected for notifications

        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            await self.close(code=4002)
            return

        if data.get('type') == 'auth' and data.get('token'):
            user = await _validate_jwt_token(data['token'])
            if user:
                self.user = user
                self._authenticated = True
                await self._join_and_confirm()
            else:
                await self.send(text_data=json.dumps({
                    'type': 'auth_failed',
                    'message': 'Invalid or expired token',
                }))
                await self.close(code=4001)
        else:
            await self.close(code=4002)

    async def _join_and_confirm(self):
        """Join the user's notification group and send initial data."""
        self.group_name = f'notifications_{self.user.id}'
        await self.channel_layer.group_add(
            self.group_name,
            self.channel_name
        )

        logger.info(
            "WebSocket connected for user %s (id=%s)",
            self.user.username, self.user.id
        )

        unread_count = await self._get_unread_count()
        await self.send(text_data=json.dumps({
            'type': 'connection_established',
            'user_id': self.user.id,
            'unread_count': unread_count,
        }))

    async def disconnect(self, close_code):
        """Remove the user from the notification group on disconnect."""
        if hasattr(self, 'group_name'):
            await self.channel_layer.group_discard(
                self.group_name,
                self.channel_name
            )
            logger.info(
                "WebSocket disconnected for user %s (code=%s)",
                getattr(self, 'user', 'unknown'), close_code
            )

    async def send_notification(self, event):
        """
        Receive notification data from the channel layer and forward
        it to the WebSocket client as JSON.
        """
        await self.send(text_data=json.dumps(event['data']))

    async def notify_unread_count(self, event):
        """
        Receive unread count updates from the channel layer and forward
        them to the WebSocket client.
        """
        await self.send(text_data=json.dumps({
            'type': 'unread_count_update',
            'unread_count': event['count'],
        }))

    @database_sync_to_async
    def _get_unread_count(self):
        """Fetch the user's unread notification count from the database."""
        from .models import Notification
        return Notification.objects.filter(
            recipient_id=self.user.id,
            is_read=False,
        ).count()
