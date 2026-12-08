import { useEffect, useRef } from 'react';
import type { GSAPPresetTemplate } from '../data/gsapTemplates';
import { renderBroadcastFrame } from '../engine/broadcastRenderer';
import {
  buildDefaultGSAPScript,
  parseGSAPScript,
} from '../engine/gsapScriptParser';
import type { ThemePalette } from '../types/animator';

interface TemplateThumbnailCardProps {
  preset: GSAPPresetTemplate;
  theme: ThemePalette;
  isSelected: boolean;
  onSelect: () => void;
}

export function TemplateThumbnailCard({
  preset,
  theme,
  isSelected,
  onSelect,
}: TemplateThumbnailCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const script = parseGSAPScript(buildDefaultGSAPScript(preset));
    renderBroadcastFrame(
      ctx,
      {
        preset,
        data: preset.data,
        theme,
        cameraFX: {
          zoomMotion: false,
          panMotion: false,
          filmGrain: false,
          lightLeak: true,
          vignette: true,
          depthBlur: 0,
          motionBlur: false,
          particlesEnabled: true,
          particleDensity: 24,
          bgPattern: 'islamic-star',
          colorGrade: 'none',
        },
        parsedScript: script,
        stylesheet: {
          subpixelAntialias: true,
          filmGrain2Pct: false,
          gpuTranslate3d: true,
          bt709Dither: true,
        },
        durationSec: preset.durationSec,
        fps: 30,
        crf: 18,
        watermarkEnabled: false,
      },
      Math.min(2.8, preset.durationSec * 0.3),
      180,
      320,
    );
  }, [preset, theme]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex w-[108px] shrink-0 cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-all ${
        isSelected
          ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-400/35'
          : 'border-slate-700/70 bg-slate-900/70 hover:border-slate-500 hover:bg-slate-800/80'
      }`}
    >
      <div className="relative aspect-[9/16] w-full overflow-hidden bg-slate-950">
        <canvas
          ref={canvasRef}
          width={180}
          height={320}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <span className="absolute top-1.5 left-1.5 rounded bg-slate-950/75 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-amber-300 backdrop-blur-sm">
          {preset.category === 'Deen+Tech Fusion' ? 'Fusion' : preset.category.split(' ')[0]}
        </span>
      </div>
      <div className="px-2 py-1.5">
        <p className="truncate text-[11px] font-semibold text-slate-100">
          {preset.name}
        </p>
        <p className="font-code text-[9px] text-slate-400">
          {preset.durationSec}s · 9:16
        </p>
      </div>
    </button>
  );
}
