import gsap from 'gsap';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTemplateContext } from './TemplateContext';

export interface UseGSAPTimelineOptions {
  durationSec: number;
  autoPlay?: boolean;
  buildTimeline: (tl: gsap.core.Timeline, root: HTMLElement) => void;
  deps?: unknown[];
}

export interface GSAPTimelineControls {
  containerRef: React.RefObject<HTMLDivElement | null>;
  isPlaying: boolean;
  isReversed: boolean;
  isReady: boolean;
  currentTime: number;
  duration: number;
  progress: number;
  getTime: () => number;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  reverse: () => void;
  restart: () => void;
  setSpeed: (rate: number) => void;
}

export function useGSAPTimeline({
  durationSec,
  autoPlay,
  buildTimeline,
  deps = [],
}: UseGSAPTimelineOptions): GSAPTimelineControls {
  const ctxConfig = useTemplateContext();
  const effectiveAutoPlay = autoPlay ?? ctxConfig.initialAutoPlay ?? true;
  const initialSeekSec = ctxConfig.initialSeekSec ?? 0;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const timeRef = useRef<number>(initialSeekSec);
  const initialAutoPlayRef = useRef<boolean>(effectiveAutoPlay);
  const initialSeekRef = useRef<number>(initialSeekSec);

  initialAutoPlayRef.current = effectiveAutoPlay;
  initialSeekRef.current = initialSeekSec;

  const [isPlaying, setIsPlaying] = useState(effectiveAutoPlay);
  const [isReversed, setIsReversed] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let ctx: gsap.Context | null = null;

    const init = async () => {
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        try {
          await document.fonts.ready;
        } catch {
          // Proceed if FontFaceSet rejects
        }
      }
      if (cancelled || !containerRef.current) return;

      const rootEl = containerRef.current;

      ctx = gsap.context(() => {
        const shouldAutoPlay = initialAutoPlayRef.current;
        const startSec = Math.max(0, Math.min(durationSec, initialSeekRef.current));

        const tl = gsap.timeline({
          paused: !shouldAutoPlay,
          defaults: {
            ease: 'power3.out',
          },
          onUpdate: () => {
            if (!tlRef.current) return;
            timeRef.current = tlRef.current.time();
          },
          onComplete: () => {
            setIsPlaying(false);
          },
          onReverseComplete: () => {
            setIsPlaying(false);
            setIsReversed(false);
          },
        });

        buildTimeline(tl, rootEl);

        if (tl.duration() < durationSec) {
          tl.to({}, { duration: Math.max(0.01, durationSec - tl.duration()) });
        }

        tlRef.current = tl;
        if (startSec > 0) {
          tl.seek(startSec, false);
          timeRef.current = startSec;
        }
        setIsReady(true);
        if (shouldAutoPlay) {
          tl.play(startSec > 0 ? startSec : 0);
          setIsPlaying(true);
        } else {
          tl.pause();
          setIsPlaying(false);
        }
      }, rootEl);
    };

    void init();

    return () => {
      cancelled = true;
      tlRef.current = null;
      setIsReady(false);
      if (ctx) {
        ctx.revert();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationSec, ...deps]);

  const getTime = useCallback(() => {
    return tlRef.current ? tlRef.current.time() : timeRef.current;
  }, []);

  const play = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    if (tl.progress() >= 0.999 && !tl.reversed()) {
      tl.play(0);
    } else {
      tl.play();
    }
    setIsReversed(false);
    setIsPlaying(true);
  }, []);

  const pause = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    tl.pause();
    timeRef.current = tl.time();
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    if (tl.isActive() || !tl.paused()) {
      tl.pause();
      timeRef.current = tl.time();
      setIsPlaying(false);
    } else {
      if (tl.progress() >= 0.999 && !tl.reversed()) {
        tl.play(0);
      } else {
        tl.play();
      }
      setIsPlaying(true);
    }
  }, []);

  const seek = useCallback(
    (seconds: number) => {
      const tl = tlRef.current;
      const clamped = Math.max(
        0,
        Math.min((tl?.duration() || durationSec), seconds),
      );
      timeRef.current = clamped;
      if (!tl) return;
      tl.seek(clamped, false);
    },
    [durationSec],
  );

  const reverse = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    if (tl.time() <= 0.02) {
      tl.seek(tl.duration(), false);
    }
    tl.reverse();
    setIsReversed(true);
    setIsPlaying(true);
  }, []);

  const restart = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    setIsReversed(false);
    timeRef.current = 0;
    tl.play(0);
    setIsPlaying(true);
  }, []);

  const setSpeed = useCallback((rate: number) => {
    const tl = tlRef.current;
    if (!tl) return;
    tl.timeScale(rate);
  }, []);

  return useMemo<GSAPTimelineControls>(() => {
    return {
      containerRef,
      isPlaying,
      isReversed,
      isReady,
      get currentTime() {
        return tlRef.current ? tlRef.current.time() : timeRef.current;
      },
      duration: durationSec,
      get progress() {
        if (tlRef.current) return tlRef.current.progress();
        return durationSec > 0 ? timeRef.current / durationSec : 0;
      },
      getTime,
      play,
      pause,
      togglePlay,
      seek,
      reverse,
      restart,
      setSpeed,
    };
  }, [
    durationSec,
    getTime,
    isPlaying,
    isReady,
    isReversed,
    pause,
    play,
    restart,
    reverse,
    seek,
    setSpeed,
    togglePlay,
  ]);
}
