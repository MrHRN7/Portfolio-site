# پورتفولیو فارسی (آماده دیپلوی روی Vercel از طریق GitHub)

وب‌سایت پورتفولیو راست‌به‌چپ فارسی ساخته‌شده با React، Vite، Tailwind CSS، Express (سازگار با Vercel Serverless Functions) و Firebase Firestore / Auth.

## دیپلوی روی Vercel از طریق GitHub

1. پروژه را به یک مخزن (Repository) جدید در **GitHub** Push کنید.
2. وارد داشبورد **Vercel** شوید و گزینه **Add New → Project** را بزنید.
3. مخزن GitHub را انتخاب و Import کنید. تنظیمات پیش‌فرض از فایل `vercel.json` خودکار خوانده می‌شود:
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Serverless API: `api/index.ts` (مسیرهای `/api/*`)
4. *(اختیاری)* در بخش **Environment Variables** متغیر `GITHUB_TOKEN` را اضافه کنید تا سقف درخواست آمار گیت‌هاب در `/api/github-stats` افزایش یابد.
5. روی **Deploy** کلیک کنید.

## راه‌اندازی ورود امن با رمز شخصی در پنل مدیریت (Firebase Email/Password)

برای اینکه پنل مدیریت بدون حساب گوگل و با امنیت واقعی سمت سرور کار کند:

1. وارد **Firebase Console** شوید و به مسیر **Authentication → Sign-in method** بروید.
2. گزینه **Email/Password** را فعال (Enable) کنید (گزینه Email link را خاموش نگه دارید).
3. در تب **Users**، روی **Add user** بزنید و ایمیل مدیر (`hrn.master21@gmail.com`) را همراه با یک **رمز عبور قوی** بسازید.
4. *(توصیه‌شده برای حداکثر امنیت)* **User UID** کاربر ساخته‌شده را کپی کنید و در **Firestore Database** یک داکیومنت با شناسه همان UID در کالکشن `admins` بسازید (مثلاً فیلد `role: "admin"`). یا روی دکمه **ارسال ایمیل تأیید** داخل پنل بزنید و ایمیل را تأیید کنید.
5. *(تنظیم امنیتی پیشنهادی)* از بخش **Authentication → Settings → User actions** گزینه **Enable create (sign-up)** را غیرفعال کنید تا هیچ‌کس دیگری نتواند حساب جدید بسازد.

## ساختار کلیدی

- `api/index.ts`: بک‌اند Express (سازگار با Vercel Serverless Functions)
- `server.ts`: اجرای محلی/سرور Node.js با استفاده مجدد از `api/index.ts`
- `vercel.json`: تنظیمات مسیرها (`rewrites`)، هدرهای امنیتی و کش فایل‌های ثابت
- `firestore.rules`: قوانین امنیتی سخت‌گیرانه Firestore (همراه با تأیید مدیر مبتنی بر UID یا ایمیل تأییدشده)
- `public/assets/aistudio/`: فایل صوتی پخش‌کننده موسیقی که مستقیم از CDN ورسل سرو می‌شود
