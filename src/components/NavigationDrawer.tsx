import { useEffect, useRef } from 'react';
import {
  ArrowUpLeft,
  ChevronLeft,
  Music,
  ShieldCheck,
  Sun,
  Moon,
  X,
} from 'lucide-react';
import type { PageId } from '../types/portfolio';

export const PORTFOLIO_SECTIONS: Array<{ id: PageId; label: string; englishHint: string }> = [
  { id: 'home', label: 'معرفی', englishHint: 'Introduction' },
  { id: 'about', label: 'درباره من', englishHint: 'About Me' },
  { id: 'projects', label: 'پروژه‌ها', englishHint: 'Projects' },
  { id: 'skills', label: 'مهارت‌ها و ابزارها', englishHint: 'Skills & Tools' },
  { id: 'experience', label: 'تجربیات', englishHint: 'Experience' },
  { id: 'education', label: 'تحصیلات', englishHint: 'Education' },
  { id: 'contact', label: 'تماس با من', englishHint: 'Contact' },
  { id: 'stats', label: 'آمار و گیت‌هاب', englishHint: 'Stats' },
];

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  activePage: PageId;
  onNavigate: (page: PageId, projectSlug?: string) => void;
  handle: string;
  clockText: string;
  isDark: boolean;
  onToggleTheme: () => void;
  musicPlaying: boolean;
  onToggleMusic: () => void;
}

const DISMISS_DISTANCE_PX = 80;
const DISMISS_VELOCITY = 0.45; // px/ms

export function NavigationDrawer({
  open,
  onClose,
  activePage,
  onNavigate,
  handle,
  clockText,
  isDark,
  onToggleTheme,
  musicPlaying,
  onToggleMusic,
}: NavigationDrawerProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const dragStateRef = useRef<{
    active: boolean;
    fromHandle: boolean;
    startY: number;
    startTime: number;
    currentY: number;
  }>({
    active: false,
    fromHandle: false,
    startY: 0,
    startTime: 0,
    currentY: 0,
  });

  // Always clear any leftover inline drag styles whenever open changes (zero orphaned timers or snap-jumps)
  useEffect(() => {
    dragStateRef.current.active = false;
    dragStateRef.current.currentY = 0;
    if (sheetRef.current) {
      sheetRef.current.style.transition = '';
      sheetRef.current.style.transform = '';
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = '';
      backdropRef.current.style.opacity = '';
    }

    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const beginDrag = (clientY: number, fromHandle: boolean) => {
    if (!open) return;
    dragStateRef.current = {
      active: true,
      fromHandle,
      startY: clientY,
      startTime: Date.now(),
      currentY: 0,
    };
  };

  const updateDrag = (clientY: number) => {
    const state = dragStateRef.current;
    if (!state.active || !open) return;
    const delta = clientY - state.startY;
    if (delta <= 0) {
      if (state.currentY !== 0) {
        state.currentY = 0;
        if (sheetRef.current) sheetRef.current.style.transform = 'translate3d(0, 0, 0)';
        if (backdropRef.current) backdropRef.current.style.opacity = '1';
      }
      return;
    }

    // Inside the scrollable list, only pull the drawer downward once scrolled to the top
    if (!state.fromHandle && scrollAreaRef.current && scrollAreaRef.current.scrollTop > 0) {
      return;
    }

    state.currentY = delta;
    if (sheetRef.current) {
      sheetRef.current.style.transition = 'none';
      sheetRef.current.style.transform = `translate3d(0, ${delta}px, 0)`;
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = 'none';
      const fade = Math.max(0.05, 1 - delta / 460);
      backdropRef.current.style.opacity = String(fade);
    }
  };

  const endDrag = () => {
    const state = dragStateRef.current;
    if (!state.active) return;
    const elapsed = Math.max(1, Date.now() - state.startTime);
    const velocity = state.currentY / elapsed;
    const draggedDistance = state.currentY;
    const shouldClose =
      draggedDistance >= DISMISS_DISTANCE_PX ||
      (draggedDistance > 28 && velocity >= DISMISS_VELOCITY);
    state.active = false;
    state.currentY = 0;

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;

    if (draggedDistance === 0) {
      if (sheet) {
        sheet.style.transition = '';
        sheet.style.transform = '';
      }
      if (backdrop) {
        backdrop.style.transition = '';
        backdrop.style.opacity = '';
      }
      return;
    }

    // Commit current finger release position with CSS transitions re-enabled so both close and snap-back interpolate seamlessly
    if (sheet) {
      sheet.style.transition = '';
      void sheet.offsetHeight;
    }
    if (backdrop) {
      backdrop.style.transition = '';
      void backdrop.offsetHeight;
    }

    if (shouldClose) {
      onClose();
    } else {
      if (sheet) sheet.style.transform = '';
      if (backdrop) backdrop.style.opacity = '';
    }
  };

  const handleBackdropWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (open && e.target === backdropRef.current && Math.abs(e.deltaY) > 8) {
      onClose();
    }
  };

  return (
    <div
      ref={backdropRef}
      className={`vaul-backdrop fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 touch-none ${
        open ? 'vaul-backdrop-open' : 'vaul-backdrop-closed'
      }`}
      onClick={onClose}
      onWheel={handleBackdropWheel}
      role="dialog"
      aria-modal={open ? 'true' : undefined}
      aria-hidden={!open}
      aria-label="منوی ناوبری"
    >
      <div
        ref={sheetRef}
        className={`vaul-sheet w-full md:max-w-lg max-h-[86vh] flex flex-col rounded-t-2xl md:rounded-2xl bg-[#fafafa] dark:bg-[#09090b] border-t md:border border-zinc-200 dark:border-zinc-800/90 shadow-2xl overflow-hidden ${
          open ? 'vaul-sheet-open' : 'vaul-sheet-closed'
        }`}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          const touch = e.touches[0];
          if (touch) beginDrag(touch.clientY, false);
        }}
        onTouchMove={(e) => {
          const touch = e.touches[0];
          if (touch) updateDrag(touch.clientY);
        }}
        onTouchEnd={endDrag}
        onTouchCancel={endDrag}
      >
        {/* Drag handle & top bar (touch + mouse pull-down to close) */}
        <div
          className="cursor-grab active:cursor-grabbing touch-none select-none shrink-0"
          onTouchStart={(e) => {
            const touch = e.touches[0];
            if (touch) {
              e.stopPropagation();
              beginDrag(touch.clientY, true);
            }
          }}
          onTouchMove={(e) => {
            const touch = e.touches[0];
            if (touch) {
              e.stopPropagation();
              updateDrag(touch.clientY);
            }
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            endDrag();
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            if ((e.target as HTMLElement).closest('button')) return;
            beginDrag(e.clientY, true);
            const onMove = (ev: PointerEvent) => updateDrag(ev.clientY);
            const onUp = () => {
              endDrag();
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
          }}
        >
          {/* Prominent Vaul-style drag handle pill */}
          <div className="flex justify-center pt-3 pb-2 md:hidden">
            <div className="w-24 h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700/85" />
          </div>

          {/* Drawer top bar matching screen recording layout */}
          <div className="flex items-center justify-between gap-2 px-5 pt-2.5 pb-4">
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => {
                onNavigate('home');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-sm font-bold font-latin text-zinc-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-400 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowUpLeft className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
              <span>{handle}</span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-num text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-900 rounded-full border border-zinc-200 dark:border-zinc-800 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                <span>{clockText}</span>
              </span>

              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={onToggleMusic}
                title={musicPlaying ? 'توقف موزیک' : 'پخش موزیک'}
                aria-label={musicPlaying ? 'توقف موزیک' : 'پخش موزیک'}
                className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                  musicPlaying
                    ? 'bg-violet-600/15 text-violet-600 dark:text-violet-400'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                }`}
              >
                <Music className="w-4 h-4" />
              </button>

              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={onToggleTheme}
                title={isDark ? 'حالت روشن' : 'حالت تاریک'}
                aria-label={isDark ? 'حالت روشن' : 'حالت تاریک'}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={onClose}
                aria-label="بستن منو"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Navigation rows */}
        <div
          ref={scrollAreaRef}
          className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 pb-6 space-y-5"
        >
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={() => {
              onNavigate('home');
              onClose();
            }}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-sm font-semibold border transition-colors ${
              activePage === 'home'
                ? 'bg-zinc-100 dark:bg-[#141417] border-violet-500/45 text-zinc-900 dark:text-white'
                : 'bg-white dark:bg-[#101012] border-zinc-200 dark:border-zinc-800/80 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-[#16161a]'
            }`}
          >
            <span>خانه</span>
            <ChevronLeft className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
          </button>

          <div>
            <div className="text-[11px] font-semibold text-zinc-500 text-center pb-3 tracking-widest">
              بخش‌ها
            </div>
            <div className="space-y-2">
              {PORTFOLIO_SECTIONS.map((section) => {
                const isActive = activePage === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    tabIndex={open ? 0 : -1}
                    onClick={() => {
                      onNavigate(section.id);
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium border transition-colors ${
                      isActive
                        ? 'bg-zinc-100 dark:bg-[#141417] border-violet-500/45 text-zinc-900 dark:text-white'
                        : 'bg-white dark:bg-[#0d0d10] border-zinc-200/80 dark:border-zinc-800/80 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#16161a]'
                    }`}
                  >
                    <span>{section.label}</span>
                    <ChevronLeft className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Admin CMS link */}
          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800/70">
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => {
                onNavigate('admin');
                onClose();
              }}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium border transition-colors ${
                activePage === 'admin'
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-zinc-100 dark:bg-[#101012] border-zinc-200 dark:border-zinc-800/80 text-zinc-700 dark:text-zinc-300 hover:border-violet-500/40'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                پنل مدیریت محتوا و پیام‌ها
              </span>
              <ChevronLeft className="w-4 h-4 opacity-70" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
