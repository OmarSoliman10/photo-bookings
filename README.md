# محمد سيد — إدارة حجوزات التصوير

تطبيق عربي لإدارة حجوزات التصوير، مبني بـNext.js 14 وMongoDB Atlas. بيانات قاعدة البيانات تُقرأ وتُعدّل من API على السيرفر فقط.

## تشغيل المشروع محليًا

1. ثبّت Node.js 22.x أو أحدث إصدار LTS متاح. تم اختبار Build المشروع على Node.js 24.
2. من PowerShell داخل مجلد المشروع ثبّت الحزم. ملف `.env.local` الموجود في المشروع إعداد محلي خاص؛ احتفظ به ولا تستبدله. لو لم يكن موجودًا، انسخ المثال:

   ```powershell
   npm ci
   if (!(Test-Path .env.local)) { Copy-Item .env.local.example .env.local }
   ```

3. افتح `.env.local` واملأ القيم الحقيقية للمتغيرات الأربعة. لا ترفع `.env.local` إلى GitHub أو Vercel كملف؛ أضف القيم في إعدادات Vercel السرية.
4. شغّل `npm run dev` وافتح `http://localhost:3000`.

المتغيرات المطلوبة:

| الاسم | القيمة |
| --- | --- |
| `MONGODB_URI` | رابط Atlas بصيغة `mongodb+srv`، وقاعدة البيانات في المسار `photo_bookings` |
| `ADMIN_EMAIL` | بريد دخول لوحة الإدارة |
| `ADMIN_PASSWORD` | كلمة مرور طويلة وفريدة |
| `AUTH_SECRET` | سر عشوائي بطول 32 حرفًا على الأقل |

لتوليد سر عشوائي من PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

لو كلمة مرور Atlas تحتوي رموزًا خاصة، اعمل لها URL encoding داخل `MONGODB_URI`.

لو ظهر الخطأ `querySrv EREFUSED _mongodb._tcp...`، أضف إلى `.env.local` أو إعدادات بيئة النشر السطر `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8` ثم أعد تشغيل التطبيق. يستخدم التطبيق خوادم DNS المحددة فقط عند وجود هذا المتغير؛ وإلا يعتمد على DNS الافتراضي للنظام. لو استمر الخطأ، راجع Atlas Network Access أو جرّب شبكة أخرى.

## قاعدة البيانات وتهيئتها

- ملف `.env.local` الحالي يوجّه التطبيق إلى MongoDB Atlas وقاعدة `photo_bookings`. عند وضع **نفس** قيمة `MONGODB_URI` في Vercel، سيستخدم النشر الحجوزات الموجودة في نفس قاعدة Atlas؛ لا تُرفع قاعدة البيانات إلى Vercel ولا تحتاج نقل بيانات.
- لا يوجد سكربت migration مستقل. أول اتصال ينشئ فهرس تاريخ الحجز تلقائيًا، وMongoDB ينشئ المجموعة عند أول حجز.
- أنشئ لمستخدم Atlas صلاحية قراءة وكتابة على قاعدة `photo_bookings` فقط.
- Atlas يحتاج إدخال عنوان اتصال Vercel في **Network Access**. إذا كان حساب Vercel يدعم Static Egress IPs، أضف عناوين الخروج الثابتة إلى قائمة Atlas. هذه الميزة مدفوعة في خطط Pro/Enterprise؛ راجع السعر الحالي قبل تفعيلها. في الخطط التي لا توفرها، يكون `0.0.0.0/0` حلًا شائعًا للاتصال من Vercel لكنه يسمح بمحاولات الاتصال من أي IP؛ استخدم كلمة مرور قاعدة قوية وفريدة وصلاحية المستخدم المحدودة. لا تستخدم عنوان Tailscale الخاص بجهازك كعنوان Vercel.

## رفع المشروع إلى GitHub ثم Vercel

### 1. جهّز GitHub

أنشئ مستودعًا جديدًا ويفضّل أن يكون **Private**، ثم من PowerShell داخل `D:\photo-bookingsV01`:

```powershell
git init
git add .
git status --short
git commit -m "Prepare photo bookings for deployment"
git branch -M main
git remote add origin https://github.com/USERNAME/REPOSITORY.git
git push -u origin main
```

استبدل `USERNAME/REPOSITORY` بعنوان مستودعك. قبل الـcommit تأكد أن `.env.local` غير موجود في نتيجة `git status`؛ ملف `.gitignore` يستثني ملفات البيئة وملفات البناء.

### 2. أضف متغيرات Vercel السرية

في Vercel اختر **Add New → Project** ثم استورد مستودع GitHub. اترك Framework على **Next.js**، وRoot Directory على `.`، وأوامر التثبيت والبناء الافتراضية (`npm install` و`npm run build`). قيمة `engines.node` تحدد الحد الأدنى المدعوم، وVercel يختار إصدار Node.js الافتراضي المتاح للمشروع.

في **Settings → Environment Variables** أضف `MONGODB_URI` و`ADMIN_EMAIL` و`ADMIN_PASSWORD` و`AUTH_SECRET` لبيئة **Production**. استخدم نفس Atlas URI المحلي، وكلمة مرور الإدارة والسر العشوائي. لا تضع أيًا منها في متغير يبدأ بـ`NEXT_PUBLIC_`. لا تفعّل متغيرات Production لنسخ Preview إلا إذا كنت تقبل أن نسخة المعاينة تتعامل مع بياناتك الحقيقية؛ الأفضل قاعدة منفصلة للاختبار.

### 3. انشر وتحقق

اضغط **Deploy** وانتظر نجاح Build، ثم افتح رابط `*.vercel.app` واختبر تسجيل الدخول، إضافة حجز تجريبي، ظهوره في التقارير، وتنزيل CSV. احذف الحجز التجريبي بعد التحقق. بعد تغيير أي متغير بيئة، أنشئ Redeploy جديدًا.

## الملفات التي تُرفع

ارفع ملفات المصدر والإعدادات الآمنة التالية عبر Git:

- `app/` و`components/` و`lib/`
- `middleware.js`
- `package.json` و`package-lock.json`
- `next.config.js` و`jsconfig.json`
- `.gitignore` و`.env.local.example` و`README.md`

لا ترفع `.env.local` أو مجلد `node_modules/` أو `.next/` أو `.vercel/` أو أي ملف CSV/نسخة حجوزات. Vercel ينزّل الحزم من `package-lock.json` ويجري Build على خوادمه.

## مشاهدة نسخة جهازك عبر Tailscale

عنوان Tailscale هو عنوان جهازك داخل الـtailnet وليس عنوان موقع Vercel. على جهاز Windows الذي يشغّل التطبيق، افتح PowerShell كمسؤول ونفّذ `tailscale ip --4`، أو اقرأ عنوان الجهاز من قائمة الأجهزة في لوحة Tailscale. شغّل Next على واجهة الشبكة:

```powershell
npm run dev -- --hostname 0.0.0.0
```

من جهاز آخر متصل بنفس الـtailnet افتح `http://TAILSCALE-IP:3000`. لو تعذر الاتصال، تحقق من أن الجهازين متصلان بنفس الـtailnet وأن سياسة Tailscale وجدار حماية Windows يسمحان بالاتصال على المنفذ 3000. بعد النشر استخدم رابط Vercel؛ لن يعمل رابط Vercel على IP Tailscale الخاص بجهازك.

## وظائف التطبيق

- الحجوزات: إضافة وتعديل وحذف، بحث في الاسم والهاتف والباكيدج والمكان والملاحظات والمبالغ، مع فلترة التاريخ وتصفح على صفحات.
- التقارير: فلترة حسب كل الحجوزات أو المدفوع بالكامل أو المتبقي، ملخص يومي وتفاصيل، وتصدير ملف Excel منسق بأوراق منفصلة.
- رسائل نجاح وأخطاء موحدة، مع نافذة تأكيد مخصصة قبل حذف الحجز.
- النسخ الاحتياطي: CSV كامل لكل الحجوزات وحقولها.
- سعة Atlas: مساحة الكلاستر، المتبقي، متوسط حجم سجل الحجز وتقدير عدد السجلات الإضافية. التقدير تقريبي ويتأثر بالملاحظات والفهارس وقواعد البيانات الأخرى في الكلاستر. توجد أدوات لمسح الحجوزات التجريبية وحدها أو تصفير كل الحجوزات بعد كتابة عبارة تأكيد.
