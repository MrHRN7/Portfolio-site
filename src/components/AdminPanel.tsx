import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Archive,
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  MailOpen,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../data/defaultContent';
import {
  checkAdminRegistry,
  sendAdminPasswordReset,
  sendAdminVerificationEmail,
  signInAdminWithPassword,
  signOutAdmin,
  type User,
} from '../lib/firebase';
import {
  deleteEducation,
  deleteExperience,
  deleteMessage,
  deleteProject,
  deleteSkill,
  fetchAdminMessages,
  isValidEmailAddress,
  sanitizeExternalUrl,
  sanitizeUrl,
  saveEducation,
  saveExperience,
  saveProfile,
  saveProject,
  saveSkill,
  seedDatabaseWithDefaults,
  updateMessageStatus,
} from '../lib/portfolioService';
import type {
  EducationItem,
  ExperienceItem,
  MessageItem,
  ProfileData,
  ProjectItem,
  SkillCategory,
  SkillItem,
} from '../types/portfolio';

type AdminTab = 'profile' | 'projects' | 'skills' | 'experience' | 'education' | 'messages';

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  seeded: boolean;
  profile: ProfileData;
  projects: ProjectItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  education: EducationItem[];
  onRefresh: () => Promise<void>;
}

export function AdminPanel({
  user,
  authReady,
  seeded,
  profile,
  projects,
  skills,
  experiences,
  education,
  onRefresh,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('profile');
  const [authBusy, setAuthBusy] = useState(false);
  const [loginEmail, setLoginEmail] = useState<string>(ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [resetBusy, setResetBusy] = useState(false);
  const [isRegistryAdmin, setIsRegistryAdmin] = useState(false);
  const [checkingRegistry, setCheckingRegistry] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Editable Profile form
  const [pForm, setPForm] = useState<ProfileData>(profile);
  const [aboutText, setAboutText] = useState(profile.aboutParagraphs.join('\n\n'));
  const [savingProfile, setSavingProfile] = useState(false);
  const profileDirtyRef = useRef(false);

  // Messages inbox
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // New Project quick form
  const [projForm, setProjForm] = useState({
    id: '',
    title: '',
    slug: '',
    category: 'فول‌استک',
    year: '۱۴۰۵',
    summary: '',
    description: '',
    tech: 'React, TypeScript, Express',
    imageUrl: '',
    liveUrl: '',
    repoUrl: '',
    featured: true,
    sortOrder: projects.length + 1,
  });

  // New Skill quick form
  const [skillForm, setSkillForm] = useState<{
    id: string;
    name: string;
    category: SkillCategory;
    proficiency: number;
    note: string;
    sortOrder: number;
  }>({
    id: '',
    name: '',
    category: 'frontend',
    proficiency: 85,
    note: '',
    sortOrder: skills.length + 1,
  });

  // New Experience quick form
  const [expForm, setExpForm] = useState({
    id: '',
    role: '',
    company: '',
    period: '',
    location: '',
    description: '',
    highlights: '',
    current: false,
    sortOrder: experiences.length + 1,
  });

  // New Education quick form
  const [eduForm, setEduForm] = useState({
    id: '',
    degree: '',
    institution: '',
    field: '',
    period: '',
    description: '',
    sortOrder: education.length + 1,
  });

  const isEmailVerifiedAdmin = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );
  const isAdmin = Boolean(user && (isEmailVerifiedAdmin || isRegistryAdmin));

  useEffect(() => {
    if (!user || isEmailVerifiedAdmin) {
      setIsRegistryAdmin(false);
      setCheckingRegistry(false);
      return;
    }
    let cancelled = false;
    setCheckingRegistry(true);
    checkAdminRegistry(user.uid)
      .then((ok) => {
        if (!cancelled) setIsRegistryAdmin(ok);
      })
      .finally(() => {
        if (!cancelled) setCheckingRegistry(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, isEmailVerifiedAdmin]);

  useEffect(() => {
    if (profileDirtyRef.current) return;
    setPForm(profile);
    setAboutText(profile.aboutParagraphs.join('\n\n'));
  }, [profile]);

  const formatFirestoreActionError = (err: unknown, fallback: string): string => {
    let rawMessage = '';
    if (err instanceof Error) {
      rawMessage = err.message;
    } else if (typeof err === 'string') {
      rawMessage = err;
    }
    let detail = rawMessage;
    try {
      const parsed = JSON.parse(rawMessage) as { error?: unknown };
      if (typeof parsed?.error === 'string') {
        detail = parsed.error;
      }
    } catch {
      // not JSON, inspect rawMessage directly
    }
    const lower = detail.toLowerCase();
    if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
      return `${fallback} دسترسی نوشتن در دیتابیس رد شد؛ مطمئن شوید ایمیل شما تأیید شده یا سند admins/{UID} در Firestore ثبت است.`;
    }
    if (lower.includes('unauthenticated')) {
      return `${fallback} نشست مدیریت منقضی شده است. لطفاً یک بار خارج شوید و دوباره وارد شوید.`;
    }
    if (
      lower.includes('unavailable') ||
      lower.includes('client is offline') ||
      lower.includes('network') ||
      lower.includes('failed to fetch')
    ) {
      return `${fallback} ارتباط با سرور دیتابیس برقرار نشد. اینترنت یا VPN/فیلترشکن را بررسی کرده و دوباره امتحان کنید.`;
    }
    if (lower.includes('write-timeout')) {
      return `${fallback} پاسخ از سرور دیتابیس دریافت نشد. ممکن است مسدودکننده تبلیغات یا ردیاب مرورگر (مثل Opera) یا VPN/اینترنت ارتباط با Firebase را مسدود کرده باشد.`;
    }
    if (lower.includes('deadline-exceeded') || lower.includes('timeout')) {
      return `${fallback} زمان پاسخ‌گویی سرور به پایان رسید. دوباره تلاش کنید.`;
    }
    if (lower.includes('resource-exhausted') || lower.includes('quota')) {
      return `${fallback} سقف درخواست‌های دیتابیس موقتاً پر شده است. کمی بعد دوباره امتحان کنید.`;
    }
    if (lower.includes('invalid-argument') || lower.includes('too large')) {
      return `${fallback} یکی از فیلدها بیش از حد طولانی یا نامعتبر است.`;
    }
    return fallback;
  };

  useEffect(() => {
    if (!isAdmin || tab !== 'messages') return;
    let cancelled = false;
    setLoadingMessages(true);
    fetchAdminMessages()
      .then((list) => {
        if (!cancelled) setMessages(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setFeedback({
            type: 'err',
            text: formatFirestoreActionError(err, 'دریافت پیام‌ها از دیتابیس ناموفق بود.'),
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, tab]);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback((prev) => (prev?.text === text ? null : prev)), 6000);
  };

  const updatePForm = (patch: Partial<ProfileData>) => {
    profileDirtyRef.current = true;
    setPForm((prev) => ({ ...prev, ...patch }));
  };

  const mapAuthError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
      case 'auth/invalid-email':
        return 'ایمیل یا رمز عبور اشتباه است.';
      case 'auth/too-many-requests':
        return 'تعداد تلاش‌های ناموفق بیش از حد مجاز بوده است. لطفاً چند دقیقه دیگر دوباره تلاش کنید.';
      case 'auth/operation-not-allowed':
        return 'ورود با ایمیل و رمز عبور در Firebase Console فعال نشده است. از مسیر Authentication → Sign-in method گزینه Email/Password را فعال کنید.';
      case 'auth/network-request-failed':
        return 'اتصال به سرور احراز هویت برقرار نشد. اینترنت خود را بررسی کنید.';
      default:
        return 'ورود ناموفق بود. لطفاً اطلاعات را بررسی کرده و دوباره تلاش کنید.';
    }
  };

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (cooldownUntil > now) {
      const waitSec = Math.ceil((cooldownUntil - now) / 1000);
      notify('err', `لطفاً ${waitSec} ثانیه صبر کرده و دوباره امتحان کنید.`);
      return;
    }
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) {
      notify('err', 'لطفاً یک ایمیل معتبر وارد کنید.');
      return;
    }
    if (loginPassword.length < 6) {
      notify('err', 'رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }

    const passwordToSubmit = loginPassword;
    setAuthBusy(true);
    setFeedback(null);
    try {
      await signInAdminWithPassword(cleanEmail, passwordToSubmit);
      setLoginPassword('');
      setFailedAttempts(0);
      setCooldownUntil(0);
    } catch (err) {
      setLoginPassword('');
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= 3) {
        const delayMs = Math.min(60000, (nextAttempts - 2) * 15000);
        setCooldownUntil(Date.now() + delayMs);
      }
      notify('err', mapAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) {
      notify('err', 'ابتدا ایمیل مدیریت را به‌درستی وارد کنید.');
      return;
    }
    setResetBusy(true);
    try {
      await sendAdminPasswordReset(cleanEmail);
    } catch {
      // Keep neutral response to avoid leaking whether the account exists
    } finally {
      setResetBusy(false);
      notify('ok', 'اگر این ایمیل در سیستم ثبت شده باشد، لینک بازیابی رمز عبور برایتان ارسال می‌شود.');
    }
  };

  const handleRecheckAccess = async () => {
    if (!user) return;
    setCheckingRegistry(true);
    try {
      await user.reload();
      const inRegistry = await checkAdminRegistry(user.uid);
      setIsRegistryAdmin(inRegistry);
      if (!inRegistry && !user.emailVerified) {
        notify('err', 'هنوز دسترسی مدیریت ثبت یا تأیید نشده است.');
      }
    } catch {
      notify('err', 'بررسی وضعیت دسترسی ناموفق بود.');
    } finally {
      setCheckingRegistry(false);
    }
  };

  const handleCopyUid = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      notify('err', 'کپی خودکار انجام نشد.');
    }
  };

  if (!authReady) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-sm text-zinc-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        در حال بررسی نشست کاربری...
      </div>
    );
  }

  if (!user) {
    return (
      <section className="animate-page-in py-14 max-w-md mx-auto space-y-6">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-violet-600/15 text-violet-500 mx-auto inline-flex items-center justify-center">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">ورود به پنل مدیریت</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            برای ویرایش محتوای سایت و مشاهده پیام‌ها، با ایمیل و رمز عبور شخصی مدیر وارد شوید.
          </p>
        </div>

        <form
          onSubmit={handlePasswordLogin}
          className="p-5 sm:p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] space-y-4 shadow-sm"
        >
          <div>
            <label htmlFor="admin-email" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              ایمیل مدیر
            </label>
            <input
              id="admin-email"
              type="email"
              dir="ltr"
              required
              autoComplete="username"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-latin rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              رمز عبور شخصی
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                required
                minLength={6}
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm font-latin rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={authBusy}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white transition-colors w-full"
          >
            {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            ورود امن به پنل
          </button>

          <div className="flex items-center justify-between pt-1 text-xs">
            <button
              type="button"
              disabled={resetBusy}
              onClick={handlePasswordReset}
              className="text-violet-600 dark:text-violet-400 hover:underline disabled:opacity-50"
            >
              {resetBusy ? 'در حال ارسال...' : 'فراموشی رمز عبور؟'}
            </button>
            <span className="text-zinc-500">نشست محدود به همین تب</span>
          </div>
        </form>

        {feedback && (
          <p
            role="status"
            className={`text-xs text-center ${
              feedback.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </section>
    );
  }

  if (checkingRegistry) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-sm text-zinc-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        در حال بررسی سطح دسترسی مدیر...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <section className="animate-page-in py-14 max-w-md mx-auto text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 mx-auto inline-flex items-center justify-center">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">تأیید نهایی دسترسی مدیر</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          حساب <span className="font-latin font-medium">{user.email}</span> وارد شد، اما برای امنیت بیشتر باید ایمیل آن تأیید شده باشد یا شناسه‌ی زیر در کالکشن{' '}
          <code className="font-latin text-xs px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800">admins</code> در Firestore ثبت شود.
        </p>

        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] text-left" dir="ltr">
          <code className="text-xs font-latin text-zinc-700 dark:text-zinc-300 truncate">{user.uid}</code>
          <button
            type="button"
            onClick={handleCopyUid}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 shrink-0"
          >
            {copiedUid ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedUid ? 'کپی شد' : 'کپی UID'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {!user.emailVerified && (
            <button
              type="button"
              disabled={verifyingEmail}
              onClick={async () => {
                setVerifyingEmail(true);
                try {
                  await sendAdminVerificationEmail();
                  notify('ok', 'ایمیل تأیید ارسال شد. پس از کلیک روی لینک داخل ایمیل، دکمه «بررسی مجدد» را بزنید.');
                } catch {
                  notify('err', 'ارسال ایمیل تأیید ناموفق بود.');
                } finally {
                  setVerifyingEmail(false);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-60"
            >
              {verifyingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <MailCheck className="w-4 h-4" />}
              ارسال ایمیل تأیید
            </button>
          )}

          <button
            type="button"
            onClick={handleRecheckAccess}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            بررسی مجدد دسترسی
          </button>

          <button
            type="button"
            onClick={() => signOutAdmin()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <LogOut className="w-4 h-4" />
            خروج
          </button>
        </div>

        {feedback && (
          <p
            className={`text-xs ${
              feedback.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </section>
    );
  }

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDatabaseWithDefaults();
      await onRefresh();
      notify('ok', 'تمام داده‌های اولیه با موفقیت در Firebase Firestore ذخیره شدند.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'خطا در ذخیره‌ی داده‌های اولیه.'));
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = pForm.email.trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) {
      notify('err', 'ایمیل تماس واردشده معتبر نیست.');
      return;
    }
    if (pForm.linkedinUrl?.trim() && !sanitizeExternalUrl(pForm.linkedinUrl)) {
      notify('err', 'لینک LinkedIn معتبر نیست (مثال: linkedin.com/in/username).');
      return;
    }
    if (pForm.telegramUrl?.trim() && !sanitizeExternalUrl(pForm.telegramUrl)) {
      notify('err', 'لینک Telegram معتبر نیست (مثال: t.me/username).');
      return;
    }
    if (pForm.resumeUrl?.trim() && !sanitizeExternalUrl(pForm.resumeUrl)) {
      notify('err', 'لینک فایل رزومه معتبر نیست.');
      return;
    }

    setSavingProfile(true);
    try {
      const paragraphs = aboutText
        .split(/\n{2,}/)
        .map((s) => s.trim())
        .filter(Boolean);
      const nextProfile: ProfileData = {
        ...pForm,
        email: cleanEmail,
        linkedinUrl: pForm.linkedinUrl?.trim() ? sanitizeExternalUrl(pForm.linkedinUrl) : '',
        telegramUrl: pForm.telegramUrl?.trim() ? sanitizeExternalUrl(pForm.telegramUrl) : '',
        resumeUrl: pForm.resumeUrl?.trim() ? sanitizeExternalUrl(pForm.resumeUrl) : '',
        aboutParagraphs: paragraphs.length ? paragraphs : [pForm.shortBio],
      };
      await saveProfile(nextProfile);
      profileDirtyRef.current = false;
      setPForm(nextProfile);
      setAboutText(nextProfile.aboutParagraphs.join('\n\n'));
      await onRefresh();
      notify('ok', 'اطلاعات پروفایل و بخش درباره من ذخیره شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'ذخیره‌ی پروفایل ناموفق بود.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (projForm.imageUrl.trim() && !sanitizeUrl(projForm.imageUrl)) {
      notify('err', 'آدرس تصویر پروژه معتبر نیست (از https:// یا مسیر /assets/... استفاده کنید).');
      return;
    }
    if (projForm.liveUrl.trim() && !sanitizeExternalUrl(projForm.liveUrl)) {
      notify('err', 'لینک دمو/زنده پروژه معتبر نیست.');
      return;
    }
    if (projForm.repoUrl.trim() && !sanitizeExternalUrl(projForm.repoUrl)) {
      notify('err', 'لینک مخزن GitHub پروژه معتبر نیست.');
      return;
    }

    try {
      await saveProject({
        id: projForm.id || projForm.slug || `proj-${Date.now().toString(36)}`,
        title: projForm.title,
        slug: projForm.slug || `proj-${Date.now().toString(36)}`,
        summary: projForm.summary,
        description: projForm.description || projForm.summary,
        category: projForm.category,
        year: projForm.year,
        techStack: projForm.tech.split(',').map((t) => t.trim()).filter(Boolean),
        imageUrl: projForm.imageUrl,
        liveUrl: projForm.liveUrl,
        repoUrl: projForm.repoUrl,
        featured: projForm.featured,
        sortOrder: Number(projForm.sortOrder) || 1,
      });
      setProjForm({
        id: '',
        title: '',
        slug: '',
        category: 'فول‌استک',
        year: '۱۴۰۵',
        summary: '',
        description: '',
        tech: 'React, TypeScript',
        imageUrl: '',
        liveUrl: '',
        repoUrl: '',
        featured: true,
        sortOrder: projects.length + 2,
      });
      await onRefresh();
      notify('ok', 'پروژه ذخیره شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'ذخیره‌ی پروژه با خطا مواجه شد.'));
    }
  };

  const handleSaveSkill = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveSkill({
        id: skillForm.id || `sk-${Date.now().toString(36)}`,
        name: skillForm.name,
        category: skillForm.category,
        proficiency: Number(skillForm.proficiency) || 80,
        note: skillForm.note,
        sortOrder: Number(skillForm.sortOrder) || 1,
      });
      setSkillForm({
        id: '',
        name: '',
        category: 'frontend',
        proficiency: 85,
        note: '',
        sortOrder: skills.length + 2,
      });
      await onRefresh();
      notify('ok', 'مهارت ذخیره شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'خطا در ذخیره‌ی مهارت.'));
    }
  };

  const handleSaveExperience = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveExperience({
        id: expForm.id || `exp-${Date.now().toString(36)}`,
        role: expForm.role,
        company: expForm.company,
        period: expForm.period,
        location: expForm.location,
        description: expForm.description,
        highlights: expForm.highlights.split('\n').map((s) => s.trim()).filter(Boolean),
        current: expForm.current,
        sortOrder: Number(expForm.sortOrder) || 1,
      });
      setExpForm({
        id: '',
        role: '',
        company: '',
        period: '',
        location: '',
        description: '',
        highlights: '',
        current: false,
        sortOrder: experiences.length + 2,
      });
      await onRefresh();
      notify('ok', 'سابقه کاری ذخیره شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'خطا در ذخیره‌ی سابقه کاری.'));
    }
  };

  const handleSaveEducation = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveEducation({
        id: eduForm.id || `edu-${Date.now().toString(36)}`,
        degree: eduForm.degree,
        institution: eduForm.institution,
        field: eduForm.field,
        period: eduForm.period,
        description: eduForm.description,
        sortOrder: Number(eduForm.sortOrder) || 1,
      });
      setEduForm({
        id: '',
        degree: '',
        institution: '',
        field: '',
        period: '',
        description: '',
        sortOrder: education.length + 2,
      });
      await onRefresh();
      notify('ok', 'سابقه تحصیلی ذخیره شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'خطا در ذخیره‌ی سابقه تحصیلی.'));
    }
  };

  const inputClass =
    'w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40';

  return (
    <section className="animate-page-in py-6 md:py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-violet-600 dark:text-violet-400">
            مدیریت زنده متصل به Firestore
          </p>
          <h1 className="text-3xl font-extrabold text-zinc-900 dark:text-white mt-1">
            پنل مدیریت محتوا
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!seeded && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors"
            >
              {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
              بارگذاری داده‌های اولیه در دیتابیس
            </button>
          )}
          <button
            type="button"
            onClick={() => signOutAdmin()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-medium border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Tab bar */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-zinc-200/60 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 w-fit">
        {(
          [
            ['profile', 'پروفایل و درباره من'],
            ['projects', 'پروژه‌ها'],
            ['skills', 'مهارت‌ها'],
            ['experience', 'تجربیات'],
            ['education', 'تحصیلات'],
            ['messages', 'صندوق پیام‌ها'],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === id
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4 max-w-3xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              نام نمایشی
              <input
                className={inputClass}
                value={pForm.displayName}
                onChange={(e) => updatePForm({ displayName: e.target.value })}
                required
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              شناسه برند (انگلیسی)
              <input
                className={`${inputClass} font-latin`}
                dir="ltr"
                value={pForm.handle}
                onChange={(e) => updatePForm({ handle: e.target.value })}
                required
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              عنوان تخصصی
              <input
                className={inputClass}
                value={pForm.role}
                onChange={(e) => updatePForm({ role: e.target.value })}
                required
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              موقعیت مکانی
              <input
                className={inputClass}
                value={pForm.location || ''}
                onChange={(e) => updatePForm({ location: e.target.value })}
              />
            </label>
          </div>

          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            تیتر اصلی صفحه خانه
            <input
              className={inputClass}
              value={pForm.headline}
              onChange={(e) => updatePForm({ headline: e.target.value })}
              required
            />
          </label>

          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            معرفی کوتاه صفحه خانه
            <textarea
              rows={3}
              className={inputClass}
              value={pForm.shortBio}
              onChange={(e) => updatePForm({ shortBio: e.target.value })}
              required
            />
          </label>

          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            پاراگراف‌های صفحه «درباره من» (با یک خط خالی جدا کنید)
            <textarea
              rows={6}
              className={inputClass}
              value={aboutText}
              onChange={(e) => {
                profileDirtyRef.current = true;
                setAboutText(e.target.value);
              }}
              required
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              ایمیل تماس
              <input
                type="email"
                dir="ltr"
                className={`${inputClass} font-latin`}
                value={pForm.email}
                onChange={(e) => updatePForm({ email: e.target.value })}
                required
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              نام کاربری گیت‌هاب (برای آمار زنده)
              <input
                dir="ltr"
                className={`${inputClass} font-latin`}
                value={pForm.githubUsername || ''}
                onChange={(e) => updatePForm({ githubUsername: e.target.value })}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              لینک LinkedIn
              <input
                dir="ltr"
                className={`${inputClass} font-latin`}
                placeholder="https://linkedin.com/in/..."
                value={pForm.linkedinUrl || ''}
                onChange={(e) => updatePForm({ linkedinUrl: e.target.value })}
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              لینک Telegram
              <input
                dir="ltr"
                className={`${inputClass} font-latin`}
                placeholder="https://t.me/..."
                value={pForm.telegramUrl || ''}
                onChange={(e) => updatePForm({ telegramUrl: e.target.value })}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors"
          >
            {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            ذخیره تغییرات پروفایل
          </button>
        </form>
      )}

      {/* PROJECTS TAB */}
      {tab === 'projects' && (
        <div className="space-y-8">
          <form
            onSubmit={handleSaveProject}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4 max-w-3xl"
          >
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              افزودن یا ویرایش پروژه
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                className={inputClass}
                placeholder="عنوان پروژه"
                required
                value={projForm.title}
                onChange={(e) => setProjForm({ ...projForm, title: e.target.value })}
              />
              <input
                className={`${inputClass} font-latin`}
                dir="ltr"
                placeholder="slug-name"
                required
                value={projForm.slug}
                onChange={(e) => setProjForm({ ...projForm, slug: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder="دسته‌بندی (مثلاً فول‌استک)"
                required
                value={projForm.category}
                onChange={(e) => setProjForm({ ...projForm, category: e.target.value })}
              />
            </div>
            <input
              className={inputClass}
              placeholder="خلاصه یک‌خطی پروژه"
              required
              value={projForm.summary}
              onChange={(e) => setProjForm({ ...projForm, summary: e.target.value })}
            />
            <textarea
              rows={3}
              className={inputClass}
              placeholder="توضیحات کامل پروژه"
              required
              value={projForm.description}
              onChange={(e) => setProjForm({ ...projForm, description: e.target.value })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                className={`${inputClass} font-latin`}
                dir="ltr"
                placeholder="React, Node.js, Firebase"
                required
                value={projForm.tech}
                onChange={(e) => setProjForm({ ...projForm, tech: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder="سال (مثلاً ۱۴۰۵)"
                required
                value={projForm.year}
                onChange={(e) => setProjForm({ ...projForm, year: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                className={`${inputClass} font-latin`}
                dir="ltr"
                placeholder="Image URL"
                value={projForm.imageUrl}
                onChange={(e) => setProjForm({ ...projForm, imageUrl: e.target.value })}
              />
              <input
                className={`${inputClass} font-latin`}
                dir="ltr"
                placeholder="Live URL"
                value={projForm.liveUrl}
                onChange={(e) => setProjForm({ ...projForm, liveUrl: e.target.value })}
              />
              <input
                className={`${inputClass} font-latin`}
                dir="ltr"
                placeholder="GitHub Repo URL"
                value={projForm.repoUrl}
                onChange={(e) => setProjForm({ ...projForm, repoUrl: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
              >
                <Plus className="w-4 h-4" />
                {projForm.id ? 'به‌روزرسانی پروژه' : 'ذخیره پروژه'}
              </button>
              {projForm.id && (
                <button
                  type="button"
                  onClick={() =>
                    setProjForm({
                      id: '',
                      title: '',
                      slug: '',
                      category: 'فول‌استک',
                      year: '۱۴۰۵',
                      summary: '',
                      description: '',
                      tech: 'React, TypeScript, Express',
                      imageUrl: '',
                      liveUrl: '',
                      repoUrl: '',
                      featured: true,
                      sortOrder: projects.length + 1,
                    })
                  }
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  انصراف
                </button>
              )}
            </div>
          </form>

          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-[#111114]">
            {projects.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-zinc-900 dark:text-white truncate">
                    {p.title}
                  </div>
                  <div className="text-xs text-zinc-500">
                    {p.category} · {p.year}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setProjForm({
                        id: p.id,
                        title: p.title,
                        slug: p.slug,
                        category: p.category,
                        year: p.year,
                        summary: p.summary,
                        description: p.description,
                        tech: p.techStack.join(', '),
                        imageUrl: p.imageUrl || '',
                        liveUrl: p.liveUrl || '',
                        repoUrl: p.repoUrl || '',
                        featured: p.featured,
                        sortOrder: p.sortOrder,
                      })
                    }
                    className="px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    ویرایش
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteProject(p.id);
                        await onRefresh();
                        notify('ok', 'پروژه حذف شد.');
                      } catch (err) {
                        notify('err', formatFirestoreActionError(err, 'حذف پروژه ناموفق بود.'));
                      }
                    }}
                    className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                    aria-label="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SKILLS TAB */}
      {tab === 'skills' && (
        <div className="space-y-8">
          <form
            onSubmit={handleSaveSkill}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4 max-w-3xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                className={`${inputClass} font-latin`}
                dir="ltr"
                placeholder="React / TypeScript"
                required
                value={skillForm.name}
                onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
              />
              <select
                className={inputClass}
                value={skillForm.category}
                onChange={(e) =>
                  setSkillForm({ ...skillForm, category: e.target.value as SkillCategory })
                }
              >
                <option value="frontend">فرانت‌اند</option>
                <option value="backend">بک‌اند</option>
                <option value="database">پایگاه‌داده</option>
                <option value="devops">DevOps</option>
                <option value="tools">ابزارها</option>
              </select>
              <input
                type="number"
                min={1}
                max={100}
                className={`${inputClass} font-mono-num`}
                value={skillForm.proficiency}
                onChange={(e) =>
                  setSkillForm({ ...skillForm, proficiency: Number(e.target.value) })
                }
              />
            </div>
            <input
              className={inputClass}
              placeholder="توضیح کوتاه (اختیاری)"
              value={skillForm.note}
              onChange={(e) => setSkillForm({ ...skillForm, note: e.target.value })}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
            >
              <Plus className="w-4 h-4" />
              ذخیره مهارت
            </button>
          </form>

          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-[#111114] overflow-hidden">
            {skills.map((s) => (
              <div key={s.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <span className="font-semibold text-sm font-latin text-zinc-900 dark:text-white">
                    {s.name}
                  </span>
                  <span className="text-xs text-zinc-500 mr-2">
                    · {s.category} · {s.proficiency}%
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteSkill(s.id);
                      await onRefresh();
                      notify('ok', 'مهارت حذف شد.');
                    } catch (err) {
                      notify('err', formatFirestoreActionError(err, 'خطا در حذف مهارت.'));
                    }
                  }}
                  className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EXPERIENCE TAB */}
      {tab === 'experience' && (
        <div className="space-y-8">
          <form
            onSubmit={handleSaveExperience}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4 max-w-3xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                className={inputClass}
                placeholder="سمت شغلی"
                required
                value={expForm.role}
                onChange={(e) => setExpForm({ ...expForm, role: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder="نام شرکت / تیم"
                required
                value={expForm.company}
                onChange={(e) => setExpForm({ ...expForm, company: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder="بازه زمانی (مثلاً ۱۴۰۲ تا اکنون)"
                required
                value={expForm.period}
                onChange={(e) => setExpForm({ ...expForm, period: e.target.value })}
              />
            </div>
            <textarea
              rows={2}
              className={inputClass}
              placeholder="شرح مسئولیت‌ها"
              required
              value={expForm.description}
              onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
            />
            <textarea
              rows={3}
              className={inputClass}
              placeholder="دستاوردها (هر مورد در یک خط)"
              value={expForm.highlights}
              onChange={(e) => setExpForm({ ...expForm, highlights: e.target.value })}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
            >
              <Plus className="w-4 h-4" />
              ذخیره سابقه کاری
            </button>
          </form>

          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-[#111114] overflow-hidden">
            {experiences.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-zinc-900 dark:text-white">
                    {item.role} — {item.company}
                  </div>
                  <div className="text-xs text-zinc-500">{item.period}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteExperience(item.id);
                      await onRefresh();
                      notify('ok', 'حذف شد.');
                    } catch (err) {
                      notify('err', formatFirestoreActionError(err, 'خطا در حذف سابقه کاری.'));
                    }
                  }}
                  className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EDUCATION TAB */}
      {tab === 'education' && (
        <div className="space-y-8">
          <form
            onSubmit={handleSaveEducation}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4 max-w-3xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                className={inputClass}
                placeholder="مقطع / عنوان"
                required
                value={eduForm.degree}
                onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder="دانشگاه یا مرکز آموزشی"
                required
                value={eduForm.institution}
                onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder="رشته / گرایش"
                value={eduForm.field}
                onChange={(e) => setEduForm({ ...eduForm, field: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder="بازه زمانی"
                required
                value={eduForm.period}
                onChange={(e) => setEduForm({ ...eduForm, period: e.target.value })}
              />
            </div>
            <textarea
              rows={2}
              className={inputClass}
              placeholder="توضیحات تکمیلی"
              value={eduForm.description}
              onChange={(e) => setEduForm({ ...eduForm, description: e.target.value })}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
            >
              <Plus className="w-4 h-4" />
              ذخیره سابقه تحصیلی
            </button>
          </form>

          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-[#111114] overflow-hidden">
            {education.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-zinc-900 dark:text-white">
                    {item.degree} — {item.institution}
                  </div>
                  <div className="text-xs text-zinc-500">{item.period}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteEducation(item.id);
                      await onRefresh();
                      notify('ok', 'حذف شد.');
                    } catch (err) {
                      notify('err', formatFirestoreActionError(err, 'خطا در حذف سابقه تحصیلی.'));
                    }
                  }}
                  className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MESSAGES TAB */}
      {tab === 'messages' && (
        <div className="space-y-4">
          {loadingMessages && (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              در حال دریافت پیام‌ها...
            </div>
          )}

          {!loadingMessages && messages.length === 0 && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center text-sm text-zinc-500">
              هنوز پیامی در صندوق تماس ثبت نشده است.
            </div>
          )}

          {!loadingMessages &&
            messages.map((msg) => (
              <article
                key={msg.id}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                      {msg.subject}
                    </h3>
                    <div className="text-xs text-zinc-500 mt-1 flex flex-wrap items-center gap-2">
                      <span>{msg.senderName}</span>
                      <span>·</span>
                      {isValidEmailAddress(msg.senderEmail) ? (
                        <a
                          href={`mailto:${encodeURIComponent(msg.senderEmail)}`}
                          className="font-latin hover:text-violet-500"
                        >
                          {msg.senderEmail}
                        </a>
                      ) : (
                        <span className="font-latin">{msg.senderEmail}</span>
                      )}
                      <span>·</span>
                      <span>
                        {msg.status === 'unread'
                          ? 'خوانده‌نشده'
                          : msg.status === 'read'
                          ? 'خوانده‌شده'
                          : 'بایگانی'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {msg.status !== 'read' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await updateMessageStatus(msg.id, 'read');
                            setMessages((prev) =>
                              prev.map((m) => (m.id === msg.id ? { ...m, status: 'read' } : m))
                            );
                          } catch (err) {
                            notify('err', formatFirestoreActionError(err, 'به‌روزرسانی وضعیت پیام ناموفق بود.'));
                          }
                        }}
                        title="علامت خوانده‌شده"
                        className="p-2 rounded-lg text-zinc-500 hover:text-emerald-500 hover:bg-emerald-500/10"
                      >
                        {msg.status === 'unread' ? (
                          <MailOpen className="w-4 h-4" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    {msg.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await updateMessageStatus(msg.id, 'archived');
                            setMessages((prev) =>
                              prev.map((m) => (m.id === msg.id ? { ...m, status: 'archived' } : m))
                            );
                          } catch (err) {
                            notify('err', formatFirestoreActionError(err, 'بایگانی پیام ناموفق بود.'));
                          }
                        }}
                        title="بایگانی"
                        className="p-2 rounded-lg text-zinc-500 hover:text-amber-500 hover:bg-amber-500/10"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteMessage(msg.id);
                          setMessages((prev) => prev.filter((m) => m.id !== msg.id));
                        } catch (err) {
                          notify('err', formatFirestoreActionError(err, 'حذف پیام ناموفق بود.'));
                        }
                      }}
                      title="حذف"
                      className="p-2 rounded-lg text-zinc-500 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {msg.body}
                </p>
              </article>
            ))}
        </div>
      )}
    </section>
  );
}
