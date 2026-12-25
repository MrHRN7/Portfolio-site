import type {
  EducationItem,
  ExperienceItem,
  ProfileData,
  ProjectItem,
  PublicStatsData,
  SkillItem,
} from '../types/portfolio';

export const ADMIN_EMAIL = 'hrn.master21@gmail.com';

export const DEFAULT_PROFILE: ProfileData = {
  displayName: 'توسعه‌دهنده فول‌استک | HRN',
  handle: 'hrn.dev',
  role: 'مهندس نرم‌افزار و توسعه‌دهنده فول‌استک',
  headline: 'روزها کدنویس، شب‌ها حل‌کننده‌ی مسئله!',
  shortBio:
    'من یک مهندس نرم‌افزار متعهد با تمرکز بر توسعه‌ی اپلیکیشن‌های فول‌استک هستم. به ساخت راهکارهای وب واکنش‌گرا و سریع با تکنولوژی‌های مدرن مثل React، Next.js، TypeScript، Tailwind CSS، Node.js، Express و Firebase علاقه دارم و در کنار آن اصول DevOps و معماری تمیز را برای تحویل محصولاتی باکیفیت، مقیاس‌پذیر و کاربرمحور به کار می‌گیرم.',
  aboutParagraphs: [
    'از اولین روزی که یک خط کد توانست یک ایده‌ی خام را به یک ابزار واقعی و قابل لمس تبدیل کند، شیفته‌ی مهندسی نرم‌افزار شدم. برای من برنامه‌نویسی فقط نوشتن سینتکس نیست؛ طراحی تجربه‌ای روان، سریع و قابل اعتماد برای انسان‌ها است.',
    'بیشترین تمرکز من روی اکوسیستم جاوااسکریپت و تایپ‌اسکریپت است؛ از رابط‌های کاربری مینیمال و دقیق در React و Next.js گرفته تا APIهای امن، بهینه و مقیاس‌پذیر در Node.js، Express و پایگاه‌داده‌های ابری مثل Firestore و PostgreSQL.',
    'در پروژه‌ها همیشه به جزئیات ریز توجه می‌کنم: ساختار پوشه‌بندی تمیز، سرعت بارگذاری بالا، امنیت سمت سرور، دسترسی‌پذیری واقعی و طراحی واکنش‌گرا در موبایل و دسکتاپ. هر زمان که چالش جدیدی پیش بیاید، آن را فرصتی برای عمیق‌تر شدن در مهندسی نرم‌افزار می‌بینم.',
  ],
  email: 'hrn.master21@gmail.com',
  location: 'تهران، ایران',
  githubUsername: 'torvalds',
  linkedinUrl: 'https://linkedin.com',
  telegramUrl: 'https://t.me',
  resumeUrl: '',
};

export const DEFAULT_PROJECTS: ProjectItem[] = [
  {
    id: 'proj-storefront',
    title: 'فروشگاه مدرن نُوا',
    slug: 'nova-storefront',
    summary: 'بازطراحی کامل فروشگاه اینترنتی مدرن با سبد خرید لحظه‌ای، فیلتر سریع و تجربه‌ی خرید روان در موبایل.',
    description:
      'این پروژه یک فروشگاه اینترنتی فول‌استک با تمرکز بر سرعت بالا و رابط کاربری مینیمال است. مدیریت وضعیت سبد خرید، جستجوی آنی محصولات، احراز هویت امن کاربران و داشبورد مدیریت سفارش‌ها همگی با معماری ماژولار و تایپ‌اسکریپت پیاده‌سازی شده‌اند.',
    category: 'فول‌استک',
    techStack: ['React', 'TypeScript', 'Tailwind CSS', 'Node.js', 'Firestore'],
    imageUrl: '/src/assets/images/project_ecommerce_ui_1798172453289.jpg',
    liveUrl: 'https://github.com',
    repoUrl: 'https://github.com',
    year: '۱۴۰۵',
    featured: true,
    sortOrder: 1,
  },
  {
    id: 'proj-analytics',
    title: 'داشبورد تحلیلی نبض',
    slug: 'nabz-analytics',
    summary: 'سامانه پایش شاخص‌های کسب‌وکار با نمودارهای تعاملی، فیلتر بازه‌ی زمانی و API اختصاصی Express.',
    description:
      'داشبورد نبض برای تیم‌های محصول طراحی شده تا داده‌های بازدید، نرخ تبدیل و عملکرد سرویس‌ها را بدون شلوغی اضافی ببینند. بک‌اند سیستم شامل کش هوشمند، محدودسازی نرخ درخواست و اعتبارسنجی دقیق داده‌ها با Zod است.',
    category: 'بک‌اند و داده',
    techStack: ['Express', 'TypeScript', 'Recharts', 'Zod', 'Firebase'],
    imageUrl: '/src/assets/images/project_analytics_dash_1798172451640.jpg',
    liveUrl: 'https://github.com',
    repoUrl: 'https://github.com',
    year: '۱۴۰۴',
    featured: true,
    sortOrder: 2,
  },
  {
    id: 'proj-workspace',
    title: 'پورتفولیو و CMS شخصی',
    slug: 'hrn-portfolio-cms',
    summary: 'همین وب‌سایت شخصی فارسی با الهام از طراحی مینیمال، جستجوی سریع و پنل مدیریت زنده متصل به Firestore.',
    description:
      'پورتفولیویی سریع و دوپوسته (تاریک و روشن) با جهت‌گیری کاملاً فارسی (RTL)، پالت فرمان، پخش‌کننده‌ی صدای محیطی با Web Audio API، اتصال زنده به گیت‌هاب از طریق سرور پروکسی، صندوق پیام‌های تماس امن و سیستم مدیریت کامل محتوا برای ویرایش همه‌ی بخش‌ها.',
    category: 'فرانت‌اند',
    techStack: ['React', 'Tailwind CSS', 'Express', 'Firebase Auth', 'Firestore'],
    imageUrl: '/src/assets/images/project_workspace_setup_1798172452460.jpg',
    liveUrl: 'https://github.com',
    repoUrl: 'https://github.com',
    year: '۱۴۰۵',
    featured: true,
    sortOrder: 3,
  },
  {
    id: 'proj-github-radar',
    title: 'رادار پروفایل گیت‌هاب',
    slug: 'github-radar',
    summary: 'ابزار تحلیل مخازن عمومی گیت‌هاب، زبان‌های پرکاربرد و آمار ستاره‌ها با کش سمت سرور.',
    description:
      'ابزاری سبک برای بررسی سریع آمار توسعه‌دهندگان در گیت‌هاب که تمام درخواست‌ها را از طریق یک پروکسی امن در سرور Express مدیریت می‌کند تا محدودیت نرخ API به حداقل برسد و پاسخ‌ها با سرعت بالا ارائه شوند.',
    category: 'ابزارها',
    techStack: ['TypeScript', 'Express', 'GitHub API', 'Tailwind CSS'],
    imageUrl: '',
    liveUrl: 'https://github.com',
    repoUrl: 'https://github.com',
    year: '۱۴۰۴',
    featured: false,
    sortOrder: 4,
  },
];

export const DEFAULT_SKILLS: SkillItem[] = [
  { id: 'sk-react', name: 'React & Next.js', category: 'frontend', proficiency: 95, note: 'App Router, Hooks, Performance', sortOrder: 1 },
  { id: 'sk-ts', name: 'TypeScript', category: 'frontend', proficiency: 92, note: 'Strict typing & architecture', sortOrder: 2 },
  { id: 'sk-tw', name: 'Tailwind CSS', category: 'frontend', proficiency: 95, note: 'Design systems & RTL UI', sortOrder: 3 },
  { id: 'sk-node', name: 'Node.js & Express', category: 'backend', proficiency: 90, note: 'REST APIs, Middleware, Security', sortOrder: 4 },
  { id: 'sk-zod', name: 'API Validation & Auth', category: 'backend', proficiency: 88, note: 'Zod, OAuth, Rate Limiting', sortOrder: 5 },
  { id: 'sk-firebase', name: 'Firebase & Firestore', category: 'database', proficiency: 92, note: 'Security Rules, Real-time sync', sortOrder: 6 },
  { id: 'sk-mongo', name: 'PostgreSQL / MongoDB', category: 'database', proficiency: 82, note: 'Data modeling & indexing', sortOrder: 7 },
  { id: 'sk-docker', name: 'Docker & CI/CD', category: 'devops', proficiency: 78, note: 'Containers & automated deploy', sortOrder: 8 },
  { id: 'sk-git', name: 'Git & GitHub Actions', category: 'tools', proficiency: 92, note: 'Clean workflows & reviews', sortOrder: 9 },
  { id: 'sk-linux', name: 'Linux & Nginx', category: 'devops', proficiency: 80, note: 'Reverse proxy & SSL', sortOrder: 10 },
];

export const DEFAULT_EXPERIENCES: ExperienceItem[] = [
  {
    id: 'exp-1',
    role: 'توسعه‌دهنده فول‌استک (ارشد)',
    company: 'استودیو نرم‌افزاری مستقل',
    period: '۱۴۰۳ تا اکنون',
    location: 'تهران / دورکاری',
    description:
      'طراحی و پیاده‌سازی سامانه‌های وب اختصاصی برای استارتاپ‌ها و کسب‌وکارهای دیجیتال با تمرکز بر معماری تمیز، امنیت بک‌اند و تجربه‌ی کاربری سریع.',
    highlights: [
      'کاهش زمان بارگذاری صفحات اصلی تا ۴۵ درصد از طریق بهینه‌سازی باندل و کش سمت سرور',
      'راه‌اندازی APIهای ایمن Express همراه با اعتبارسنجی Zod و محدودسازی هوشمند نرخ درخواست',
      'ساخت پنل‌های مدیریت محتوای اختصاصی متصل به Firestore برای ویرایش بی‌درنگ اطلاعات',
    ],
    current: true,
    sortOrder: 1,
  },
  {
    id: 'exp-2',
    role: 'توسعه‌دهنده فرانت‌اند و API',
    company: 'تیم محصول دیجیتال',
    period: '۱۴۰۱ تا ۱۴۰۳',
    location: 'تهران',
    description:
      'همکاری نزدیک با طراحان رابط کاربری برای تبدیل طرح‌ها به کامپوننت‌های قابل استفاده‌ی مجدد در React و اتصال آن‌ها به سرویس‌های Node.js.',
    highlights: [
      'طراحی دیزاین سیستم داخلی با پشتیبانی کامل از حالت تاریک و روشن و RTL فارسی',
      'توسعه‌ی ماژول‌های جستجوی زنده، فیلترهای ترکیبی و داشبوردهای گزارش‌گیری',
    ],
    current: false,
    sortOrder: 2,
  },
];

export const DEFAULT_EDUCATION: EducationItem[] = [
  {
    id: 'edu-1',
    degree: 'کارشناسی مهندسی کامپیوتر',
    institution: 'دانشگاه سراسری / فنی',
    field: 'گرایش نرم‌افزار',
    period: '۱۳۹۹ تا ۱۴۰۳',
    description:
      'تمرکز درسی بر ساختمان داده‌ها، الگوریتم‌ها، پایگاه‌داده‌های رابطه‌ای و غیررابطه‌ای، سیستم‌های عامل و مهندسی نرم‌افزار.',
    sortOrder: 1,
  },
  {
    id: 'edu-2',
    degree: 'مسیر یادگیری مداوم Cloud & DevOps',
    institution: 'پروژه‌های متن‌باز و مستندات رسمی',
    field: 'معماری وب و امنیت سرور',
    period: '۱۴۰۲ تا اکنون',
    description:
      'مطالعه و تمرین عملی در حوزه‌ی کانتینرسازی، امنیت قواعد پایگاه‌داده، بهینه‌سازی عملکرد مرورگر و استقرار مداوم.',
    sortOrder: 2,
  },
];

export const DEFAULT_STATS: PublicStatsData = {
  totalVisits: 1,
  profileLikes: 0,
  resumeDownloads: 0,
};

export const WORKSPACE_IMAGE_URL = '/src/assets/images/project_workspace_setup_1798172452460.jpg';
