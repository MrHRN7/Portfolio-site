import { useCallback, useEffect, useRef, useState } from 'react';
import { Equal, Github, Moon, Music, Sun } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MusicPlayer } from './components/MusicPlayer';
import { NavigationDrawer } from './components/NavigationDrawer';
import { PageNavFooter } from './components/PageNavFooter';
import {
  AboutPage,
  ContactPage,
  EducationPage,
  ExperiencePage,
  HomePage,
  ProjectsPage,
  SkillsPage,
  StatsPage,
} from './components/PublicPages';
import {
  DEFAULT_EDUCATION,
  DEFAULT_EXPERIENCES,
  DEFAULT_PROFILE,
  DEFAULT_PROJECTS,
  DEFAULT_SKILLS,
  DEFAULT_STATS,
} from './data/defaultContent';
import { auth, onAuthStateChanged, testConnection, type User } from './lib/firebase';
import {
  downloadResumeFromServer,
  incrementPublicStat,
  loadPortfolioContent,
  readCachedPortfolioSnapshot,
  writeCachedPortfolioSnapshot,
} from './lib/portfolioService';
import type {
  EducationItem,
  ExperienceItem,
  PageId,
  ProfileData,
  ProjectItem,
  PublicStatsData,
  SkillItem,
} from './types/portfolio';

function getLocalTehranClock(): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      timeZone: 'Asia/Tehran',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return '--:--';
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [targetProjectSlug, setTargetProjectSlug] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hrn-theme');
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });
  const [playerOpen, setPlayerOpen] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [clockText, setClockText] = useState<string>(() => getLocalTehranClock());

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [initialSnapshot] = useState(() => readCachedPortfolioSnapshot());
  const [contentReady, setContentReady] = useState<boolean>(() => Boolean(initialSnapshot));

  const [profile, setProfile] = useState<ProfileData>(
    () => initialSnapshot?.profile ?? DEFAULT_PROFILE
  );
  const [projects, setProjects] = useState<ProjectItem[]>(
    () => initialSnapshot?.projects ?? DEFAULT_PROJECTS
  );
  const [skills, setSkills] = useState<SkillItem[]>(
    () => initialSnapshot?.skills ?? DEFAULT_SKILLS
  );
  const [experiences, setExperiences] = useState<ExperienceItem[]>(
    () => initialSnapshot?.experiences ?? DEFAULT_EXPERIENCES
  );
  const [education, setEducation] = useState<EducationItem[]>(
    () => initialSnapshot?.education ?? DEFAULT_EDUCATION
  );
  const [stats, setStats] = useState<PublicStatsData>(
    () => initialSnapshot?.stats ?? DEFAULT_STATS
  );
  const [seeded, setSeeded] = useState<boolean>(() => Boolean(initialSnapshot?.seeded));
  const [liked, setLiked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hrn-liked') === '1';
    } catch {
      return false;
    }
  });
  const [downloadingResume, setDownloadingResume] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  // Sync Tailwind v4 dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('hrn-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Live Tehran clock synced with Express backend initially, then ticked every 30s
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/time', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { time?: string } | null) => {
        if (data?.time) setClockText(data.time);
      })
      .catch(() => {});
    const timer = setInterval(() => setClockText(getLocalTehranClock()), 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, []);

  // Keyboard shortcut Cmd/Ctrl + K for drawer/command palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDrawerOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auth listener & startup connection check
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const lastRefreshAtRef = useRef<number>(0);

  const refreshContent = useCallback(async (options?: { forceServer?: boolean }) => {
    const data = await loadPortfolioContent(options);
    lastRefreshAtRef.current = Date.now();
    const failed = new Set(data.failedKeys);
    if (!failed.has('profile')) setProfile(data.profile);
    if (!failed.has('projects')) setProjects(data.projects);
    if (!failed.has('skills')) setSkills(data.skills);
    if (!failed.has('experiences')) setExperiences(data.experiences);
    if (!failed.has('education')) setEducation(data.education);
    if (!failed.has('stats')) setStats(data.stats);
    if (!failed.has('profile')) setSeeded(data.seeded);
    writeCachedPortfolioSnapshot(data);
    setContentReady(true);
    return data;
  }, []);

  useEffect(() => {
    refreshContent()
      .then((data) => {
        if (!data.hasStats) return;
        try {
          if (!sessionStorage.getItem('hrn-visited')) {
            sessionStorage.setItem('hrn-visited', '1');
            incrementPublicStat('totalVisits').then((ok) => {
              if (ok) {
                setStats((prev) => ({ ...prev, totalVisits: prev.totalVisits + 1 }));
              }
            });
          }
        } catch {
          // ignore
        }
      })
      .catch(() => {
        setContentReady(true);
      });
  }, [refreshContent]);

  // Refresh when returning to tab or reconnecting internet (throttled to avoid extra reads)
  useEffect(() => {
    const handleMaybeRefresh = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastRefreshAtRef.current < 30_000) return;
      void refreshContent();
    };
    const handleOnline = () => {
      if (Date.now() - lastRefreshAtRef.current < 15_000) return;
      void refreshContent({ forceServer: true });
    };
    document.addEventListener('visibilitychange', handleMaybeRefresh);
    window.addEventListener('online', handleOnline);
    return () => {
      document.removeEventListener('visibilitychange', handleMaybeRefresh);
      window.removeEventListener('online', handleOnline);
    };
  }, [refreshContent]);

  const navigate = useCallback((page: PageId, projectSlug?: string) => {
    setActivePage(page);
    setTargetProjectSlug(projectSlug || null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleMusic = () => {
    if (!playerOpen) {
      setPlayerOpen(true);
      setMusicPlaying(true);
      return;
    }
    setMusicPlaying((prev) => !prev);
  };

  const handleLike = async () => {
    if (liked) return;
    setLiked(true);
    setStats((prev) => ({ ...prev, profileLikes: prev.profileLikes + 1 }));
    try {
      localStorage.setItem('hrn-liked', '1');
    } catch {
      // ignore
    }
    await incrementPublicStat('profileLikes');
  };

  const handleDownloadResume = async () => {
    setDownloadingResume(true);
    setToastError(null);
    try {
      await downloadResumeFromServer({ profile, skills, experiences, education, projects });
      const ok = await incrementPublicStat('resumeDownloads');
      if (ok) {
        setStats((prev) => ({ ...prev, resumeDownloads: prev.resumeDownloads + 1 }));
      }
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'دریافت فایل رزومه ناموفق بود.');
      setTimeout(() => setToastError(null), 4000);
    } finally {
      setDownloadingResume(false);
    }
  };

  return (
    <ErrorBoundary>
      <div
        dir="rtl"
        className="min-h-screen flex flex-col bg-black dark:bg-black"
      >
        <div
          className={`vaul-page-shell min-h-screen flex flex-col bg-[#fafafa] text-[#09090b] dark:bg-[#09090b] dark:text-[#fafafa] ${
            drawerOpen ? 'vaul-page-shell-receded' : ''
          }`}
        >
        {/* Minimal Sticky Top Header mirroring aadi.is-a.dev */}
        <header className="sticky top-0 z-40 h-14 px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4 border-b border-zinc-200/70 dark:border-zinc-900 bg-[#fafafa]/85 dark:bg-[#09090b]/85 backdrop-blur-md">
          {/* Right Zone (RTL Start): Drawer trigger + single-line wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="باز کردن منوی ناوبری"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80 transition-colors"
            >
              <Equal className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="text-sm font-bold font-latin tracking-tight text-zinc-900 dark:text-white whitespace-nowrap shrink-0"
            >
              {contentReady ? (
                profile.handle
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-block h-3.5 w-16 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse align-middle"
                />
              )}
            </button>
          </div>

          {/* Center Zone (Desktop): Clean single-line links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            {(
              [
                ['home', 'معرفی'],
                ['about', 'درباره من'],
                ['projects', 'پروژه‌ها'],
                ['skills', 'مهارت‌ها'],
                ['contact', 'تماس'],
              ] as Array<[PageId, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b ${
                  activePage === id
                    ? 'text-zinc-900 dark:text-white border-violet-500 font-semibold'
                    : 'border-transparent hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Left Zone (RTL End): Functional utility icons */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleMusic}
              title={musicPlaying ? 'قطع صدای محیطی' : 'پخش صدای محیطی'}
              aria-label={musicPlaying ? 'قطع صدای محیطی' : 'پخش صدای محیطی'}
              className={`w-9 h-9 inline-flex items-center justify-center rounded-lg transition-colors ${
                musicPlaying
                  ? 'text-violet-600 dark:text-violet-400 bg-violet-500/10'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              title={isDark ? 'حالت روشن' : 'حالت تاریک'}
              aria-label={isDark ? 'حالت روشن' : 'حالت تاریک'}
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80 transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {contentReady && profile.githubUsername && (
              <a
                href={`https://github.com/${encodeURIComponent(profile.githubUsername)}`}
                target="_blank"
                rel="noopener noreferrer"
                title="گیت‌هاب"
                aria-label="گیت‌هاب"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80 transition-colors"
              >
                <Github className="w-4 h-4" />
              </a>
            )}
          </div>
        </header>

        {/* Main Content Container */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-8">
          {toastError && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-xl text-xs font-medium border bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300"
            >
              {toastError}
            </div>
          )}
          {!contentReady && activePage !== 'admin' ? (
            <section
              aria-busy="true"
              aria-label="در حال بارگذاری محتوا"
              className="min-h-[68vh] flex flex-col justify-center py-8 md:py-16"
            >
              <div className="max-w-3xl space-y-6 animate-pulse">
                <div className="h-7 w-64 max-w-full rounded-lg bg-zinc-200 dark:bg-zinc-800/80" />
                <div className="space-y-3">
                  <div className="h-12 w-full max-w-xl rounded-xl bg-zinc-200/90 dark:bg-zinc-800/70" />
                  <div className="h-12 w-4/5 max-w-md rounded-xl bg-zinc-200/80 dark:bg-zinc-800/60" />
                </div>
                <div className="space-y-2.5 max-w-2xl pt-1">
                  <div className="h-4 w-full rounded bg-zinc-200/80 dark:bg-zinc-800/60" />
                  <div className="h-4 w-11/12 rounded bg-zinc-200/70 dark:bg-zinc-800/50" />
                  <div className="h-4 w-3/4 rounded bg-zinc-200/60 dark:bg-zinc-800/40" />
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <div className="h-10 w-32 rounded-lg bg-zinc-200 dark:bg-zinc-800/80" />
                  <div className="h-10 w-28 rounded-lg bg-zinc-200/80 dark:bg-zinc-800/60" />
                </div>
                <div className="pt-10 border-t border-zinc-200/80 dark:border-zinc-800/70 grid grid-cols-3 gap-6 max-w-lg">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="space-y-2">
                      <div className="h-7 w-12 rounded bg-zinc-200 dark:bg-zinc-800/80" />
                      <div className="h-3 w-20 rounded bg-zinc-200/70 dark:bg-zinc-800/50" />
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ) : (
            <>
              {activePage === 'home' && (
                <HomePage
                  profile={profile}
                  projectsCount={projects.length}
                  stats={stats}
                  onNavigate={navigate}
                  onDownloadResume={handleDownloadResume}
                  downloadingResume={downloadingResume}
                />
              )}
              {activePage === 'about' && <AboutPage profile={profile} />}
              {activePage === 'projects' && (
                <ProjectsPage
                  projects={projects}
                  initialSlug={targetProjectSlug}
                  onClearInitialSlug={() => setTargetProjectSlug(null)}
                />
              )}
              {activePage === 'skills' && <SkillsPage skills={skills} />}
              {activePage === 'experience' && <ExperiencePage experiences={experiences} />}
              {activePage === 'education' && <EducationPage education={education} />}
              {activePage === 'contact' && <ContactPage profile={profile} />}
              {activePage === 'stats' && (
                <StatsPage profile={profile} stats={stats} onLike={handleLike} liked={liked} />
              )}
              {activePage === 'admin' && (
                <AdminPanel
                  user={user}
                  authReady={authReady}
                  seeded={seeded}
                  profile={profile}
                  projects={projects}
                  skills={skills}
                  experiences={experiences}
                  education={education}
                  onRefresh={async () => {
                    await refreshContent({ forceServer: true });
                  }}
                />
              )}

              <PageNavFooter
                activePage={activePage}
                onNavigate={navigate}
                displayName={profile.displayName}
              />
            </>
          )}
        </main>
        </div>

        {/* Floating Single-Track Music Player */}
        <MusicPlayer
          open={playerOpen}
          playing={musicPlaying}
          onPlayStateChange={setMusicPlaying}
          onClose={() => setPlayerOpen(false)}
        />

        {/* Drawer / Command Palette */}
        <NavigationDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          activePage={activePage}
          onNavigate={navigate}
          handle={profile.handle}
          clockText={clockText}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          musicPlaying={musicPlaying}
          onToggleMusic={handleToggleMusic}
        />
      </div>
    </ErrorBoundary>
  );
}
