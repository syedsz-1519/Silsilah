import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  BroadcastGSAPViewport,
  type BroadcastGSAPViewportHandle,
} from './BroadcastGSAPViewport';
import {
  FrameScrubberBar,
  type FrameScrubberHandle,
  type ScrubberKeyframe,
} from './FrameScrubberBar';
import { VideoPlayer } from './VideoPlayer';
import {
  GSAP_PRESET_TEMPLATES,
  type GSAPPresetTemplate,
} from '../data/gsapTemplates';
import {
  WAVEFORM_COLOR_SWATCHES,
  extractAudioEnvelopeFromUrl,
  type AudioEnvelopeData,
  type WaveformStyleId,
} from '../engine/audioWaveform';
import {
  generateAutoCaptions,
  serializeCaptionsToSrt,
  type KaraokeStyleId,
  type KaraokeTypographyId,
} from '../engine/autoCaptions';
import { useReelStore } from '../store/useReelStore';
import {
  NINE_STEP_PIPELINE_LABELS,
  renderBroadcastFrame,
  runBroadcastNineStepRender,
  type BroadcastRenderResult,
  type PipelineStepState,
} from '../engine/broadcastRenderer';
import {
  buildDefaultGSAPScript,
  DEFAULT_VIDEO_STYLESHEET_CSS,
  parseGSAPScript,
  type VideoStylesheetConfig,
} from '../engine/gsapScriptParser';
import { analyzePromptForReel } from '../engine/promptSentiment';
import type { GSAPTemplateData, SentimentMode } from '../gsap/TemplateContext';
import type {
  AudioTrackConfig,
  CameraFX,
  ThemePalette,
} from '../types/animator';

interface BroadcastStudioWorkspaceProps {
  preset: GSAPPresetTemplate;
  data: GSAPTemplateData;
  theme: ThemePalette;
  cameraFX: CameraFX;
  durationSec: number;
  fps: 30 | 60;
  crf: number;
  ffmpegAvailable: boolean;
  audioTrack: AudioTrackConfig | null;
  watermarkEnabled: boolean;
  watermarkText: string;
  showIPhoneBezel: boolean;
  showSafeZone: boolean;
  triggerRenderSignal: number;
  mobilePane: 'stage' | 'layers' | 'inspector' | 'timeline';
  onSelectPreset: (preset: GSAPPresetTemplate) => void;
  onChangeData: (patch: Partial<GSAPTemplateData>) => void;
  onChangeDuration: (sec: number) => void;
  onChangeCrf: (crf: number) => void;
  onToggleIPhoneBezel: () => void;
  onToggleSafeZone: () => void;
  onOpenFullTemplateModal: () => void;
  onOpenAIDirector: () => void;
}

const CATALOG_FILTERS = [
  { id: 'all', label: `All (${GSAP_PRESET_TEMPLATES.length})` },
  { id: 'Deen+Tech Fusion', label: 'Fusion (5)' },
  { id: 'Islamic Geometric', label: 'Islamic Geo' },
  { id: 'Tech Code', label: 'Tech' },
  { id: 'Quote Typography', label: 'Calligraphy' },
  { id: 'App Showcase', label: 'Showcase' },
  { id: 'Particle Flow', label: 'Particles' },
] as const;

export function BroadcastStudioWorkspace({
  preset,
  data,
  theme,
  cameraFX,
  durationSec,
  fps,
  crf,
  ffmpegAvailable,
  audioTrack,
  watermarkEnabled,
  watermarkText,
  showIPhoneBezel,
  showSafeZone,
  triggerRenderSignal,
  mobilePane,
  onSelectPreset,
  onChangeData,
  onChangeDuration,
  onChangeCrf,
  onToggleIPhoneBezel,
  onToggleSafeZone,
  onOpenFullTemplateModal,
  onOpenAIDirector,
}: BroadcastStudioWorkspaceProps) {
  const [leftTab, setLeftTab] = useState<'gsap' | 'catalog'>('gsap');
  const [catalogFilter, setCatalogFilter] = useState<string>('all');
  const [gsapSource, setGsapSource] = useState<string>(() =>
    buildDefaultGSAPScript(preset),
  );
  const [stylesheet, setStylesheet] = useState<VideoStylesheetConfig>({
    subpixelAntialias: true,
    filmGrain2Pct: true,
    gpuTranslate3d: true,
    bt709Dither: true,
  });

  const totalFrames = Math.max(1, Math.round(durationSec * fps));
  const [previewMode, setPreviewMode] = useState<'canvas' | 'gsap'>('canvas');
  const [committedFrame, setCommittedFrame] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [gsapMountSeekSec, setGsapMountSeekSec] = useState<number>(0);
  const waveformConfig = useReelStore((s) => s.waveformConfig);
  const setWaveformConfig = useReelStore((s) => s.setWaveformConfig);
  const voiceoverDataUrl = useReelStore((s) => s.voiceoverDataUrl);
  const broadcastCaptionsEnabled = useReelStore(
    (s) => s.broadcastCaptionsEnabled,
  );
  const captionStyle = useReelStore((s) => s.captionStyle);
  const captionTypographyId = useReelStore((s) => s.captionTypographyId);
  const captionTimingOffsetSec = useReelStore((s) => s.captionTimingOffsetSec);
  const broadcastCaptionLines = useReelStore((s) => s.broadcastCaptionLines);
  const patchConfig = useReelStore((s) => s.patchConfig);
  const addToast = useReelStore((s) => s.addToast);
  const [localAudioTrack, setLocalAudioTrack] = useState<AudioTrackConfig | null>(
    null,
  );
  const [audioEnvelope, setAudioEnvelope] = useState<AudioEnvelopeData | null>(
    null,
  );
  const localAudioInputRef = useRef<HTMLInputElement | null>(null);
  const localAudioUrlRef = useRef<string | null>(null);

  // Pipeline state
  const [pipelineSteps, setPipelineSteps] = useState<PipelineStepState[]>(() =>
    NINE_STEP_PIPELINE_LABELS.map((label, idx) => ({
      step: idx + 1,
      label,
      status: 'pending',
    })),
  );
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [renderPct, setRenderPct] = useState<number>(0);
  const [renderStatusText, setRenderStatusText] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [renderResult, setRenderResult] = useState<BroadcastRenderResult | null>(
    null,
  );

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrubberRef = useRef<FrameScrubberHandle | null>(null);
  const gsapViewportRef = useRef<BroadcastGSAPViewportHandle | null>(null);
  const fpsTelemetryRef = useRef<HTMLSpanElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const frameRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(true);
  const previewModeRef = useRef<'canvas' | 'gsap'>('canvas');
  const prevPresetIdRef = useRef<string>(preset.id);

  isPlayingRef.current = isPlaying;
  previewModeRef.current = previewMode;

  // Reset script cleanly when user chooses a new preset
  useEffect(() => {
    if (prevPresetIdRef.current !== preset.id) {
      prevPresetIdRef.current = preset.id;
      setGsapSource(buildDefaultGSAPScript(preset));
      frameRef.current = 0;
      setCommittedFrame(0);
      setGsapMountSeekSec(0);
      scrubberRef.current?.syncFrame(0);
      setIsPlaying(true);
    }
  }, [preset]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (localAudioUrlRef.current) {
        URL.revokeObjectURL(localAudioUrlRef.current);
        localAudioUrlRef.current = null;
      }
    };
  }, []);

  const resolvedAudioUrl =
    localAudioTrack?.objectUrl ||
    audioTrack?.objectUrl ||
    voiceoverDataUrl ||
    null;

  const resolvedAudioLabel = localAudioTrack?.name
    ? localAudioTrack.name
    : audioTrack?.objectUrl && audioTrack.name
      ? audioTrack.name
      : voiceoverDataUrl
        ? 'AI Voiceover'
        : 'Reactive ambient fallback';

  useEffect(() => {
    if (!resolvedAudioUrl) {
      setAudioEnvelope(null);
      return undefined;
    }
    const controller = new AbortController();
    void extractAudioEnvelopeFromUrl(resolvedAudioUrl, controller.signal).then(
      (env) => {
        if (!controller.signal.aborted) {
          setAudioEnvelope(env);
        }
      },
    );
    return () => controller.abort();
  }, [resolvedAudioUrl]);

  const handleLocalAudioUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (localAudioUrlRef.current) {
      URL.revokeObjectURL(localAudioUrlRef.current);
      localAudioUrlRef.current = null;
    }
    const objectUrl = URL.createObjectURL(file);
    localAudioUrlRef.current = objectUrl;
    setLocalAudioTrack({
      id: `broadcast-audio-${Date.now()}`,
      name: file.name,
      kind: 'uploaded',
      objectUrl,
      volume: 1,
      startOffsetSec: 0,
      durationSec,
    });
    addToast({
      kind: 'success',
      title: 'Waveform Audio Loaded',
      message: `Decoding ${file.name} into real-time 3-band spectral envelope.`,
    });
  };

  const handleClearLocalAudio = () => {
    if (localAudioUrlRef.current) {
      URL.revokeObjectURL(localAudioUrlRef.current);
      localAudioUrlRef.current = null;
    }
    setLocalAudioTrack(null);
  };

  const parsedScript = useMemo(() => parseGSAPScript(gsapSource), [gsapSource]);

  const broadcastCaptions = useMemo(() => {
    if (!broadcastCaptionsEnabled) return [];
    const customLines = broadcastCaptionLines.trim();
    const uthmaniLock = data.uthmaniLock !== false;
    if (customLines) {
      return generateAutoCaptions(customLines, data.headline, durationSec, {
        sourceMode: 'custom',
        customText: customLines,
        arabicText: data.arabicText,
        uthmaniLock,
        timingOffsetSec: captionTimingOffsetSec,
      });
    }
    const scriptNarration = [data.promptText, data.headline, data.subtitle]
      .map((part) => (part || '').trim())
      .filter(Boolean)
      .join(' · ');
    return generateAutoCaptions(scriptNarration, data.headline, durationSec, {
      sourceMode: data.arabicText?.trim() ? 'bilingual' : 'script',
      arabicText: data.arabicText,
      uthmaniLock,
      timingOffsetSec: captionTimingOffsetSec,
    });
  }, [
    broadcastCaptionLines,
    broadcastCaptionsEnabled,
    captionTimingOffsetSec,
    data.arabicText,
    data.headline,
    data.promptText,
    data.subtitle,
    data.uthmaniLock,
    durationSec,
  ]);

  const handleFillCaptionsFromScript = () => {
    const lines = [
      data.arabicText?.trim(),
      (data.promptText || data.headline || '').trim(),
      data.subtitle?.trim(),
    ].filter((line): line is string => Boolean(line));
    patchConfig({
      broadcastCaptionsEnabled: true,
      broadcastCaptionLines: lines.join('\n'),
    });
  };

  const handleDownloadBroadcastSrt = () => {
    const cuesToExport =
      broadcastCaptions.length > 0
        ? broadcastCaptions
        : generateAutoCaptions(
            [data.promptText, data.headline, data.subtitle]
              .filter(Boolean)
              .join(' · '),
            data.headline,
            durationSec,
            {
              sourceMode: data.arabicText?.trim() ? 'bilingual' : 'script',
              arabicText: data.arabicText,
              uthmaniLock: data.uthmaniLock !== false,
              timingOffsetSec: captionTimingOffsetSec,
            },
          );
    if (cuesToExport.length === 0) return;
    const srtContent = serializeCaptionsToSrt(cuesToExport);
    const blob = new Blob([srtContent], { type: 'application/x-subrip;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug =
      (preset.name || 'broadcast-reel')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'broadcast-reel';
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-captions.srt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    addToast({
      kind: 'success',
      title: 'SRT Subtitles Exported',
      message: `Downloaded ${cuesToExport.length} timed karaoke cues.`,
    });
  };

  const scrubberKeyframes = useMemo<ScrubberKeyframe[]>(() => {
    const maxF = Math.max(1, totalFrames - 1);
    return parsedScript.steps.map((s) => {
      const f = Math.max(0, Math.min(maxF, Math.round(s.startAt * fps)));
      return {
        frameIndex: f,
        timeSec: s.startAt,
        selector: s.rawSelector,
        label: `${s.method}(${s.rawSelector})`,
      };
    });
  }, [fps, parsedScript.steps, totalFrames]);

  const filteredTemplates = useMemo(() => {
    if (catalogFilter === 'all') return GSAP_PRESET_TEMPLATES;
    return GSAP_PRESET_TEMPLATES.filter((t) => t.category === catalogFilter);
  }, [catalogFilter]);

  const drawCanvasAtFrame = useCallback(
    (frameIdx: number) => {
      const canvas = stageCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const targetW = 540;
      const targetH = 960;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const timeSec = frameIdx / fps;
      renderBroadcastFrame(
        ctx,
        {
          preset,
          data,
          theme,
          cameraFX,
          parsedScript,
          stylesheet,
          durationSec,
          fps,
          crf,
          watermarkEnabled,
          watermarkText,
          waveform: waveformConfig,
          audioEnvelope,
          captions: broadcastCaptions,
          captionStyle,
          captionTypographyId,
        },
        timeSec,
        targetW,
        targetH,
      );
    },
    [
      audioEnvelope,
      broadcastCaptions,
      cameraFX,
      captionStyle,
      captionTypographyId,
      crf,
      data,
      durationSec,
      fps,
      parsedScript,
      preset,
      stylesheet,
      theme,
      watermarkEnabled,
      watermarkText,
      waveformConfig,
    ],
  );

  // Redraw canvas whenever studio content/props or previewMode returns to canvas
  useEffect(() => {
    if (previewMode === 'canvas') {
      drawCanvasAtFrame(frameRef.current);
      scrubberRef.current?.syncFrame(frameRef.current);
    }
  }, [drawCanvasAtFrame, previewMode]);

  // Zero-rerender rAF playback loop for both 60fps Canvas and Live GSAP DOM
  useEffect(() => {
    if (!isPlaying) return undefined;
    let rafId = 0;
    let lastNow = performance.now();
    let accumulator = 0;
    let lastTelemetryAt = lastNow;
    let droppedCount = 0;
    const stepMs = 1000 / fps;

    const loop = (now: number) => {
      const dt = Math.min(100, now - lastNow);
      lastNow = now;

      if (dt > stepMs * 1.9) {
        droppedCount += 1;
      }
      if (now - lastTelemetryAt >= 400 && fpsTelemetryRef.current && dt > 1) {
        lastTelemetryAt = now;
        const instantFps = Math.min(fps, Math.max(24, Math.round(1000 / dt)));
        fpsTelemetryRef.current.textContent = `${instantFps}fps (${droppedCount} dropped)`;
      }

      if (previewModeRef.current === 'canvas') {
        accumulator += dt;
        if (accumulator >= stepMs) {
          const steps = Math.floor(accumulator / stepMs);
          accumulator -= steps * stepMs;
          const nextFrame = (frameRef.current + steps) % totalFrames;
          frameRef.current = nextFrame;
          drawCanvasAtFrame(nextFrame);
          scrubberRef.current?.syncFrame(nextFrame);
        }
      } else {
        const vp = gsapViewportRef.current;
        if (vp) {
          const t = vp.getTime();
          if (t >= durationSec - 0.025 && !vp.isPlaying()) {
            vp.restart();
            frameRef.current = 0;
            scrubberRef.current?.syncFrame(0);
          } else {
            const f = Math.max(
              0,
              Math.min(totalFrames - 1, Math.round(t * fps)),
            );
            frameRef.current = f;
            scrubberRef.current?.syncFrame(f);
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [drawCanvasAtFrame, durationSec, fps, isPlaying, totalFrames]);

  const handleImperativeScrub = useCallback(
    (frameIdx: number) => {
      const clamped = Math.max(0, Math.min(totalFrames - 1, frameIdx));
      if (isPlayingRef.current) {
        isPlayingRef.current = false;
        setIsPlaying(false);
        gsapViewportRef.current?.pause();
      }
      frameRef.current = clamped;
      if (previewModeRef.current === 'canvas') {
        drawCanvasAtFrame(clamped);
      } else {
        gsapViewportRef.current?.seekTime(clamped / fps);
      }
    },
    [drawCanvasAtFrame, fps, totalFrames],
  );

  const handleCommitFrame = useCallback(
    (frameIdx: number) => {
      const clamped = Math.max(0, Math.min(totalFrames - 1, frameIdx));
      if (isPlayingRef.current) {
        isPlayingRef.current = false;
        setIsPlaying(false);
        gsapViewportRef.current?.pause();
      }
      frameRef.current = clamped;
      setCommittedFrame(clamped);
      if (previewModeRef.current === 'canvas') {
        drawCanvasAtFrame(clamped);
      } else {
        gsapViewportRef.current?.seekTime(clamped / fps);
      }
    },
    [drawCanvasAtFrame, fps, totalFrames],
  );

  const handleTogglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      gsapViewportRef.current?.pause();
      setCommittedFrame(frameRef.current);
    } else {
      isPlayingRef.current = true;
      setIsPlaying(true);
      if (previewModeRef.current === 'gsap') {
        gsapViewportRef.current?.seekTime(frameRef.current / fps);
        gsapViewportRef.current?.play();
      }
    }
  }, [fps]);

  const handleRestart = useCallback(() => {
    frameRef.current = 0;
    setCommittedFrame(0);
    scrubberRef.current?.syncFrame(0);
    isPlayingRef.current = true;
    setIsPlaying(true);
    if (previewModeRef.current === 'canvas') {
      drawCanvasAtFrame(0);
    } else {
      gsapViewportRef.current?.restart();
    }
  }, [drawCanvasAtFrame]);

  const handleSwitchPreviewMode = useCallback(
    (nextMode: 'canvas' | 'gsap') => {
      if (nextMode === previewModeRef.current) return;
      if (previewModeRef.current === 'gsap') {
        const t = gsapViewportRef.current?.getTime() ?? frameRef.current / fps;
        const syncedFrame = Math.max(
          0,
          Math.min(totalFrames - 1, Math.round(t * fps)),
        );
        frameRef.current = syncedFrame;
        setCommittedFrame(syncedFrame);
      } else {
        setGsapMountSeekSec(frameRef.current / fps);
        setCommittedFrame(frameRef.current);
      }
      setPreviewMode(nextMode);
    },
    [fps, totalFrames],
  );

  // Studio-wide keyboard frame stepping & play/pause when not typing in inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.getAttribute('role') === 'slider')
      ) {
        return;
      }
      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = Math.max(0, frameRef.current - step);
        scrubberRef.current?.syncFrame(next);
        handleCommitFrame(next);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = Math.min(totalFrames - 1, frameRef.current + step);
        scrubberRef.current?.syncFrame(next);
        handleCommitFrame(next);
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCommitFrame, handleTogglePlay, totalFrames]);

  const startNineStepPipeline = async () => {
    if (isRendering) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRendering(true);
    setRenderError(null);
    setRenderResult(null);
    setRenderPct(1);
    setRenderStatusText('Initializing 9-step broadcast render...');

    try {
      const res = await runBroadcastNineStepRender(
        {
          preset,
          data,
          theme,
          cameraFX,
          parsedScript,
          stylesheet,
          durationSec,
          fps,
          crf,
          watermarkEnabled,
          watermarkText,
          waveform: waveformConfig,
          audioEnvelope,
          captions: broadcastCaptions,
          captionStyle,
          captionTypographyId,
          ...( !localAudioTrack && !audioTrack && voiceoverDataUrl
            ? {
                audioMix: {
                  base64Voice: voiceoverDataUrl,
                  voiceExt: voiceoverDataUrl.includes('wav') ? 'wav' : 'mp3',
                },
              }
            : {}),
        },
        localAudioTrack ?? audioTrack,
        ffmpegAvailable,
        controller.signal,
        {
          onStepUpdate: setPipelineSteps,
          onProgress: (pct, _f, _tf, msg) => {
            setRenderPct(pct);
            setRenderStatusText(msg);
          },
        },
      );
      setRenderResult(res);
    } catch (err) {
      if (!controller.signal.aborted) {
        setRenderError(
          err instanceof Error ? err.message : 'Broadcast render failed.',
        );
      }
    } finally {
      setIsRendering(false);
    }
  };

  // Trigger from Header primary CTA button
  const lastSignalRef = useRef<number>(triggerRenderSignal);
  useEffect(() => {
    if (triggerRenderSignal !== lastSignalRef.current) {
      lastSignalRef.current = triggerRenderSignal;
      void startNineStepPipeline();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerRenderSignal]);

  const estSeconds = Math.max(12, Math.round(durationSec * 3.6));
  const estMins = Math.floor(estSeconds / 60);
  const estRem = estSeconds % 60;
  const estEtaLabel =
    renderResult !== null
      ? `Done · ${(renderResult.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB MP4`
      : `Est. ${estMins}m ${String(estRem).padStart(2, '0')}s`;

  return (
    <div className="grid flex-1 grid-cols-1 lg:grid-cols-[310px_1fr_340px] min-h-0">
      {/* LEFT DOCK: GSAP CODE EDITOR & 24 TEMPLATES */}
      <aside
        className={`border-b border-[#C5C5D5] bg-[#F4F2FC] p-3.5 lg:border-b-0 lg:border-r dark:border-[#444653] dark:bg-[#1A1B22] flex-col gap-3 overflow-y-auto ${
          mobilePane === 'layers' ? 'flex' : 'hidden lg:flex'
        }`}
      >
        <div
          role="tablist"
          aria-label="Source and Templates"
          className="grid grid-cols-2 gap-1 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-1 dark:border-[#444653] dark:bg-[#121319]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={leftTab === 'gsap'}
            onClick={() => setLeftTab('gsap')}
            className={`min-h-[34px] cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
              leftTab === 'gsap'
                ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
            }`}
          >
            GSAP Source
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={leftTab === 'catalog'}
            onClick={() => setLeftTab('catalog')}
            className={`min-h-[34px] cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
              leftTab === 'catalog'
                ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
            }`}
          >
            {GSAP_PRESET_TEMPLATES.length} Templates
          </button>
        </div>

        {leftTab === 'gsap' ? (
          <div className="flex flex-1 flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                GSAP Timeline (60fps)
              </span>
              <span
                className={`font-code text-[11px] font-medium ${
                  parsedScript.valid
                    ? 'text-[#006D37] dark:text-[#61DE8A]'
                    : 'text-[#BA1A1A] dark:text-[#FFB4AB]'
                }`}
              >
                {parsedScript.valid ? 'Valid HTML/CSS' : 'Syntax Error'}
              </span>
            </div>

            <textarea
              rows={10}
              value={gsapSource}
              onChange={(e) => setGsapSource(e.target.value)}
              spellCheck={false}
              aria-label="GSAP animation source code"
              className="font-code w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-3 text-[11px] leading-relaxed text-[#1A1B22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB] dark:focus-visible:ring-[#B9C3FF]"
            />

            {!parsedScript.valid && parsedScript.errors[0] && (
              <div className="rounded-lg border border-[#BA1A1A]/40 bg-[#BA1A1A]/10 px-3 py-2 text-[11px] text-[#BA1A1A] dark:border-[#FFB4AB]/40 dark:bg-[#FFB4AB]/10 dark:text-[#FFB4AB]">
                {parsedScript.errors[0]}
              </div>
            )}

            {/* Quick Live Stage Copy Controls */}
            <div className="space-y-2 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] p-3 dark:border-[#444653] dark:bg-[#1E1F26]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                  Stage Content
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenAIDirector}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#006D37] hover:underline dark:text-[#61DE8A]"
                  >
                    <Wand2 className="h-3 w-3" />
                    <span>AI Director</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGsapSource(buildDefaultGSAPScript(preset))}
                    className="cursor-pointer text-[11px] font-semibold text-[#3953BD] hover:underline dark:text-[#B9C3FF]"
                  >
                    Reset Script
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={data.headline}
                onChange={(e) => onChangeData({ headline: e.target.value })}
                aria-label="Reel headline"
                placeholder="Headline"
                className="min-h-[34px] w-full rounded border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
              />
              <input
                type="text"
                dir="rtl"
                value={data.arabicText}
                onChange={(e) => onChangeData({ arabicText: e.target.value })}
                aria-label="Arabic calligraphy text"
                placeholder="Arabic Calligraphy"
                className="font-arabic min-h-[36px] w-full rounded border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-sm text-[#735C00] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E5C457]"
              />

              {(preset.engineId === 'digital-scholar' ||
                preset.engineId === 'tech-code') && (
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#444653] dark:text-[#C5C5D5]">
                    Live Code Snippet
                  </label>
                  <textarea
                    rows={3}
                    value={data.codeSnippet}
                    onChange={(e) =>
                      onChangeData({ codeSnippet: e.target.value })
                    }
                    spellCheck={false}
                    className="font-code w-full rounded border border-[#C5C5D5] bg-[#FBF8FF] p-2 text-[11px] text-[#006D37] dark:border-[#444653] dark:bg-[#121319] dark:text-[#61DE8A]"
                  />
                </div>
              )}

              {preset.engineId === 'halal-tech-stack' && (
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#444653] dark:text-[#C5C5D5]">
                    Isometric Stack Blocks (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={(data.stackItems ?? []).join(', ')}
                    onChange={(e) =>
                      onChangeData({
                        stackItems: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Python · AI, React · UI, TypeScript"
                    className="min-h-[34px] w-full rounded border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                  />
                </div>
              )}

              {preset.engineId === 'prompt-to-reel' && (
                <div className="space-y-1.5 border-t border-[#C5C5D5]/60 pt-2 dark:border-[#444653]/60">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#444653] dark:text-[#C5C5D5]">
                      Prompt-to-Reel Kinetic Input
                    </span>
                    <span className="font-code font-semibold text-[#006D37] dark:text-[#61DE8A]">
                      {
                        analyzePromptForReel(
                          data.promptText || data.headline,
                          data.sentimentOverride,
                        ).label
                      }
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={data.promptText ?? ''}
                    onChange={(e) =>
                      onChangeData({ promptText: e.target.value })
                    }
                    placeholder="Type spiritual, tech, or balanced reel text..."
                    className="w-full rounded border border-[#C5C5D5] bg-[#FBF8FF] p-2 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                  />
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'positive', label: 'Green' },
                        { id: 'tech', label: 'Blue' },
                        { id: 'balanced', label: 'Gold' },
                      ] as { id: SentimentMode; label: string }[]
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          onChangeData({ sentimentOverride: s.id })
                        }
                        className={`min-h-[26px] cursor-pointer rounded px-1.5 text-[10px] font-semibold transition ${
                          (data.sentimentOverride ?? 'auto') === s.id
                            ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                            : 'bg-[#FBF8FF] text-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                <span className="text-[#444653] dark:text-[#C5C5D5]">
                  Duration
                </span>
                <div className="flex items-center gap-1">
                  {[5, 15, 30, 60].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        onChangeDuration(sec);
                        frameRef.current = 0;
                        setCommittedFrame(0);
                        setGsapMountSeekSec(0);
                        scrubberRef.current?.syncFrame(0);
                      }}
                      className={`min-h-[26px] cursor-pointer rounded px-2 font-code text-[11px] font-medium transition ${
                        durationSec === sec
                          ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                          : 'bg-[#FBF8FF] text-[#444653] hover:text-[#1A1B22] dark:bg-[#121319] dark:text-[#C5C5D5]'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Injected Video Stylesheet */}
            <div className="space-y-2 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] p-3 dark:border-[#444653] dark:bg-[#1E1F26]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                  Injected Video Stylesheet
                </span>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                  <input
                    type="checkbox"
                    checked={stylesheet.filmGrain2Pct}
                    onChange={(e) =>
                      setStylesheet((prev) => ({
                        ...prev,
                        filmGrain2Pct: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#006D37] dark:accent-[#61DE8A]"
                  />
                  <span>2% Grain</span>
                </label>
              </div>
              <pre className="font-code overflow-x-auto rounded border border-[#C5C5D5] bg-[#FBF8FF] p-2.5 text-[11px] leading-relaxed text-[#006D37] dark:border-[#444653] dark:bg-[#121319] dark:text-[#61DE8A]">
                {DEFAULT_VIDEO_STYLESHEET_CSS}
              </pre>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-3">
            {/* Interactive Filter Tabs */}
            <div className="flex flex-wrap gap-1.5">
              {CATALOG_FILTERS.map((f) => {
                const active = catalogFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCatalogFilter(f.id)}
                    className={`min-h-[30px] cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                      active
                        ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                        : 'border border-[#C5C5D5] bg-[#EEEDF6] text-[#444653] hover:text-[#1A1B22] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            {/* 24 Templates List */}
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-0.5 max-h-[560px]">
              {filteredTemplates.map((item, idx) => {
                const active = item.id === preset.id;
                const numStr = String(idx + 1).padStart(2, '0');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPreset(item)}
                    className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition ${
                      active
                        ? 'border-[#3953BD] bg-[#E9E7F1] dark:border-[#B9C3FF] dark:bg-[#292931]'
                        : 'border-[#C5C5D5] bg-[#EEEDF6] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:bg-[#292931]'
                    }`}
                  >
                    <span className="truncate text-xs font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                      {numStr}. {item.name}
                    </span>
                    <span className="font-code shrink-0 text-[11px] tabular-nums text-[#006D37] dark:text-[#61DE8A]">
                      60fps · {item.durationSec}s
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenFullTemplateModal}
              className="min-h-[36px] w-full cursor-pointer rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] text-xs font-semibold text-[#3953BD] transition hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#121319] dark:text-[#B9C3FF] dark:hover:bg-[#292931]"
            >
              Open Full {GSAP_PRESET_TEMPLATES.length + 4}-Template Gallery
            </button>
          </div>
        )}
      </aside>

      {/* CENTER STAGE: 1080x1920 @ 2x SUPERSAMPLED PREVIEW */}
      <section
        className={`bg-[#FBF8FF] p-4 dark:bg-[#121319] flex-col items-center justify-between gap-3 ${
          mobilePane === 'stage' ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {/* Top Stage Metadata, Dual-Mode Toggle & Guide Controls */}
        <div className="flex w-full max-w-lg flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#444653] dark:text-[#C5C5D5]">
            <div
              role="group"
              aria-label="Stage preview engine mode"
              className="flex items-center gap-0.5 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] p-0.5 dark:border-[#444653] dark:bg-[#1E1F26]"
            >
              <button
                type="button"
                onClick={() => handleSwitchPreviewMode('canvas')}
                className={`min-h-[28px] cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                  previewMode === 'canvas'
                    ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                    : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                }`}
              >
                60fps Canvas
              </button>
              <button
                type="button"
                onClick={() => handleSwitchPreviewMode('gsap')}
                className={`min-h-[28px] cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                  previewMode === 'gsap'
                    ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                    : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                }`}
              >
                Live GSAP DOM
              </button>
            </div>
            <span
              ref={fpsTelemetryRef}
              className="font-code font-medium text-[#006D37] dark:text-[#61DE8A] tabular-nums"
            >
              {fps}fps (0 dropped)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSafeZone}
              className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
                showSafeZone
                  ? 'border-[#3953BD] bg-[#3953BD]/15 text-[#3953BD] dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]'
                  : 'border-[#C5C5D5] bg-[#EEEDF6] text-[#444653] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Safe Zone</span>
            </button>

            <button
              type="button"
              onClick={onToggleIPhoneBezel}
              className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
                showIPhoneBezel
                  ? 'border-[#3953BD] bg-[#3953BD]/15 text-[#3953BD] dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]'
                  : 'border-[#C5C5D5] bg-[#EEEDF6] text-[#444653] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>iPhone 14 Pro</span>
            </button>
          </div>
        </div>

        {/* 9:16 RENDER PREVIEW (Dual-Mode: Broadcast Canvas or Live GSAP DOM + iPhone Bezel & 80% Safe Zone) */}
        <div
          className={`relative flex items-center justify-center transition-all ${
            showIPhoneBezel
              ? 'rounded-[38px] border-[6px] border-[#292931] bg-[#0d0e13] p-2 shadow-2xl'
              : ''
          }`}
        >
          {showIPhoneBezel && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-4 left-1/2 z-20 h-4 w-20 -translate-x-1/2 rounded-full bg-black"
            />
          )}

          <div
            className={`relative w-[278px] h-[494px] sm:w-[292px] sm:h-[519px] overflow-hidden border border-[#C5C5D5] shadow-2xl dark:border-[#444653] ${
              showIPhoneBezel ? 'rounded-[30px]' : 'rounded-xl'
            }`}
          >
            {previewMode === 'canvas' ? (
              <canvas
                ref={stageCanvasRef}
                aria-label="1080x1920 9:16 Broadcast Render Stage"
                className="block h-full w-full"
              />
            ) : (
              <BroadcastGSAPViewport
                ref={gsapViewportRef}
                engineId={preset.engineId}
                data={data}
                theme={theme}
                cameraFX={cameraFX}
                durationSec={durationSec}
                safeZoneVisible={showSafeZone}
                initialAutoPlay={isPlaying}
                initialSeekSec={gsapMountSeekSec}
                waveform={waveformConfig}
                audioEnvelope={audioEnvelope}
                captions={broadcastCaptions}
                captionStyle={captionStyle}
                captionTypographyId={captionTypographyId}
              />
            )}

            {showSafeZone && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[10%] rounded-lg border-2 border-dashed border-[#B9C3FF]/80"
              >
                <span className="font-code absolute -top-5 left-1 text-[10px] font-bold text-[#B9C3FF]">
                  IG SAFE ZONE (80%)
                </span>
              </div>
            )}
          </div>
        </div>

        {/* High-Performance Frame-by-Frame 60fps Scrubber */}
        <FrameScrubberBar
          ref={scrubberRef}
          totalFrames={totalFrames}
          fps={fps}
          durationSec={durationSec}
          committedFrame={committedFrame}
          isPlaying={isPlaying}
          keyframes={scrubberKeyframes}
          onImperativeScrub={handleImperativeScrub}
          onCommitFrame={handleCommitFrame}
          onTogglePlay={handleTogglePlay}
          onRestart={handleRestart}
        />
      </section>

      {/* RIGHT DOCK: BROADCAST SPECS & 9-STEP RENDER PIPELINE */}
      <aside
        className={`border-t border-[#C5C5D5] bg-[#F4F2FC] p-3.5 lg:border-t-0 lg:border-l dark:border-[#444653] dark:bg-[#1A1B22] flex-col gap-3 overflow-y-auto ${
          mobilePane === 'inspector' ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {/* Broadcast Specs Card */}
        <article className="flex flex-col gap-2.5 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] p-3.5 dark:border-[#444653] dark:bg-[#1E1F26]">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
              Broadcast Specs
            </h2>
            <span className="font-code text-[11px] font-medium text-[#006D37] dark:text-[#61DE8A]">
              Instagram Ready
            </span>
          </header>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded border border-[#C5C5D5] bg-[#FBF8FF] p-2 dark:border-[#444653] dark:bg-[#121319]">
              <div className="text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                Codec / CRF
              </div>
              <div className="font-code mt-0.5 text-[11px] font-semibold tabular-nums text-[#1A1B22] dark:text-[#E3E1EB]">
                H.264 · CRF {crf}
              </div>
            </div>
            <div className="rounded border border-[#C5C5D5] bg-[#FBF8FF] p-2 dark:border-[#444653] dark:bg-[#121319]">
              <div className="text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                Bitrate
              </div>
              <div className="font-code mt-0.5 text-[11px] font-semibold tabular-nums text-[#1A1B22] dark:text-[#E3E1EB]">
                10 Mbps VBR
              </div>
            </div>
            <div className="rounded border border-[#C5C5D5] bg-[#FBF8FF] p-2 dark:border-[#444653] dark:bg-[#121319]">
              <div className="text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                Color Space
              </div>
              <div className="font-code mt-0.5 text-[11px] font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                sRGB / bt.709
              </div>
            </div>
            <div className="rounded border border-[#C5C5D5] bg-[#FBF8FF] p-2 dark:border-[#444653] dark:bg-[#121319]">
              <div className="text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                Target Size
              </div>
              <div className="font-code mt-0.5 text-[11px] font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                &lt; 50 MB MP4
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[#444653] dark:text-[#C5C5D5]">
              CRF Quality (15–24)
            </span>
            <input
              type="range"
              min={15}
              max={24}
              step={1}
              disabled={isRendering}
              value={crf}
              onChange={(e) => onChangeCrf(Number(e.target.value))}
              aria-label="H.264 CRF level"
              className="w-28 cursor-pointer accent-[#667eea]"
            />
          </div>

          <pre className="font-code overflow-x-auto rounded border border-[#C5C5D5] bg-[#FBF8FF] p-2 text-[11px] leading-relaxed text-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:text-[#B9C3FF]">
            {`-r ${fps} -c:v libx264 -crf ${crf} -preset medium\n-pix_fmt yuv420p -movflags +faststart`}
          </pre>
        </article>

        {/* AUDIO WAVEFORM VISUALIZER LAYER */}
        <article className="flex flex-col gap-2.5 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] p-3.5 dark:border-[#444653] dark:bg-[#1E1F26]">
          <header className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                Audio Waveform Layer
              </h2>
              <p className="mt-0.5 truncate font-code text-[11px] tabular-nums text-[#444653] dark:text-[#C5C5D5]">
                {audioEnvelope
                  ? `${resolvedAudioLabel} · ${audioEnvelope.durationSec.toFixed(1)}s`
                  : `${resolvedAudioLabel} · Safe zone`}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={waveformConfig.enabled}
              disabled={isRendering}
              onClick={() =>
                setWaveformConfig({ enabled: !waveformConfig.enabled })
              }
              className={`min-h-[30px] shrink-0 cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                waveformConfig.enabled
                  ? 'border-[#006D37] bg-[#006D37]/15 text-[#006D37] dark:border-[#61DE8A] dark:bg-[#61DE8A]/15 dark:text-[#61DE8A]'
                  : 'border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5]'
              }`}
            >
              {waveformConfig.enabled ? 'Layer On' : 'Layer Off'}
            </button>
          </header>

          {waveformConfig.enabled && (
            <div className="space-y-3 border-t border-[#C5C5D5]/70 pt-2.5 dark:border-[#444653]/70">
              {/* Direct Audio Upload / Source Reset */}
              <div className="flex items-center justify-between gap-2">
                <input
                  ref={localAudioInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleLocalAudioUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isRendering}
                  onClick={() => localAudioInputRef.current?.click()}
                  className="inline-flex min-h-[30px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 py-1 text-[11px] font-semibold text-[#1A1B22] transition hover:border-[#3953BD] hover:text-[#3953BD] disabled:opacity-50 whitespace-nowrap dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB] dark:hover:border-[#B9C3FF] dark:hover:text-[#B9C3FF]"
                >
                  <Upload className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {localAudioTrack ? `Replace (${localAudioTrack.name})` : 'Upload Audio (MP3/WAV)'}
                  </span>
                </button>
                {localAudioTrack && (
                  <button
                    type="button"
                    disabled={isRendering}
                    onClick={handleClearLocalAudio}
                    aria-label="Clear uploaded waveform audio"
                    title="Clear uploaded audio"
                    className="inline-flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#C5C5D5] bg-[#FBF8FF] px-2 py-1 text-[11px] font-medium text-[#444653] transition hover:border-[#BA1A1A] hover:text-[#BA1A1A] whitespace-nowrap dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5] dark:hover:border-[#FFB4AB] dark:hover:text-[#FFB4AB]"
                  >
                    <X className="h-3 w-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {/* Visualizer Style Segmented Buttons */}
              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-[#444653] dark:text-[#C5C5D5]">
                  Visualizer Style
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'symmetric-bars', label: 'Symmetric Bars' },
                      { id: 'smooth-ribbon', label: 'Smooth Ribbon' },
                      { id: 'mirror-pulse', label: 'Mirror Pulse' },
                    ] as { id: WaveformStyleId; label: string }[]
                  ).map((opt) => {
                    const active = (waveformConfig.style ?? 'symmetric-bars') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isRendering}
                        onClick={() => setWaveformConfig({ style: opt.id })}
                        className={`min-h-[30px] cursor-pointer rounded-md border px-1.5 py-1 text-[10px] font-semibold tracking-tight whitespace-nowrap shrink-0 transition ${
                          active
                            ? 'border-[#3953BD] bg-[#3953BD]/15 text-[#3953BD] dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]'
                            : 'border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Swatches & Picker */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#444653] dark:text-[#C5C5D5]">
                  Wave Color
                </span>
                <div className="flex items-center gap-1.5">
                  {WAVEFORM_COLOR_SWATCHES.map((sw) => {
                    const isSelected =
                      waveformConfig.color.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        disabled={isRendering}
                        aria-label={`Set waveform color ${sw.label}`}
                        title={sw.label}
                        onClick={() => setWaveformConfig({ color: sw.hex })}
                        className={`h-5 w-5 cursor-pointer rounded-full border transition ${
                          isSelected
                            ? 'scale-110 border-[#3953BD] ring-2 ring-[#3953BD]/40 dark:border-[#B9C3FF] dark:ring-[#B9C3FF]/40'
                            : 'border-[#C5C5D5] opacity-85 hover:opacity-100 dark:border-[#444653]'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  })}
                  <label className="ml-0.5 flex cursor-pointer items-center gap-1">
                    <input
                      type="color"
                      aria-label="Custom waveform color picker"
                      disabled={isRendering}
                      value={waveformConfig.color}
                      onChange={(e) =>
                        setWaveformConfig({ color: e.target.value })
                      }
                      className="h-5 w-6 cursor-pointer rounded border border-[#C5C5D5] bg-transparent p-0 dark:border-[#444653]"
                    />
                    <span className="font-code text-[10px] tabular-nums text-[#444653] dark:text-[#C5C5D5]">
                      {waveformConfig.color.toUpperCase()}
                    </span>
                  </label>
                </div>
              </div>

              {/* Amplitude Smoothing Slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#444653] dark:text-[#C5C5D5]">
                    Amplitude Smoothing
                  </span>
                  <span className="font-code font-semibold tabular-nums text-[#3953BD] dark:text-[#B9C3FF]">
                    {waveformConfig.smoothing.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.95}
                  step={0.05}
                  disabled={isRendering}
                  aria-label="Waveform amplitude smoothing"
                  value={waveformConfig.smoothing}
                  onChange={(e) =>
                    setWaveformConfig({ smoothing: Number(e.target.value) })
                  }
                  className="w-full cursor-pointer accent-[#3953BD] dark:accent-[#B9C3FF]"
                />
              </div>

              {/* Sensitivity Gain Slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#444653] dark:text-[#C5C5D5]">
                    Sensitivity Gain
                  </span>
                  <span className="font-code font-semibold tabular-nums text-[#3953BD] dark:text-[#B9C3FF]">
                    {(waveformConfig.gain ?? 1.0).toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.05}
                  disabled={isRendering}
                  aria-label="Waveform sensitivity gain"
                  value={waveformConfig.gain ?? 1.0}
                  onChange={(e) =>
                    setWaveformConfig({ gain: Number(e.target.value) })
                  }
                  className="w-full cursor-pointer accent-[#3953BD] dark:accent-[#B9C3FF]"
                />
              </div>
            </div>
          )}
        </article>

        {/* KINETIC KARAOKE CAPTIONS EDITOR */}
        <article className="flex flex-col gap-2.5 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] p-3.5 dark:border-[#444653] dark:bg-[#1E1F26]">
          <header className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                Kinetic Karaoke Captions
              </h2>
              <p className="mt-0.5 truncate font-code text-[11px] tabular-nums text-[#444653] dark:text-[#C5C5D5]">
                {broadcastCaptions.length} cues · {captionTimingOffsetSec >= 0 ? '+' : ''}
                {captionTimingOffsetSec.toFixed(2)}s offset
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={broadcastCaptionsEnabled}
              disabled={isRendering}
              onClick={() =>
                patchConfig({ broadcastCaptionsEnabled: !broadcastCaptionsEnabled })
              }
              className={`min-h-[30px] shrink-0 cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                broadcastCaptionsEnabled
                  ? 'border-[#006D37] bg-[#006D37]/15 text-[#006D37] dark:border-[#61DE8A] dark:bg-[#61DE8A]/15 dark:text-[#61DE8A]'
                  : 'border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5]'
              }`}
            >
              {broadcastCaptionsEnabled ? 'Layer On' : 'Layer Off'}
            </button>
          </header>

          {broadcastCaptionsEnabled && (
            <div className="space-y-3 border-t border-[#C5C5D5]/70 pt-2.5 dark:border-[#444653]/70">
              {/* Highlight Style */}
              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-[#444653] dark:text-[#C5C5D5]">
                  Karaoke Highlight Style
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'karaoke-gold', label: 'Gold Glow' },
                      { id: 'emerald-spot', label: 'Emerald Spot' },
                      { id: 'editorial-bar', label: 'Editorial Bar' },
                    ] as { id: KaraokeStyleId; label: string }[]
                  ).map((opt) => {
                    const active = captionStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isRendering}
                        onClick={() => patchConfig({ captionStyle: opt.id })}
                        className={`min-h-[30px] cursor-pointer rounded-md border px-1.5 py-1 text-[10px] font-semibold tracking-tight whitespace-nowrap shrink-0 transition ${
                          active
                            ? 'border-[#3953BD] bg-[#3953BD]/15 text-[#3953BD] dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]'
                            : 'border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Typography Preset */}
              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-[#444653] dark:text-[#C5C5D5]">
                  Typography Preset
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'bold-sans', label: 'Bold Sans' },
                      { id: 'editorial-serif', label: 'Editorial Serif' },
                      { id: 'studio-mono', label: 'Studio Mono' },
                    ] as { id: KaraokeTypographyId; label: string }[]
                  ).map((opt) => {
                    const active = captionTypographyId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isRendering}
                        onClick={() => patchConfig({ captionTypographyId: opt.id })}
                        className={`min-h-[30px] cursor-pointer rounded-md border px-1.5 py-1 text-[10px] font-semibold tracking-tight whitespace-nowrap shrink-0 transition ${
                          active
                            ? 'border-[#3953BD] bg-[#3953BD]/15 text-[#3953BD] dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]'
                            : 'border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Timing Offset Slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-[#444653] dark:text-[#C5C5D5]">
                    Timing Offset (-2.0s to +2.0s)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-code font-semibold tabular-nums text-[#3953BD] dark:text-[#B9C3FF]">
                      {captionTimingOffsetSec >= 0 ? '+' : ''}
                      {captionTimingOffsetSec.toFixed(2)}s
                    </span>
                    {Math.abs(captionTimingOffsetSec) >= 0.01 && (
                      <button
                        type="button"
                        disabled={isRendering}
                        onClick={() => patchConfig({ captionTimingOffsetSec: 0 })}
                        aria-label="Reset caption timing offset"
                        title="Reset offset to 0.00s"
                        className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-[#C5C5D5] bg-[#FBF8FF] px-1.5 py-0.5 text-[10px] font-medium text-[#444653] hover:text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={0.05}
                  disabled={isRendering}
                  aria-label="Kinetic karaoke caption timing offset"
                  value={captionTimingOffsetSec}
                  onChange={(e) =>
                    patchConfig({ captionTimingOffsetSec: Number(e.target.value) })
                  }
                  className="w-full cursor-pointer accent-[#3953BD] dark:accent-[#B9C3FF]"
                />
              </div>

              {/* Editable Cue Lines */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-[#444653] dark:text-[#C5C5D5]">
                    Editable Cue Lines
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isRendering}
                      onClick={handleFillCaptionsFromScript}
                      className="cursor-pointer font-semibold text-[#3953BD] hover:underline whitespace-nowrap dark:text-[#B9C3FF]"
                    >
                      Fill from Script
                    </button>
                    {broadcastCaptionLines.trim().length > 0 && (
                      <button
                        type="button"
                        disabled={isRendering}
                        onClick={() => patchConfig({ broadcastCaptionLines: '' })}
                        className="cursor-pointer font-medium text-[#444653] hover:text-[#BA1A1A] whitespace-nowrap dark:text-[#C5C5D5] dark:hover:text-[#FFB4AB]"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={3}
                  disabled={isRendering}
                  value={broadcastCaptionLines}
                  onChange={(e) =>
                    patchConfig({ broadcastCaptionLines: e.target.value })
                  }
                  aria-label="Editable karaoke caption cue lines"
                  placeholder="Leave blank to auto-sync from stage script, or enter one caption cue per line..."
                  className="w-full rounded-md border border-[#C5C5D5] bg-[#FBF8FF] p-2 text-xs leading-relaxed text-[#1A1B22] placeholder:text-[#444653]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB] dark:placeholder:text-[#C5C5D5]/60 dark:focus-visible:ring-[#B9C3FF]"
                />
              </div>

              {/* Clickable Timed Cue Strip + Quick SRT Download */}
              {broadcastCaptions.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#444653] dark:text-[#C5C5D5]">
                      Timed Cues (Click to Seek)
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadBroadcastSrt}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#C5C5D5] bg-[#FBF8FF] px-2 py-0.5 text-[10px] font-semibold text-[#006D37] transition hover:border-[#006D37] whitespace-nowrap shrink-0 dark:border-[#444653] dark:bg-[#121319] dark:text-[#61DE8A] dark:hover:border-[#61DE8A]"
                    >
                      <Download className="h-2.5 w-2.5" />
                      <span>Export .srt</span>
                    </button>
                  </div>
                  <div className="max-h-32 space-y-1 overflow-y-auto pr-0.5">
                    {broadcastCaptions.map((cue) => (
                      <button
                        key={cue.id}
                        type="button"
                        onClick={() => {
                          const targetFrame = Math.max(
                            0,
                            Math.min(totalFrames - 1, Math.round(cue.startSec * fps)),
                          );
                          scrubberRef.current?.syncFrame(targetFrame);
                          handleCommitFrame(targetFrame);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded border border-[#C5C5D5] bg-[#FBF8FF] px-2 py-1 text-left transition hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:hover:border-[#B9C3FF]"
                      >
                        <span
                          dir={cue.isRtl ? 'rtl' : 'ltr'}
                          className={`truncate text-[11px] text-[#1A1B22] dark:text-[#E3E1EB] ${
                            cue.isRtl ? 'font-arabic' : ''
                          }`}
                        >
                          {cue.text}
                        </span>
                        <span className="font-code shrink-0 text-[10px] tabular-nums text-[#444653] dark:text-[#C5C5D5]">
                          {cue.startSec.toFixed(1)}s–{cue.endSec.toFixed(1)}s
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {broadcastCaptions.length === 0 && (
                <div className="flex items-center justify-between gap-2 rounded border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 py-2 text-[11px] text-[#444653] dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5]">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-3 w-3 shrink-0" />
                    <span>Enter headline or cue lines to preview karaoke words.</span>
                  </span>
                </div>
              )}
            </div>
          )}
        </article>

        {/* 9-STEP RENDER PIPELINE */}
        <article className="flex flex-col gap-2.5 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] p-3.5 dark:border-[#444653] dark:bg-[#1E1F26]">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
              9-Step Render Pipeline
            </h2>
            <span className="font-code text-[11px] font-medium tabular-nums text-[#3953BD] dark:text-[#B9C3FF]">
              {estEtaLabel}
            </span>
          </header>

          <ol className="flex flex-col gap-1 font-code text-[11px]">
            {pipelineSteps.map((s) => {
              let rowStyle =
                'bg-[#FBF8FF] text-[#444653] border-[#C5C5D5] dark:bg-[#121319] dark:text-[#C5C5D5] dark:border-[#444653]';
              if (s.status === 'done') {
                rowStyle =
                  'bg-[#006D37] text-white border-[#006D37] dark:bg-[#61DE8A] dark:text-[#00391A] dark:border-[#61DE8A]';
              } else if (s.status === 'active') {
                rowStyle =
                  'bg-[#3953BD] text-white border-[#3953BD] dark:bg-[#B9C3FF] dark:text-[#002388] dark:border-[#B9C3FF]';
              } else if (s.status === 'error') {
                rowStyle =
                  'bg-[#BA1A1A] text-white border-[#BA1A1A] dark:bg-[#FFB4AB] dark:text-[#690005] dark:border-[#FFB4AB]';
              }

              return (
                <li
                  key={s.step}
                  className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 transition-colors ${rowStyle}`}
                >
                  <span className="truncate">{s.label}</span>
                  {s.status === 'active' && (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                  )}
                  {s.status === 'done' && (
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                  )}
                  {s.status === 'error' && (
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                  )}
                </li>
              );
            })}
          </ol>

          {(isRendering || renderPct > 0) && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="truncate text-[#444653] dark:text-[#C5C5D5]">
                  {renderStatusText}
                </span>
                <span className="font-code font-semibold tabular-nums text-[#3953BD] dark:text-[#B9C3FF]">
                  {renderPct}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#C5C5D5] dark:bg-[#444653]">
                <div
                  className="h-full rounded-full bg-[#006D37] transition-[width] duration-150 dark:bg-[#61DE8A]"
                  style={{ width: `${renderPct}%` }}
                />
              </div>
            </div>
          )}

          {renderError && (
            <div className="rounded border border-[#BA1A1A]/40 bg-[#BA1A1A]/10 px-2.5 py-2 text-[11px] text-[#BA1A1A] dark:border-[#FFB4AB]/40 dark:bg-[#FFB4AB]/10 dark:text-[#FFB4AB]">
              {renderError}
            </div>
          )}

          {renderResult && (
            <VideoPlayer
              compact
              videoUrl={renderResult.previewUrl || renderResult.downloadUrl}
              downloadUrl={renderResult.downloadUrl}
              filename={renderResult.filename}
              fileSizeBytes={renderResult.fileSizeBytes}
              codecLabel={renderResult.codecLabel}
            />
          )}

          {isRendering ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="min-h-[40px] w-full cursor-pointer rounded-lg border border-[#BA1A1A]/50 bg-[#BA1A1A]/15 px-4 py-2 text-xs font-semibold text-[#BA1A1A] transition hover:bg-[#BA1A1A]/25 dark:border-[#FFB4AB]/50 dark:bg-[#FFB4AB]/15 dark:text-[#FFB4AB]"
            >
              Cancel Render
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startNineStepPipeline()}
              className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#006D37] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#61DE8A] dark:text-[#00391A]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Execute 9-Step Render</span>
            </button>
          )}
        </article>
      </aside>
    </div>
  );
}
