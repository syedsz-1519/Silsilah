import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  evaluateWaveformWithPeaks,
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

function buildSmoothRibbonSvgPath(magnitudes: number[]): string {
  const width = 240;
  const midY = 18;
  const maxHalf = 14.5;
  const count = magnitudes.length;
  if (count < 2) return '';
  const stepX = width / (count - 1);

  const topPts = magnitudes.map((mag, idx) => ({
    x: idx * stepX,
    y: midY - Math.max(1.4, mag * maxHalf),
  }));
  const botPts = magnitudes.map((mag, idx) => ({
    x: idx * stepX,
    y: midY + Math.max(1.4, mag * maxHalf),
  }));

  const parts: string[] = [`M ${topPts[0].x.toFixed(1)} ${topPts[0].y.toFixed(1)}`];
  for (let i = 0; i < topPts.length - 1; i += 1) {
    const mx = ((topPts[i].x + topPts[i + 1].x) / 2).toFixed(1);
    const my = ((topPts[i].y + topPts[i + 1].y) / 2).toFixed(1);
    parts.push(`Q ${topPts[i].x.toFixed(1)} ${topPts[i].y.toFixed(1)} ${mx} ${my}`);
  }
  const lastTop = topPts[topPts.length - 1];
  const lastBot = botPts[botPts.length - 1];
  parts.push(`L ${lastTop.x.toFixed(1)} ${lastTop.y.toFixed(1)}`);
  parts.push(`L ${lastBot.x.toFixed(1)} ${lastBot.y.toFixed(1)}`);
  for (let i = botPts.length - 1; i > 0; i -= 1) {
    const mx = ((botPts[i].x + botPts[i - 1].x) / 2).toFixed(1);
    const my = ((botPts[i].y + botPts[i - 1].y) / 2).toFixed(1);
    parts.push(`Q ${botPts[i].x.toFixed(1)} ${botPts[i].y.toFixed(1)} ${mx} ${my}`);
  }
  parts.push(`L ${botPts[0].x.toFixed(1)} ${botPts[0].y.toFixed(1)} Z`);
  return parts.join(' ');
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
    waveform,
    audioEnvelope,
  },
  ref,
) {
  const tlRef = useRef<GSAPTimelineControls | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const mirrorTopRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const mirrorBotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const capTopRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const capBotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ribbonPathRef = useRef<SVGPathElement | null>(null);
  const [scaleFactor, setScaleFactor] = useState<number>(292 / 360);

  const waveformStyle = waveform?.style ?? 'symmetric-bars';
  const waveformGain = waveform?.gain ?? 1.0;

  const syncDomWaveformAtTime = useCallback(
    (timeSec: number) => {
      if (!waveform?.enabled) return;
      const { bars: magnitudes, peaks } = evaluateWaveformWithPeaks(
        timeSec,
        waveform.smoothing,
        24,
        audioEnvelope,
        waveformGain,
      );

      if (waveformStyle === 'smooth-ribbon') {
        if (ribbonPathRef.current) {
          ribbonPathRef.current.setAttribute(
            'd',
            buildSmoothRibbonSvgPath(magnitudes),
          );
        }
        return;
      }

      if (waveformStyle === 'mirror-pulse') {
        const halfPx = Math.max(5, 6.2 * scaleFactor);
        for (let i = 0; i < 24; i += 1) {
          const mag = magnitudes[i];
          const peak = peaks[i];
          const sy = Math.max(0.14, mag);
          const peakOffsetPx = Math.max(sy * halfPx + 1, peak * halfPx);

          const topEl = mirrorTopRefs.current[i];
          if (topEl) {
            topEl.style.transform = `scaleY(${sy.toFixed(3)})`;
            topEl.style.opacity = String(0.72 + mag * 0.28);
          }
          const botEl = mirrorBotRefs.current[i];
          if (botEl) {
            botEl.style.transform = `scaleY(${sy.toFixed(3)})`;
            botEl.style.opacity = String(0.72 + mag * 0.28);
          }
          const topCap = capTopRefs.current[i];
          if (topCap) {
            topCap.style.transform = `translateY(${(-peakOffsetPx).toFixed(2)}px)`;
          }
          const botCap = capBotRefs.current[i];
          if (botCap) {
            botCap.style.transform = `translateY(${peakOffsetPx.toFixed(2)}px)`;
          }
        }
        return;
      }

      for (let i = 0; i < 24; i += 1) {
        const node = barRefs.current[i];
        if (!node) continue;
        const mag = magnitudes[i];
        const scaleY = Math.max(0.14, mag);
        node.style.transform = `scaleY(${scaleY.toFixed(3)})`;
        node.style.opacity = String(0.76 + mag * 0.24);
      }
    },
    [
      audioEnvelope,
      scaleFactor,
      waveform?.enabled,
      waveform?.smoothing,
      waveformGain,
      waveformStyle,
    ],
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

  const waveColor = waveform?.color || '#61DE8A';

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
          className="pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-white/15 bg-[#0c101a]/58"
          style={{
            top: '87.9%',
            paddingLeft: `${Math.max(5, 7 * scaleFactor * 0.6)}px`,
            paddingRight: `${Math.max(5, 7 * scaleFactor * 0.6)}px`,
            height: `${Math.max(15, 20 * scaleFactor)}px`,
            borderRadius: `${Math.max(4, 5 * scaleFactor)}px`,
            gap:
              waveformStyle === 'smooth-ribbon'
                ? 0
                : `${Math.max(2, 2.8 * scaleFactor)}px`,
          }}
        >
          {waveformStyle === 'smooth-ribbon' ? (
            <svg
              viewBox="0 0 240 36"
              preserveAspectRatio="none"
              style={{
                width: `${Math.max(115, 134 * scaleFactor)}px`,
                height: `${Math.max(13, 17 * scaleFactor)}px`,
              }}
            >
              <line
                x1="0"
                y1="18"
                x2="240"
                y2="18"
                stroke="rgba(255,255,255,0.34)"
                strokeWidth="1"
              />
              <path
                ref={ribbonPathRef}
                fill={waveColor}
                fillOpacity="0.48"
                stroke={waveColor}
                strokeWidth="1.6"
              />
            </svg>
          ) : waveformStyle === 'mirror-pulse' ? (
            <div
              className="relative flex items-center"
              style={{ gap: `${Math.max(2, 2.8 * scaleFactor)}px` }}
            >
              <span
                className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/25"
              />
              {WAVEFORM_BAR_INDICES.map((barIdx) => {
                const barW = `${Math.max(2, 2.6 * scaleFactor)}px`;
                const armH = `${Math.max(5, 6.2 * scaleFactor)}px`;
                return (
                  <div
                    key={barIdx}
                    className="relative flex flex-col items-center justify-center"
                    style={{
                      width: barW,
                      height: `${Math.max(13, 16 * scaleFactor)}px`,
                    }}
                  >
                    <span
                      ref={(el) => {
                        capTopRefs.current[barIdx] = el;
                      }}
                      className="absolute top-1/2 left-0 block rounded-xs"
                      style={{
                        width: barW,
                        height: '1.5px',
                        backgroundColor: waveColor,
                        willChange: 'transform',
                      }}
                    />
                    <span
                      ref={(el) => {
                        mirrorTopRefs.current[barIdx] = el;
                      }}
                      className="block rounded-t-sm"
                      style={{
                        width: barW,
                        height: armH,
                        marginBottom: '1px',
                        backgroundColor: waveColor,
                        transformOrigin: 'bottom center',
                        willChange: 'transform, opacity',
                      }}
                    />
                    <span
                      ref={(el) => {
                        mirrorBotRefs.current[barIdx] = el;
                      }}
                      className="block rounded-b-sm"
                      style={{
                        width: barW,
                        height: armH,
                        marginTop: '1px',
                        backgroundColor: waveColor,
                        transformOrigin: 'top center',
                        willChange: 'transform, opacity',
                      }}
                    />
                    <span
                      ref={(el) => {
                        capBotRefs.current[barIdx] = el;
                      }}
                      className="absolute top-1/2 left-0 block rounded-xs"
                      style={{
                        width: barW,
                        height: '1.5px',
                        backgroundColor: waveColor,
                        willChange: 'transform',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            WAVEFORM_BAR_INDICES.map((barIdx) => (
              <span
                key={barIdx}
                ref={(el) => {
                  barRefs.current[barIdx] = el;
                }}
                className="block rounded-full"
                style={{
                  width: `${Math.max(2, 2.7 * scaleFactor)}px`,
                  height: `${Math.max(10, 13 * scaleFactor)}px`,
                  backgroundColor: waveColor,
                  boxShadow: `0 0 ${Math.max(3, 4 * scaleFactor)}px ${waveColor}`,
                  transformOrigin: 'center center',
                  willChange: 'transform, opacity',
                }}
              />
            ))
          )}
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
