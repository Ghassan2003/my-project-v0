# RIADAH ERP - Improvement Plan

## 1. نظرة عامة

هذا الملف يقدم خطة تحسين وتطوير عملية لمشروع RIADAH ERP، بناءً على تحليل أولي للبنية الحالية في المستودع.

الهدف:
- تحسين قابلية الصيانة
- تنظيف الكود والبيئة
- تهيئة مشروع جاهز للتطوير المستدام
- تأمين البنية الأساسية
- وضع خطة اختبار واضحة

> لا يتم تعديل الكود الحالي مباشرةً هنا؛ هذا تقرير تخطيطي قابل للتنفيذ.

---

## 2. ملخص المشاكل الجوهرية

### عالية

- `backend/core/settings.py` يحتوي على إعدادات كثيرة في ملف واحد، بما في ذلك `SECRET_KEY` الافتراضي في وضع التطوير.
- `backend/core/urls.py` يجمع جميع مسارات API في ملف واحد بدون تقسيم منطقي.
- عدد كبير من الملفات المولدة والمجمعة داخل المستودع (`*.pyc`, `*.map`, `*.ts`, `*.js`, إلخ).
- `backend/requirements.txt` يجمع كل الحزم في ملف واحد بما في ذلك حزم علوم البيانات والاختبارات.
- سكربت `backend/test_all_endpoints.py` يستخدم طباعة مباشرة وبيانات دخول ثابتة، مما يجعله غير مناسب كاختبار تكاملي رسمي.

### متوسطة

- احتمالية وجود استعلامات غير محسنة في الوحدات التحليلية والمالية.
- عدم وجود فصل واضح لـ API versioning في `core/urls.py`.
- `frontend/package.json` يفتقر إلى إعدادات `lint` و `format` واضحة.
- وجود `TODO` في `backend/notifications/signals.py` و `backend/pos/views.py` يدل على ميزات ناقصة أو منطق غير مكتمل.

### منخفضة

- كود اختبار الأداء والتحميل يستخدم `print()` بشكل مكثف.
- `.gitignore` جيد، لكن يحتاج تأكيد تطبيقي عبر تنظيف المستودع.

---

## 3. تحليل بنية المشروع

### المجلدات الأساسية

- `backend/`: المصدر الرئيسي للـ Django.
- `backend/core/`: إعدادات النظام، المسارات، وإدارة ASGI/WSGI.
- `backend/users/`: المصادقة، المستخدمين، والصلاحيات.
- `backend/sales/`, `backend/purchases/`, `backend/accounting/`, `backend/hr/`, وغيرها: وحدات المجال.
- `frontend/`: واجهة React + Vite.

### التبعيات الحرجة

- `core` هو مركز التكوين والتوجيه.
- `users` يعتمد عليها العديد من الوحدات عبر المصادقة والصلاحيات.
- `notifications` يعتمد على `channels` و`ASGI`.
- `analytics` و`chatbot` قد يتداخلان مع الخدمات والمهام الخلفية.
- الواجهة الأمامية تعتمد على نقاط نهاية API من `core/urls.py`.

---

## 4. خطة التحسين التفصيلية

### المرحلة الأولى - تحسين فوري

1. تنظيف الملفات المولدة
   - التأكد من تطبيق `.gitignore`، وإزالة الملفات المولدة المحتملة من الـ repo.
   - استبعاد:
     - `*.pyc`, `__pycache__/`, `*.pyo`, `*.pyd`
     - `node_modules/`, `frontend/dist/`, `frontend/build/`
     - `*.log`, `db.sqlite3`, `media/`, `staticfiles/`
     - `env/`, `venv/`, `.env`.

2. تقسيم متطلبات Python
   - إنشاء:
     - `backend/requirements/base.txt`
     - `backend/requirements/dev.txt`
     - `backend/requirements/test.txt`
     - `backend/requirements/data-science.txt`
   - نقل الحزم الثقيلة مثل `pandas`, `numpy`, `scikit-learn`, `statsmodels` إلى ملف مستقل.

3. تحسين الوثائق
   - تحديث `README.md` ليشمل:
     - أوامر إعداد `requirements` الجديدة.
     - أوامر الاختبار.
     - سياسة تنظيف الملفات المولدة.
   - إنشاء هذا الملف كمرجع تحسين.

4. إضافة مراقبة `TODO` و`FIXME`
   - جمع جميع العلامات في تقرير ثابت.
   - البدء في مراجعة `backend/notifications/signals.py` و `backend/pos/views.py`.

5. تحسين سكربت الاختبار
   - تحويل `backend/test_all_endpoints.py` إلى اختبار Django أو إلى سكربت يستخدم بيئة منفصلة بدلًا من `print()` الحرفية.

### المرحلة الثانية - إعادة هيكلة متوسطة

1. فصل إعدادات Django
   - بناء `backend/core/settings/` مع:
     - `base.py`
     - `dev.py`
     - `prod.py`
     - `local.py` إن لزم.
   - جعل `core/settings.py` مرجعًا صغيرًا.

2. تقسيم المسارات
   - إعادة بناء `backend/core/urls.py` إلى:
     - `backend/core/urls/api.py`
     - `backend/core/urls/reports.py`
     - `backend/core/urls/system.py`
   - إدخال versioning مثل `api/v1/`.

3. توحيد التعامل مع الأخطاء
   - إنشاء `exceptions.py` في التطبيقات الحرجة.
   - ضبط `REST_FRAMEWORK` لتوحيد ردود الأخطاء.
   - إضافة تسجيل موحد في `backend/core/logging.py`.

4. تحسين تنظيم الواجهة الأمامية
   - التحقق من وجود `src/routes/`, `src/api/`, و `src/components/` منظمة.
   - إضافة `lint` و `format` إلى `frontend/package.json`.

5. مستودع الخدمات والدوال المساعدة
   - فصل المنطق التجاري إلى `services/` أو `utils/` في التطبيقات:
     - `users/services.py`
     - `sales/services.py`
     - `accounting/services.py`
     - `analytics/services.py`

### المرحلة الثالثة - أداء واعتمادية

1. فحص وتحسين استعلامات Django
   - تعرّف على `select_related` و `prefetch_related` في الوحدات ذات الاستعلامات الثقيلة.
   - مراقبة N+1 queries في `analytics`, `reports`, `dashboard`.

2. تحسين التخزين المؤقت
   - تفعيل الكاش في `core/settings/` للبيانات المستخدمة بكثرة.
   - تخزين لوحات البيانات وتقارير التحليلات.

3. إضافة اختبارات وحدات وتكامل
   - إنشاء اختبارات جديدة لـ:
     - `core/settings` validation
     - `core/urls` تحميل المسارات
     - `users` auth endpoints
     - `analytics` tasks
     - `reports` و `PDF` endpoints
   - إضافة `Vitest` للمكونات الرئيسية في الواجهة.

4. تعزيز أمان التطبيق
   - التحقق من إعدادات `CORS` و `CSRF`.
   - إزالة الاعتماد على بيانات اعتماد ثابتة في الاختبارات.

### المرحلة الرابعة - تحسينات بنيوية كبيرة

1. فصل الاهتمامات بشكل واضح
   - تطبيق نموذج:
     - presentation (views/serializers)
     - domain (business services)
     - infrastructure (DB, cache, external API)

2. إدخال Dependency Injection
   - استخدام فئات الخدمات بدلًا من استدعاءات ثابتة داخل الـ views.
   - جعل الوحدات تعتمد على واجهات (interfaces) أو abstract classes إن أمكن.

3. نظام إصدار وتغييرات
   - إضافة `CHANGELOG.md` بسياسة إصدار واضحة.
   - اقتراح استخدام `git-flow` أو `GitHub flow` مع فروع `main/develop`.

4. إعادة تقييم الوحدات الكبيرة
   - `analytics`, `chatbot`, `notifications` قد تكون مناسبة للتجزئة إلى خدمات مستقلة لاحقًا.

---

## 5. قائمة المهام بالتفاصيل

| الملف / المنطقة | التغيير المقترح | الأولوية | الجهد | المخاطر |
|---|---|---|---|---|
| `backend/core/settings.py` | فصل الإعدادات إلى ملفات بيئية `base/dev/prod` | عالية | يوم | منخفضة |
| `backend/core/settings.py` | إزالة المفتاح السري الافتراضي في الإنتاج | عالية | نصف يوم | متوسط |
| `backend/core/urls.py` | تقسيم المسارات إلى ملفات أصغر مع `api/v1/` | عالية | نصف يوم | منخفضة |
| `backend/requirements.txt` | تقسيم الحزم إلى `base/dev/test/data-science` | عالية | نصف يوم | منخفضة |
| `.gitignore` | التحقق من أن الملفات المولدة مطروحة فعليًا من Git | عالية | ربع يوم | منخفضة |
| `backend/test_all_endpoints.py` | تحويل السكربت إلى اختبار بنية باستخدام Django test client أو `pytest` | متوسطة | يوم | متوسط |
| `frontend/package.json` | إضافة سكربتات `lint` و `format` | متوسطة | ربع يوم | منخفضة |
| `backend/notifications/signals.py` | توثيق و/أو تنفيذ القيم النقطية للمستودعات `TODO` | متوسطة | نصف يوم | منخفضة |
| `backend/pos/views.py` | مراجعة تكامل المنتج المخزون ووضع خطة لإكمال `TODO` | متوسطة | نصف يوم | منخفضة |
| `backend/analytics/tasks.py` | مراجعة وخفض التعقيد أو إعادة استخدام الدوال المتكررة | متوسطة | يوم | متوسط |
| `backend/core/logging.py` | إنشاء إعداد تسجيل مركزي | منخفضة | نصف يوم | منخفضة |
| `frontend/src/` | تنظيم مكونات الصفحات وطبقة API، والتحقق من TypeScript | منخفضة | يوم | منخفضة |

---

## 6. خريطة التبعيات المقترحة بعد التحسين

- `backend/core`
  - `settings/` -> `base.py`, `dev.py`, `prod.py`
  - `urls/` -> `api.py`, `reports.py`, `system.py`
  - `views/` -> خدمة `core services`
- `backend/users`
  - `auth`, `permissions`, `serializers`, `services`
- `backend/sales`, `backend/purchases`, `backend/accounting`
  - `models`, `services`, `reports`
  - `analytics` للإحصائيات المالية والتحليلية
- `backend/notifications`
  - `channels`, `signals`, `services`
- `backend/chatbot`
  - `services`, `models`, `views`
- `frontend`
  - `src/App.jsx`
  - `src/routes/`
  - `src/pages/`
  - `src/api/`
  - `src/components/`

---

## 7. نموذج اختبار أساسي لكل وظيفة رئيسية

### Backend

#### 1. إعدادات التكوين
- `backend/tests/test_core_settings.py`
- تحقق من:
  - `SECRET_KEY` غير فارغ في وضع الإنتاج.
  - `CHANNEL_LAYERS` صالحة عند وجود `REDIS_URL`.
  - `CACHE_BACKEND` صالح.

#### 2. تحميل المسارات
- `backend/tests/test_core_urls.py`
- تحقق من أن كل `include('*.urls')` يتم تحميله دون خطأ.

#### 3. المصادقة
- `backend/users/tests/test_auth.py`
- تحقق من تسجيل الدخول JWT واسترجاع معلومات المستخدم.

#### 4. تقارير PDF
- `backend/tests/test_reports_pdf.py`
- تحقق من أن `api/reports/pdf/<module>/` يعيد حالة `200` مع ملف PDF صالح.

### Frontend

#### 1. تحميل التطبيق
- `frontend/src/__tests__/App.test.jsx`
- تحقق من أن `App` يحمّل بدون أخطاء.

#### 2. واجهة API
- `frontend/src/__tests__/api.test.jsx`
- تحقق من أن نسخة `axios` تبني URLs صحيحة.

#### 3. صفحة تسجيل الدخول
- `frontend/src/__tests__/pages/LoginPage.test.jsx`
- تحقق من عرض النموذج واستدعاء endpoint المصادقة.

---

## 8. ملحوظات خاصة

- نتائج المسح الحالية تظهر:
  - 9,241 ملف `.py`
  - 9,156 ملف `.pyc`
  - 8,667 ملف `.js`
  - 3,633 ملف `.ts`
  - 4,816 ملف `.md`

- وجود عدد كبير من `.pyc` يشير إلى بيئة تطوير ثانوية أو ملفات غير مُزالة بالرغم من `.gitignore`.
- من المهم تشغيل `git clean -fdx` أو مراجعة الحالة بعد تحديث `.gitignore`.

---

## 9. توصية التنفيذ

1. ابدأ بالمرحلة الأولى فورًا لتنظيف البيئة وفصل متطلبات الحزم.
2. ثم نفِّذ المرحلة الثانية لتقليل التعقيد وتشغيل مسار API واضح.
3. أضف اختبارات قبل الانتقال إلى تحسينات الأداء البنيوية.
4. احتفظ بتتبع التغييرات في `CHANGELOG.md` ومرجع الإصدار.

> إذا كنت تريد، يمكنني إعداد ملف `CHANGELOG.md` ونموذج `requirements/` التنظيمي في الخطوة التالية.
