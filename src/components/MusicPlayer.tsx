import { Disc3, Loader2, Pause, Play, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FEATURED_TRACK } from '../lib/audio';

interface MusicPlayerProps {
  open: boolean;
  playing: boolean;
  onPlayStateChange: (playing: boolean) => void;
  onClose: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function MusicPlayer({ open, playing, onPlayStateChange, onClose }: MusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [coverFailed, setCoverFailed] = useState(false);

  // Sync <audio> playback with parent state & keep internal volume at 100% so phone hardware volume controls loudness directly
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 1;
    audio.muted = false;

    if (playing) {
      setErrorMsg(null);
      if (!audio.paused) return;
      const promise = audio.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch((err: unknown) => {
          const name = err instanceof Error ? err.name : '';
          if (name === 'NotAllowedError') {
            setErrorMsg('برای شروع پخش روی دکمه پخش بزنید.');
          } else if (name !== 'AbortError') {
            setErrorMsg('بارگذاری صدا ناموفق بود. دوباره تلاش کنید.');
          }
          setLoading(false);
          onPlayStateChange(false);
        });
      }
    } else {
      audio.pause();
    }
  }, [playing, onPlayStateChange]);

  const handleToggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 1;
    audio.muted = false;
    setErrorMsg(null);
    if (playing) {
      audio.pause();
      onPlayStateChange(false);
    } else {
      setLoading(true);
      onPlayStateChange(true);
      const promise = audio.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch((err: unknown) => {
          const name = err instanceof Error ? err.name : '';
          if (name !== 'AbortError') {
            setErrorMsg('بارگذاری صدا ناموفق بود. دوباره تلاش کنید.');
            setLoading(false);
            onPlayStateChange(false);
          }
        });
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const nextTime = Number(e.target.value);
    if (Number.isFinite(nextTime)) {
      audio.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      <audio
        ref={audioRef}
        src={FEATURED_TRACK.audioUrl}
        loop
        preload="none"
        playsInline
        onPlay={() => {
          setErrorMsg(null);
          onPlayStateChange(true);
        }}
        onPause={() => {
          setLoading(false);
          onPlayStateChange(false);
        }}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onCanPlay={() => setLoading(false)}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) setDuration(dur);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onError={() => {
          setLoading(false);
          setErrorMsg('اتصال به فایل صوتی برقرار نشد. دوباره امتحان کنید.');
          onPlayStateChange(false);
        }}
      />

      {open && (
        <aside
          dir="rtl"
          aria-label={`پخش‌کننده ${FEATURED_TRACK.title}`}
          className="fixed bottom-4 left-4 right-4 sm:right-auto sm:w-80 z-40 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-[#111114]/95 backdrop-blur-md shadow-2xl overflow-hidden animate-page-in"
        >
          {/* Track info row */}
          <div className="flex items-center justify-between gap-3 px-3.5 pt-3.5 pb-2.5">
            <div className="min-w-0 flex items-center gap-3">
              {/* Artwork */}
              <div className="w-11 h-11 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shrink-0 flex items-center justify-center">
                {!coverFailed ? (
                  <img
                    src={FEATURED_TRACK.coverUrl}
                    alt={`${FEATURED_TRACK.title} - ${FEATURED_TRACK.artist}`}
                    onError={() => setCoverFailed(true)}
                    className={`w-full h-full object-cover ${playing ? 'scale-105' : 'scale-100'} transition-transform duration-500`}
                  />
                ) : (
                  <Disc3 className={`w-5 h-5 text-violet-500 ${playing ? 'animate-spin' : ''}`} />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {playing && !loading && (
                    <span className="inline-flex items-end gap-[2px] h-2.5 shrink-0" aria-hidden="true">
                      <span className="w-[2px] h-full bg-violet-500 rounded-full eq-bar-1 origin-bottom" />
                      <span className="w-[2px] h-full bg-violet-500 rounded-full eq-bar-2 origin-bottom" />
                      <span className="w-[2px] h-full bg-violet-500 rounded-full eq-bar-3 origin-bottom" />
                    </span>
                  )}
                  <span className="text-xs font-bold font-latin text-zinc-900 dark:text-white truncate">
                    {FEATURED_TRACK.title}
                  </span>
                </div>
                <p className="text-[11px] font-latin text-zinc-500 truncate mt-0.5">
                  {FEATURED_TRACK.artist}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggle}
                aria-label={playing ? 'توقف موزیک' : 'پخش موزیک'}
                className="w-8 h-8 rounded-lg bg-violet-600 hover:bg-violet-500 text-white inline-flex items-center justify-center transition-colors"
              >
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : playing ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 mr-[-1px]" />
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن پخش‌کننده"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Native seek progress bar */}
          <div className="px-3.5 pb-2.5">
            <div className="relative h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-violet-600 dark:bg-violet-500 rounded-full transition-all duration-150"
                style={{ width: `${progressPercent}%` }}
              />
              <input
                type="range"
                dir="ltr"
                min={0}
                max={duration || 100}
                step={0.1}
                value={Math.min(currentTime, duration || 100)}
                onChange={handleSeek}
                aria-label="موقعیت پخش موزیک"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
            <div dir="ltr" className="flex items-center justify-between text-[10px] font-latin text-zinc-500 mt-1.5 tabular-nums">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {errorMsg && (
            <p className="px-3.5 pb-2.5 text-[11px] text-rose-500 dark:text-rose-400">
              {errorMsg}
            </p>
          )}

          {/* Footer info */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-t border-zinc-200/70 dark:border-zinc-800/70 text-[11px] text-zinc-500">
            <span>ولوم هماهنگ با صدای دستگاه</span>
            <span className="shrink-0">تکرار خودکار</span>
          </div>
        </aside>
      )}
    </>
  );
}
