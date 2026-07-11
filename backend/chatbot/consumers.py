"""
WebSocket consumer for the chatbot module.
Provides real-time bi-directional communication between the client and the AI assistant.
"""

import json
import logging

from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth import get_user_model

from .translations import (
    CHATBOT_WELCOME,
    CHATBOT_INVALID_JSON,
    CHATBOT_EMPTY_MESSAGE,
    CHATBOT_PROCESSING_ERROR,
)

User = get_user_model()
logger = logging.getLogger(__name__)


@database_sync_to_async
def _validate_jwt_token(token_key):
    """Validate a JWT token string and return the user, or None."""
    if not token_key:
        return None
    try:
        from rest_framework_simplejwt.authentication import JWTAuthentication
        from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
        validated_token = JWTAuthentication().get_validated_token(token_key)
        user_id = validated_token.get('user_id')
        if not user_id:
            return None
        return User.objects.filter(id=user_id, is_active=True).first()
    except (InvalidToken, TokenError):
        return None
    except Exception:
        logger.exception("Unexpected error validating JWT token in chatbot consumer")
        return None


class ChatbotConsumer(AsyncWebsocketConsumer):
    """
    WebSocket consumer that handles real-time chat messages.

    Protocol:
    - Client sends: {"message": "...", "conversation_id": 123 (optional)}
    - Server responds: {"response": "...", "conversation_id": 123, "message_id": 456}

    Authentication:
    - Uses Django Channels AuthMiddlewareStack (via scope['user']).
    - Anonymous users are rejected with close code 4001.
    """

    async def connect(self):
        """Accept the WebSocket connection if the user is authenticated."""
        self.user = None
        self._authenticated = False

        if self.scope.get('ws_auth_pending'):
            # No token in URL — accept and wait for first-message auth
            await self.accept()
            logger.info('WebSocket connected (awaiting first-message auth)')
            return

        # Legacy URL-based auth path
        user = self.scope.get('user')
        if not user or not user.is_authenticated:
            logger.warning('Rejected anonymous WebSocket connection.')
            await self.close(code=4001)
            return

        self.user = user
        self._authenticated = True
        await self._join_and_welcome()

    async def _join_and_welcome(self):
        """Join the user's personal chat group and send welcome."""
        self.group_name = f'chatbot_user_{self.user.id}'

        await self.channel_layer.group_add(
            self.group_name,
            self.channel_name,
        )

        logger.info(
            'WebSocket connected for user %s (group: %s)',
            self.user.username,
            self.group_name,
        )

        await self.send(text_data=json.dumps({
            'type': 'system',
            'message': CHATBOT_WELCOME,
        }, ensure_ascii=False))

    async def disconnect(self, close_code):
        """Remove the user from their chat group on disconnect."""
        group_name = getattr(self, 'group_name', None)
        if group_name:
            await self.channel_layer.group_discard(
                group_name,
                self.channel_name,
            )
            logger.info(
                'WebSocket disconnected for user %s (code: %s)',
                getattr(self, 'user', 'unknown'),
                close_code,
            )

    async def receive(self, text_data):
        """
        Handle incoming messages from the client.

        Expected JSON format:
        {"type": "auth", "token": "..."}  — first-message authentication
        {"message": "...", "conversation_id": 123}  — chat message
        """
        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            if self._authenticated:
                await self.send(text_data=json.dumps({
                    'type': 'error',
                    'message': CHATBOT_INVALID_JSON,
                }, ensure_ascii=False))
            else:
                await self.close(code=4002)
            return

        # Handle first-message JWT auth
        if not self._authenticated:
            if data.get('type') == 'auth' and data.get('token'):
                user = await _validate_jwt_token(data['token'])
                if user:
                    self.user = user
                    self._authenticated = True
                    await self._join_and_welcome()
                else:
                    await self.send(text_data=json.dumps({
                        'type': 'auth_failed',
                        'message': 'Invalid or expired token',
                    }, ensure_ascii=False))
                    await self.close(code=4001)
            else:
                await self.close(code=4002)
            return

        # Authenticated — process chat message
        message_text = data.get('message', '').strip()
        if not message_text:
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': CHATBOT_EMPTY_MESSAGE,
            }, ensure_ascii=False))
            return

        conversation_id = data.get('conversation_id')

        try:
            # Process the message through the chat service (sync → async bridge)
            result = await self._process_message(message_text, conversation_id)

            # Send the response back to the client
            await self.send(text_data=json.dumps({
                'type': 'response',
                'response': result['response'],
                'conversation_id': result['conversation_id'],
                'message_id': result['message_id'],
            }, ensure_ascii=False))

        except Exception as exc:
            logger.error(
                'WebSocket chat error for user %s: %s',
                getattr(self, 'user', 'unknown'),
                str(exc),
                exc_info=True,
            )
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': CHATBOT_PROCESSING_ERROR,
            }, ensure_ascii=False))

    @database_sync_to_async
    def _process_message(self, message_text, conversation_id):
        """
        Bridge to call the synchronous process_chat_message from the chat_service.
        Wrapped with database_sync_to_async to avoid blocking the event loop.
        """
        from .chat_service import process_chat_message

        return process_chat_message(
            user=self.user,
            message=message_text,
            conversation_id=conversation_id,
        )

    async def chat_message(self, event):
        """
        Handler for messages sent via the channel layer (group messages).
        Allows sending messages to the user from outside the consumer.
        """
        await self.send(text_data=json.dumps({
            'type': event.get('type', 'notification'),
            'message': event.get('message', ''),
        }, ensure_ascii=False))
