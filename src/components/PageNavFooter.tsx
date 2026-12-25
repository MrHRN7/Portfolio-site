import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PageId } from '../types/portfolio';
import { PORTFOLIO_SECTIONS } from './NavigationDrawer';

interface PageNavFooterProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  displayName: string;
}

export function PageNavFooter({ activePage, onNavigate, displayName }: PageNavFooterProps) {
  const idx = PORTFOLIO_SECTIONS.findIndex((s) => s.id === activePage);
  const prev = idx > 0 ? PORTFOLIO_SECTIONS[idx - 1] : null;
  const next = idx >= 0 && idx < PORTFOLIO_SECTIONS.length - 1 ? PORTFOLIO_SECTIONS[idx + 1] : null;

  return (
    <div className="mt-16">
      {activePage !== 'admin' && (
        <div className="flex items-center justify-between gap-4 py-6 border-b border-zinc-200 dark:border-zinc-800/80">
          <div>
            {prev && (
              <button
                type="button"
                onClick={() => onNavigate(prev.id)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-700 dark:text-zinc-300 hover:text-violet-600 dark:hover:text-violet-400 transition-colors whitespace-nowrap"
              >
                <ChevronRight className="w-4 h-4" />
                <span>{prev.label}</span>
              </button>
            )}
          </div>
          <div>
            {next && (
              <button
                type="button"
                onClick={() => onNavigate(next.id)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-400 transition-colors whitespace-nowrap"
              >
                <span>{next.label}</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      <footer className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-500 space-y-2 leading-relaxed">
        <p className="tabular-nums">© ۱۴۰۵ / 2026</p>
        <p>
          ساخته‌شده با <span className="text-zinc-800 dark:text-zinc-300 font-medium font-latin">React</span>،{' '}
          <span className="text-zinc-800 dark:text-zinc-300 font-medium font-latin">Tailwind CSS</span>،{' '}
          <span className="text-zinc-800 dark:text-zinc-300 font-medium font-latin">Express</span> و{' '}
          <span className="text-zinc-800 dark:text-zinc-300 font-medium font-latin">Firebase Firestore</span>
        </p>
        <p>
          توسعه‌یافته توسط{' '}
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="text-violet-600 dark:text-violet-400 hover:underline font-medium"
          >
            {displayName}
          </button>
          <span className="mx-2 text-zinc-400 dark:text-zinc-700">·</span>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="hover:text-zinc-900 dark:hover:text-zinc-300 transition-colors"
          >
            مدیریت محتوا
          </button>
        </p>
      </footer>
    </div>
  );
}
