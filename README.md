<div align="center">

# الرؤية · Al-Ru'ya

**Organize children's visits and schedules after separation — calmly and clearly**

**تنظيم زيارات الأطفال وجدولهم بعد الانفصال — بهدوء ووضوح**

[Try it live — جرّب الموقع](https://al-ruya.vercel.app)

![Al-Ru'ya](docs/screenshots/ruya-home.jpg)

</div>

---

## What is Al-Ru'ya? — الرؤية يعني إيه؟

When parents separate, the child is often caught in the middle: Who has the child this weekend? Was the visit confirmed? How was the child's day?

Al-Ru'ya puts all of this in one calm place. Both parents see the child's week, visit handoffs can be logged with their actual times and agreed place, and the child can keep in touch with each parent. Every child's information stays private.

لما الأب والأم بينفصلوا، الطفل غالبًا بيبقى في النص: مين معاه الطفل الويك إند ده؟ الزيارة اتأكدت ولا لأ؟ يومه كان عامل إزاي؟

الرؤية بتجمع كل ده في مكان واحد هادي. الأب والأم الاتنين بيشوفوا أسبوع الطفل، وممكن تسجيل وقت ومكان استلامه وتسليمه، والطفل يقدر يفضل على تواصل مع كل واحد فيهم. وبيانات كل طفل خاصة بيه لوحده.

The site works in **Arabic and English** — switch any time from the language button at the top.

الموقع بيشتغل **بالعربي والإنجليزي**، وتقدر تغيّر اللغة في أي وقت من الزرار اللي فوق.

---

## How to use it — إزاي تستخدم الموقع

### 1. Create a parent account — اعمل حساب للأب أو الأم

Choose whether you are the mother or the father, then enter your name, email and password.

اختار إنت الأم ولا الأب، واكتب اسمك وإيميلك وباسورد.

![Register](docs/screenshots/ruya-register.jpg)

### 2. Your home page — صفحتك الرئيسية

After signing in you see a welcome page with **your next visit** at the top and **your children** below.

بعد ما تدخل هتلاقي صفحة ترحيب، فوق فيها **الزيارة الجاية**، وتحت **أولادك**.

![Parent home](docs/screenshots/ruya-parent-home.jpg)

### 3. Add your child — ضيف طفلك

Click **"إضافة طفل" (Add child)** and write the child's name and date of birth. If the child is 10 or older, you can also create a login so they can use the site themselves.

دوس **"إضافة طفل"** واكتب اسم الطفل وتاريخ ميلاده. لو الطفل عنده 10 سنين أو أكتر، تقدر تعمله حساب دخول عشان يستخدم الموقع بنفسه.

![Add child](docs/screenshots/ruya-add-child.jpg)

### 4. Invite the other parent — ادعي الطرف التاني

From the child's card, click **"دعوة الطرف التاني" (Invite the other parent)**. They get a link by email, and from then on both of you follow the same child.

من كارت الطفل دوس **"دعوة الطرف التاني"**. هيوصله لينك على الإيميل، ومن ساعتها انتوا الاتنين بتتابعوا نفس الطفل.

### 5. Follow your child — تابع طفلك

Open the child's page to see everything in one place:

افتح صفحة الطفل وهتلاقي كل حاجة قدامك:

| Tab | What you see | التبويب |
| --- | --- | --- |
| Summary | Today at a glance: schedule, diary, visits and messages | **الملخص**: اليوم كله على بعضه |
| Schedule | The child's weekly schedule | **الجدول**: جدول الطفل الأسبوعي |
| Diary | What the child did today, with the time of each item | **اليوميات**: الطفل عمل إيه النهارده، وكل حاجة بوقتها |
| Visits | Every visit and its status, agreed handoff place, and pick-up/drop-off times and notes — nothing is deleted | **الزيارات**: كل زيارة وحالتها ومكان التسليم المتفق عليه ووقت الاستلام والتسليم وملاحظاتهما — مفيش زيارة بتتمسح |
| Messages | A private chat between you and your child | **الرسايل**: محادثة خاصة بينك وبين طفلك |

![Child summary](docs/screenshots/ruya-child-summary.jpg)

### 6. The child's side — من ناحية الطفل

The child signs in with their own account. They fill in their weekly schedule and their day, see their upcoming visits, and message each parent separately.

الطفل بيدخل بحسابه هو. بيكتب جدوله الأسبوعي ويومه، ويشوف زياراته الجاية، ويكلّم كل واحد من أهله لوحده.

### 7. Notifications — الإشعارات

The bell at the top tells you about new visits, schedule changes and messages.

الجرس اللي فوق بينبّهك بالزيارات الجديدة، وتغييرات الجدول، والرسايل.

On a phone, open **Account → Settings** to enable visit push notifications or install Al-Ru'ya on your home screen. Push alerts cover visits that are logged, confirmed or cancelled. The site must be served over HTTPS (localhost is allowed during development); on iPhone/iPad, add it to the home screen from Safari before enabling push.

To enable push on the API, generate a VAPID key pair from `apps/api` with `npx web-push generate-vapid-keys`, then set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` in the API environment. Use a `mailto:` or HTTPS URL for the subject, and keep the private key secret—never commit it.

### Admin dashboard — لوحة الإدارة

The read-only family dashboard is restricted to MongoDB user IDs listed in the API environment variable `ADMIN_USER_IDS`, separated by commas. Create the administrator's normal account first, get its `id` from the authenticated `GET /api/auth/me` response, set `ADMIN_USER_IDS=<that id>`, then open `/admin/login` and sign in with that account. The dedicated admin login rejects accounts that are not on the allowlist. Use IDs rather than emails so public account registration can never claim administrator access. New parent registrations require a 14-digit national ID; existing parents can add or update it in account settings. The ID is used for exact dashboard search and sign-in; only a keyed HMAC fingerprint is stored, never the ID itself. Set a stable `NATIONAL_ID_HMAC_SECRET` (at least 32 characters) before collecting IDs; if unset, the API derives the fingerprint key from `JWT_SECRET`. Keep that key stable or previously saved IDs will no longer match. Admins can view family account status, visit history and app-reported call join/end times. Call logs are operational records, not tamper-proof or legal evidence; an unexpected browser close may leave the end time missing. Subscription/payment status is not tracked.

لوحة الإدارة للقراءة فقط ومقفولة على معرّفات مستخدمي MongoDB الموجودة في متغير بيئة الـ API باسم `ADMIN_USER_IDS`، وافصل بين المعرّفات بفواصل. أنشئ حساب الإدارة العادي أولًا، وخذ قيمة `id` من استجابة `GET /api/auth/me` بعد تسجيل الدخول، ثم أضفها إلى `ADMIN_USER_IDS`. بعد ذلك افتح `/admin/login` وسجّل الدخول بالحساب المعتمد؛ صفحة الدخول ترفض الحسابات غير الموجودة في القائمة. استخدام المعرّف بدل البريد يمنع التسجيل العام من منح صلاحية الإدارة لنفسه. أصبح الرقم القومي المكوّن من ١٤ رقمًا إلزاميًا عند إنشاء حساب ولي أمر جديد؛ ويمكن للحسابات القديمة إضافته أو تعديله من الإعدادات. يُستخدم الرقم للبحث الدقيق في لوحة الإدارة وتسجيل الدخول، ويُحفظ كبصمة HMAC بمفتاح سري وليس كرقم مكشوف. أضيفي `NATIONAL_ID_HMAC_SECRET` ثابتًا بطول ٣٢ حرفًا على الأقل قبل إدخال الأرقام؛ لو لم يُضف، يستخدم الـ API `JWT_SECRET` لإنشاء البصمة. يجب الحفاظ على المفتاح ثابتًا حتى تظل الأرقام المحفوظة قابلة للبحث. تعرض اللوحة حالة الحسابات وسجل الزيارات وأوقات الانضمام والمغادرة التي يسجلها التطبيق. سجل المكالمات تشغيلي وليس دليلًا رسميًا أو محميًا من التلاعب؛ وقد لا يظهر وقت الانتهاء إذا أُغلق المتصفح فجأة. لا يوجد حاليًا تتبّع للمدفوعات أو الاشتراكات.

من الموبايل، افتح **حسابي ← الإعدادات** لتفعيل إشعارات الزيارات أو تثبيت الرؤية على الشاشة الرئيسية. التنبيهات بتوصلك عند تسجيل الزيارة أو تأكيدها أو إلغائها. لازم الموقع يشتغل على HTTPS (ما عدا localhost أثناء التطوير). على iPhone أو iPad، أضف الموقع للشاشة الرئيسية من Safari قبل تفعيل الإشعارات.

لتفعيل الإشعارات على الخادم، أنشئ زوج مفاتيح VAPID من مجلد `apps/api` بالأمر `npx web-push generate-vapid-keys`، ثم أضف `VAPID_PUBLIC_KEY` و`VAPID_PRIVATE_KEY` و`VAPID_SUBJECT` إلى إعدادات بيئة الـ API. استخدم عنوانًا يبدأ بـ `mailto:` أو HTTPS في `VAPID_SUBJECT`، ولا تحفظ المفتاح الخاص في Git أو داخل ملفات المشروع.

---

## Security, privacy and operations

Settings live in [`apps/api/.env.example`](apps/api/.env.example). What each one protects:

- **Sessions** can be ended everywhere (*Account → Settings → Sign out on all devices*), and resetting a password ends every session that existed before it.
- **Rate limits** count each visitor by their real address (`TRUST_PROXY_HOPS`), and password guesses per address *and* email.
- **Video calls** use JaaS (8x8): each person gets a 2-hour token for one room, with recording, streaming, transcription and dial-out disabled. Set `JAAS_WEBHOOK_SECRET` and point the JaaS webhook at `/api/webhooks/jaas?token=…` so joins and leaves are recorded by the server, not by the browser.
- **Profile photos** go to a *private* Vercel Blob store (`BLOB_READ_WRITE_TOKEN`) and are only readable through the API's family check. Older photos still stored in MongoDB keep working.
- **Admin** lists are paged, and every look at family data is written to `AdminAccess`.
- **Closing an account** (*Settings → Delete account*) ends sign-in at once and erases personal details. The visit log stays for the other parent as “Deleted account”; a child whose parents have all left is erased.
- **Delivery**: emails, texts and push alerts are queued in `Outbox` and retried (30 s, 1 m, 2 m … up to 6 tries). Call `GET /api/internal/outbox/drain` from a scheduler with `Authorization: Bearer $CRON_SECRET` to retry even when no one is using the app. `GET /api/internal/health` also checks the database.

---

## Ways to sign in — طرق الدخول

- Email and password — بالإيميل والباسورد
- National ID and password (if added to the account) — بالرقم القومي والباسورد (لو أُضيف للحساب)
- A sign-in link sent to your email — بلينك يوصلك على الإيميل
- Forgot your password? Reset it by email — نسيت الباسورد؟ ترجّعه من الإيميل

![Sign in](docs/screenshots/ruya-login-en.jpg)

---

## Built with — اتعمل بإيه

Next.js · React · TypeScript · Node.js · Express · MongoDB

---

<div align="center">

Made by **Samaa Abo Diab** · [Portfolio](https://samaa-portfolio21.vercel.app) · [LinkedIn](https://www.linkedin.com/in/samaa-abo-diab)

© Samaa Abo Diab. All rights reserved.

</div>
