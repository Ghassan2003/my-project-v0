"""
Tests for the chatbot module.
Covers models, serializers, intent classifier, smart query engine, and chat service.
"""

from unittest.mock import patch, MagicMock

from django.test import TestCase
from django.contrib.auth import get_user_model

from .models import Conversation, Message
from .serializers import (
    ChatMessageSerializer,
    ChatResponseSerializer,
    ConversationCreateSerializer,
    ConversationListSerializer,
)
from .intent_classifier import IntentClassifier
from .smart_query_engine import SmartQueryEngine
from .translations import (
    CHATBOT_WELCOME,
    GREETING_TEMPLATE,
    FAREWELL_TEMPLATE,
    FALLBACK_DIRECT_RESPONSE,
    DEFAULT_CONVERSATION_TITLE,
    AI_SERVICE_UNAVAILABLE,
    ERP_MODULES_LIST,
    QUERY_ENGINE_UNSUPPORTED,
    QUERY_ENGINE_SQL_ERROR,
)

User = get_user_model()


# ── Model Tests ───────────────────────────────────────────────────────────────


class ConversationModelTest(TestCase):
    """Tests for the Conversation model."""

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            username='testuser',
            password='testpass123',
            first_name='أحمد',
        )

    def test_create_conversation(self):
        """Test creating a new conversation."""
        conv = Conversation.objects.create(
            user=self.user,
            title='محادثة اختبار',
        )
        self.assertEqual(conv.title, 'محادثة اختبار')
        self.assertTrue(conv.is_active)
        self.assertEqual(str(conv), 'محادثة اختبار — testuser')

    def test_default_title(self):
        """Test default title is set correctly."""
        conv = Conversation.objects.create(user=self.user)
        self.assertEqual(conv.title, 'محادثة جديدة')

    def test_message_count_property_with_annotation(self):
        """Test message_count uses annotation when available."""
        conv = Conversation.objects.create(user=self.user, title='مع annotated')
        Message.objects.create(conversation=conv, role='user', content='مرحبا')
        Message.objects.create(conversation=conv, role='assistant', content='أهلاً')

        # With annotation
        from django.db.models import Count
        annotated_conv = Conversation.objects.annotate(
            _message_count=Count('messages')
        ).get(id=conv.id)
        self.assertEqual(annotated_conv.message_count, 2)

    def test_message_count_property_without_annotation(self):
        """Test message_count falls back to count() without annotation."""
        conv = Conversation.objects.create(user=self.user, title='بدون annotated')
        Message.objects.create(conversation=conv, role='user', content='مرحبا')
        self.assertEqual(conv.message_count, 1)

    def test_soft_delete(self):
        """Test soft delete sets is_active=False."""
        conv = Conversation.objects.create(user=self.user)
        conv.is_active = False
        conv.save(update_fields=['is_active'])
        self.assertFalse(conv.is_active)
        # Object still exists in DB
        self.assertTrue(Conversation.objects.filter(id=conv.id).exists())


class MessageModelTest(TestCase):
    """Tests for the Message model."""

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            username='testuser2',
            password='testpass123',
        )
        cls.conversation = Conversation.objects.create(
            user=cls.user,
            title='محادثة رسائل',
        )

    def test_create_user_message(self):
        """Test creating a user message."""
        msg = Message.objects.create(
            conversation=self.conversation,
            role='user',
            content='كم المبيعات اليوم؟',
        )
        self.assertEqual(msg.role, 'user')
        self.assertEqual(msg.content, 'كم المبيعات اليوم؟')

    def test_create_assistant_message(self):
        """Test creating an assistant message."""
        msg = Message.objects.create(
            conversation=self.conversation,
            role='assistant',
            content='مبيعات اليوم: 5 أوامر بقيمة 10,000 ريال.',
        )
        self.assertEqual(msg.role, 'assistant')

    def test_content_preview_short(self):
        """Test content_preview for short content."""
        msg = Message.objects.create(
            conversation=self.conversation,
            role='user',
            content='مرحبا',
        )
        self.assertEqual(msg.content_preview, 'مرحبا')

    def test_content_preview_long(self):
        """Test content_preview truncates long content."""
        long_text = 'أ' * 100
        msg = Message.objects.create(
            conversation=self.conversation,
            role='user',
            content=long_text,
        )
        self.assertEqual(len(msg.content_preview), 53)  # 50 + '...'

    def test_message_ordering(self):
        """Test messages are ordered by created_at ascending."""
        msg1 = Message.objects.create(
            conversation=self.conversation, role='user', content='أولاً',
        )
        msg2 = Message.objects.create(
            conversation=self.conversation, role='assistant', content='ثانياً',
        )
        messages = list(self.conversation.messages.all())
        self.assertEqual(messages[0].id, msg1.id)
        self.assertEqual(messages[1].id, msg2.id)


# ── Serializer Tests ──────────────────────────────────────────────────────────


class ChatMessageSerializerTest(TestCase):
    """Tests for ChatMessageSerializer validation."""

    def test_valid_message(self):
        """Test serializer accepts valid message."""
        data = {'message': 'كم المبيعات اليوم؟'}
        serializer = ChatMessageSerializer(data=data)
        self.assertTrue(serializer.is_valid())

    def test_valid_message_with_conversation_id(self):
        """Test serializer accepts message with conversation_id."""
        data = {'message': 'مرحبا', 'conversation_id': 42}
        serializer = ChatMessageSerializer(data=data)
        self.assertTrue(serializer.is_valid())

    def test_empty_message_rejected(self):
        """Test serializer rejects empty message."""
        data = {'message': '   '}
        serializer = ChatMessageSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn('message', serializer.errors)

    def test_missing_message_rejected(self):
        """Test serializer rejects missing message field."""
        data = {}
        serializer = ChatMessageSerializer(data=data)
        self.assertFalse(serializer.is_valid())

    def test_message_too_long(self):
        """Test serializer rejects message exceeding max_length."""
        data = {'message': 'أ' * 4001}
        serializer = ChatMessageSerializer(data=data)
        self.assertFalse(serializer.is_valid())


class ConversationCreateSerializerTest(TestCase):
    """Tests for ConversationCreateSerializer validation."""

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            username='testuser3', password='testpass123',
        )

    def test_valid_title(self):
        """Test serializer accepts valid title."""
        serializer = ConversationCreateSerializer(
            data={'title': 'محادثة مالية'},
        )
        self.assertTrue(serializer.is_valid())

    def test_empty_title_becomes_default(self):
        """Test empty title is replaced with default."""
        serializer = ConversationCreateSerializer(data={'title': '   '})
        self.assertTrue(serializer.is_valid())
        self.assertEqual(serializer.validated_data['title'], 'محادثة جديدة')

    def test_none_title_becomes_default(self):
        """Test None title is replaced with default."""
        serializer = ConversationCreateSerializer(data={'title': ''})
        # Empty string triggers the default in validate_title
        self.assertTrue(serializer.is_valid())
        self.assertEqual(serializer.validated_data['title'], 'محادثة جديدة')


class ChatResponseSerializerTest(TestCase):
    """Tests for ChatResponseSerializer."""

    def test_valid_response(self):
        """Test serializer accepts valid response data."""
        data = {
            'response': 'مبيعات اليوم: 5 أوامر.',
            'conversation_id': 1,
            'message_id': 10,
        }
        serializer = ChatResponseSerializer(data=data)
        self.assertTrue(serializer.is_valid())
        self.assertEqual(serializer.data['conversation_id'], 1)
        self.assertEqual(serializer.data['message_id'], 10)

    def test_missing_fields_rejected(self):
        """Test serializer rejects data with missing fields."""
        data = {'response': 'بعض النص'}
        serializer = ChatResponseSerializer(data=data)
        self.assertFalse(serializer.is_valid())


# ── Intent Classifier Tests ───────────────────────────────────────────────────


class IntentClassifierTest(TestCase):
    """Tests for the TF-IDF intent classifier."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.classifier = IntentClassifier()
        cls.classifier.fit()

    def test_greeting_intent(self):
        """Test greeting phrases are classified correctly."""
        for phrase in ['مرحباً', 'أهلاً وسهلاً', 'السلام عليكم', 'صباح الخير']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'greeting', f'Failed for: {phrase}')

    def test_farewell_intent(self):
        """Test farewell phrases are classified correctly."""
        for phrase in ['مع السلامة', 'وداعاً', 'إلى اللقاء', 'باي']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'farewell', f'Failed for: {phrase}')

    def test_sales_query_intent(self):
        """Test sales query phrases are classified correctly."""
        for phrase in ['كم المبيعات', 'تقرير المبيعات', 'مبيعات اليوم']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'sales_query', f'Failed for: {phrase}')

    def test_hr_query_intent(self):
        """Test HR query phrases are classified correctly."""
        for phrase in ['كم عدد الموظفين', 'الإجازات', 'سجل الحضور']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'hr_query', f'Failed for: {phrase}')

    def test_financial_query_intent(self):
        """Test financial query phrases are classified correctly."""
        for phrase in ['كم الأرباح', 'المصروفات', 'الميزانية العمومية']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'financial_query', f'Failed for: {phrase}')

    def test_purchases_query_intent(self):
        """Test purchases query phrases are classified correctly."""
        for phrase in ['كم المشتريات', 'الموردين', 'أوامر الشراء']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'purchases_query', f'Failed for: {phrase}')

    def test_crm_query_intent(self):
        """Test CRM query phrases are classified correctly."""
        for phrase in ['إدارة العملاء', 'العملاء المحتملين', 'التذاكر']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'crm_query', f'Failed for: {phrase}')

    def test_projects_query_intent(self):
        """Test projects query phrases are classified correctly."""
        for phrase in ['المشاريع', 'حالة المشاريع', 'مخاطر المشروع']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'projects_query', f'Failed for: {phrase}')

    def test_pos_query_intent(self):
        """Test POS query phrases are classified correctly."""
        for phrase in ['نقاط البيع', 'الكاشير', 'فاتورة مبيعات نقدية']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'pos_query', f'Failed for: {phrase}')

    def test_payroll_query_intent(self):
        """Test payroll query phrases are classified correctly."""
        for phrase in ['الرواتب', 'كشف الراتب', 'إجمالي الرواتب الشهرية']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'payroll_query', f'Failed for: {phrase}')

    def test_general_question_intent(self):
        """Test general question phrases are classified correctly."""
        for phrase in ['ما هو النظام', 'كيف أستخدم النظام', 'ما هي الميزات']:
            intent, confidence = self.classifier.predict(phrase)
            self.assertEqual(intent, 'general_question', f'Failed for: {phrase}')

    def test_empty_text_returns_general(self):
        """Test empty text returns general_question with 0 confidence."""
        intent, confidence = self.classifier.predict('')
        self.assertEqual(intent, 'general_question')
        self.assertEqual(confidence, 0.0)

    def test_confidence_range(self):
        """Test confidence is between 0 and 1."""
        _, confidence = self.classifier.predict('كم المبيعات اليوم')
        self.assertGreaterEqual(confidence, 0.0)
        self.assertLessEqual(confidence, 1.0)

    def test_lazy_fit(self):
        """Test classifier fits lazily on first predict."""
        fresh_classifier = IntentClassifier()
        self.assertFalse(fresh_classifier._is_fitted)
        fresh_classifier.predict('مرحباً')
        self.assertTrue(fresh_classifier._is_fitted)


# ── Smart Query Engine Tests ─────────────────────────────────────────────────


class SmartQueryEngineTest(TestCase):
    """Tests for the SmartQueryEngine routing and SQL safety."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.engine = SmartQueryEngine()

    def test_unknown_intent_returns_fallback(self):
        """Test unknown intent returns a fallback message."""
        result = self.engine.process_query(
            user=None,
            query_text='سؤال عشوائي',
            intent='unknown_intent',
        )
        self.assertIn('لم أتمكن', result)

    def test_sales_routing_today(self):
        """Test sales query with 'اليوم' routes to daily sales."""
        result = self.engine._handle_sales_query('كم مبيعات اليوم')
        self.assertIn('مبيعات اليوم', result)

    def test_sales_routing_month(self):
        """Test sales query with 'الشهر' routes to monthly sales."""
        result = self.engine._handle_sales_query('مبيعات الشهر')
        self.assertIn('الشهر الحالي', result)

    def test_sales_routing_top_products(self):
        """Test sales query with 'أفضل' routes to top products."""
        result = self.engine._handle_sales_query('أفضل المنتجات مبيعاً')
        self.assertIn('أفضل', result)

    def test_hr_routing_attendance(self):
        """Test HR query with 'غياب' routes to attendance (not leave)."""
        result = self.engine._handle_hr_query('كم متغيب اليوم')
        self.assertIn('حاضر', result)  # Should show attendance, not leave

    def test_hr_routing_leave(self):
        """Test HR query with 'إجازة' routes to leave summary."""
        result = self.engine._handle_hr_query('طلبات إجازة')
        self.assertIn('إجازات', result)

    def test_payroll_routing_month(self):
        """Test payroll query with 'شهر' routes to current month payroll."""
        result = self.engine._handle_payroll_query('كشف رواتب الشهر')
        self.assertIn('الشهر الحالي', result)


# ── Chat Service Tests ────────────────────────────────────────────────────────


class ChatServiceTest(TestCase):
    """Tests for the central chat service orchestration."""

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            username='chattest',
            password='testpass123',
            first_name='سعيد',
        )

    def test_greeting_creates_conversation(self):
        """Test that a greeting creates a new conversation."""
        from .chat_service import process_chat_message
        result = process_chat_message(
            user=self.user,
            message='مرحباً',
        )
        self.assertIn('response', result)
        self.assertIn('conversation_id', result)
        self.assertIn('message_id', result)
        # Conversation should be created
        self.assertTrue(
            Conversation.objects.filter(id=result['conversation_id']).exists()
        )

    def test_greeting_response_content(self):
        """Test greeting response contains user name."""
        from .chat_service import process_chat_message
        result = process_chat_message(
            user=self.user,
            message='مرحبا',
        )
        self.assertIn('سعيد', result['response'])
        self.assertIn('ريادة ERP', result['response'])

    def test_farewell_response(self):
        """Test farewell response."""
        from .chat_service import process_chat_message
        result = process_chat_message(
            user=self.user,
            message='مع السلامة',
        )
        self.assertIn('مع السلامة', result['response'])

    def test_continues_existing_conversation(self):
        """Test that providing conversation_id continues the same conversation."""
        from .chat_service import process_chat_message
        # Create initial conversation
        result1 = process_chat_message(user=self.user, message='مرحباً')
        conv_id = result1['conversation_id']

        # Continue with same conversation
        result2 = process_chat_message(
            user=self.user,
            message='كم عدد الموظفين',
            conversation_id=conv_id,
        )
        self.assertEqual(result2['conversation_id'], conv_id)

    def test_invalid_conversation_id_creates_new(self):
        """Test that invalid conversation_id creates a new conversation."""
        from .chat_service import process_chat_message
        result = process_chat_message(
            user=self.user,
            message='مرحبا',
            conversation_id=99999,  # Non-existent
        )
        # Should create a new conversation instead of failing
        self.assertIsNotNone(result['conversation_id'])

    def test_messages_saved_in_conversation(self):
        """Test that user and assistant messages are saved."""
        from .chat_service import process_chat_message
        result = process_chat_message(
            user=self.user,
            message='مرحباً',
        )
        conv = Conversation.objects.get(id=result['conversation_id'])
        messages = conv.messages.all()
        # Should have at least 2 messages: user + assistant
        self.assertGreaterEqual(messages.count(), 2)

    def test_conversation_title_from_first_message(self):
        """Test conversation title is generated from the first message."""
        from .chat_service import process_chat_message
        long_message = 'أ' * 100
        result = process_chat_message(user=self.user, message=long_message)
        conv = Conversation.objects.get(id=result['conversation_id'])
        self.assertEqual(conv.title, 'أ' * 50 + '...')

    def test_data_query_routes_to_smart_engine(self):
        """Test that a sales query triggers the smart query engine."""
        from .chat_service import process_chat_message
        with patch.object(
            SmartQueryEngine, 'process_query',
            return_value='مبيعات اليوم: 0 ريال',
        ) as mock_engine:
            # Use singleton import to patch correctly
            from . import smart_query_engine as sqe_module
            with patch.object(
                sqe_module, 'smart_query_engine',
                wraps=sqe_module.smart_query_engine,
            ) as mock_singleton:
                process_chat_message(
                    user=self.user,
                    message='كم مبيعات اليوم',
                )
                mock_singleton.process_query.assert_called_once()


# ── Translations Tests ────────────────────────────────────────────────────────


class TranslationsTest(TestCase):
    """Tests for centralized translations module."""

    def test_welcome_is_arabic(self):
        """Test welcome message exists and is Arabic."""
        self.assertTrue(len(CHATBOT_WELCOME) > 10)
        self.assertIn('ريادة', CHATBOT_WELCOME)

    def test_greeting_template_has_placeholder(self):
        """Test greeting template contains {name} placeholder."""
        self.assertIn('{name}', GREETING_TEMPLATE)

    def test_farewell_template_has_placeholder(self):
        """Test farewell template contains {name} placeholder."""
        self.assertIn('{name}', FAREWELL_TEMPLATE)

    def test_greeting_template_format(self):
        """Test greeting template formats correctly with a name."""
        result = GREETING_TEMPLATE.format(name='أحمد')
        self.assertIn('أحمد', result)
        self.assertNotIn('{name}', result)

    def test_farewell_template_format(self):
        """Test farewell template formats correctly with a name."""
        result = FAREWELL_TEMPLATE.format(name='فاطمة')
        self.assertIn('فاطمة', result)

    def test_fallback_direct_response_exists(self):
        """Test fallback response is a non-empty string."""
        self.assertTrue(len(FALLBACK_DIRECT_RESPONSE) > 0)

    def test_default_conversation_title(self):
        """Test default conversation title."""
        self.assertEqual(DEFAULT_CONVERSATION_TITLE, 'محادثة جديدة')

    def test_ai_service_unavailable_mentions_modules(self):
        """Test AI unavailable message mentions supported modules."""
        self.assertIn('المبيعات', AI_SERVICE_UNAVAILABLE)
        self.assertIn('الموارد البشرية', AI_SERVICE_UNAVAILABLE)

    def test_erp_modules_list_mentions_key_modules(self):
        """Test ERP modules list contains key modules."""
        self.assertIn('المبيعات', ERP_MODULES_LIST)
        self.assertIn('المحاسبة', ERP_MODULES_LIST)
        self.assertIn('CRM', ERP_MODULES_LIST)

    def test_query_engine_unsupported(self):
        """Test query engine unsupported message."""
        self.assertIn('لم أتمكن', QUERY_ENGINE_UNSUPPORTED)

    def test_query_engine_sql_error(self):
        """Test query engine SQL error message."""
        self.assertIn('خطأ', QUERY_ENGINE_SQL_ERROR)


# ── Company Filter Tests ─────────────────────────────────────────────────────


class CompanyFilterTest(TestCase):
    """Tests for the company filtering infrastructure."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.engine = SmartQueryEngine()

    def test_with_company_id(self):
        """Test _company_where_clause returns WHERE fragment with company_id."""
        result = self.engine._company_where_clause({'company_id': 5})
        self.assertEqual(result, 'AND company_id = 5')

    def test_without_company_context(self):
        """Test _company_where_clause returns empty string when no context."""
        result = self.engine._company_where_clause(None)
        self.assertEqual(result, '')

    def test_with_empty_context(self):
        """Test _company_where_clause returns empty string for empty dict."""
        result = self.engine._company_where_clause({})
        self.assertEqual(result, '')

    def test_with_non_integer_company_id(self):
        """Test _company_where_clause handles string company_id."""
        result = self.engine._company_where_clause({'company_id': '42'})
        self.assertEqual(result, 'AND company_id = 42')


# ── Context Building Tests ────────────────────────────────────────────────────


class BuildContextTest(TestCase):
    """Tests for the _build_context function."""

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            username='contexttest',
            password='testpass123',
            first_name='خالد',
        )

    def test_context_contains_username(self):
        """Test context includes the username."""
        from .chat_service import _build_context
        conv = Conversation.objects.create(user=self.user)
        context = _build_context(self.user, conv)
        self.assertIn('contexttest', context)

    def test_context_contains_erp_modules(self):
        """Test context includes ERP modules list."""
        from .chat_service import _build_context
        conv = Conversation.objects.create(user=self.user)
        context = _build_context(self.user, conv)
        self.assertIn('المبيعات', context)

    def test_empty_conversation_no_history(self):
        """Test context has no history block for empty conversation."""
        from .chat_service import _build_context
        conv = Conversation.objects.create(user=self.user)
        context = _build_context(self.user, conv)
        self.assertNotIn('سابقة المحادثة', context)

    def test_context_with_messages_includes_history(self):
        """Test context includes history when messages exist."""
        from .chat_service import _build_context
        conv = Conversation.objects.create(user=self.user)
        Message.objects.create(conversation=conv, role='user', content='سؤال اختبار')
        Message.objects.create(conversation=conv, role='assistant', content='رد اختبار')
        context = _build_context(self.user, conv)
        self.assertIn('سابقة المحادثة', context)
        self.assertIn('سؤال اختبار', context)

    def test_context_respects_max_chars(self):
        """Test context is trimmed to MAX_CONTEXT_CHARS."""
        from .chat_service import _build_context, MAX_CONTEXT_CHARS
        conv = Conversation.objects.create(user=self.user)
        # Add many long messages to exceed the limit
        for i in range(20):
            Message.objects.create(
                conversation=conv, role='user',
                content='رسالة طويلة جداً ' * 100,
            )
            Message.objects.create(
                conversation=conv, role='assistant',
                content='رد طويل جداً ' * 100,
            )
        context = _build_context(self.user, conv)
        self.assertLessEqual(len(context), MAX_CONTEXT_CHARS + 100)  # small tolerance

    def test_context_truncation_notice(self):
        """Test truncated context includes a notice."""
        from .chat_service import _build_context
        conv = Conversation.objects.create(user=self.user)
        for i in range(30):
            Message.objects.create(
                conversation=conv, role='user',
                content='نص طويل ' * 200,
            )
            Message.objects.create(
                conversation=conv, role='assistant',
                content='رد طويل ' * 200,
            )
        context = _build_context(self.user, conv)
        self.assertIn('تم اقتطاع', context)