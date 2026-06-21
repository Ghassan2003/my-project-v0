---
Task ID: 1
Agent: Main Agent
Task: نظام توجيه المستخدمين حسب الأدوار والصلاحيات (Role-Based Routing)

Work Log:
- فحص هيكل المشروع بالكامل (28+ تطبيق Django، 60+ صفحة React)
- مراجعة نماذج المستخدمين والأدوار (User, Permission, RolePermission)
- مراجعة نظام الصلاحيات (permissions.py) - 10+ permission classes
- مراجعة AuthContext - تسجيل الدخول، 2FA، الصلاحيات
- مراجعة ProtectedRoute - كان يوجه بصمت بدون رسالة
- مراجعة MainLayout - Sidebar filtering حسب الدور
- مراجعة App.jsx - تعريف المسارات مع الأدوار
- مراجعة LoginPage - كان يوجه الجميع لـ /dashboard

الإصلاحات المنفذة:
1. إنشاء صفحة AccessDeniedPage.jsx جديدة مع:
   - عرض واضح لرسالة "وصول مرفوض"
   - إظهار دور المستخدم الحالي وأقسامه
   - زر العودة للواجهة الرئيسية الخاصة بالدور
   - نصيحة بالتواصل مع المدير
   - رابط مباشر لإدارة الصلاحيات (للمدير)

2. تحديث ProtectedRoute.jsx:
   - بدل التوجيه الصامت (Navigate to /dashboard)
   - عرض رسالة "وصول مرفوض" مع تفاصيل الدور والصلاحية
   - توفير أزرار العودة للواجهة الرئيسية أو الرجوع

3. تحديث AuthContext.jsx:
   - إضافة ROLE_HOME_MAP (خريطة الصفحات الرئيسية لكل دور)
   - إضافة ROLE_DASHBOARD_NAMES (أسماء لوحات التحكم)
   - إضافة getDefaultRoute() - تحديد الصفحة الرئيسية حسب الدور
   - إضافة getDashboardName() - اسم لوحة التحكم حسب الدور
   - إضافة isHR, isPurchasing, isProjectManager

4. تحديث LoginPage.jsx:
   - بعد تسجيل الدخول → توجيه حسب الدور (getDefaultRoute)
   - بعد 2FA → توجيه حسب الدور
   - إذا كان مسجل الدخول → توجيه حسب الدور

5. تحديث App.jsx:
   - استيراد useNavigate و AccessDeniedPage
   - إضافة SmartDashboardRedirect

6. تحديث MainLayout.jsx:
   - استخدام getDashboardName() في الشريط الجانبي
   - ربط getDefaultRoute بالتوجيه

7. إضافة ترجمات عربية/إنجليزية جديدة

خريطة التوجيه حسب الدور:
- admin → /dashboard (لوحة تحكم شاملة - كل الأقسام)
- warehouse → /warehouse (المستودعات)
- sales → /orders (أوامر البيع)
- accountant → /accounts (الحسابات)
- hr → /employees (الموظفون)
- purchasing → /purchases (المشتريات)
- project_manager → /projects (المشاريع)

Stage Summary:
- نظام التوجيه الذكي حسب الأدوار تم تنفيذه بالكامل
- كل مستخدم يرى فقط الأقسام المصرح بها في الشريط الجانبي
- صفحة وصول مرفوض تعرض رسالة واضحة بدل التوجيه الصامت
- بعد تسجيل الدخول، يُوجه المستخدم تلقائياً للصفحة الرئيسية الخاصة بدوره

---
Task ID: 1
Agent: Main Agent + 5 Subagents
Task: تحسين شامل لتصميم واجهات RIADAH ERP والتأكد من ربط API

Work Log:
- تحسين نظام الألوان في Tailwind Config (riadah + accent + success/warning/danger/info)
- إضافة 11+ animations جديدة (float, glow, gradient-shift, badge-pulse, progress-fill)
- إضافة box-shadow مخصصة (glow-sm/md/lg, glass, premium)
- تحسين CSS مع gradient-text, glass-strong, card-premium, border-gradient, FAB
- تحسين StatCard مع gradient backgrounds, animated counter, sparkline chart
- تحسين DataTable مع pill search, premium pagination, onRowClick, better empty state
- تحسين Modal مع accent top border, new sizes (2xl, 3xl), better animations
- تحسين PageHeader مع gradient accent line, breadcrumb icons, icon glow
- تحسين StatusBadge مع pulsing dot indicator
- تحسين MainLayout: sidebar glass effect, gradient active indicator, search bar in header, better notifications, glass mobile nav
- إعادة تصميم AuthLayout بألوان العلامة التجارية (#003366 + #FF6600)
- تحسين LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage
- تحسين DashboardPage: gradient titles, glass cards, better charts, avatar initials
- تحسين EmptyState, LoadingSpinner, ConfirmDialog
- التحقق من 16+ API endpoints — جميعها تعمل بشكل صحيح
- إصلاح أيقونات Lucide غير صالحة
- البناء النهائي ناجح (npm run build) ✅

Stage Summary:
- تم تحسين أكثر من 15 ملف (تصميم + مكونات + صفحات)
- جميع API endpoints تعمل: auth, dashboard, sales, purchases, accounting, hr, projects, crm, analytics, notifications, documents, payments, invoicing, audit-log, pos, videos
- البناء النهائي: 2,224 modules → 88 chunks, لا أخطاء
- كلا الخادمين يعملان: Backend (8000) + Frontend (5173)
