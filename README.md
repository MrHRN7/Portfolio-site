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

## تنظیم مهم برای ورود ادمین (Firebase Authentication)

بعد از دیپلوی، دامنه جدید ورسل (مثل `your-project.vercel.app`) را در کنسول Firebase اضافه کنید تا ورود با Google در پنل مدیریت بدون خطا کار کند:

**Firebase Console → Authentication → Settings → Authorized domains → Add domain**

## ساختار کلیدی

- `api/index.ts`: بک‌اند Express (سازگار با Vercel Serverless Functions)
- `server.ts`: اجرای محلی/سرور Node.js با استفاده مجدد از `api/index.ts`
- `vercel.json`: تنظیمات مسیرها (`rewrites`)، هدرهای امنیتی و کش فایل‌های ثابت
- `firestore.rules`: قوانین امنیتی سخت‌گیرانه Firestore
- `public/assets/aistudio/`: فایل صوتی پخش‌کننده موسیقی که مستقیم از CDN ورسل سرو می‌شود
