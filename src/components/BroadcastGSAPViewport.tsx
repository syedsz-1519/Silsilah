import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  evaluateWaveformBars,
  type AudioEnvelopeData,
  type WaveformVisualizerConfig,
} from '../engine/audioWaveform';
import { TemplateProvider, type GSAPEngineId, type GSAPTemplateData } from '../gsap/TemplateContext';
import type { GSAPTimelineControls } from '../gsap/useGSAPTimeline';
import { AppShowcaseTemplate } from '../gsap/templates/AppShowcaseTemplate';
import {
  AyahAlgorithmTemplate,
  DigitalScholarTemplate,
  HalalTechStackTemplate,
  MasjidFutureTemplate,
  PromptToReelTemplate,
} from '../gsap/templates/DeenTechFusionTemplates';
import { IslamicGeometricTemplate } from '../gsap/templates/IslamicGeometricTemplate';
import { ParticleFlowTemplate } from '../gsap/templates/ParticleFlowTemplate';
import { QuoteTypographyTemplate } from '../gsap/templates/QuoteTypographyTemplate';
import { TechCodeTemplate } from '../gsap/templates/TechCodeTemplate';
import type { CameraFX, ThemePalette } from '../types/animator';

export interface BroadcastGSAPViewportHandle {
  seekTime: (seconds: number) => void;
  play: () => void;
  pause: () => void;
  restart: () => void;
  getTime: () => number;
  isPlaying: () => boolean;
}

interface BroadcastGSAPViewportProps {
  engineId: GSAPEngineId;
  data: GSAPTemplateData;
  theme: ThemePalette;
  cameraFX: CameraFX;
  durationSec: number;
  safeZoneVisible: boolean;
  initialAutoPlay: boolean;
  initialSeekSec: number;
  waveform?: WaveformVisualizerConfig;
  audioEnvelope?: AudioEnvelopeData | null;
}

const WAVEFORM_BAR_INDICES = Array.from({ length: 24 }, (_, idx) => idx);

export const BroadcastGSAPViewport = forwardRef<
  BroadcastGSAPViewportHandle,
  BroadcastGSAPViewportProps
>(function BroadcastGSAPViewport(
  {
    engineId,
    data,
    theme,
    cameraFX,
    durationSec,
    safeZoneVisible,
    initialAutoPlay,
    initialSeekSec,
    waveform,
    audioEnvelope,
  },
  ref,
) {
  const tlRef = useRef<GSAPTimelineControls | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [scaleFactor, setScaleFactor] = useState<number>(292 / 360);

  const syncDomWaveformAtTime = useCallback(
    (timeSec: number) => {
      if (!waveform?.enabled) return;
      const magnitudes = evaluateWaveformBars(
        timeSec,
        waveform.smoothing,
        24,
        audioEnvelope,
      );
      for (let i = 0; i < 24; i += 1) {
        const node = barRefs.current[i];
        if (!node) continue;
        const mag = magnitudes[i];
        const scaleY = Math.max(0.14, mag);
        node.style.transform = `scaleY(${scaleY.toFixed(3)})`;
        node.style.opacity = String(0.76 + mag * 0.24);
      }
    },
    [audioEnvelope, waveform?.enabled, waveform?.smoothing],
  );

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return undefined;

    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScaleFactor(w / 360);
      }
    };
    updateScale();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const obs = new ResizeObserver(updateScale);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!waveform?.enabled) return undefined;
    syncDomWaveformAtTime(tlRef.current?.getTime() ?? initialSeekSec);

    let rafId = 0;
    const tick = () => {
      const tl = tlRef.current;
      if (tl) {
        syncDomWaveformAtTime(tl.getTime());
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [initialSeekSec, syncDomWaveformAtTime, waveform?.enabled]);

  useImperativeHandle(
    ref,
    () => ({
      seekTime: (seconds: number) => {
        tlRef.current?.seek(seconds);
        syncDomWaveformAtTime(seconds);
      },
      play: () => {
        tlRef.current?.play();
      },
      pause: () => {
        tlRef.current?.pause();
        syncDomWaveformAtTime(tlRef.current?.getTime() ?? initialSeekSec);
      },
      restart: () => {
        tlRef.current?.restart();
        syncDomWaveformAtTime(0);
      },
      getTime: () => {
        return tlRef.current?.getTime() ?? initialSeekSec;
      },
      isPlaying: () => {
        return tlRef.current?.isPlaying ?? false;
      },
    }),
    [initialSeekSec, syncDomWaveformAtTime],
  );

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
    <div
      ref={hostRef}
      className="relative h-full w-full overflow-hidden bg-slate-950"
      aria-label="Live GSAP DOM 9:16 Preview Stage"
    >
      <div
        className="origin-top-left"
        style={{
          width: 360,
          height: 640,
          transform: `scale(${scaleFactor})`,
          willChange: 'transform',
        }}
      >
        <TemplateProvider
          templateId={engineId}
          data={data}
          theme={theme}
          cameraFX={cameraFX}
          safeZoneVisible={safeZoneVisible}
          durationSec={durationSec}
          initialAutoPlay={initialAutoPlay}
          initialSeekSec={initialSeekSec}
        >
          {renderEngine()}
        </TemplateProvider>
      </div>

      {waveform?.enabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-white/15 bg-[#0c101a]/55"
          style={{
            top: '87.9%',
            padding: `${2.5 * (scaleFactor * (360 / 1080)) * 1}px`,
            paddingLeft: `${Math.max(5, 7 * scaleFactor * 0.45)}px`,
            paddingRight: `${Math.max(5, 7 * scaleFactor * 0.45)}px`,
            height: `${Math.max(14, 18 * scaleFactor)}px`,
            borderRadius: `${Math.max(4, 5 * scaleFactor)}px`,
            gap: `${Math.max(2, 3 * scaleFactor * 0.9)}px`,
          }}
        >
          {WAVEFORM_BAR_INDICES.map((barIdx) => (
            <span
              key={barIdx}
              ref={(el) => {
                barRefs.current[barIdx] = el;
              }}
              className="block rounded-full"
              style={{
                width: `${Math.max(2, 2.7 * scaleFactor)}px`,
                height: `${Math.max(10, 13 * scaleFactor)}px`,
                backgroundColor: waveform.color || '#61DE8A',
                boxShadow: `0 0 ${Math.max(3, 4 * scaleFactor)}px ${waveform.color || '#61DE8A'}`,
                transformOrigin: 'center center',
                willChange: 'transform, opacity',
              }}
            />
          ))}
        </div>
      )}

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
    </div>
  );
});
