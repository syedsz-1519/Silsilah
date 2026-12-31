import {
  BookOpenCheck,
  CheckCircle2,
  Cloud,
  Eye,
  Film,
  GitBranch,
  Globe2,
  Layers,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getBackdropMotion, getStageOverlayMotion } from '../lib/motionPresets';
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
import { NarratorBiographyModal } from './NarratorBiographyModal';
import { ReelConfiguratorSidebar } from './ReelConfiguratorSidebar';
import { VideoPlayer } from './VideoPlayer';

interface SplitScreenStudioProps {
  ffmpegAvailable: boolean;
  onOpenCloudReels: () => void;
  onOpenAudit?: () => void;
  onOpenLineage?: () => void;
  onOpenPublishShare?: () => void;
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
  onOpenAudit,
  onOpenLineage,
  onOpenPublishShare,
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
    captionStyle,
    captionTypographyId,
    captionTimingOffsetSec,
    captionSourceMode,
    customCaptionText,
    chapters,
    citation,
    showCitationBadge,
    uthmaniLock,
    lineage,
    themeId,
    arabicFont,
    watermarkEnabled,
    watermarkText,
    watermarkPosition,
    voiceId,
    voiceLanguage,
    voiceSpeed,
    voicePitch,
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
    patchConfig,
    patchCitation,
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
  const [dossierOpen, setDossierOpen] = useState(false);
  const [dossierInitialQuery, setDossierInitialQuery] = useState('');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gsapViewportRef = useRef<BroadcastGSAPViewportHandle | null>(null);
  const scrubberRef = useRef<FrameScrubberHandle | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const loadedAvatarImgRef = useRef<HTMLImageElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  const liveFrameRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(true);
  const lastSyncCommitRef = useRef<number>(0);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    if (!moreMenuOpen) return undefined;
    const handlePointerDown = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreMenuOpen]);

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
      chapters,
      citation: {
        sourceType: citation.sourceType,
        reference: citation.reference,
        status: citation.status,
        gradingLabel: citation.gradingLabel,
      },
      showCitationBadge,
      uthmaniLock,
      lineageSlug: lineage.chainSlug,
    }),
    [
      activePreset.data,
      arabicFont,
      arabicText,
      badge,
      chapters,
      citation.gradingLabel,
      citation.reference,
      citation.sourceType,
      citation.status,
      codeSnippet,
      ctaLabel,
      headline,
      lineage.chainSlug,
      prompt,
      showCitationBadge,
      subtitle,
      uthmaniLock,
      watermarkText,
    ],
  );

  const captions = useMemo(
    () =>
      autoCaptionsEnabled
        ? generateAutoCaptions(prompt, headline, durationSec, {
            arabicText,
            sourceMode: captionSourceMode,
            customText: customCaptionText,
            voiceSpeed,
            uthmaniLock,
            timingOffsetSec: captionTimingOffsetSec,
          })
        : [],
    [
      arabicText,
      autoCaptionsEnabled,
      captionSourceMode,
      captionTimingOffsetSec,
      customCaptionText,
      durationSec,
      headline,
      prompt,
      uthmaniLock,
      voiceSpeed,
    ],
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
      codecProfile: exportFormat === 'mov' ? 'prores_422_hq' : 'h264',
      watermarkEnabled,
      watermarkText,
      watermarkPosition,
      captions,
      captionStyle,
      captionTypographyId,
      avatarImage: loadedAvatarImgRef.current,
    }),
    [
      activePreset,
      activeTheme,
      captionStyle,
      captionTypographyId,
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

  const chapterTimelineRanges = useMemo(() => {
    let cursor = 0;
    return chapters.map((ch) => {
      const startSec = cursor;
      cursor += Math.max(1, ch.durationSec);
      return { ...ch, startSec, endSec: cursor };
    });
  }, [chapters]);

  const keyframes = useMemo<ScrubberKeyframe[]>(() => {
    const scriptMarks = parsedScript.steps.map((step) => ({
      frameIndex: Math.min(totalFrames - 1, Math.round(step.startAt * fps)),
      timeSec: step.startAt,
      selector: step.rawSelector,
      label: `${step.rawSelector} (${step.duration.toFixed(2)}s)`,
    }));
    const chapterMarks = chapterTimelineRanges.slice(1).map((ch) => ({
      frameIndex: Math.min(totalFrames - 1, Math.round(ch.startSec * fps)),
      timeSec: ch.startSec,
      selector: ch.id,
      label: `${ch.title} (${ch.startSec}s)`,
    }));
    return [...scriptMarks, ...chapterMarks].sort(
      (a, b) => a.frameIndex - b.frameIndex,
    );
  }, [chapterTimelineRanges, fps, parsedScript.steps, totalFrames]);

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

  const drawLatestRef = useRef(drawFrameImperative);
  useEffect(() => {
    drawLatestRef.current = drawFrameImperative;
  }, [drawFrameImperative]);

  const attachCanvasRef = useCallback((node: HTMLCanvasElement | null) => {
    canvasRef.current = node;
    if (node) {
      drawLatestRef.current(liveFrameRef.current);
    }
  }, []);

  const prefersReducedMotion = Boolean(useReducedMotion());
  const stageBackdropMotion = getBackdropMotion(prefersReducedMotion);
  const stageOverlayMotion = getStageOverlayMotion(prefersReducedMotion);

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
        if (now - lastSyncCommitRef.current > 120) {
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
        setCommittedFrame(fr);
      }, 80);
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

  const handleSeekTime = useCallback(
    (sec: number) => {
      const targetFrame = Math.min(
        totalFrames - 1,
        Math.max(0, Math.round(sec * fps)),
      );
      handleImperativeScrub(targetFrame);
      handleCommitFrame(targetFrame);
    },
    [fps, handleCommitFrame, handleImperativeScrub, totalFrames],
  );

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
    if (exportFormat === 'mov' && !ffmpegAvailable) {
      addToast({
        kind: 'warning',
        title: 'Server FFmpeg Required',
        message: '4K 60fps ProRes 422 HQ (.mov) export requires server FFmpeg.',
      });
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setRenderState({
      renderStatus: 'rendering',
      renderProgress: 3,
      renderStepMessage:
        exportFormat === 'mov'
          ? 'Preparing 4K 60fps ProRes 422 HQ (.mov) render pipeline...'
          : 'Preparing 3-layer audio & 60fps render pipeline...',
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
              voicePitch,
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
        citationRef: citation.reference,
        originTemplateId: lineage.originTemplateId,
        lineageChain: lineage.attributionChain,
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
    <div className="flex min-h-full flex-col bg-[#FAF9F5] text-[#18181B] lg:h-full lg:flex-row dark:bg-[#141413] dark:text-[#F4F3EE]">
      {/* LEFT PANEL: Unified Reel Configurator Sidebar */}
      <div className="w-full shrink-0 lg:h-full lg:w-[37%] xl:w-[34%]">
        <ReelConfiguratorSidebar
          onGenerateReel={() => void handleGenerateReel()}
          onCancelRender={handleCancelRender}
          ffmpegAvailable={ffmpegAvailable}
          captions={captions}
          currentTimeSec={committedFrame / fps}
          onSeekTime={handleSeekTime}
          onOpenLineage={onOpenLineage}
          onOpenDossier={(query) => {
            setDossierInitialQuery(query || citation.reference || headline);
            setDossierOpen(true);
          }}
        />
      </div>

      {/* RIGHT PANEL: Real-Time Preview Stage & Centered Action Bar */}
      <main className="relative flex flex-1 flex-col items-center justify-between overflow-x-hidden bg-[radial-gradient(circle_at_top,_rgba(15,118,110,0.06),_transparent_56%)] px-4 pt-4 pb-6 sm:px-6 lg:h-full lg:overflow-y-auto dark:bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.10),_transparent_52%)]">
        {/* Stage Top Control Bar */}
        <div className="flex w-full max-w-2xl flex-wrap items-center justify-between gap-2">
          {/* Dual Mode + Output Toggle */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E5E3DC] bg-white p-1 shadow-2xs dark:border-[#2F2F2C] dark:bg-[#21211F]">
            <button
              type="button"
              onClick={() => {
                setStageMode('live');
                setPreviewMode('canvas');
              }}
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                stageMode === 'live' && previewMode === 'canvas'
                  ? 'bg-[#0F766E] text-white dark:bg-[#10B981] dark:text-[#042F2E]'
                  : 'text-[#52524E] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]'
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
                  ? 'bg-[#0F766E] text-white dark:bg-[#10B981] dark:text-[#042F2E]'
                  : 'text-[#52524E] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]'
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
                    : 'text-[#8A6A00] hover:bg-amber-400/15 dark:text-amber-300'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>Rendered {exportFormat.toUpperCase()}</span>
              </button>
            )}
          </div>

          {/* Right Status, FPS Switch & Safe Grid */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => patchConfig({ fps: fps === 60 ? 30 : 60 })}
              title="Toggle between 60fps broadcast and 30fps fast preview export"
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 font-code text-[11px] font-semibold tabular-nums transition whitespace-nowrap ${
                fps === 30
                  ? 'border-amber-500/40 bg-amber-500/10 text-[#8A6A00] dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-300'
                  : 'border-[#E5E3DC] bg-white text-[#52524E] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A]'
              }`}
            >
              <span>{fps}fps {fps === 30 ? 'Fast' : 'Broadcast'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSafeZoneVisible((v) => !v)}
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
                safeZoneVisible
                  ? 'border-[#0F766E]/40 bg-[#0F766E]/10 text-[#0F766E] dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border-[#E5E3DC] bg-white text-[#52524E] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>9:16 Safe Grid</span>
            </button>

            <span className="hidden font-code text-[11px] font-medium text-[#6B6A65] tabular-nums sm:inline-block dark:text-[#A1A09A]">
              {resolution === '4k' ? '2160×3840' : '1080×1920'} · {durationSec}s
            </span>
          </div>
        </div>

        {/* Center 9:16 Focal Stage */}
        <div className="my-4 flex w-full flex-col items-center justify-center gap-3.5">
          <AnimatePresence mode="wait" initial={false}>
            {stageMode === 'output' && renderedOutput && !isRendering ? (
              <motion.div
                key="stage-output"
                initial={stageOverlayMotion.initial}
                animate={stageOverlayMotion.animate}
                exit={stageOverlayMotion.exit}
                className="w-full max-w-[360px]"
              >
                <VideoPlayer
                  videoUrl={renderedOutput.previewUrl}
                  downloadUrl={renderedOutput.downloadUrl}
                  filename={renderedOutput.filename}
                  codecLabel={renderedOutput.codecLabel}
                  fileSizeBytes={renderedOutput.fileSizeBytes}
                />
              </motion.div>
            ) : (
              <motion.div
                key="stage-live"
                initial={stageOverlayMotion.initial}
                animate={stageOverlayMotion.animate}
                exit={stageOverlayMotion.exit}
                className="relative aspect-[9/16] w-[276px] overflow-hidden rounded-[26px] border border-[#E5E3DC] bg-[#09090B] shadow-xl sm:w-[300px] dark:border-[#2F2F2C]"
              >
                {previewMode === 'canvas' ? (
                  <canvas
                    ref={attachCanvasRef}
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

              {/* Live Multi-Chapter + Verified Citation Overlays in GSAP DOM mode */}
              {previewMode === 'gsap' && chapters.length > 1 && (
                <div className="pointer-events-none absolute inset-x-4 top-[11%] z-20 space-y-1">
                  <div className="flex gap-1">
                    {chapterTimelineRanges.map((ch) => {
                      const curSec = committedFrame / fps;
                      const active = curSec >= ch.startSec && curSec <= ch.endSec;
                      return (
                        <div
                          key={ch.id}
                          style={{ flexGrow: Math.max(1, ch.durationSec) }}
                          className={`h-1 rounded-full ${
                            active
                              ? 'bg-amber-400'
                              : curSec > ch.endSec
                                ? 'bg-emerald-400/80'
                                : 'bg-white/25'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {previewMode === 'gsap' &&
                showCitationBadge &&
                citation.sourceType !== 'none' &&
                citation.reference && (
                  <div className="pointer-events-none absolute inset-x-4 bottom-[20%] z-20 flex justify-center">
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-lg border bg-slate-950/80 px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md ${
                        citation.status === 'verified'
                          ? 'border-emerald-400/60 text-emerald-300'
                          : citation.status === 'warning'
                            ? 'border-amber-400/60 text-amber-200'
                            : 'border-white/25 text-slate-200'
                      }`}
                    >
                      {citation.status === 'verified' && (
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                      )}
                      <span className="truncate">{citation.reference}</span>
                    </div>
                  </div>
                )}

              {/* Live Word-Level Kinetic Karaoke Caption Overlay in GSAP DOM mode */}
              {previewMode === 'gsap' && activeCaption && (
                <div className="pointer-events-none absolute inset-x-4 bottom-20 z-20 flex justify-center">
                  <div
                    dir={activeCaption.isRtl ? 'rtl' : 'ltr'}
                    style={
                      activeCaption.isRtl
                        ? { fontFamily: `'${arabicFont}', 'Amiri Quran', 'Amiri', serif` }
                        : captionTypographyId === 'editorial-serif'
                          ? { fontFamily: `'Playfair Display', 'Georgia', serif` }
                          : captionTypographyId === 'studio-mono'
                            ? { fontFamily: `'JetBrains Mono', ui-monospace, monospace` }
                            : undefined
                    }
                    className={`flex max-w-[92%] flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-xl border bg-slate-950/86 px-3 py-1.5 text-center text-xs font-bold shadow-lg backdrop-blur-md ${
                      captionStyle === 'emerald-spot'
                        ? 'border-emerald-400/55'
                        : captionStyle === 'editorial-bar'
                          ? 'border-indigo-200/45'
                          : 'border-amber-400/55'
                    }`}
                  >
                    {activeCaption.words.map((word, wIdx) => {
                      const currentSec = committedFrame / fps;
                      const isActive =
                        currentSec >= word.startSec && currentSec < word.endSec;
                      const isSpoken = currentSec >= word.endSec;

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
                          key={`${activeCaption.id}-w-${wIdx}`}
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
              <AnimatePresence>
                {isRendering && (
                  <motion.div
                    key="stage-render-curtain"
                    initial={stageBackdropMotion.initial}
                    animate={stageBackdropMotion.animate}
                    exit={stageBackdropMotion.exit}
                    className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/82 p-5 text-center backdrop-blur-md"
                  >
                    <motion.div
                      initial={stageOverlayMotion.initial}
                      animate={stageOverlayMotion.animate}
                      exit={stageOverlayMotion.exit}
                      className="flex w-full flex-col items-center"
                    >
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
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Interactive Chapter Jump Strip */}
          {stageMode === 'live' && chapterTimelineRanges.length > 1 && (
            <div className="flex w-full max-w-[360px] flex-wrap items-center justify-center gap-1.5">
              {chapterTimelineRanges.map((ch) => {
                const curSec = committedFrame / fps;
                const active = curSec >= ch.startSec && curSec <= ch.endSec;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      const targetFrame = Math.min(
                        totalFrames - 1,
                        Math.round(ch.startSec * fps),
                      );
                      handleImperativeScrub(targetFrame);
                      handleCommitFrame(targetFrame);
                    }}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[10px] font-semibold tabular-nums transition whitespace-nowrap ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border-[#E5E3DC] bg-white text-[#6B6A65] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A]'
                    }`}
                  >
                    {ch.title.split('.')[0]} · {ch.startSec}s
                  </button>
                );
              })}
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

        {/* Streamlined Floating Stage Action Bar */}
        <div className="sticky bottom-3 z-40 flex items-center gap-2 rounded-2xl border border-[#E5E3DC] bg-white/92 px-2.5 py-2 shadow-lg backdrop-blur-xl dark:border-[#2F2F2C] dark:bg-[#21211F]/92">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-1.5 text-xs font-semibold text-[#18181B] transition hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 dark:border-[#343430] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:bg-[#2B2B28]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 text-[#8A6A00] dark:text-amber-300" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-[#0F766E] dark:text-emerald-400" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleGenerateReel()}
            disabled={isRendering}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0D655E] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
          >
            {isRendering ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" />
            )}
            <span>
              {isRendering
                ? `Rendering ${renderProgress}%`
                : 'Generate Reel'}
            </span>
          </button>

          {onOpenPublishShare && (
            <button
              type="button"
              onClick={onOpenPublishShare}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#0F766E]/40 bg-[#0F766E]/10 px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 whitespace-nowrap shrink-0 dark:border-[#34D399]/40 dark:bg-[#10B981]/15 dark:text-[#34D399]"
            >
              <Globe2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>
          )}

          {/* Consolidated Studio Tools Menu */}
          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((prev) => !prev)}
              aria-expanded={moreMenuOpen}
              aria-haspopup="menu"
              aria-label="More studio tools"
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-1.5 text-xs font-semibold text-[#18181B] transition hover:border-[#0F766E]/50 hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 dark:border-[#343430] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:bg-[#2B2B28]"
            >
              <MoreHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Tools</span>
            </button>

            <AnimatePresence>
              {moreMenuOpen && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.12 }}
                  className="absolute right-0 bottom-full mb-2 w-52 overflow-hidden rounded-xl border border-[#E5E3DC] bg-white p-1.5 shadow-xl dark:border-[#2F2F2C] dark:bg-[#21211F]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setDossierInitialQuery(citation.reference || headline);
                      setDossierOpen(true);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#18181B] transition hover:bg-[#F3F1EC] dark:text-[#F4F3EE] dark:hover:bg-[#2F2F2C]"
                  >
                    <BookOpenCheck className="h-3.5 w-3.5 text-[#3953BD] dark:text-[#B9C3FF]" />
                    <span>Scholar Dossier</span>
                  </button>

                  {onOpenLineage && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenLineage();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#18181B] transition hover:bg-[#F3F1EC] dark:text-[#F4F3EE] dark:hover:bg-[#2F2F2C]"
                    >
                      <GitBranch className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                      <span>Lineage Explorer</span>
                    </button>
                  )}

                  {onOpenAudit && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenAudit();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#18181B] transition hover:bg-[#F3F1EC] dark:text-[#F4F3EE] dark:hover:bg-[#2F2F2C]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                      <span>QA Audit Checklist</span>
                    </button>
                  )}

                  <div className="my-1 border-t border-[#E5E3DC] dark:border-[#2F2F2C]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onOpenCloudReels();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#18181B] transition hover:bg-[#F3F1EC] dark:text-[#F4F3EE] dark:hover:bg-[#2F2F2C]"
                  >
                    <Cloud className="h-3.5 w-3.5 text-[#0F766E] dark:text-emerald-400" />
                    <span>Cloud Reels &amp; Links</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      <NarratorBiographyModal
        isOpen={dossierOpen}
        onClose={() => setDossierOpen(false)}
        mode="studio"
        initialQuery={dossierInitialQuery || citation.reference || headline}
        chainContext={lineage.attributionChain}
        activeCitation={{
          sourceType: citation.sourceType,
          reference: citation.reference,
          arabicText: citation.arabicVerifiedText || arabicText,
          translationSnippet: citation.translationSnippet,
          gradingLabel: citation.gradingLabel,
          sourceUrl: citation.sourceUrl,
        }}
        onApplyCrossReference={(payload) => {
          patchCitation({
            sourceType: payload.sourceType,
            reference: payload.reference,
            status: 'verified',
            arabicVerifiedText: payload.arabicText,
            translationSnippet: payload.translationSnippet,
            gradingLabel: payload.gradingLabel,
            sourceUrl: payload.sourceUrl,
            checkedAt: new Date().toISOString(),
          });
          if (payload.arabicText) {
            patchConfig({ arabicText: payload.arabicText });
          }
          addToast({
            kind: 'success',
            title: 'Cross-Reference Applied',
            message: `Loaded ${payload.reference} into the active reel.`,
          });
        }}
      />
    </div>
  );
}
