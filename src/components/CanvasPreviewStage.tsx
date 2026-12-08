import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  getTotalDuration,
  hitTestLayer,
  renderProjectFrame,
} from '../engine/canvasRenderer';
import type { ProjectDocument } from '../types/animator';

interface CanvasPreviewStageProps {
  project: ProjectDocument;
  currentTime: number;
  isPlaying: boolean;
  selectedLayerId: string | null;
  imageCache: Map<string, HTMLImageElement>;
  onSelectLayer: (id: string | null) => void;
  onMoveSelectedLayer: (x: number, y: number) => void;
  onTogglePlay: () => void;
  onPrevScene: () => void;
  onNextScene: () => void;
  onRestart: () => void;
}

function formatTimecode(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export function CanvasPreviewStage({
  project,
  currentTime,
  isPlaying,
  selectedLayerId,
  imageCache,
  onSelectLayer,
  onMoveSelectedLayer,
  onTogglePlay,
  onPrevScene,
  onNextScene,
  onRestart,
}: CanvasPreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [dragging, setDragging] = useState(false);

  const totalDuration = getTotalDuration(project);

  // Render live frame whenever project, currentTime, selection, or safe-zone state updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = 360 * dpr;
    const targetH = 640 * dpr;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    renderProjectFrame(ctx, project, currentTime, targetW, targetH, {
      selectedLayerId,
      showSafeZones,
      isExport: false,
      imageCache,
    });
  }, [project, currentTime, selectedLayerId, showSafeZones, imageCache]);

  const getNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 100;
    const ny = ((e.clientY - rect.top) / rect.height) * 100;
    return {
      nx: Math.max(5, Math.min(95, Math.round(nx))),
      ny: Math.max(8, Math.min(92, Math.round(ny))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { nx, ny } = getNormalizedCoords(e);
    const hit = hitTestLayer(project, currentTime, nx, ny);
    if (hit) {
      onSelectLayer(hit.id);
      if (!hit.locked) {
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    } else {
      onSelectLayer(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging || !selectedLayerId) return;
    const { nx, ny } = getNormalizedCoords(e);
    onMoveSelectedLayer(nx, ny);
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  return (
    <div className="flex flex-col items-center">
      {/* Top Preview Controls Strip */}
      <div className="mb-2.5 flex w-full max-w-[360px] items-center justify-between gap-2">
        <span className="font-code text-xs tabular-nums text-[#444653] dark:text-[#C5C5D5]">
          1080×1920 · 9:16
        </span>
        <button
          type="button"
          onClick={() => setShowSafeZones((prev) => !prev)}
          className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
            showSafeZones
              ? 'border-[#3953BD] bg-[#3953BD]/15 text-[#3953BD] dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]'
              : 'border-[#C5C5D5] bg-[#EEEDF6] text-[#444653] hover:text-[#1A1B22] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Safe Zone</span>
        </button>
      </div>

      {/* 9:16 Live Canvas Stage */}
      <div className="relative h-[min(calc(100vh-300px),610px)] min-h-[420px] max-w-full aspect-[9/16] overflow-hidden rounded-[24px] border border-[#C5C5D5] bg-[#121319] shadow-2xl dark:border-[#444653]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label="9:16 Live Animation Canvas"
          className="h-full w-full cursor-crosshair touch-none block"
        />
      </div>

      {/* Bottom Transport Controls */}
      <div className="mt-3 flex w-full max-w-[360px] items-center justify-between gap-2 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] px-3 py-2 dark:border-[#444653] dark:bg-[#1A1B22]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevScene}
            aria-label="Previous scene"
            className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] text-[#1A1B22] transition hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#292931] dark:text-[#E3E1EB]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#006D37] px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-90 active:scale-95 whitespace-nowrap shrink-0 dark:bg-[#61DE8A] dark:text-[#00391A]"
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
            onClick={onNextScene}
            aria-label="Next scene"
            className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] text-[#1A1B22] transition hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#292931] dark:text-[#E3E1EB]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart preview"
            className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] text-[#1A1B22] transition hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#292931] dark:text-[#E3E1EB]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="font-code text-xs tabular-nums text-[#3953BD] dark:text-[#B9C3FF]">
          {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
        </span>
      </div>
    </div>
  );
}
