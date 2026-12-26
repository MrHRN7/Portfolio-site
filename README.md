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

## راه‌اندازی ورود به پنل مدیریت با حساب گوگل (Firebase Google Auth)

1. وارد **Firebase Console** شوید و در مسیر **Authentication → Sign-in method** مطمئن شوید گزینه **Google** فعال است.
2. پس از دیپلوی روی Vercel، دامنه سایت (مثلاً `your-app.vercel.app`) را در مسیر **Authentication → Settings → Authorized domains** اضافه کنید تا پنجره ورود گوگل مجاز شود.
3. ایمیل مدیر پیش‌فرض `hrn.master21@gmail.com` است. در صورت نیاز به افزودن مدیر دیگر، **User UID** آن حساب را در کالکشن `admins` در Firestore ثبت کنید.

## ساختار کلیدی

- `api/index.ts`: بک‌اند Express (سازگار با Vercel Serverless Functions)
- `server.ts`: اجرای محلی/سرور Node.js با استفاده مجدد از `api/index.ts`
- `vercel.json`: تنظیمات مسیرها (`rewrites`)، هدرهای امنیتی و کش فایل‌های ثابت
- `firestore.rules`: قوانین امنیتی سخت‌گیرانه Firestore (همراه با تأیید مدیر مبتنی بر UID یا ایمیل تأییدشده)
- `public/assets/aistudio/`: فایل صوتی پخش‌کننده موسیقی که مستقیم از CDN ورسل سرو می‌شود
