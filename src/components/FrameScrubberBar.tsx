import {
  Pause,
  Play,
  RotateCcw,
  StepBack,
  StepForward,
} from 'lucide-react';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

export interface ScrubberKeyframe {
  frameIndex: number;
  timeSec: number;
  selector: string;
  label: string;
}

export interface FrameScrubberHandle {
  syncFrame: (frameIndex: number) => void;
}

interface FrameScrubberBarProps {
  totalFrames: number;
  fps: 30 | 60;
  durationSec: number;
  committedFrame: number;
  isPlaying: boolean;
  keyframes: ScrubberKeyframe[];
  onImperativeScrub: (frameIndex: number) => void;
  onCommitFrame: (frameIndex: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
}

function formatReadout(
  frameIndex: number,
  totalFrames: number,
  fps: number,
  durationSec: number,
): string {
  const sec = (frameIndex / fps).toFixed(2);
  return `Frame ${String(frameIndex).padStart(4, '0')} / ${totalFrames} · ${sec}s / ${durationSec.toFixed(2)}s`;
}

export const FrameScrubberBar = forwardRef<
  FrameScrubberHandle,
  FrameScrubberBarProps
>(function FrameScrubberBar(
  {
    totalFrames,
    fps,
    durationSec,
    committedFrame,
    isPlaying,
    keyframes,
    onImperativeScrub,
    onCommitFrame,
    onTogglePlay,
    onRestart,
  },
  ref,
) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const tooltipTextRef = useRef<HTMLSpanElement | null>(null);

  const trackWidthRef = useRef<number>(420);
  const activeFrameRef = useRef<number>(committedFrame);
  const isDraggingRef = useRef<boolean>(false);
  const rafPendingRef = useRef<number | null>(null);
  const queuedFrameRef = useRef<number>(committedFrame);

  const [tooltipVisible, setTooltipVisible] = useState<boolean>(false);
  const [hoveredKeyframe, setHoveredKeyframe] = useState<ScrubberKeyframe | null>(
    null,
  );

  const maxFrame = Math.max(1, totalFrames - 1);

  const findNearestCueLabel = useCallback(
    (frameIdx: number): string => {
      if (keyframes.length === 0) return 'Timeline';
      let active = keyframes[0];
      for (const kf of keyframes) {
        if (kf.frameIndex <= frameIdx) {
          active = kf;
        }
      }
      return active.selector;
    },
    [keyframes],
  );

  const paintIndicatorImperatively = useCallback(
    (frameIndex: number, showTooltipAtFrame = false) => {
      const clamped = Math.max(0, Math.min(maxFrame, Math.round(frameIndex)));
      activeFrameRef.current = clamped;
      const ratio = maxFrame > 0 ? clamped / maxFrame : 0;
      const trackWidth = Math.max(1, trackWidthRef.current);

      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (thumbRef.current) {
        thumbRef.current.style.transform = `translate3d(${(ratio * trackWidth).toFixed(2)}px, -50%, 0)`;
      }
      if (readoutRef.current) {
        readoutRef.current.textContent = formatReadout(
          clamped,
          totalFrames,
          fps,
          durationSec,
        );
      }
      if (showTooltipAtFrame && tooltipRef.current && tooltipTextRef.current) {
        const clampedX = Math.max(46, Math.min(trackWidth - 46, ratio * trackWidth));
        tooltipRef.current.style.transform = `translate3d(${clampedX.toFixed(2)}px, 0, 0) translateX(-50%)`;
        const cue = findNearestCueLabel(clamped);
        tooltipTextRef.current.textContent = `${(clamped / fps).toFixed(2)}s · F${String(clamped).padStart(4, '0')} · ${cue}`;
      }
    },
    [durationSec, findNearestCueLabel, fps, maxFrame, totalFrames],
  );

  useImperativeHandle(
    ref,
    () => ({
      syncFrame: (frameIndex: number) => {
        paintIndicatorImperatively(frameIndex, isDraggingRef.current);
      },
    }),
    [paintIndicatorImperatively],
  );

  // Measure track width for GPU translate3d thumb positioning
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;

    const measure = () => {
      if (el.clientWidth > 0) {
        trackWidthRef.current = el.clientWidth;
        paintIndicatorImperatively(activeFrameRef.current, isDraggingRef.current);
      }
    };
    measure();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, [paintIndicatorImperatively]);

  // Sync when committedFrame or timeline bounds change
  useEffect(() => {
    paintIndicatorImperatively(committedFrame, false);
  }, [committedFrame, paintIndicatorImperatively]);

  useEffect(() => {
    return () => {
      if (rafPendingRef.current !== null) {
        cancelAnimationFrame(rafPendingRef.current);
      }
    };
  }, []);

  const clientXToFrame = useCallback(
    (clientX: number): number => {
      const el = trackRef.current;
      if (!el) return activeFrameRef.current;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return activeFrameRef.current;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return Math.round(ratio * maxFrame);
    },
    [maxFrame],
  );

  const scheduleImperativeScrub = useCallback(
    (targetFrame: number) => {
      queuedFrameRef.current = targetFrame;
      paintIndicatorImperatively(targetFrame, true);

      if (rafPendingRef.current !== null) return;
      rafPendingRef.current = requestAnimationFrame(() => {
        rafPendingRef.current = null;
        onImperativeScrub(queuedFrameRef.current);
      });
    },
    [onImperativeScrub, paintIndicatorImperatively],
  );

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    setTooltipVisible(true);
    setHoveredKeyframe(null);
    const frame = clientXToFrame(e.clientX);
    scheduleImperativeScrub(frame);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const frame = clientXToFrame(e.clientX);
    if (isDraggingRef.current) {
      scheduleImperativeScrub(frame);
      return;
    }

    // Hover tooltip preview without altering active playback frame
    const el = trackRef.current;
    if (!el || !tooltipRef.current || !tooltipTextRef.current) return;
    const ratio = maxFrame > 0 ? frame / maxFrame : 0;
    const trackWidth = Math.max(1, el.clientWidth);
    const clampedX = Math.max(46, Math.min(trackWidth - 46, ratio * trackWidth));
    tooltipRef.current.style.transform = `translate3d(${clampedX.toFixed(2)}px, 0, 0) translateX(-50%)`;
    const cue = hoveredKeyframe
      ? hoveredKeyframe.label
      : findNearestCueLabel(frame);
    tooltipTextRef.current.textContent = `${(frame / fps).toFixed(2)}s · F${String(frame).padStart(4, '0')} · ${cue}`;
    if (!tooltipVisible) setTooltipVisible(true);
  };

  const finishScrub = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore capture release error
    }
    if (rafPendingRef.current !== null) {
      cancelAnimationFrame(rafPendingRef.current);
      rafPendingRef.current = null;
    }
    const finalFrame = clientXToFrame(e.clientX);
    paintIndicatorImperatively(finalFrame, false);
    onImperativeScrub(finalFrame);
    onCommitFrame(finalFrame);
    setTooltipVisible(false);
  };

  const handleStep = (delta: number) => {
    const next = Math.max(0, Math.min(maxFrame, activeFrameRef.current + delta));
    paintIndicatorImperatively(next, false);
    onImperativeScrub(next);
    onCommitFrame(next);
  };

  const handleTrackKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleStep(-step);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleStep(step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      handleStep(-maxFrame);
    } else if (e.key === 'End') {
      e.preventDefault();
      handleStep(maxFrame);
    } else if (e.key === ' ') {
      e.preventDefault();
      onTogglePlay();
    }
  };

  return (
    <div className="w-full max-w-lg rounded-xl border border-[#E5E3DC] bg-white p-3 shadow-2xs dark:border-[#2F2F2C] dark:bg-[#21211F]">
      {/* Transport Controls & Tabular Frame Readout */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleStep(-10)}
            aria-label="Back 10 frames"
            title="Back 10 frames (Shift + Left Arrow)"
            className="font-code flex h-8 min-w-[34px] cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-1.5 text-[11px] font-semibold text-[#18181B] transition hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:bg-[#2B2B28]"
          >
            -10f
          </button>
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Previous frame"
            title="Previous frame (Left Arrow)"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] text-[#18181B] transition hover:bg-[#F3F1EC] shrink-0 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:bg-[#2B2B28]"
          >
            <StepBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 text-xs font-semibold text-white transition hover:bg-[#0D655E] whitespace-nowrap shrink-0 dark:bg-[#10B981] dark:text-[#042F2E]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Play</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Next frame"
            title="Next frame (Right Arrow)"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] text-[#18181B] transition hover:bg-[#F3F1EC] shrink-0 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:bg-[#2B2B28]"
          >
            <StepForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleStep(10)}
            aria-label="Forward 10 frames"
            title="Forward 10 frames (Shift + Right Arrow)"
            className="font-code flex h-8 min-w-[34px] cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-1.5 text-[11px] font-semibold text-[#18181B] transition hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:bg-[#2B2B28]"
          >
            +10f
          </button>
          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart playback"
            title="Restart from Frame 0"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] text-[#18181B] transition hover:bg-[#F3F1EC] shrink-0 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:bg-[#2B2B28]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <span
          ref={readoutRef}
          className="font-code text-xs font-medium tabular-nums text-[#0F766E] dark:text-[#34D399]"
        >
          {formatReadout(committedFrame, totalFrames, fps, durationSec)}
        </span>
      </div>

      {/* High-Performance Pointer-Capture Scrub Rail + Keyframe Ticks + Floating Tooltip */}
      <div className="relative pt-2 pb-1">
        <div
          ref={tooltipRef}
          aria-hidden="true"
          className={`pointer-events-none absolute -top-7 left-0 z-30 rounded-md border border-[#E5E3DC] bg-[#18181B] px-2 py-0.5 text-[10px] font-semibold text-white shadow-md transition-opacity duration-150 whitespace-nowrap dark:border-[#2F2F2C] dark:bg-[#FAF9F5] dark:text-[#18181B] ${
            tooltipVisible ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ willChange: 'transform, opacity' }}
        >
          <span ref={tooltipTextRef} className="font-code tabular-nums">
            0.00s · F0000
          </span>
        </div>

        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label="Frame-by-frame GSAP timeline scrubber"
          aria-valuemin={0}
          aria-valuemax={maxFrame}
          aria-valuenow={committedFrame}
          aria-valuetext={formatReadout(
            committedFrame,
            totalFrames,
            fps,
            durationSec,
          )}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishScrub}
          onPointerCancel={finishScrub}
          onPointerLeave={() => {
            if (!isDraggingRef.current) {
              setTooltipVisible(false);
              setHoveredKeyframe(null);
            }
          }}
          onKeyDown={handleTrackKeyDown}
          className="relative flex h-9 w-full cursor-pointer touch-none items-center select-none rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] dark:focus-visible:ring-[#34D399]"
        >
          {/* Rail Background */}
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#E5E3DC] dark:bg-[#2F2F2C]">
            <div
              ref={fillRef}
              className="h-full w-full origin-left bg-gradient-to-r from-[#0F766E] to-[#10B981] dark:from-[#10B981] dark:to-[#6EE7B7]"
              style={{ transform: 'scaleX(0)', willChange: 'transform' }}
            />
          </div>

          {/* Parsed GSAP Keyframe Tick Marks */}
          {keyframes.map((kf, idx) => {
            const pct = maxFrame > 0 ? (kf.frameIndex / maxFrame) * 100 : 0;
            return (
              <button
                key={`${kf.selector}-${kf.frameIndex}-${idx}`}
                type="button"
                tabIndex={-1}
                aria-label={`Jump to ${kf.label} at frame ${kf.frameIndex}`}
                title={`${kf.label} · Frame ${kf.frameIndex} (${kf.timeSec.toFixed(2)}s)`}
                onPointerDown={(ev) => ev.stopPropagation()}
                onMouseEnter={() => setHoveredKeyframe(kf)}
                onMouseLeave={() => setHoveredKeyframe(null)}
                onClick={(ev) => {
                  ev.stopPropagation();
                  paintIndicatorImperatively(kf.frameIndex, false);
                  onImperativeScrub(kf.frameIndex);
                  onCommitFrame(kf.frameIndex);
                }}
                style={{ left: `${pct.toFixed(3)}%` }}
                className="absolute top-1/2 z-10 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-[#8A6A00] transition-transform hover:scale-125 dark:bg-[#E5C457]"
              />
            );
          })}

          {/* GPU-Accelerated Scrub Thumb */}
          <div
            ref={thumbRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-0 z-20 h-4 w-4 -ml-2 rounded-full border-2 border-white bg-[#0F766E] shadow-md dark:border-[#141413] dark:bg-[#34D399]"
            style={{
              transform: 'translate3d(0px, -50%, 0)',
              willChange: 'transform',
            }}
          />
        </div>
      </div>
    </div>
  );
});
