"""
Centralized Arabic response strings for the chatbot module.

The SmartQueryEngine is intentionally Arabic-only by design:
it receives Arabic natural language queries and responds in Arabic.
All NLP intent-keyword matching and response formatting is in Arabic.

This module extracts all user-facing Arabic strings used across
chat_service, consumers, and views into a single location for
easier maintenance and future localization.
"""

# ── WebSocket consumer messages ───────────────────────────────────────────────
CHATBOT_WELCOME = 'مرحباً بك في المساعد الذكي لنظام ريادة ERP. كيف يمكنني مساعدتك؟'
CHATBOT_INVALID_JSON = 'صيغة الرسالة غير صالحة. يرجى إرسال JSON صحيح.'
CHATBOT_EMPTY_MESSAGE = 'لا يمكن إرسال رسالة فارغة.'
CHATBOT_PROCESSING_ERROR = 'حدث خطأ أثناء معالجة رسالتك. يرجى المحاولة لاحقاً.'

# ── REST API error messages ───────────────────────────────────────────────────
API_PROCESSING_ERROR = 'حدث خطأ أثناء معالجة رسالتك. يرجى المحاولة لاحقاً.'
API_CONVERSATION_DELETED = 'تم حذف المحادثة بنجاح.'

# ── Direct intent responses (templates with {name} placeholder) ───────────────
GREETING_TEMPLATE = (
    'مرحباً {name}! \U0001f44b أنا المساعد الذكي لنظام ريادة ERP. '
    'يمكنني مساعدتك في الاستعلامات عن:\n\n'
    '\U0001f4ca **المبيعات** — مبيعات اليوم، الشهر، أفضل المنتجات\n'
    '\U0001f465 **الموارد البشرية** — الموظفين، الحضور، الإجازات\n'
    '\U0001f4b0 **المحاسبة** — الأرباح، المصروفات، الميزانية\n'
    '\U0001f6d2 **المشتريات** — أوامر الشراء، الموردين\n'
    '\U0001f91d **CRM** — العملاء، الفرص، التذاكر\n'
    '\U0001f4c1 **المشاريع** — الحالة، المخاطر، الميزانيات\n'
    '\U0001f3ea **نقاط البيع** — مبيعات اليوم، المنتجات الأكثر طلباً\n'
    '\U0001f4b3 **الرواتب** — كشوف المرتبات\n\n'
    'أو يمكنك سؤالي أي سؤال عام عن النظام. كيف يمكنني مساعدتك؟'
)
FAREWELL_TEMPLATE = (
    'مع السلامة {name}! \U0001f60a أتمنى أن أكون قد ساعدتك. '
    'لا تتردد في العودة عند الحاجة. يوم سعيد!'
)
FALLBACK_DIRECT_RESPONSE = 'شكراً لتواصلك معنا.'

# ── AI service fallback messages ──────────────────────────────────────────────
AI_SERVICE_UNAVAILABLE = (
    'عذراً، خدمة الذكاء الاصطناعي غير متاحة حالياً. '
    'يرجى التواصل مع المسؤول لإعداد مفتاح HuggingFace API Token. '
    'في الوقت الحالي، يمكنني مساعدتك بالاستعلامات المباشرة عن بيانات النظام '
    '(المبيعات، الموارد البشرية، المحاسبة، المشتريات، CRM، المشاريع، نقاط البيع، الرواتب).'
)
AI_TIMEOUT = 'عذراً، استغرقت معالجة طلبك وقتاً طويلاً. يرجى المحاولة مرة أخرى.'
AI_HTTP_ERROR = 'عذراً، حدث خطأ في خدمة الذكاء الاصطناعي. يرجى المحاولة لاحقاً.'
AI_CONNECTION_ERROR = 'عذراً، حدث خطأ في الاتصال بخدمة الذكاء الاصطناعي. يرجى المحاولة لاحقاً.'
AI_PARSE_ERROR = 'عذراً، حدث خطأ في معالجة الرد. يرجى المحاولة لاحقاً.'
AI_EMPTY_RESPONSE = 'عذراً، لم أتمكن من توليد إجابة مناسبة. يرجى إعادة صياغة سؤالك.'

# ── Smart Query Engine fallback ───────────────────────────────────────────────
QUERY_ENGINE_UNSUPPORTED = 'عذراً، لم أتمكن من معالجة هذا الاستعلام. يرجى التواصل مع المسؤول.'
QUERY_ENGINE_SQL_ERROR = 'عذراً، حدث خطأ أثناء تنفيذ الاستعلام. يرجى المحاولة لاحقاً.'

# ── Conversation defaults ─────────────────────────────────────────────────────
DEFAULT_CONVERSATION_TITLE = 'محادثة جديدة'

# ── Context building ──────────────────────────────────────────────────────────
ERP_MODULES_LIST = (
    'وحدات النظام المتاحة: المبيعات، المشتريات، المحاسبة، الموارد البشرية، '
    'إدارة العلاقات (CRM)، المشاريع، نقاط البيع (POS)، الفوترة، المدفوعات، '
    'الرواتب، الوثائق، المناقصات، الاستيراد والتصدير، صيانة المعدات، '
    'التحليلات الذكية، لوحة المؤسس، الإشعارات، إدارة المستخدمين، المراجعة.'
)