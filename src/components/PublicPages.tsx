import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpLeft,
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  ExternalLink,
  GitFork,
  Heart,
  Loader2,
  Mail,
  MapPin,
  Send,
  Star,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WORKSPACE_IMAGE_URL } from '../data/defaultContent';
import {
  fetchGitHubStats,
  incrementPublicStat,
  isValidEmailAddress,
  sanitizeExternalUrl,
  sanitizeUrl,
  submitContactMessage,
} from '../lib/portfolioService';
import type {
  EducationItem,
  ExperienceItem,
  GitHubStatsResponse,
  PageId,
  ProfileData,
  ProjectItem,
  PublicStatsData,
  SkillCategory,
  SkillItem,
} from '../types/portfolio';

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  frontend: 'فرانت‌اند',
  backend: 'بک‌اند',
  database: 'پایگاه‌داده',
  devops: 'DevOps و سرور',
  tools: 'ابزارها',
};

function toFaDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

/* ==================== 1. HOME / INTRODUCTION ==================== */
export function HomePage({
  profile,
  projectsCount,
  stats,
  onNavigate,
  onDownloadResume,
  downloadingResume,
}: {
  profile: ProfileData;
  projectsCount: number;
  stats: PublicStatsData;
  onNavigate: (page: PageId) => void;
  onDownloadResume: () => void;
  downloadingResume: boolean;
}) {
  return (
    <section className="animate-page-in min-h-[68vh] flex flex-col justify-center py-8 md:py-16">
      <div className="max-w-3xl space-y-6">
        <p className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
          {profile.displayName}
        </p>

        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold leading-[1.22] tracking-tight text-zinc-500 dark:text-zinc-400">
          {profile.headline}
        </h1>

        <p className="text-base sm:text-lg leading-[1.9] text-zinc-700 dark:text-zinc-300 max-w-2xl">
          {profile.shortBio}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onDownloadResume}
            disabled={downloadingResume}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white transition-colors whitespace-nowrap disabled:opacity-70"
          >
            {downloadingResume ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ExternalLink className="w-4 h-4" />
            )}
            <span>دریافت رزومه</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80 border border-zinc-300 dark:border-zinc-800 transition-colors whitespace-nowrap"
          >
            <Mail className="w-4 h-4" />
            <span>ارسال پیام</span>
          </button>
        </div>

        <div className="pt-10 border-t border-zinc-200/80 dark:border-zinc-800/70 grid grid-cols-3 gap-6 max-w-lg">
          <div>
            <div className="text-2xl font-bold font-mono-num text-zinc-900 dark:text-white">
              {toFaDigits(projectsCount)}+
            </div>
            <div className="text-xs text-zinc-500 mt-1">پروژه ثبت‌شده</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono-num text-zinc-900 dark:text-white">
              {toFaDigits(stats.totalVisits)}
            </div>
            <div className="text-xs text-zinc-500 mt-1">بازدید پورتفولیو</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono-num text-zinc-900 dark:text-white">
              {toFaDigits(stats.profileLikes)}
            </div>
            <div className="text-xs text-zinc-500 mt-1">پسند بازدیدکنندگان</div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==================== 2. ABOUT ME ==================== */
export function AboutPage({ profile }: { profile: ProfileData }) {
  return (
    <section className="animate-page-in py-6 md:py-10 space-y-10">
      <div className="space-y-3">
        <p className="text-xs font-medium text-violet-600 dark:text-violet-400">درباره من</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white leading-tight">
          کمی بیشتر با من و مسیر کاری‌ام آشنا شوید
        </h1>
        <p className="text-sm text-zinc-500 flex flex-wrap items-center gap-2">
          <span>{profile.role}</span>
          {profile.location && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {profile.location}
              </span>
            </>
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 space-y-5 text-base leading-[1.95] text-zinc-700 dark:text-zinc-300">
          {profile.aboutParagraphs.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>

        <div className="lg:col-span-5">
          <div className="relative h-full min-h-[260px] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-900">
            <img
              src={WORKSPACE_IMAGE_URL}
              alt="محیط کار توسعه‌دهنده نرم‌افزار"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-5">
              <div className="text-white space-y-1">
                <div className="text-sm font-semibold font-latin">{profile.handle}</div>
                <div className="text-xs text-zinc-300">کد تمیز · معماری امن · تجربه‌ی روان</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-zinc-200 dark:border-zinc-800/80">
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">تمرکز فرانت‌اند</h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            ساخت رابط‌های کاربری واکنش‌گرا، سریع و مینیمال با پشتیبانی کامل از زبان فارسی و حالت تاریک/روشن.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">قدرت بک‌اند</h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            طراحی APIهای امن با Node.js و Express، اعتبارسنجی دقیق داده‌ها و پایگاه‌داده‌های ابری Firestore.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">پایداری و مقیاس</h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            بهره‌گیری از کش هوشمند، کنترل نرخ درخواست و قواعد امنیتی سخت‌گیرانه برای اجرای مطمئن در محیط واقعی.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ==================== 3. PROJECTS ==================== */
export function ProjectsPage({
  projects,
  initialSlug,
  onClearInitialSlug,
}: {
  projects: ProjectItem[];
  initialSlug?: string | null;
  onClearInitialSlug?: () => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);

  useEffect(() => {
    if (initialSlug) {
      const found = projects.find((p) => p.slug === initialSlug);
      if (found) setActiveProject(found);
      onClearInitialSlug?.();
    }
  }, [initialSlug, projects, onClearInitialSlug]);

  useEffect(() => {
    if (!activeProject) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveProject(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [activeProject]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(projects.map((p) => p.category)));
    return ['all', ...unique];
  }, [projects]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'all') return projects;
    return projects.filter((p) => p.category === selectedCategory);
  }, [projects, selectedCategory]);

  return (
    <section className="animate-page-in py-6 md:py-10 space-y-8">
      <div className="space-y-3">
        <p className="text-xs font-medium text-violet-600 dark:text-violet-400">نمونه‌کارها</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">
          پروژه‌های منتخب
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
          مجموعه‌ای از محصولات وب، داشبوردها و ابزارهایی که با تمرکز بر سرعت، امنیت و تجربه‌ی کاربری ساخته‌ام.
        </p>
      </div>

      {/* Interactive category filter controls */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-200/60 dark:bg-zinc-900 rounded-xl w-fit border border-zinc-200 dark:border-zinc-800">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            {cat === 'all' ? 'همه پروژه‌ها' : cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filtered.map((project) => (
          <article
            key={project.id}
            role="button"
            tabIndex={0}
            onClick={() => setActiveProject(project)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveProject(project);
              }
            }}
            className="group cursor-pointer rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#111114] overflow-hidden hover:border-violet-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50 transition-colors flex flex-col"
          >
            <div className="relative aspect-[16/9] bg-zinc-900 overflow-hidden">
              {sanitizeUrl(project.imageUrl) ? (
                <img
                  src={sanitizeUrl(project.imageUrl)}
                  alt={project.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-900 to-violet-950/60 p-6 text-center">
                  <Code2 className="w-8 h-8 text-violet-400 mb-2" />
                  <span className="text-sm font-semibold text-zinc-200">{project.title}</span>
                </div>
              )}
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <span>{project.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{project.year}</span>
                </div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">
                  {project.title}
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2">
                  {project.summary}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/70">
                <p className="text-xs text-zinc-500 truncate font-latin">
                  {project.techStack.slice(0, 4).join(' · ')}
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400 shrink-0">
                  جزئیات
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Project Lightbox / Detail Modal */}
      {activeProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-page-in"
          onClick={() => setActiveProject(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sanitizeUrl(activeProject.imageUrl) && (
              <div className="aspect-[16/9] bg-zinc-900 overflow-hidden relative">
                <img
                  src={sanitizeUrl(activeProject.imageUrl)}
                  alt={activeProject.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setActiveProject(null)}
                  aria-label="بستن"
                  className="absolute top-4 left-4 w-9 h-9 rounded-full bg-black/60 text-white hover:bg-black/80 inline-flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-zinc-500 flex items-center gap-2">
                    <span>{activeProject.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{activeProject.year}</span>
                  </div>
                  <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">
                    {activeProject.title}
                  </h2>
                </div>
                {!sanitizeUrl(activeProject.imageUrl) && (
                  <button
                    type="button"
                    onClick={() => setActiveProject(null)}
                    aria-label="بستن"
                    className="w-9 h-9 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center justify-center text-zinc-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-sm sm:text-base leading-[1.9] text-zinc-700 dark:text-zinc-300">
                {activeProject.description}
              </p>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="text-xs font-semibold text-zinc-500">تکنولوژی‌های استفاده‌شده</div>
                <p className="text-sm text-zinc-800 dark:text-zinc-200 font-latin">
                  {activeProject.techStack.join(' · ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {sanitizeExternalUrl(activeProject.liveUrl) && (
                  <a
                    href={sanitizeExternalUrl(activeProject.liveUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    مشاهده دمو
                  </a>
                )}
                {sanitizeExternalUrl(activeProject.repoUrl) && (
                  <a
                    href={sanitizeExternalUrl(activeProject.repoUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <Code2 className="w-4 h-4" />
                    مشاهده کد
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ==================== 4. SKILLS & TOOLS ==================== */
export function SkillsPage({ skills }: { skills: SkillItem[] }) {
  const [catFilter, setCatFilter] = useState<'all' | SkillCategory>('all');

  const filtered = useMemo(() => {
    if (catFilter === 'all') return skills;
    return skills.filter((s) => s.category === catFilter);
  }, [skills, catFilter]);

  return (
    <section className="animate-page-in py-6 md:py-10 space-y-8">
      <div className="space-y-3">
        <p className="text-xs font-medium text-violet-600 dark:text-violet-400">تخصص‌های فنی</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">
          مهارت‌ها و ابزارها
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
          ابزارها، فریمورک‌ها و تکنولوژی‌هایی که در طراحی و پیاده‌سازی پروژه‌های روزمره از آن‌ها استفاده می‌کنم.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-200/60 dark:bg-zinc-900 rounded-xl w-fit border border-zinc-200 dark:border-zinc-800">
        {(['all', 'frontend', 'backend', 'database', 'devops', 'tools'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              catFilter === cat
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            {cat === 'all' ? 'همه' : CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
        {filtered.map((skill) => (
          <div
            key={skill.id}
            className="pb-5 border-b border-zinc-200 dark:border-zinc-800/80 space-y-2.5"
          >
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <span className="text-base font-bold text-zinc-900 dark:text-white font-latin">
                  {skill.name}
                </span>
                <span className="text-xs text-zinc-500 mr-2">
                  · {CATEGORY_LABELS[skill.category]}
                </span>
              </div>
              <span className="text-xs font-mono-num text-zinc-600 dark:text-zinc-400">
                {toFaDigits(skill.proficiency)}٪
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-violet-600 dark:bg-violet-500 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, skill.proficiency))}%` }}
              />
            </div>

            {skill.note && (
              <p dir="auto" className="text-xs text-zinc-500 dark:text-zinc-400">
                {skill.note}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ==================== 5. EXPERIENCE ==================== */
export function ExperiencePage({ experiences }: { experiences: ExperienceItem[] }) {
  return (
    <section className="animate-page-in py-6 md:py-10 space-y-8">
      <div className="space-y-3">
        <p className="text-xs font-medium text-violet-600 dark:text-violet-400">سوابق حرفه‌ای</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">
          تجربیات کاری
        </h1>
      </div>

      <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80 border-t border-b border-zinc-200 dark:border-zinc-800/80">
        {experiences.map((exp) => (
          <div key={exp.id} className="py-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
            <div className="md:col-span-4 space-y-1">
              <div className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">
                {exp.period}
              </div>
              <div className="text-xs text-zinc-500">
                {exp.company}
                {exp.location ? ` · ${exp.location}` : ''}
              </div>
            </div>
            <div className="md:col-span-8 space-y-3">
              <h2 className="text-xl font-bold text-zinc-900 dark:text-white">{exp.role}</h2>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {exp.description}
              </p>
              {exp.highlights.length > 0 && (
                <ul className="space-y-2 pt-1 text-sm text-zinc-600 dark:text-zinc-400 list-disc pr-5">
                  {exp.highlights.map((h, i) => (
                    <li key={i} className="leading-relaxed">
                      {h}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ==================== 6. EDUCATION ==================== */
export function EducationPage({ education }: { education: EducationItem[] }) {
  return (
    <section className="animate-page-in py-6 md:py-10 space-y-8">
      <div className="space-y-3">
        <p className="text-xs font-medium text-violet-600 dark:text-violet-400">پیشینه تحصیلی</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">
          تحصیلات و یادگیری
        </h1>
      </div>

      <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80 border-t border-b border-zinc-200 dark:border-zinc-800/80">
        {education.map((edu) => (
          <div key={edu.id} className="py-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
            <div className="md:col-span-4 space-y-1">
              <div className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">
                {edu.period}
              </div>
              <div className="text-xs text-zinc-500">{edu.institution}</div>
            </div>
            <div className="md:col-span-8 space-y-2">
              <h2 className="text-xl font-bold text-zinc-900 dark:text-white">{edu.degree}</h2>
              {edu.field && (
                <div className="text-sm font-medium text-violet-600 dark:text-violet-400">
                  {edu.field}
                </div>
              )}
              {edu.description && (
                <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 leading-relaxed pt-1">
                  {edu.description}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ==================== 7. CONTACT ==================== */
export function ContactPage({ profile }: { profile: ProfileData }) {
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSubmitting(true);
    try {
      await submitContactMessage({ senderName, senderEmail, subject, body, website });
      setStatusMsg({
        type: 'ok',
        text: 'پیام شما با موفقیت در دیتابیس ثبت شد. در کوتاه‌ترین زمان پاسخ خواهم داد.',
      });
      setSenderName('');
      setSenderEmail('');
      setSubject('');
      setBody('');
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'ارسال پیام با خطا مواجه شد.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="animate-page-in py-6 md:py-10 space-y-8">
      <div className="space-y-3">
        <p className="text-xs font-medium text-violet-600 dark:text-violet-400">ارتباط مستقیم</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">
          تماس با من
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
          اگر ایده‌ای برای همکاری، پروژه‌ی جدید یا سوال فنی دارید، پیامتان را همینجا بفرستید؛ مستقیم در صندوق مدیریت ذخیره می‌شود.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 space-y-4 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#111114] p-6"
        >
          {/* Hidden honeypot input for anti-spam */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="contact-name"
                className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                نام و نام خانوادگی
              </label>
              <input
                id="contact-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="مثلاً علی احمدی"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="contact-email"
                className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                ایمیل
              </label>
              <input
                id="contact-email"
                type="email"
                required
                maxLength={160}
                dir="ltr"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50 font-latin"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="contact-subject"
              className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              موضوع
            </label>
            <input
              id="contact-subject"
              type="text"
              required
              minLength={2}
              maxLength={180}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="همکاری روی پروژه وب"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="contact-body"
              className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              متن پیام
            </label>
            <textarea
              id="contact-body"
              required
              minLength={5}
              maxLength={3000}
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="توضیحات پیام خود را اینجا بنویسید..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50 resize-y"
            />
          </div>

          {statusMsg && (
            <div
              className={`p-3 rounded-lg text-xs font-medium border ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors disabled:opacity-60 w-full sm:w-auto"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>ارسال پیام</span>
          </button>
        </form>

        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3 pb-6 border-b border-zinc-200 dark:border-zinc-800/80">
            <div className="text-xs font-semibold text-zinc-500">ایمیل مستقیم</div>
            <div className="flex items-center justify-between gap-3">
              {isValidEmailAddress(profile.email) ? (
                <a
                  href={`mailto:${encodeURIComponent(profile.email)}`}
                  className="text-base font-medium font-latin text-zinc-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-400 truncate"
                >
                  {profile.email}
                </a>
              ) : (
                <span className="text-base font-medium font-latin text-zinc-900 dark:text-white truncate">
                  {profile.email}
                </span>
              )}
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300 shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'کپی شد' : 'کپی'}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-semibold text-zinc-500">شبکه‌ها</div>
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800/70">
              {profile.githubUsername && (
                <a
                  href={`https://github.com/${encodeURIComponent(profile.githubUsername)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 flex items-center justify-between text-sm text-zinc-800 dark:text-zinc-200 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
                >
                  <span className="font-latin">GitHub / @{profile.githubUsername}</span>
                  <ArrowUpLeft className="w-4 h-4" />
                </a>
              )}
              {sanitizeExternalUrl(profile.linkedinUrl) && (
                <a
                  href={sanitizeExternalUrl(profile.linkedinUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 flex items-center justify-between text-sm text-zinc-800 dark:text-zinc-200 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
                >
                  <span className="font-latin">LinkedIn</span>
                  <ArrowUpLeft className="w-4 h-4" />
                </a>
              )}
              {sanitizeExternalUrl(profile.telegramUrl) && (
                <a
                  href={sanitizeExternalUrl(profile.telegramUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 flex items-center justify-between text-sm text-zinc-800 dark:text-zinc-200 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
                >
                  <span className="font-latin">Telegram</span>
                  <ArrowUpLeft className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==================== 8. STATS & LIVE GITHUB ==================== */
export function StatsPage({
  profile,
  stats,
  onLike,
  liked,
}: {
  profile: ProfileData;
  stats: PublicStatsData;
  onLike: () => void;
  liked: boolean;
}) {
  const [gh, setGh] = useState<GitHubStatsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const username = profile.githubUsername?.trim();
    if (!username) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchGitHubStats(username)
      .then((data) => {
        if (!cancelled) setGh(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'خطا در دریافت آمار گیت‌هاب.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profile.githubUsername]);

  return (
    <section className="animate-page-in py-6 md:py-10 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <p className="text-xs font-medium text-violet-600 dark:text-violet-400">آمار زنده</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">
            آمار پورتفولیو و گیت‌هاب
          </h1>
        </div>

        <button
          type="button"
          onClick={onLike}
          disabled={liked}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border transition-colors ${
            liked
              ? 'bg-violet-600/15 border-violet-500/40 text-violet-600 dark:text-violet-300'
              : 'border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-violet-500'
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? 'fill-violet-500 text-violet-500' : ''}`} />
          <span>{liked ? 'پسندیده شد' : 'پسندیدن پورتفولیو'}</span>
          <span className="font-mono-num text-xs opacity-80">{toFaDigits(stats.profileLikes)}</span>
        </button>
      </div>

      {/* Portfolio Database KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-8 border-b border-zinc-200 dark:border-zinc-800/80">
        <div className="space-y-1">
          <div className="text-xs text-zinc-500">مجموع بازدیدها</div>
          <div className="text-3xl font-bold font-mono-num text-zinc-900 dark:text-white">
            {toFaDigits(stats.totalVisits)}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-xs text-zinc-500">پسندهای ثبت‌شده</div>
          <div className="text-3xl font-bold font-mono-num text-zinc-900 dark:text-white">
            {toFaDigits(stats.profileLikes)}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-xs text-zinc-500">دانلود رزومه</div>
          <div className="text-3xl font-bold font-mono-num text-zinc-900 dark:text-white">
            {toFaDigits(stats.resumeDownloads)}
          </div>
        </div>
      </div>

      {/* Live GitHub Stats via Express Proxy */}
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">
            فعالیت زنده در گیت‌هاب{' '}
            {profile.githubUsername && (
              <span className="text-sm font-normal text-zinc-500 font-latin">
                (@{profile.githubUsername})
              </span>
            )}
          </h2>
        </div>

        {loading && (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-zinc-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            در حال دریافت اطلاعات زنده از سرور پروکسی گیت‌هاب...
          </div>
        )}

        {error && !loading && (
          <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-600 dark:text-zinc-400">
            {error}
          </div>
        )}

        {gh && !loading && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4">
                <div className="text-xs text-zinc-500">مخازن عمومی</div>
                <div className="text-2xl font-bold font-mono-num mt-1 text-zinc-900 dark:text-white">
                  {toFaDigits(gh.publicRepos)}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4">
                <div className="text-xs text-zinc-500">دنبال‌کنندگان</div>
                <div className="text-2xl font-bold font-mono-num mt-1 text-zinc-900 dark:text-white">
                  {toFaDigits(gh.followers)}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4">
                <div className="text-xs text-zinc-500">مجموع ستاره‌ها</div>
                <div className="text-2xl font-bold font-mono-num mt-1 text-zinc-900 dark:text-white">
                  {toFaDigits(gh.totalStars)}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4">
                <div className="text-xs text-zinc-500">مجموع فورک‌ها</div>
                <div className="text-2xl font-bold font-mono-num mt-1 text-zinc-900 dark:text-white">
                  {toFaDigits(gh.totalForks)}
                </div>
              </div>
            </div>

            {gh.languages.length > 0 && (
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-5 space-y-4">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  توزیع زبان‌های برنامه‌نویسی مخازن
                </h3>
                <div className="h-56 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={gh.languages} layout="vertical" margin={{ left: 10, right: 20 }}>
                      <XAxis type="number" hide />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={95}
                        tick={{ fill: '#a1a1aa', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(124,58,237,0.08)' }}
                        contentStyle={{
                          backgroundColor: '#111114',
                          borderColor: '#27272a',
                          borderRadius: '10px',
                          color: '#fafafa',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" fill="#7c3aed" radius={[0, 6, 6, 0]} barSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {gh.topRepos.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {gh.topRepos.map((repo) => {
                  const safeRepoUrl = sanitizeExternalUrl(repo.html_url);
                  const content = (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm font-latin text-zinc-900 dark:text-white truncate">
                          {repo.name}
                        </span>
                        {safeRepoUrl && <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                      </div>
                      {repo.description && (
                        <p className="text-xs text-zinc-500 line-clamp-2">{repo.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-zinc-500 font-mono-num pt-1">
                        {repo.language && <span className="font-latin">{repo.language}</span>}
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3 h-3" /> {repo.stargazers_count}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <GitFork className="w-3 h-3" /> {repo.forks_count}
                        </span>
                      </div>
                    </>
                  );
                  return safeRepoUrl ? (
                    <a
                      key={repo.name}
                      href={safeRepoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4 hover:border-violet-500/50 transition-colors space-y-2"
                      dir="ltr"
                    >
                      {content}
                    </a>
                  ) : (
                    <div
                      key={repo.name}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4 space-y-2"
                      dir="ltr"
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export { incrementPublicStat };
