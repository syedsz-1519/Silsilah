import {
  Cloud,
  Eye,
  Film,
  Layers,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { GSAP_PRESET_TEMPLATES } from '../data/gsapTemplates';
import { STUDIO_CURATED_THEMES } from '../data/studioPresets';
import {
  generateAutoCaptions,
  getActiveCaptionAtTime,
} from '../engine/autoCaptions';
import { buildAmbientPadWavDataUrl } from '../engine/audioSynthClient';
import {
  renderBroadcastFrame,
  runBroadcastNineStepRender,
  type BroadcastRenderOptions,
} from '../engine/broadcastRenderer';
import {
  buildDefaultGSAPScript,
  parseGSAPScript,
  type VideoStylesheetConfig,
} from '../engine/gsapScriptParser';
import type { GSAPTemplateData } from '../gsap/TemplateContext';
import { useReelStore } from '../store/useReelStore';
import type { CameraFX, ThemePalette } from '../types/animator';
import {
  BroadcastGSAPViewport,
  type BroadcastGSAPViewportHandle,
} from './BroadcastGSAPViewport';
import {
  FrameScrubberBar,
  type FrameScrubberHandle,
  type ScrubberKeyframe,
} from './FrameScrubberBar';
import { ReelConfiguratorSidebar } from './ReelConfiguratorSidebar';
import { VideoPlayer } from './VideoPlayer';

interface SplitScreenStudioProps {
  ffmpegAvailable: boolean;
  onOpenCloudReels: () => void;
}

const DEFAULT_STYLESHEET: VideoStylesheetConfig = {
  subpixelAntialias: true,
  filmGrain2Pct: true,
  gpuTranslate3d: true,
  bt709Dither: true,
};

const DEFAULT_CAMERA_FX: CameraFX = {
  zoomMotion: true,
  panMotion: false,
  filmGrain: true,
  lightLeak: true,
  vignette: true,
  depthBlur: 0,
  motionBlur: false,
  particlesEnabled: true,
  particleDensity: 32,
  bgPattern: 'islamic-star',
  colorGrade: 'crisp-studio',
};

export function SplitScreenStudio({
  ffmpegAvailable,
  onOpenCloudReels,
}: SplitScreenStudioProps) {
  const {
    prompt,
    headline,
    subtitle,
    arabicText,
    codeSnippet,
    ctaLabel,
    badge,
    selectedTemplateId,
    customAvatarDataUrl,
    autoCaptionsEnabled,
    themeId,
    arabicFont,
    watermarkEnabled,
    watermarkText,
    watermarkPosition,
    voiceId,
    voiceLanguage,
    voiceSpeed,
    autoPaceVoice,
    smartTrimToVoice,
    musicMood,
    sfxEnabled,
    durationSec,
    fps,
    crf,
    resolution,
    exportFormat,
    voiceoverDataUrl,
    renderStatus,
    renderProgress,
    renderStepMessage,
    renderedOutput,
    setVoiceoverDataUrl,
    setRenderState,
    addHistoryEntry,
    addToast,
  } = useReelStore();

  const [previewMode, setPreviewMode] = useState<'canvas' | 'gsap'>('canvas');
  const [stageMode, setStageMode] = useState<'live' | 'output'>('live');
  const [safeZoneVisible, setSafeZoneVisible] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [committedFrame, setCommittedFrame] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gsapViewportRef = useRef<BroadcastGSAPViewportHandle | null>(null);
  const scrubberRef = useRef<FrameScrubberHandle | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const loadedAvatarImgRef = useRef<HTMLImageElement | null>(null);

  const liveFrameRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(true);
  const lastSyncCommitRef = useRef<number>(0);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    if (!customAvatarDataUrl) {
      loadedAvatarImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = customAvatarDataUrl;
    loadedAvatarImgRef.current = img;
  }, [customAvatarDataUrl]);

  const activePreset = useMemo(
    () =>
      GSAP_PRESET_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
      GSAP_PRESET_TEMPLATES[0],
    [selectedTemplateId],
  );

  const activeTheme: ThemePalette = useMemo(
    () =>
      STUDIO_CURATED_THEMES.find((t) => t.id === themeId) ??
      STUDIO_CURATED_THEMES[0],
    [themeId],
  );

  const gsapScript = useMemo(
    () => buildDefaultGSAPScript(activePreset),
    [activePreset],
  );
  const parsedScript = useMemo(() => parseGSAPScript(gsapScript), [gsapScript]);

  const gsapData: GSAPTemplateData = useMemo(
    () => ({
      ...activePreset.data,
      badge: badge || activePreset.data.badge,
      headline,
      subtitle,
      arabicText,
      arabicFont,
      codeSnippet,
      ctaLabel,
      handle: watermarkText || '@deen.and.tech',
      promptText: prompt,
    }),
    [
      activePreset.data,
      arabicFont,
      arabicText,
      badge,
      codeSnippet,
      ctaLabel,
      headline,
      prompt,
      subtitle,
      watermarkText,
    ],
  );

  const captions = useMemo(
    () =>
      autoCaptionsEnabled
        ? generateAutoCaptions(prompt, headline, durationSec)
        : [],
    [autoCaptionsEnabled, durationSec, headline, prompt],
  );

  const renderOptions: BroadcastRenderOptions = useMemo(
    () => ({
      preset: activePreset,
      data: gsapData,
      theme: activeTheme,
      cameraFX: DEFAULT_CAMERA_FX,
      parsedScript,
      stylesheet: DEFAULT_STYLESHEET,
      durationSec,
      fps,
      crf,
      resolution,
      format: exportFormat,
      watermarkEnabled,
      watermarkText,
      watermarkPosition,
      captions,
      avatarImage: loadedAvatarImgRef.current,
    }),
    [
      activePreset,
      activeTheme,
      captions,
      crf,
      durationSec,
      exportFormat,
      fps,
      gsapData,
      parsedScript,
      resolution,
      watermarkEnabled,
      watermarkPosition,
      watermarkText,
    ],
  );

  const totalFrames = Math.max(1, Math.round(durationSec * fps));

  const keyframes = useMemo<ScrubberKeyframe[]>(
    () =>
      parsedScript.steps.map((step) => ({
        frameIndex: Math.min(totalFrames - 1, Math.round(step.startAt * fps)),
        timeSec: step.startAt,
        selector: step.rawSelector,
        label: `${step.rawSelector} (${step.duration.toFixed(2)}s)`,
      })),
    [fps, parsedScript.steps, totalFrames],
  );

  const drawFrameImperative = useCallback(
    (frameIdx: number) => {
      const clamped = Math.max(0, Math.min(totalFrames - 1, Math.round(frameIdx)));
      liveFrameRef.current = clamped;
      const t = clamped / fps;

      if (previewMode === 'canvas') {
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            renderBroadcastFrame(ctx, renderOptions, t, 540, 960);
          }
        }
      } else {
        gsapViewportRef.current?.seekTime(t);
      }

      scrubberRef.current?.syncFrame(clamped);
    },
    [fps, previewMode, renderOptions, totalFrames],
  );

  // Redraw current frame whenever options/mode update
  useEffect(() => {
    if (stageMode !== 'live') return;
    drawFrameImperative(liveFrameRef.current);
  }, [drawFrameImperative, stageMode]);

  // 60fps Canvas playback loop (zero React re-renders per frame)
  useEffect(() => {
    if (stageMode !== 'live' || previewMode !== 'canvas') return undefined;
    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastNow) / 1000);
      lastNow = now;

      if (isPlayingRef.current) {
        const nextFrame = (liveFrameRef.current + dt * fps) % totalFrames;
        drawFrameImperative(nextFrame);
        if (now - lastSyncCommitRef.current > 240) {
          lastSyncCommitRef.current = now;
          setCommittedFrame(Math.round(nextFrame));
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [drawFrameImperative, fps, previewMode, stageMode, totalFrames]);

  // Sync GSAP DOM loop play/pause
  useEffect(() => {
    if (stageMode !== 'live' || previewMode !== 'gsap') return undefined;
    if (isPlaying) {
      gsapViewportRef.current?.play();
      const timer = window.setInterval(() => {
        const sec = gsapViewportRef.current?.getTime() ?? 0;
        const fr = Math.round(sec * fps) % totalFrames;
        liveFrameRef.current = fr;
        scrubberRef.current?.syncFrame(fr);
      }, 65);
      return () => window.clearInterval(timer);
    }
    gsapViewportRef.current?.pause();
    return undefined;
  }, [fps, isPlaying, previewMode, stageMode, totalFrames]);

  const handleImperativeScrub = useCallback(
    (frameIdx: number) => {
      if (isPlayingRef.current) {
        isPlayingRef.current = false;
        setIsPlaying(false);
        gsapViewportRef.current?.pause();
      }
      drawFrameImperative(frameIdx);
    },
    [drawFrameImperative],
  );

  const handleCommitFrame = useCallback((frameIdx: number) => {
    liveFrameRef.current = frameIdx;
    setCommittedFrame(frameIdx);
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      isPlayingRef.current = next;
      if (previewMode === 'gsap') {
        if (next) gsapViewportRef.current?.play();
        else gsapViewportRef.current?.pause();
      }
      return next;
    });
  }, [previewMode]);

  const handleRestart = useCallback(() => {
    liveFrameRef.current = 0;
    setCommittedFrame(0);
    if (previewMode === 'gsap') {
      gsapViewportRef.current?.seekTime(0);
      if (isPlayingRef.current) gsapViewportRef.current?.play();
    } else {
      drawFrameImperative(0);
    }
  }, [drawFrameImperative, previewMode]);

  const handleCancelRender = useCallback(() => {
    abortControllerRef.current?.abort();
    setRenderState({
      renderStatus: 'idle',
      renderProgress: 0,
      renderStepMessage: '',
    });
    addToast({
      kind: 'warning',
      title: 'Render Cancelled',
      message: 'You can continue editing your reel on the live stage.',
    });
  }, [addToast, setRenderState]);

  const handleGenerateReel = useCallback(async () => {
    if (renderStatus === 'rendering') return;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setRenderState({
      renderStatus: 'rendering',
      renderProgress: 3,
      renderStepMessage: 'Preparing 3-layer audio & 60fps render pipeline...',
      renderedOutput: null,
    });

    try {
      // Layer A: Synthesize voiceover if an ElevenLabs/Synth option is selected
      let resolvedVoiceBase64 = voiceoverDataUrl ?? undefined;
      let resolvedVoiceExt = 'mp3';

      if (voiceId === 'ambient-synth') {
        resolvedVoiceBase64 = buildAmbientPadWavDataUrl(Math.min(10, durationSec));
        resolvedVoiceExt = 'wav';
        setVoiceoverDataUrl(resolvedVoiceBase64);
      } else if (voiceId !== 'none' && !resolvedVoiceBase64) {
        setRenderState({
          renderProgress: 6,
          renderStepMessage: `Synthesizing ${voiceLanguage.toUpperCase()} AI voiceover (${voiceId})...`,
        });
        const speechText =
          voiceLanguage === 'ar'
            ? `${arabicText}. ${headline}`
            : voiceLanguage === 'bilingual'
              ? `${headline}. ${subtitle}. ${arabicText}`
              : `${headline}. ${subtitle}. ${prompt.slice(0, 180)}`;

        try {
          const ttsRes = await fetch('/api/tts/synthesize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: speechText.slice(0, 750),
              voiceKey: voiceId,
              voiceSpeed,
              language: voiceLanguage,
            }),
            signal: controller.signal,
          });
          if (ttsRes.ok) {
            const ttsJson = (await ttsRes.json()) as { base64Audio?: string };
            if (ttsJson.base64Audio) {
              resolvedVoiceBase64 = ttsJson.base64Audio;
              setVoiceoverDataUrl(ttsJson.base64Audio);
            }
          } else {
            const errBody = (await ttsRes.json().catch(() => ({}))) as {
              error?: string;
            };
            addToast({
              kind: 'warning',
              title: 'Voiceover Skipped',
              message:
                errBody.error ||
                'ELEVENLABS_API_KEY missing; rendering with Music Mood & SFX.',
            });
          }
        } catch {
          // Non-fatal unless aborted
          if (controller.signal.aborted) throw new Error('Render cancelled');
        }
      }

      const cueTimesMs = parsedScript.steps
        .map((s) => Math.round(s.startAt * 1000))
        .slice(0, 5);

      const finalOpts: BroadcastRenderOptions = {
        ...renderOptions,
        audioMix: {
          base64Voice: voiceId === 'none' ? undefined : resolvedVoiceBase64,
          voiceExt: resolvedVoiceExt,
          voiceSpeed,
          autoPaceVoice,
          smartTrimToVoice,
          musicMood,
          sfxEnabled,
          cueTimesMs,
        },
      };

      const result = await runBroadcastNineStepRender(
        finalOpts,
        null,
        ffmpegAvailable,
        controller.signal,
        {
          onStepUpdate: () => {},
          onProgress: (percent, _frame, _total, statusText) => {
            setRenderState({
              renderProgress: percent,
              renderStepMessage: statusText,
            });
          },
        },
      );

      setRenderState({
        renderStatus: 'completed',
        renderProgress: 100,
        renderStepMessage: 'Your reel is ready!',
        renderedOutput: result,
      });
      setStageMode('output');

      addHistoryEntry({
        id: result.jobId || `reel-${Date.now()}`,
        title: activePreset.name,
        templateId: activePreset.id,
        themeId: activeTheme.id,
        prompt,
        headline,
        subtitle,
        arabicText,
        codeSnippet,
        ctaLabel,
        durationSec,
        resolution,
        format: exportFormat,
        musicMood,
        createdAt: new Date().toISOString(),
        previewUrl: result.previewUrl,
        downloadUrl: result.downloadUrl,
        filename: result.filename,
        fileSizeBytes: result.fileSizeBytes,
        codecLabel: result.codecLabel,
      });

      addToast({
        kind: 'success',
        title: 'Broadcast Reel Ready!',
        message: `${result.filename} encoded cleanly (${result.codecLabel}).`,
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      const msg =
        err instanceof Error ? err.message : 'Unexpected rendering error.';
      setRenderState({
        renderStatus: 'error',
        renderProgress: 0,
        renderStepMessage: msg,
      });
      addToast({
        kind: 'error',
        title: 'Render Failed',
        message: msg,
      });
    }
  }, [
    activePreset.id,
    activePreset.name,
    activeTheme.id,
    addHistoryEntry,
    addToast,
    arabicText,
    autoPaceVoice,
    codeSnippet,
    ctaLabel,
    durationSec,
    exportFormat,
    ffmpegAvailable,
    headline,
    musicMood,
    parsedScript.steps,
    prompt,
    renderOptions,
    renderStatus,
    resolution,
    setRenderState,
    setVoiceoverDataUrl,
    sfxEnabled,
    smartTrimToVoice,
    subtitle,
    voiceId,
    voiceLanguage,
    voiceSpeed,
    voiceoverDataUrl,
  ]);

  const activeCaption = useMemo(() => {
    if (!autoCaptionsEnabled || captions.length === 0) return null;
    return getActiveCaptionAtTime(captions, committedFrame / fps);
  }, [autoCaptionsEnabled, captions, committedFrame, fps]);

  const isRendering = renderStatus === 'rendering';

  return (
    <div className="flex min-h-[calc(100vh-58px)] flex-col bg-[#020617] text-slate-100 lg:flex-row">
      {/* LEFT PANEL (~32%): Unified Reel Configurator Sidebar */}
      <div className="w-full shrink-0 lg:h-[calc(100vh-58px)] lg:w-[34%] xl:w-[32%]">
        <ReelConfiguratorSidebar
          onGenerateReel={() => void handleGenerateReel()}
          onCancelRender={handleCancelRender}
          ffmpegAvailable={ffmpegAvailable}
        />
      </div>

      {/* RIGHT PANEL (~68%): Real-Time Preview Stage & Floating Glass Action Bar */}
      <main className="relative flex flex-1 flex-col items-center justify-between overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.12),_transparent_52%),radial-gradient(circle_at_bottom_right,_rgba(251,191,36,0.08),_transparent_45%)] px-4 pt-4 pb-24 sm:px-6 lg:h-[calc(100vh-58px)] lg:overflow-y-auto">
        {/* Stage Top Control Bar */}
        <div className="flex w-full max-w-2xl flex-wrap items-center justify-between gap-2">
          {/* Dual Mode + Output Toggle */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1 backdrop-blur-md">
            <button
              type="button"
              onClick={() => {
                setStageMode('live');
                setPreviewMode('canvas');
              }}
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                stageMode === 'live' && previewMode === 'canvas'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>60fps Canvas</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStageMode('live');
                setPreviewMode('gsap');
              }}
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                stageMode === 'live' && previewMode === 'gsap'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Live GSAP DOM</span>
            </button>

            {renderedOutput && (
              <button
                type="button"
                onClick={() => setStageMode('output')}
                className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  stageMode === 'output'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-amber-300 hover:bg-amber-400/15'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>Rendered {exportFormat.toUpperCase()}</span>
              </button>
            )}
          </div>

          {/* Right Status + Safe Grid */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSafeZoneVisible((v) => !v)}
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                safeZoneVisible
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>9:16 Safe Grid</span>
            </button>

            <span className="hidden rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1 font-code text-[11px] text-slate-300 sm:inline-block">
              {resolution === '4k' ? '2160×3840' : '1080×1920'} · {fps}fps
            </span>
          </div>
        </div>

        {/* Center 9:16 Focal Stage */}
        <div className="my-4 flex w-full flex-col items-center justify-center gap-3.5">
          {stageMode === 'output' && renderedOutput && !isRendering ? (
            <div className="w-full max-w-[360px]">
              <VideoPlayer
                videoUrl={renderedOutput.previewUrl}
                downloadUrl={renderedOutput.downloadUrl}
                filename={renderedOutput.filename}
                codecLabel={renderedOutput.codecLabel}
                fileSizeBytes={renderedOutput.fileSizeBytes}
              />
            </div>
          ) : (
            <div className="relative aspect-[9/16] w-[276px] overflow-hidden rounded-[26px] border border-slate-700/80 bg-slate-950 shadow-[0_24px_70px_-15px_rgba(16,185,129,0.22)] sm:w-[300px]">
              {previewMode === 'canvas' ? (
                <canvas
                  ref={canvasRef}
                  width={540}
                  height={960}
                  className="h-full w-full object-cover"
                />
              ) : (
                <BroadcastGSAPViewport
                  ref={gsapViewportRef}
                  engineId={activePreset.engineId}
                  data={gsapData}
                  theme={activeTheme}
                  cameraFX={DEFAULT_CAMERA_FX}
                  durationSec={durationSec}
                  safeZoneVisible={safeZoneVisible}
                  initialAutoPlay={isPlaying}
                  initialSeekSec={committedFrame / fps}
                />
              )}

              {/* Live Auto-Caption Preview Overlay in GSAP DOM mode */}
              {previewMode === 'gsap' && activeCaption && (
                <div className="pointer-events-none absolute inset-x-4 bottom-20 z-20 flex justify-center">
                  <div className="rounded-xl border border-emerald-400/50 bg-slate-950/85 px-3 py-1.5 text-center text-xs font-bold text-amber-300 shadow-lg backdrop-blur-md">
                    {activeCaption.text}
                  </div>
                </div>
              )}

              {/* Instagram 9:16 Safe Zone Guides */}
              {safeZoneVisible && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 border-x border-emerald-400/20"
                >
                  <div className="absolute inset-x-0 top-0 h-[12%] border-b border-dashed border-amber-400/35 bg-slate-950/15" />
                  <div className="absolute inset-x-0 bottom-0 h-[16%] border-t border-dashed border-amber-400/35 bg-slate-950/20" />
                </div>
              )}

              {/* Optimistic Skeleton Loader + Live Progress Overlay during Rendering */}
              {isRendering && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/82 p-5 text-center backdrop-blur-md">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 shadow-lg shadow-emerald-500/20">
                    <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
                  </div>
                  <p className="text-sm font-bold text-white">
                    Rendering Broadcast Reel...
                  </p>
                  <p className="mt-1 font-code text-xs font-semibold text-amber-300 tabular-nums">
                    {renderProgress}% Complete
                  </p>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 transition-all duration-300"
                      style={{ width: `${Math.max(4, renderProgress)}%` }}
                    />
                  </div>
                  <p className="mt-2.5 line-clamp-2 text-[11px] leading-relaxed text-slate-300">
                    {renderStepMessage}
                  </p>
                  <button
                    type="button"
                    onClick={handleCancelRender}
                    className="mt-4 inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-rose-400 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel Render</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* High-Performance Precision Frame Scrubber */}
          {stageMode === 'live' && (
            <FrameScrubberBar
              ref={scrubberRef}
              totalFrames={totalFrames}
              fps={fps}
              durationSec={durationSec}
              committedFrame={committedFrame}
              isPlaying={isPlaying}
              keyframes={keyframes}
              onImperativeScrub={handleImperativeScrub}
              onCommitFrame={handleCommitFrame}
              onTogglePlay={handleTogglePlay}
              onRestart={handleRestart}
            />
          )}
        </div>

        {/* Floating Glassmorphism Action Bar */}
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 shadow-2xl backdrop-blur-xl lg:left-[calc(33%+33%)]">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-slate-700"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 text-amber-300" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-emerald-400" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleGenerateReel()}
            disabled={isRendering}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-amber-400 px-4 py-1.5 text-xs font-extrabold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRendering ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" />
            )}
            <span>
              {isRendering
                ? `Rendering ${renderProgress}%`
                : 'One-Click Generate'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCloudReels}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-400/50 hover:text-white"
          >
            <Cloud className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Cloud Reels</span>
          </button>
        </div>
      </main>
    </div>
  );
}
