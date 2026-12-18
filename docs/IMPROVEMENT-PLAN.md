# الرؤية (Al-Ru'ya) — مراجعة نقاط الضعف وخطة التعديل

> مبنية على قراءة الكود الفعلي (API + Web + shared). مفيش حاجة اتشغلت أو اتختبرت لسه — `npm install` والاختبارات ما اتنفذوش.
> الأولويات: P0 = أمان/سلامة أطفال، P1 = موثوقية وبنية، P2 = تصميم وتجربة، P3 = تحسينات.


## 0. الحالة بعد تنفيذ المراحل 0 و1 و2

| البند | الحالة |
|-------|--------|
| #1 trust proxy + rate limit لكل مستخدم | ✅ منفّذ ومختبر (`security.test.ts`) |
| #2 إبطال الجلسات (`tokenVersion`، خروج من كل الأجهزة، إبطال عند reset) | ✅ منفّذ ومختبر |
| #3 فيديو JaaS بتوكن لكل شخص | ✅ منفّذ ومختبر على مستوى التوكن؛ **لم يُجرَّب مع حساب JaaS حقيقي** |
| #4 سجل مكالمات من السيرفر (webhook) | ✅ منفّذ ومختبر؛ **شكل payload الخاص بـ JaaS افتراضي ويحتاج مراجعة بحدث حقيقي** |
| #5 security headers للويب | ✅ ظاهرة في استجابة `next start`؛ لم تُجرَّب الصفحات في متصفح مع CSP |
| #6 أدمن: pagination + audit | ✅ (التجميع ما زال في الذاكرة ثم يُقسَّم، مناسب لمئات العائلات مش آلاف) |
| #7 صور على Vercel Blob (خاص) + حذف الحساب + retention | ✅ منفّذ بمخزن وهمي في الاختبارات؛ **لم يُجرَّب مع Blob حقيقي**. لم أكتب سكربت ترحيل للصور القديمة (تفضل تعمل من MongoDB) |
| #8 الشات | تصحيح: كان فيه polling كل 10 ثواني فعلًا (تقييمي الأول كان غلط). اتحسّن: cursor `after`، تباطؤ تلقائي، وقف عند إخفاء التاب. لسه polling مش WebSocket |
| #9 outbox للإيميل/SMS/push بإعادة محاولة | ✅ منفّذ ومختبر. لا يوجد cron مضاف في `vercel.json` (يحتاج خطة Pro) |
| #10 تقليل تكرار منطق الزيارة | ✅ جزئي: `explainLostRace` و`handoffProblem`. لم أنقل لـ state machine كاملة |
| #11 timezone لكل عائلة | ⏭️ تأجّل: التطبيق لمصر فقط (قرارك) |
| #12 N+1 | ✅ المحادثات: استعلام تجميعي واحد. `loadActor` والأدمن كما هما |
| #13 pagination الزيارات | ✅ `?limit=&skip=` (الواجهة لم تتغير) |
| #14 CI | ✅ `.github/workflows/ci.yml`؛ ESLint/Prettier لم تُضف، واختبارات الويب/e2e لسه |
| #16 health | ✅ `/api/internal/health` يفحص الداتابيز |
## 1. الصورة العامة

Monorepo (npm workspaces): `apps/api` (Express 5 + Mongoose + Zod)، `apps/web` (Next 16 + React 19)، `packages/shared` (أنواع + Zod schemas + ثوابت).
الجودة العامة جيدة: access control مركزي (`findAccessibleChild`)، تحديثات ذرّية للزيارات، أكواد/لينكات مخزنة كـ hash، اختبارات API واسعة.
نقاط الضعف تحت مرتبة بالأهمية.

## 2. نقاط الضعف

### P0 — أمان وسلامة (لازم قبل أي مستخدمين حقيقيين)

| # | المشكلة | الدليل | الأثر |
|---|---------|--------|-------|
| 1 | **مفيش `trust proxy`**. الـ API ورا Next rewrite (وVercel)، فالـ `req.ip` هو IP السيرفر الوسيط مش المستخدم | `app.ts` — `rateLimit` بدون `app.set('trust proxy')` ولا `keyGenerator` | الـ rate limit (20 لكل 15 دقيقة على login/auth) مشترك بين **كل** المستخدمين: مستخدم واحد يقفل الدخول للكل، أو الحماية من brute-force بتبقى ملهاش لازمة |
| 2 | **مفيش إبطال للجلسات**. JWT ستيتلس 7 أيام، `logout` بيمسح الكوكي بس | `auth.ts`، `auth.controller.ts` | بعد reset password أو سرقة كوكي، الجلسة القديمة تفضل شغالة. مهم جدًا في سياق نزاع أسري (طرف يدخل بحساب التاني) |
| 3 | **مكالمات الفيديو على `meet.jit.si` العام** + اسم الغرفة هو السر الوحيد، بدون JWT/lobby/moderator | `JitsiRoom.tsx`، `getCallRoom` | أي حد يعرف اسم الغرفة (history، screenshot، لينك متبعت) يدخل مكالمة طفل. كمان بنحمّل سكربت خارجي بدون SRI/CSP |
| 4 | **سجل المكالمات من العميل** (start/end بيبعتهم المتصفح) | `callSessions.service.ts`، README نفسه بيقول مش دليل | ممكن يتزوّر/يفضل ناقص، ومينفعش يتعتمد عليه في نزاع. مفيش `durationSeconds` من السيرفر |
| 5 | **مفيش security headers على الويب** (CSP, frame-ancestors, Referrer-Policy). `helmet` على الـ API بس | `next.config.ts` | لا CSP، والصفحات تتفتح داخل iframe، والتوكنز في URLs (`/auth/email/[token]`، `/invite/[token]`، `/reset-password/[token]`) ممكن تتسرب في Referer |
| 6 | **لوحة الأدمن بتعرض PII كاملة بدون audit log**، وأي أدمن بيشوف كل العائلات | `admin.service.ts` — `ChildModel.find({})` بدون pagination | بيانات أطفال وعائلات منفصلة = حساسة. مفيش تسجيل مين فتح إيه |
| 7 | **الرسايل والـ PII نص خام في MongoDB**، والصور (`ProfilePhoto`) bytes جوه الداتابيز | `Message.ts`، `ProfilePhoto.ts` | مفيش تشفير على مستوى الحقول، ولا retention policy، ولا حذف حساب/تصدير بيانات (GDPR/قانون حماية البيانات المصري 151/2020) |

### P1 — موثوقية وبنية

| # | المشكلة | الدليل |
|---|---------|--------|
| 8 | **الشات مفيهوش realtime**: مفيش polling ولا SSE/WebSocket، `router.refresh()` بس بعد الإرسال | بحث الكود: مفيش `setInterval`/`EventSource` |
| 9 | **الإشعارات الـ push بتتبعت جوه الـ request** (`await notifyVisit` في `logVisit/confirmVisit`) والـ SMTP/SMS fire-and-forget بدون retry أو queue | `visits.service.ts`، `passwordless.service.ts` — على Vercel serverless الـ `void promise` ممكن يتقتل بعد الرد |
| 10 | **منطق الزيارة معمول في ملف واحد 16KB** فيه تكرار (`updated.modifiedCount === 0` → إعادة تحميل → نفس فحوصات الأخطاء 3 مرات) | `visits.service.ts` |
| 11 | **timezone ثابت** (`FAMILY_TIMEZONE`) لكل المستخدمين | `shared/dates.ts` — عيلة مسافرة/مغتربة هتشوف حالات زيارة غلط |
| 12 | **N+1 / queries كتير**: `listConversations` يعمل query لكل أب، `loadActor` query في كل action، الأدمن بيحمّل كل الأطفال في الذاكرة | `messages.service.ts`، `admin.service.ts` |
| 13 | **مفيش pagination** في الزيارات (limit 200 ثابت) والأدمن | `MAX_LISTED` |
| 14 | **مفيش CI، ولا lint، ولا اختبارات للويب، ولا e2e**. اختبارات API بس + shared | الريبو مفيهوش `.github/workflows`، ولا eslint/prettier |
| 15 | **إصدارات غريبة في package.json** (`typescript ^7.0.2`، `vitest ^5`، `@types/node ^26`) لازم تتأكد إنها موجودة فعلًا وإن `npm ci` بينجح | `package.json` ×3 |
| 16 | **Cold start/اتصال الداتابيز**: `await mongoose.connect` top-level في `vercel.ts` بـ pool=5 — بدون caching للاتصال بين invocations ولا health يفحص الـ DB | `vercel.ts`، `/api/health` بيرجّع ok دايمًا |
| 17 | **Service worker بدون offline/caching**، `badge` بصيغة SVG (أندرويد بيحتاج PNG أحادي اللون) | `public/sw.js` |

### P2 — تصميم وتجربة

| # | المشكلة | الدليل |
|---|---------|--------|
| 18 | **`globals.css` ملف واحد 141KB / 5800 سطر**: مفيش design tokens موثقة، صعب الصيانة والـ theming/dark mode | `globals.css` |
| 19 | **`i18n.ts` قاموس واحد 76KB** بيتحمّل كامل (العربي + الإنجليزي) في الـ client bundle لأن الـ components بتستورده | `lib/i18n.ts`، `JitsiRoom.tsx` |
| 20 | **تجربة الطفل = نفس تصميم الأب**: مفيش مراعاة لسن (10+)، ولا لغة مبسطة، ولا حماية من التعرض لحالات إلغاء/نزاع | `app/(app)/child/*` |
| 21 | **إمكانية الوصول (a11y) محتاجة مراجعة فعلية**: pickers مخصصة (`CalendarPanel`, `TimePanel`, `PickerField`)، Dialog، تباين الألوان، RTL في الأيقونات، `prefers-reduced-motion` | `components/pickers/*` |
| 22 | **حالات الأخطاء/loading/empty** موجودة جزئيًا (`loading.tsx` واحد بس) | `app/(app)/loading.tsx` |
| 23 | **مفيش مسار "نزاع"**: مفيش تصدير PDF للزيارات/الرسايل، مفيش تذكيرات قبل الزيارة، مفيش تأكيد من الطرف التاني على الـ handoff | منطق `visits.service.ts` |

## 3. الخطة (مراحل)

### المرحلة 0 — تثبيت الأساس (نص يوم)
- `npm ci`، `npm run typecheck`، `npm test` وتسجيل النتيجة الحقيقية. إصلاح أي مشكلة إصدارات (#15).
- إضافة `.github/workflows/ci.yml` (typecheck + test + build) وESLint + Prettier.
- 🔧 سكيل: `git-commit-and-push` لكل وحدة مكتملة.

### المرحلة 1 — الأمان (P0، أسبوع)
1. `app.set('trust proxy', …)` + `keyGenerator` يقرأ `x-forwarded-for` من Next rewrite، وrate limit مخصص لكل (IP + email) على الـ login. اختبار يثبت إن مستخدمين مختلفين مش بيتشاركوا العدّاد. (#1)
2. إبطال الجلسات: `tokenVersion` (أو `sessionsValidAfter`) على `User`، يتزود عند reset/تغيير الباسورد/"اخرج من كل الأجهزة"، ويتفحص في `requireAuth`. (#2)
3. مكالمات الفيديو: الانتقال لـ Jitsi JaaS (JWT موقّع من السيرفر بصلاحيات + انتهاء) أو LiveKit/Daily، مع lobby، وتسجيل join/leave من webhook السيرفر مش من العميل. (#3, #4)
4. Security headers في `next.config.ts` (CSP مع nonce، `frame-ancestors 'none'`، `Referrer-Policy: no-referrer` للصفحات اللي فيها توكن). (#5)
5. Admin: pagination، audit log (`AdminAccess` collection)، وصلاحيات read-only/scoped. (#6)
6. سياسة بيانات: حذف حساب/عيلة، تصدير، retention للرسايل والـ `LoginCode`، ونقل الصور لـ object storage (S3/R2/Blob). (#7)
- 🔧 سكيلات: `clean-backend`، `security-review`، `system-design-skills:resilience-failure`، `system-design-skills:blob-store`، `system-design-skills:api-design`.

### المرحلة 2 — البنية والموثوقية (P1، أسبوعين)
1. Queue/outbox بسيط للإشعارات والإيميل/SMS (جدول `Outbox` + cron أو Vercel Queues) مع retry وbackoff؛ إخراج الإرسال من مسار الـ request. (#9)
2. تقسيم `visits.service.ts` إلى state machine صريحة (`visitStateMachine.ts`) + دالة `applyTransition` واحدة بدل التكرار. (#10)
3. SSE أو WebSocket للشات والإشعارات (أو polling ذكي كحل أول). (#8)
4. Timezone لكل عائلة/مستخدم بدل الثابت. (#11)
5. تحسين queries: aggregation للمحادثات، caching لـ `loadActor`، pagination موحدة (cursor). (#12, #13)
6. Health check حقيقي (`/api/health` يفحص الـ DB) + caching للاتصال + observability (pino → Axiom/Datadog، تتبع أخطاء). (#16)
7. اختبارات: Vitest + Testing Library للويب، Playwright لمسارات (تسجيل → إضافة طفل → دعوة → زيارة → تأكيد). (#14)
- 🔧 سكيلات: `system-design-skills:design`، `…:messaging-streaming`، `…:task-scheduling`، `…:observability`، `…:load-balancing`، `…:scaling-evolution`، `…:back-of-the-envelope`، `…:architecture-diagram` لرسم المعمارية الجديدة.

### المرحلة 3 — التصميم وتجربة الاستخدام (P2، أسبوعين)
1. نظام تصميم: تقسيم `globals.css` إلى tokens (ألوان/مسافات/خطوط/ظلال) + طبقات (base / components / utilities)، ودعم dark mode وreduced-motion. (#18)
2. تقسيم `i18n.ts` لقواميس لكل صفحة/ميزة وتحميلها server-side بس. (#19)
3. تجربة الطفل: واجهة أبسط وأدفأ، لغة مناسبة للسن، تأكيدات لطيفة، إخفاء تفاصيل النزاع. (#20)
4. مراجعة a11y كاملة (WCAG 2.1 AA) للـ pickers والـ dialogs والـ RTL، وحالات loading/empty/error لكل صفحة. (#21, #22)
5. ميزات النزاع: تصدير PDF، تذكيرات، تأكيد مزدوج للـ handoff، سجل تغييرات غير قابل للتعديل (append-only). (#23)
6. فحص الموبايل (الاستخدام الأساسي PWA) وتحسين الـ service worker (offline shell، badge PNG). (#17)
- 🔧 سكيلات: `frontend-design:frontend-design`، `design:design-system`، `design:design-critique`، `design:accessibility-review`، `design:ux-copy`، `design:design-handoff`، `mobile-ui-ux-review:mobile-ui-ux-review`، `gov-enterprise-design:gov-enterprise-design` (لهوية رسمية لوحة الإدارة).


### حالة المرحلة 3 (مكتملة)
- ✅ tokens وطبقات CSS وreduced-motion (موجودة أصلًا) + **dark mode** يتبع إعداد الجهاز (استبدال الألوان الثابتة بـ tokens، والطباعة تبقى فاتحة). جُرّب بصريًا على الصفحات الرئيسية فقط.
- ✅ تقسيم i18n.ts إلى 63 ملفًا صغيرًا (lib/i18n/{ar,en}/<قسم>.ts) مع نفس الواجهة. **لم** يُنقل التحميل للسيرفر فقط: 39 مكوّن عميل ما زالت تستورد القاموس كاملًا.
- ✅ تجربة الطفل: لغة أبسط وأدفأ (عامية)، تحية حسب الوقت، وعرض زيارة ألطف (بدون سجل التعديلات وملاحظات الأهل، ورسالة لطيفة عند الإلغاء).
- ✅ a11y: رابط تخطّي، landmark main موحّد، صفحات خطأ/404، وبقية الـ focus والـ dialogs الأصلية سليمة. **لم** تُجرَ مراجعة WCAG آلية كاملة.
- ✅ النزاع: سجل الزيارة والتسليم append-only على مستوى قاعدة البيانات، وتأكيد مزدوج للتسليم (الطرف الآخر أو الطفل)، وتذكير قبل الزيارة بيوم (GET /api/internal/reminders/run + كل 10 دقائق أثناء تشغيل السيرفر). تصدير PDF كان موجودًا عبر الطباعة.
- ✅ PWA: صفحة offline وbadge PNG.

### المرحلة 4 — الإطلاق
Staging منفصل، تجربة مع عيلتين حقيقيتين، مراجعة قانونية لسياسة الخصوصية وتسجيل المكالمات، ثم production.

## 4. ترتيب التنفيذ المقترح
`0 → 1 (١–٣) → 2 (١، ٦، ٧) → 1 (٤–٦) → 3 → 2 (باقي) → 4`

## 5. أسئلة محتاجة قرارك
1. الفيديو: JaaS (أسرع) ولا LiveKit (تحكم أكبر وأرخص على الحجم)؟
2. تخزين الصور: Vercel Blob ولا S3/R2؟
3. هل هتشتغلوا خارج مصر (يأثر على timezone، SMS، والامتثال)؟
