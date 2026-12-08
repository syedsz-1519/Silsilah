import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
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
}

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
  },
  ref,
) {
  const tlRef = useRef<GSAPTimelineControls | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [scaleFactor, setScaleFactor] = useState<number>(292 / 360);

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

  useImperativeHandle(
    ref,
    () => ({
      seekTime: (seconds: number) => {
        tlRef.current?.seek(seconds);
      },
      play: () => {
        tlRef.current?.play();
      },
      pause: () => {
        tlRef.current?.pause();
      },
      restart: () => {
        tlRef.current?.restart();
      },
      getTime: () => {
        return tlRef.current?.getTime() ?? initialSeekSec;
      },
      isPlaying: () => {
        return tlRef.current?.isPlaying ?? false;
      },
    }),
    [initialSeekSec],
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
