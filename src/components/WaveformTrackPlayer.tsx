import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import WaveSurfer from 'wavesurfer.js';

export interface WaveformTrackPlayerHandle {
  playFromStart: () => void;
  stopAndReset: () => void;
  isPlaying: () => boolean;
}

interface WaveformTrackPlayerProps {
  url: string;
  volume: number;
  startOffsetSec?: number;
  accentTone?: 'gold' | 'indigo';
  label?: string;
}

function formatTimeSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00.0';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${mins}:${String(whole).padStart(2, '0')}.${tenths}`;
}

function getWaveColors(isDark: boolean, accentTone: 'gold' | 'indigo') {
  if (accentTone === 'gold') {
    return isDark
      ? {
          waveColor: '#52492A',
          progressColor: '#E5C457',
          cursorColor: '#61DE8A',
        }
      : {
          waveColor: '#D6CEAC',
          progressColor: '#735C00',
          cursorColor: '#006D37',
        };
  }
  return isDark
    ? {
        waveColor: '#3B4163',
        progressColor: '#B9C3FF',
        cursorColor: '#61DE8A',
      }
    : {
        waveColor: '#C5C8E4',
        progressColor: '#3953BD',
        cursorColor: '#006D37',
      };
}

export const WaveformTrackPlayer = forwardRef<
  WaveformTrackPlayerHandle,
  WaveformTrackPlayerProps
>(function WaveformTrackPlayer(
  { url, volume, startOffsetSec = 0, accentTone = 'indigo', label },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false,
  );

  // Track theme class changes on <html>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const updateDark = () =>
      setIsDark(document.documentElement.classList.contains('dark'));
    updateDark();
    const observer = new MutationObserver(updateDark);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  // Initialize WaveSurfer instance when url changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !url) return;

    setIsReady(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoadError(null);

    const colors = getWaveColors(
      document.documentElement.classList.contains('dark'),
      accentTone,
    );

    const ws = WaveSurfer.create({
      container,
      url,
      height: 52,
      barWidth: 2,
      barGap: 2,
      barRadius: 2,
      barMinHeight: 2,
      barHeight: Math.max(0.15, volumeRef.current),
      normalize: true,
      cursorWidth: 2,
      dragToSeek: true,
      hideScrollbar: true,
      ...colors,
    });

    wsRef.current = ws;

    ws.on('ready', (dur) => {
      setIsReady(true);
      setDuration(dur);
      ws.setVolume(Math.max(0, Math.min(1, volumeRef.current)));
    });

    ws.on('play', () => setIsPlaying(true));
    ws.on('pause', () => setIsPlaying(false));
    ws.on('finish', () => setIsPlaying(false));
    ws.on('timeupdate', (t) => setCurrentTime(t));
    ws.on('error', (err) => {
      // Ignore abort errors during teardown
      if (err?.name === 'AbortError') return;
      setLoadError('Unable to decode waveform for this audio file.');
    });

    return () => {
      wsRef.current = null;
      try {
        ws.destroy();
      } catch {
        // Ignore teardown errors
      }
    };
  }, [url, accentTone]);

  // Update volume and visual amplitude height live
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws) return;
    const clampedVol = Math.max(0, Math.min(1, volume));
    ws.setVolume(clampedVol);
    ws.setOptions({ barHeight: Math.max(0.15, clampedVol) });
  }, [volume]);

  // Update colors when theme toggles
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws) return;
    ws.setOptions(getWaveColors(isDark, accentTone));
  }, [isDark, accentTone]);

  useImperativeHandle(ref, () => ({
    playFromStart: () => {
      const ws = wsRef.current;
      if (!ws) return;
      ws.setVolume(Math.max(0, Math.min(1, volumeRef.current)));
      ws.setTime(0);
      void ws.play().catch(() => {});
    },
    stopAndReset: () => {
      const ws = wsRef.current;
      if (!ws) return;
      ws.pause();
      ws.setTime(0);
    },
    isPlaying: () => wsRef.current?.isPlaying() ?? false,
  }));

  const handleTogglePlay = () => {
    const ws = wsRef.current;
    if (!ws || !isReady) return;
    void ws.playPause().catch(() => {});
  };

  const handleReset = () => {
    const ws = wsRef.current;
    if (!ws || !isReady) return;
    ws.pause();
    ws.setTime(0);
    setCurrentTime(0);
  };

  return (
    <div className="space-y-2 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-2.5 dark:border-[#444653] dark:bg-[#1A1B22]">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleTogglePlay}
          disabled={!isReady}
          aria-label={isPlaying ? `Pause ${label ?? 'track'}` : `Play ${label ?? 'track'}`}
          className="flex min-h-[36px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#3953BD] text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#B9C3FF] dark:text-[#11194A]"
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
          )}
        </button>

        <div className="relative min-w-0 flex-1">
          {!isReady && !loadError && (
            <div className="absolute inset-0 flex items-center gap-1 rounded bg-[#EEEDF6]/70 px-2 dark:bg-[#232530]/70">
              <span className="h-3 w-full animate-pulse rounded bg-[#C5C5D5]/60 dark:bg-[#444653]/60" />
            </div>
          )}
          <div ref={containerRef} className="w-full cursor-pointer" />
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={!isReady}
          aria-label={`Reset ${label ?? 'track'} to start`}
          className="flex min-h-[36px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#F4F2FC] text-[#444653] hover:bg-[#EEEDF6] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {loadError ? (
        <p className="text-[11px] font-medium text-[#BA1A1A] dark:text-[#FFB4AB]">
          {loadError}
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#444653] tabular-nums dark:text-[#C5C5D5]">
          <span className="font-code">
            {formatTimeSec(currentTime)} / {formatTimeSec(duration)}
          </span>
          <span className="font-code">
            Level {Math.round(volume * 100)}%
            {startOffsetSec > 0 ? ` · Offset +${startOffsetSec.toFixed(1)}s` : ''}
          </span>
        </div>
      )}
    </div>
  );
});
