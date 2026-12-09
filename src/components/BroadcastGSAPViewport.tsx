import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  getActiveCaptionAtTime,
  type CaptionCue,
  type KaraokeStyleId,
  type KaraokeTypographyId,
} from '../engine/autoCaptions';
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
  captions?: CaptionCue[];
  captionStyle?: KaraokeStyleId;
  captionTypographyId?: KaraokeTypographyId;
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
    captions,
    captionStyle = 'karaoke-gold',
    captionTypographyId = 'bold-sans',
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
  const lastCaptionKeyRef = useRef<string>('');
  const [activeCaptionSnap, setActiveCaptionSnap] = useState<{
    cue: CaptionCue | null;
    wordIdx: number;
  }>({ cue: null, wordIdx: -1 });
  const [scaleFactor, setScaleFactor] = useState<number>(292 / 360);

  const waveformStyle = waveform?.style ?? 'symmetric-bars';
  const waveformGain = waveform?.gain ?? 1.0;

  const syncDomCaptionAtTime = useCallback(
    (timeSec: number) => {
      if (!captions || captions.length === 0) {
        if (lastCaptionKeyRef.current !== '') {
          lastCaptionKeyRef.current = '';
          setActiveCaptionSnap({ cue: null, wordIdx: -1 });
        }
        return;
      }
      const cue = getActiveCaptionAtTime(captions, timeSec);
      const wordIdx = cue
        ? cue.words.findIndex(
            (w) => timeSec >= w.startSec && timeSec < w.endSec,
          )
        : -1;
      const key = `${cue?.id ?? -1}:${wordIdx}`;
      if (key !== lastCaptionKeyRef.current) {
        lastCaptionKeyRef.current = key;
        setActiveCaptionSnap({ cue, wordIdx });
      }
    },
    [captions],
  );

  const syncDomWaveformAtTime = useCallback(
    (timeSec: number) => {
      syncDomCaptionAtTime(timeSec);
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
      syncDomCaptionAtTime,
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

  const hasCaptions = Boolean(captions && captions.length > 0);

  useEffect(() => {
    if (!waveform?.enabled && !hasCaptions) {
      syncDomCaptionAtTime(-1);
      return undefined;
    }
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
  }, [
    hasCaptions,
    initialSeekSec,
    syncDomCaptionAtTime,
    syncDomWaveformAtTime,
    waveform?.enabled,
  ]);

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

      {/* Live Word-Level Kinetic Karaoke Captions inside Safe Zone */}
      {activeCaptionSnap.cue && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 bottom-[18.5%] z-10 flex justify-center"
        >
          <div
            dir={activeCaptionSnap.cue.isRtl ? 'rtl' : 'ltr'}
            style={{
              fontFamily: activeCaptionSnap.cue.isRtl
                ? "'Amiri Quran', 'Amiri', serif"
                : captionTypographyId === 'editorial-serif'
                  ? "'Playfair Display', Georgia, serif"
                  : captionTypographyId === 'studio-mono'
                    ? "'JetBrains Mono', monospace"
                    : "'Plus Jakarta Sans', sans-serif",
            }}
            className={`flex max-w-[92%] flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-xl border bg-[#0f172a]/86 px-2.5 py-1.5 text-center font-bold shadow-lg backdrop-blur-sm ${
              captionTypographyId === 'studio-mono'
                ? 'rounded-lg text-[10.5px]'
                : captionTypographyId === 'editorial-serif'
                  ? 'text-[12.5px]'
                  : 'text-[11.5px]'
            } ${
              captionStyle === 'emerald-spot'
                ? 'border-emerald-400/55'
                : captionStyle === 'editorial-bar'
                  ? 'border-indigo-200/45'
                  : 'border-amber-400/55'
            }`}
          >
            {activeCaptionSnap.cue.words.map((word, wIdx) => {
              const isActive = wIdx === activeCaptionSnap.wordIdx;
              const isSpoken =
                activeCaptionSnap.wordIdx >= 0 && wIdx < activeCaptionSnap.wordIdx;

              const wordClass =
                captionStyle === 'emerald-spot'
                  ? isActive
                    ? 'scale-105 rounded bg-emerald-400 px-1.5 py-0.5 text-emerald-950'
                    : isSpoken
                      ? 'text-white'
                      : 'text-slate-200/60'
                  : captionStyle === 'editorial-bar'
                    ? isActive
                      ? 'scale-105 border-b-2 border-amber-300 pb-0.5 text-white'
                      : isSpoken
                        ? 'text-slate-200'
                        : 'text-slate-400/75'
                    : isActive
                      ? 'scale-105 rounded bg-amber-400/20 px-1 text-amber-300'
                      : isSpoken
                        ? 'text-amber-100'
                        : 'text-slate-200/60';

              return (
                <span
                  key={`${activeCaptionSnap.cue?.id}-dom-w-${wIdx}`}
                  dir={word.isArabic ? 'rtl' : 'ltr'}
                  className={`inline-block transition-[transform,color] duration-150 ${
                    word.isArabic ? 'font-arabic text-sm leading-snug' : ''
                  } ${wordClass}`}
                >
                  {word.text}
                </span>
              );
            })}
          </div>
        </div>
      )}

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
