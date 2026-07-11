"""
Central RAG (Retrieval-Augmented Generation) chat service for RIADAH ERP.
Orchestrates message processing, intent classification, and response generation.
Updated to support the full 23-app module structure.
"""

import logging

from .models import Conversation, Message
from .intent_classifier import intent_classifier
from .smart_query_engine import smart_query_engine
from .ai_service import generate_response
from .translations import (
    GREETING_TEMPLATE,
    FAREWELL_TEMPLATE,
    FALLBACK_DIRECT_RESPONSE,
    DEFAULT_CONVERSATION_TITLE,
    ERP_MODULES_LIST,
)

logger = logging.getLogger(__name__)

# Intents that should be routed to the smart query engine for data lookups
DATA_QUERY_INTENTS = {
    'sales_query',
    'hr_query',
    'financial_query',
    'purchases_query',
    'crm_query',
    'projects_query',
    'pos_query',
    'payroll_query',
}

# Intents that should be handled directly without AI
DIRECT_RESPONSE_INTENTS = {
    'greeting',
    'farewell',
}


def process_chat_message(user, message, conversation_id=None):
    """
    Process a user's chat message through the full pipeline.

    Pipeline:
    1. Get or create a conversation for the user.
    2. Save the user's message.
    3. Classify the intent of the message.
    4. Route to the appropriate handler:
       - Direct intents (greeting, farewell) → canned responses.
       - Data query intents → SmartQueryEngine for SQL-based lookups.
       - General questions → AI service (HuggingFace LLM).
    5. Save the assistant's response.
    6. Return a result dict.

    Args:
        user: The authenticated User instance.
        message: The user's message text (str).
        conversation_id: Optional conversation ID to continue an existing conversation.

    Returns:
        dict: {
            'response': str,
            'conversation_id': int,
            'message_id': int,
        }
    """
    # ── Step 1: Get or create conversation ────────────────────────────
    conversation = _get_or_create_conversation(user, conversation_id, message)

    # ── Step 2: Save user message ─────────────────────────────────────
    user_message = Message.objects.create(
        conversation=conversation,
        role='user',
        content=message,
    )

    # ── Step 3: Classify intent ───────────────────────────────────────
    intent, confidence = intent_classifier.predict(message)
    logger.info(
        'Intent classified for user %s: "%s" (confidence: %.2f)',
        user.username,
        intent,
        confidence,
    )

    # ── Step 4: Route to appropriate handler ───────────────────────────
    if intent in DIRECT_RESPONSE_INTENTS:
        response_text = _get_direct_response(intent, user)

    elif intent in DATA_QUERY_INTENTS:
        from .company_utils import get_company_context
        company_context = get_company_context(user)
        response_text = smart_query_engine.process_query(
            user=user,
            query_text=message,
            intent=intent,
            company_context=company_context,
        )

    else:
        # General question → AI service
        context = _build_context(user, conversation)
        response_text = generate_response(
            prompt=message,
            context=context,
        )

    # ── Step 5: Save assistant response ───────────────────────────────
    assistant_message = Message.objects.create(
        conversation=conversation,
        role='assistant',
        content=response_text,
    )

    # ── Step 6: Return result ─────────────────────────────────────────
    return {
        'response': response_text,
        'conversation_id': conversation.id,
        'message_id': assistant_message.id,
    }


def _get_or_create_conversation(user, conversation_id, first_message):
    """
    Retrieve an existing conversation or create a new one.
    """
    if conversation_id:
        try:
            conversation = Conversation.objects.get(
                id=conversation_id,
                user=user,
                is_active=True,
            )
            return conversation
        except Conversation.DoesNotExist:
            logger.warning(
                'Conversation %s not found or inactive for user %s. Creating new one.',
                conversation_id,
                user.username,
            )

    # Generate a title from the first message (first 50 chars)
    title = (first_message[:50] + '...') if first_message and len(first_message) > 50 else (first_message or DEFAULT_CONVERSATION_TITLE)

    conversation = Conversation.objects.create(
        user=user,
        title=title,
    )
    return conversation


def _get_direct_response(intent, user):
    """Return a canned Arabic response for direct intents using centralized translations."""
    name = user.first_name or user.username

    templates = {
        'greeting': GREETING_TEMPLATE,
        'farewell': FAREWELL_TEMPLATE,
    }
    template = templates.get(intent)
    if template:
        return template.format(name=name)
    return FALLBACK_DIRECT_RESPONSE


# Maximum characters for the conversation context sent to the AI
MAX_CONTEXT_CHARS = 3000


def _build_context(user, conversation):
    """
    Build a context string for the AI service containing
    user info and recent conversation history.

    Respects MAX_CONTEXT_CHARS to avoid exceeding the LLM token limit.
    Messages are trimmed from the oldest if the total exceeds the limit.
    """
    context_parts = []

    # User role info
    role_display = user.get_role_display() if hasattr(user, 'get_role_display') else (user.role or 'مستخدم')
    context_parts.append(f'دور المستخدم: {role_display}')
    context_parts.append(f'اسم المستخدم: {user.username}')

    # ERP modules available
    context_parts.append(ERP_MODULES_LIST)

    # Recent conversation history — trim to fit within MAX_CONTEXT_CHARS
    recent_messages = list(conversation.messages.order_by('-created_at')[:10])
    if recent_messages:
        history_lines = []
        for msg in reversed(recent_messages):
            role = msg.get_role_display()
            history_lines.append(f'{role}: {msg.content[:200]}')

        history_block = '\n--- سابقة المحادثة ---\n' + '\n'.join(history_lines) + '\n--- نهاية السابقة ---'

        # Calculate available space for history after static context
        static_len = len('\n'.join(context_parts)) + 50  # 50 chars margin
        available = MAX_CONTEXT_CHARS - static_len

        if len(history_block) > available:
            # Trim history from the oldest messages
            truncated = history_block[:available].rsplit('\n', 1)[0]
            truncated += '\n... (تم اقتطاع جزء من السابقة)'
            context_parts.append(truncated)
        else:
            context_parts.append(history_block)

    return '\n'.join(context_parts)
