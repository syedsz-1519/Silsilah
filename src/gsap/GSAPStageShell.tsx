import {
  Pause,
  Play,
  Rewind,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { GSAPEngineId, GSAPTemplateData } from './TemplateContext';
import { TemplateProvider } from './TemplateContext';
import type { GSAPTimelineControls } from './useGSAPTimeline';
import { AppShowcaseTemplate } from './templates/AppShowcaseTemplate';
import {
  AyahAlgorithmTemplate,
  DigitalScholarTemplate,
  HalalTechStackTemplate,
  MasjidFutureTemplate,
  PromptToReelTemplate,
} from './templates/DeenTechFusionTemplates';
import { IslamicGeometricTemplate } from './templates/IslamicGeometricTemplate';
import { ParticleFlowTemplate } from './templates/ParticleFlowTemplate';
import { QuoteTypographyTemplate } from './templates/QuoteTypographyTemplate';
import { TechCodeTemplate } from './templates/TechCodeTemplate';
import type { CameraFX, ThemePalette } from '../types/animator';

interface GSAPStageShellProps {
  engineId: GSAPEngineId;
  data: GSAPTemplateData;
  theme: ThemePalette;
  cameraFX: CameraFX;
  durationSec: number;
  externalSeekTime?: number | null;
}

export function GSAPStageShell({
  engineId,
  data,
  theme,
  cameraFX,
  durationSec,
  externalSeekTime,
}: GSAPStageShellProps) {
  const tlRef = useRef<GSAPTimelineControls | null>(null);
  const [safeZoneVisible, setSafeZoneVisible] = useState(true);
  const [tickState, setTickState] = useState({
    time: 0,
    isPlaying: true,
    isReversed: false,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const c = tlRef.current;
      if (!c) return;
      setTickState({
        time: c.currentTime,
        isPlaying: c.isPlaying,
        isReversed: c.isReversed,
      });
    }, 80);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (externalSeekTime !== undefined && externalSeekTime !== null && tlRef.current) {
      tlRef.current.seek(externalSeekTime);
    }
  }, [externalSeekTime]);

  const renderEngine = () => {
    switch (engineId) {
      case 'digital-scholar':
        return <DigitalScholarTemplate ref={tlRef} />;
      case 'ayah-algorithm':
        return <AyahAlgorithmTemplate ref={tlRef} />;
      case 'halal-tech-stack':
        return <HalalTechStackTemplate ref={tlRef} />;
      case 'masjid-future':
        return <MasjidFutureTemplate ref={tlRef} />;
      case 'prompt-to-reel':
        return <PromptToReelTemplate ref={tlRef} />;
      case 'islamic-geometric':
        return <IslamicGeometricTemplate ref={tlRef} />;
      case 'tech-code':
        return <TechCodeTemplate ref={tlRef} />;
      case 'quote-typography':
        return <QuoteTypographyTemplate ref={tlRef} />;
      case 'app-showcase':
        return <AppShowcaseTemplate ref={tlRef} />;
      case 'particle-flow':
      default:
        return <ParticleFlowTemplate ref={tlRef} />;
    }
  };

  return (
    <div className="flex flex-col items-center">
      {/* Top Stage Header */}
      <div className="mb-2.5 flex w-full max-w-[360px] items-center justify-between gap-2">
        <span className="font-code text-xs tabular-nums text-[#444653] dark:text-[#C5C5D5]">
          GSAP 60fps · 1080×1920
        </span>
        <button
          type="button"
          onClick={() => setSafeZoneVisible((v) => !v)}
          className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
            safeZoneVisible
              ? 'border-[#3953BD] bg-[#3953BD]/15 text-[#3953BD] dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]'
              : 'border-[#C5C5D5] bg-[#EEEDF6] text-[#444653] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Safe Zone (80%)</span>
        </button>
      </div>

      {/* 9:16 GSAP Stage Frame */}
      <div className="relative h-[min(calc(100vh-300px),610px)] min-h-[420px] max-w-full aspect-[9/16] overflow-hidden rounded-[24px] border border-[#C5C5D5] bg-slate-950 shadow-[0_24px_60px_rgba(0,0,0,0.35)] dark:border-[#444653]">
        <TemplateProvider
          templateId={engineId}
          data={data}
          theme={theme}
          cameraFX={cameraFX}
          safeZoneVisible={safeZoneVisible}
          durationSec={durationSec}
        >
          {renderEngine()}
        </TemplateProvider>

        {/* Post-processing FX Overlays */}
        {cameraFX.lightLeak && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 20% 18%, rgba(246,211,101,0.18), transparent 45%)',
            }}
          />
        )}
        {cameraFX.vignette && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle, rgba(0,0,0,0) 48%, rgba(5,8,18,0.42) 100%)',
            }}
          />
        )}
        {cameraFX.filmGrain && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage:
                'repeating-radial-gradient(circle at 0 0, #ffffff 0, #000000 2px)',
            }}
          />
        )}

        {/* 80% Center Safe Zone Guide */}
        {safeZoneVisible && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[10%] rounded-lg border-2 border-dashed border-sky-400/70"
          >
            <span className="font-code absolute -top-5 left-1 text-[10px] font-bold text-sky-300">
              IG SAFE ZONE (CENTER 80%)
            </span>
          </div>
        )}
      </div>

      {/* GSAP Timeline Transport Bar */}
      <div className="mt-3 flex w-full max-w-[360px] flex-col gap-2 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] px-3 py-2.5 dark:border-[#444653] dark:bg-[#1A1B22]">
        <input
          type="range"
          min={0}
          max={durationSec}
          step={0.05}
          value={tickState.time}
          onChange={(e) => tlRef.current?.seek(Number(e.target.value))}
          aria-label="Seek GSAP timeline"
          className="h-1.5 w-full cursor-pointer accent-[#667eea]"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => tlRef.current?.togglePlay()}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#006D37] px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90 whitespace-nowrap shrink-0 dark:bg-[#61DE8A] dark:text-[#00391A]"
            >
              {tickState.isPlaying ? (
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
              onClick={() => tlRef.current?.reverse()}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                tickState.isReversed
                  ? 'bg-[#E5C457] text-[#3C2F00]'
                  : 'border border-[#C5C5D5] bg-[#EEEDF6] text-[#1A1B22] hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#292931] dark:text-[#E3E1EB]'
              }`}
            >
              <Rewind className="h-3.5 w-3.5" />
              <span>Reverse</span>
            </button>
            <button
              type="button"
              onClick={() => tlRef.current?.restart()}
              aria-label="Restart GSAP timeline"
              className="flex min-h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] text-[#1A1B22] hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#292931] dark:text-[#E3E1EB]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <span className="font-code text-xs tabular-nums text-[#444653] dark:text-[#C5C5D5]">
            {tickState.time.toFixed(1)}s / {durationSec}s
          </span>
        </div>
      </div>
    </div>
  );
}
