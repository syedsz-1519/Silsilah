import type { User } from 'firebase/auth';
import {
  BookmarkPlus,
  Check,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VideoPlayer } from './VideoPlayer';
import { EXPORT_QUALITY_PRESETS } from '../data/themesAndAssets';
import {
  extractCaptionsFromProjectScenes,
  generateAutoCaptions,
  serializeCaptionsToSrt,
  type CaptionCue,
} from '../engine/autoCaptions';
import { getTotalDuration, renderProjectFrame } from '../engine/canvasRenderer';
import { runProjectExport } from '../engine/videoExporter';
import {
  deleteCloudExportPreset,
  listCloudExportPresets,
  saveCloudExportPreset,
} from '../lib/firestoreReels';
import { getBackdropMotion, getModalPanelMotion } from '../lib/motionPresets';
import { useReelStore } from '../store/useReelStore';
import type {
  CreatorExportPreset,
  ExportConfig,
  ExportFormatId,
  ExportProgressState,
  ExportQualityId,
  ProjectDocument,
} from '../types/animator';

interface ExportStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectDocument;
  imageCache: Map<string, HTMLImageElement>;
  ffmpegAvailable: boolean;
  firebaseUser?: User | null;
}

const CREATOR_PRESETS_STORAGE_KEY = 'silsilah-creator-export-presets-v1';

const CRF_QUICK_PRESETS: readonly {
  crf: number;
  label: string;
}[] = [
  { crf: 15, label: '15 Ultra' },
  { crf: 18, label: '18 Master' },
  { crf: 22, label: '22 Web' },
];

function loadLocalCreatorPresets(): CreatorExportPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CREATOR_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CreatorExportPreset => {
        if (!item || typeof item !== 'object') return false;
        const p = item as Record<string, unknown>;
        return typeof p.id === 'string' && typeof p.name === 'string';
      })
      .map((p) => ({
        id: p.id,
        name: p.name.slice(0, 80),
        quality: p.quality ?? 'hd',
        format: p.format ?? 'mp4',
        crf: Math.max(15, Math.min(24, Math.round(Number(p.crf) || 18))),
        includeAudio: Boolean(p.includeAudio),
        showWatermark: Boolean(p.showWatermark),
        createdAtMs: Number(p.createdAtMs) || Date.now(),
      }));
  } catch {
    return [];
  }
}

function saveLocalCreatorPresets(presets: CreatorExportPreset[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CREATOR_PRESETS_STORAGE_KEY,
      JSON.stringify(presets.slice(0, 25)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function formatCountdownEta(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')} left`;
}

export function ExportStudioModal({
  isOpen,
  onClose,
  project,
  imageCache,
  ffmpegAvailable,
  firebaseUser = null,
}: ExportStudioModalProps) {
  const [quality, setQuality] = useState<ExportQualityId>('hd');
  const [format, setFormat] = useState<ExportFormatId>('mp4');
  const [crf, setCrf] = useState<number>(18);
  const [includeAudio, setIncludeAudio] = useState<boolean>(true);
  const [showWatermark, setShowWatermark] = useState<boolean>(
    project.watermark.enabled,
  );
  const [presetNameInput, setPresetNameInput] = useState<string>('');
  const [creatorPresets, setCreatorPresets] = useState<CreatorExportPreset[]>(
    () => loadLocalCreatorPresets(),
  );
  const [presetNotice, setPresetNotice] = useState<string>('');
  const [etaText, setEtaText] = useState<string>('Estimating…');
  const [progress, setProgress] = useState<ExportProgressState>({
    status: 'idle',
    currentFrame: 0,
    totalFrames: 0,
    percent: 0,
    message: '',
  });

  const abortRef = useRef<AbortController | null>(null);
  const timingRef = useRef<{
    startedAtMs: number;
    lastSampleAtMs: number;
    lastSampleFrame: number;
    emaMsPerFrame: number | null;
    encodingStartedAtMs: number | null;
    estimatedEncodingSec: number;
  }>({
    startedAtMs: 0,
    lastSampleAtMs: 0,
    lastSampleFrame: 0,
    emaMsPerFrame: null,
    encodingStartedAtMs: null,
    estimatedEncodingSec: 3,
  });

  const autoCaptionsEnabled = useReelStore((s) => s.autoCaptionsEnabled);
  const broadcastCaptionsEnabled = useReelStore(
    (s) => s.broadcastCaptionsEnabled,
  );
  const broadcastCaptionLines = useReelStore((s) => s.broadcastCaptionLines);
  const customCaptionText = useReelStore((s) => s.customCaptionText);
  const captionSourceMode = useReelStore((s) => s.captionSourceMode);
  const prompt = useReelStore((s) => s.prompt);
  const headline = useReelStore((s) => s.headline);
  const arabicText = useReelStore((s) => s.arabicText);
  const voiceSpeed = useReelStore((s) => s.voiceSpeed);
  const uthmaniLock = useReelStore((s) => s.uthmaniLock);
  const captionTimingOffsetSec = useReelStore((s) => s.captionTimingOffsetSec);

  const totalDuration = Math.max(1, getTotalDuration(project));
  const [coverTimeSec, setCoverTimeSec] = useState<number>(() =>
    Number(Math.min(totalDuration, Math.max(0, totalDuration * 0.25)).toFixed(2)),
  );
  const [isExportingCover, setIsExportingCover] = useState<boolean>(false);
  const [srtSourceMode, setSrtSourceMode] = useState<'auto' | 'scenes'>('auto');
  const [assetNotice, setAssetNotice] = useState<string>('');
  const coverCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setShowWatermark(project.watermark.enabled);
  }, [project.watermark.enabled]);

  useEffect(() => {
    setCoverTimeSec((prev) =>
      Number(Math.min(totalDuration, Math.max(0, prev)).toFixed(2)),
    );
  }, [totalDuration]);

  useEffect(() => {
    if (!isOpen || !firebaseUser?.uid) return undefined;
    let active = true;
    void listCloudExportPresets(firebaseUser.uid)
      .then((cloudPresets) => {
        if (!active || cloudPresets.length === 0) return;
        setCreatorPresets((prev) => {
          const merged = new Map<string, CreatorExportPreset>();
          for (const item of cloudPresets) merged.set(item.id, item);
          for (const item of prev) {
            if (!merged.has(item.id)) merged.set(item.id, item);
          }
          const next = Array.from(merged.values())
            .sort((a, b) => b.createdAtMs - a.createdAtMs)
            .slice(0, 25);
          saveLocalCreatorPresets(next);
          return next;
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [firebaseUser?.uid, isOpen]);

  const prefersReducedMotion = Boolean(useReducedMotion());
  const backdropMotion = getBackdropMotion(prefersReducedMotion);
  const panelMotion = getModalPanelMotion(prefersReducedMotion);

  const preset = EXPORT_QUALITY_PRESETS[quality];
  const isProRes = format === 'mov' || quality === 'prores4k';
  const isBusy =
    progress.status === 'rendering' || progress.status === 'encoding';

  const effectiveCoverProject = useMemo<ProjectDocument>(
    () => ({
      ...project,
      watermark: {
        ...project.watermark,
        enabled: showWatermark,
        text: project.watermark.text || project.handleText || '@deen.and.tech',
      },
    }),
    [project, showWatermark],
  );

  // Render live 9:16 miniature cover thumbnail at coverTimeSec
  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    const drawThumb = () => {
      if (cancelled) return;
      const canvas = coverCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const clampedTime = Math.min(totalDuration, Math.max(0, coverTimeSec));
      renderProjectFrame(ctx, effectiveCoverProject, clampedTime, 162, 288, {
        isExport: true,
        imageCache,
      });
    };
    const rafId = requestAnimationFrame(drawThumb);
    void document.fonts?.ready.then(drawThumb).catch(() => undefined);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [coverTimeSec, effectiveCoverProject, imageCache, isOpen, totalDuration]);

  const exportSrtResult = useMemo<{
    cues: CaptionCue[];
    sourceLabel: string;
    hasSceneFallback: boolean;
  }>(() => {
    const sceneFallbackCues = extractCaptionsFromProjectScenes(
      project,
      captionTimingOffsetSec,
    );
    const hasSceneFallback = sceneFallbackCues.length > 0;

    if (srtSourceMode === 'scenes' && hasSceneFallback) {
      return {
        cues: sceneFallbackCues,
        sourceLabel: 'Scene Text Fallback',
        hasSceneFallback,
      };
    }

    const customLines = broadcastCaptionLines.trim();
    if (broadcastCaptionsEnabled && customLines) {
      const cues = generateAutoCaptions(customLines, headline, totalDuration, {
        sourceMode: 'custom',
        customText: customLines,
        arabicText,
        uthmaniLock,
        timingOffsetSec: captionTimingOffsetSec,
      });
      if (cues.length > 0) {
        return {
          cues,
          sourceLabel: 'Word-Level Karaoke Cues',
          hasSceneFallback,
        };
      }
    }

    if (
      autoCaptionsEnabled &&
      (customCaptionText.trim() || prompt.trim() || headline.trim())
    ) {
      const cues = generateAutoCaptions(prompt, headline, totalDuration, {
        sourceMode: captionSourceMode,
        customText: customCaptionText,
        arabicText,
        voiceSpeed,
        uthmaniLock,
        timingOffsetSec: captionTimingOffsetSec,
      });
      if (cues.length > 0) {
        return {
          cues,
          sourceLabel: 'Word-Level Karaoke Cues',
          hasSceneFallback,
        };
      }
    }

    if (hasSceneFallback) {
      return {
        cues: sceneFallbackCues,
        sourceLabel: 'Scene Text Fallback',
        hasSceneFallback,
      };
    }

    return {
      cues: generateAutoCaptions(
        headline || project.name,
        project.name,
        totalDuration,
        {
          arabicText,
          uthmaniLock,
          timingOffsetSec: captionTimingOffsetSec,
        },
      ),
      sourceLabel: 'Scene Text Fallback',
      hasSceneFallback,
    };
  }, [
    arabicText,
    autoCaptionsEnabled,
    broadcastCaptionLines,
    broadcastCaptionsEnabled,
    captionSourceMode,
    captionTimingOffsetSec,
    customCaptionText,
    headline,
    project,
    prompt,
    srtSourceMode,
    totalDuration,
    uthmaniLock,
    voiceSpeed,
  ]);

  const handleDownloadCoverPng = async () => {
    if (isExportingCover || isBusy) return;
    setIsExportingCover(true);
    try {
      await document.fonts?.ready.catch(() => undefined);
      const canvas = document.createElement('canvas');
      canvas.width = preset.width;
      canvas.height = preset.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable.');

      const clampedTime = Math.min(totalDuration, Math.max(0, coverTimeSec));
      renderProjectFrame(
        ctx,
        effectiveCoverProject,
        clampedTime,
        preset.width,
        preset.height,
        {
          isExport: true,
          imageCache,
        },
      );

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      );
      if (!blob) throw new Error('PNG serialization failed.');

      const safeName =
        project.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'silsilah-reel';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}-cover-${preset.width}x${preset.height}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setAssetNotice(
        `Exported ${preset.width}×${preset.height} cover PNG @ ${clampedTime.toFixed(2)}s`,
      );
    } catch (err) {
      setAssetNotice(
        err instanceof Error ? err.message : 'Cover PNG export failed.',
      );
    } finally {
      setIsExportingCover(false);
    }
  };

  const handleDownloadSrt = () => {
    if (exportSrtResult.cues.length === 0) return;
    const srtContent = serializeCaptionsToSrt(exportSrtResult.cues);
    const blob = new Blob([srtContent], {
      type: 'application/x-subrip;charset=utf-8',
    });
    const safeName =
      project.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'silsilah-reel';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}-subtitles.srt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setAssetNotice(
      `Downloaded ${exportSrtResult.cues.length} .srt cues (${exportSrtResult.sourceLabel})`,
    );
  };

  const computeEtaString = useCallback(
    (state: ExportProgressState): string => {
      if (state.status === 'done') return '0:00 · Complete';
      if (state.status === 'cancelled' || state.status === 'error') {
        return 'Stopped';
      }
      if (state.status === 'idle') return 'Estimating…';

      const timing = timingRef.current;
      const now = performance.now();

      if (state.status === 'encoding') {
        const encStart = timing.encodingStartedAtMs ?? now;
        const encElapsed = (now - encStart) / 1000;
        const remainingEnc = Math.max(1, timing.estimatedEncodingSec - encElapsed);
        return formatCountdownEta(remainingEnc);
      }

      const elapsedSinceStartSec = (now - timing.startedAtMs) / 1000;
      if (timing.emaMsPerFrame === null || state.currentFrame < 2) {
        if (elapsedSinceStartSec < 1.2) return 'Estimating…';
        const fallbackRate =
          preset.width === 2160 ? 220 : format === 'gif' ? 55 : 48;
        const remFrames = Math.max(0, state.totalFrames - state.currentFrame);
        return formatCountdownEta(
          (remFrames * fallbackRate) / 1000 + timing.estimatedEncodingSec,
        );
      }

      const remainingFrames = Math.max(0, state.totalFrames - state.currentFrame);
      const elapsedSinceSampleSec = Math.max(
        0,
        (now - timing.lastSampleAtMs) / 1000,
      );
      const renderRemainingSec =
        (remainingFrames * timing.emaMsPerFrame) / 1000 +
        timing.estimatedEncodingSec -
        Math.min(4, elapsedSinceSampleSec);

      return formatCountdownEta(Math.max(1, renderRemainingSec));
    },
    [format, preset.width],
  );

  // Update EMA throughput on frame progression & encoding transition
  useEffect(() => {
    const timing = timingRef.current;
    const now = performance.now();

    if (progress.status === 'rendering') {
      const deltaFrames = progress.currentFrame - timing.lastSampleFrame;
      if (deltaFrames > 0) {
        const deltaMs = Math.max(1, now - timing.lastSampleAtMs);
        const instantMsPerFrame = deltaMs / deltaFrames;
        timing.emaMsPerFrame =
          timing.emaMsPerFrame === null
            ? instantMsPerFrame
            : timing.emaMsPerFrame * 0.72 + instantMsPerFrame * 0.28;
        timing.lastSampleFrame = progress.currentFrame;
        timing.lastSampleAtMs = now;
      }
    } else if (
      progress.status === 'encoding' &&
      timing.encodingStartedAtMs === null
    ) {
      timing.encodingStartedAtMs = now;
    }

    setEtaText(computeEtaString(progress));
  }, [computeEtaString, progress]);

  // Smooth 1s countdown tick while rendering or encoding
  useEffect(() => {
    if (!isBusy) return undefined;
    const timerId = window.setInterval(() => {
      setEtaText(computeEtaString(progress));
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [computeEtaString, isBusy, progress]);

  const handleRequestClose = useCallback(() => {
    if (isBusy) abortRef.current?.abort();
    onClose();
  }, [isBusy, onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleRequestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRequestClose, isOpen]);

  const handleSelectQuality = (nextQuality: ExportQualityId) => {
    setQuality(nextQuality);
    if (nextQuality === 'prores4k') {
      setFormat('mov');
    } else if (format === 'mov') {
      setFormat('mp4');
    }
  };

  const handleSelectFormat = (nextFormat: ExportFormatId) => {
    setFormat(nextFormat);
    if (nextFormat === 'mov') {
      setQuality('prores4k');
    } else if (quality === 'prores4k') {
      setQuality('hd');
    }
  };

  const handleSelectCrfPreset = (nextCrf: number) => {
    setCrf(nextCrf);
    if (format === 'mov' || quality === 'prores4k') {
      setFormat('mp4');
      setQuality(nextCrf <= 15 ? 'ultra' : 'hd');
    }
  };

  const handleSaveCreatorPreset = async () => {
    const defaultLabel = isProRes
      ? '4K ProRes 422 HQ'
      : `${preset.width}×${preset.height} ${format.toUpperCase()} · CRF ${crf}`;
    const trimmedName = presetNameInput.trim().slice(0, 80) || defaultLabel;
    const newPreset: CreatorExportPreset = {
      id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      quality,
      format,
      crf,
      includeAudio,
      showWatermark,
      createdAtMs: Date.now(),
    };

    const next = [newPreset, ...creatorPresets].slice(0, 25);
    setCreatorPresets(next);
    saveLocalCreatorPresets(next);
    setPresetNameInput('');

    if (firebaseUser && firebaseUser.emailVerified) {
      setPresetNotice('Saved locally · syncing to cloud...');
      try {
        await saveCloudExportPreset(firebaseUser, newPreset);
        setPresetNotice(`Saved "${trimmedName}" to browser & Firestore`);
      } catch {
        setPresetNotice(`Saved "${trimmedName}" locally`);
      }
    } else {
      setPresetNotice(`Saved "${trimmedName}" locally`);
    }
  };

  const handleApplyCreatorPreset = (item: CreatorExportPreset) => {
    const nextFormat = item.quality === 'prores4k' ? 'mov' : item.format;
    const nextQuality = nextFormat === 'mov' ? 'prores4k' : item.quality;
    setQuality(nextQuality);
    setFormat(nextFormat);
    setCrf(item.crf);
    setIncludeAudio(item.includeAudio);
    setShowWatermark(item.showWatermark);
    setPresetNotice(`Applied "${item.name}"`);
  };

  const handleDeleteCreatorPreset = async (item: CreatorExportPreset) => {
    const next = creatorPresets.filter((p) => p.id !== item.id);
    setCreatorPresets(next);
    saveLocalCreatorPresets(next);
    setPresetNotice(`Removed "${item.name}"`);
    if (firebaseUser?.uid) {
      await deleteCloudExportPreset(firebaseUser.uid, item.id).catch(
        () => undefined,
      );
    }
  };

  const runServerFFmpegExport = async (
    config: ExportConfig,
    signal: AbortSignal,
  ) => {
    const fps = preset.fps;
    const totalFrames = Math.max(1, Math.round(totalDuration * fps));
    const exportIsMov = config.format === 'mov';

    setProgress({
      status: 'rendering',
      currentFrame: 0,
      totalFrames,
      percent: 2,
      message: exportIsMov
        ? 'Allocating 4K 60fps ProRes 422 HQ FFmpeg render job...'
        : 'Allocating server FFmpeg render job...',
    });

    const startRes = await fetch('/api/render/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        width: preset.width,
        height: preset.height,
        resolution: preset.width === 2160 ? '4k' : '1080p',
        format: exportIsMov ? 'mov' : 'mp4',
        codecProfile: exportIsMov ? 'prores_422_hq' : 'h264',
        fps,
        crf,
        bitrateMbps: preset.bitrateMbps,
        totalFrames,
        filmGrain: project.cameraFX.filmGrain,
        sharpen: true,
        colorGrade: project.cameraFX.colorGrade,
      }),
      signal,
    });

    if (!startRes.ok) {
      throw new Error(
        exportIsMov
          ? 'Server ProRes render job initialization failed.'
          : 'Server render job rejected; switching to browser export.',
      );
    }

    const { jobId } = (await startRes.json()) as { jobId: string };

    const canvas = document.createElement('canvas');
    canvas.width = preset.width;
    canvas.height = preset.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable.');

    const exportDoc: ProjectDocument = {
      ...project,
      watermark: {
        ...project.watermark,
        enabled: config.showWatermark,
        text: project.watermark.text || project.handleText || '@deen.and.tech',
      },
    };

    const batchSize = preset.width === 2160 ? 6 : 10;
    let batch: { frameIndex: number; dataUrl: string }[] = [];

    for (let f = 0; f < totalFrames; f += 1) {
      if (signal.aborted) {
        setProgress({
          status: 'cancelled',
          currentFrame: f,
          totalFrames,
          percent: 0,
          message: 'Export cancelled.',
        });
        return;
      }

      const t = f / fps;
      renderProjectFrame(ctx, exportDoc, t, preset.width, preset.height, {
        isExport: true,
        imageCache,
      });

      const dataUrl = canvas.toDataURL('image/png');
      batch.push({ frameIndex: f, dataUrl });

      if (batch.length >= batchSize || f === totalFrames - 1) {
        const uploadRes = await fetch('/api/render/frames', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobId, frames: batch }),
          signal,
        });
        if (!uploadRes.ok) {
          throw new Error('Frame batch upload failed.');
        }
        batch = [];
      }

      setProgress({
        status: 'rendering',
        currentFrame: f + 1,
        totalFrames,
        percent: Math.round(((f + 1) / totalFrames) * 82),
        message: `Rendered & streamed ${f + 1} / ${totalFrames} PNG frames (${preset.width}×${preset.height})`,
      });
    }

    // Upload optional audio track if present
    const audioTrack = config.includeAudio
      ? project.voiceoverTrack?.objectUrl
        ? project.voiceoverTrack
        : project.musicTrack?.objectUrl
          ? project.musicTrack
          : null
      : null;

    if (audioTrack && audioTrack.objectUrl) {
      try {
        const audioBlob = await (await fetch(audioTrack.objectUrl)).blob();
        const base64Audio = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(audioBlob);
        });
        const ext = audioTrack.name.split('.').pop() || 'mp3';
        await fetch('/api/render/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobId, base64Audio, ext }),
          signal,
        });
      } catch {
        // Proceed without audio if read fails
      }
    }

    setProgress({
      status: 'encoding',
      currentFrame: totalFrames,
      totalFrames,
      percent: 90,
      message: exportIsMov
        ? `Encoding Apple ProRes 422 HQ (10-bit 4:2:2 @ ${fps}fps, bt709) .mov via FFmpeg...`
        : `Encoding H.264 CRF ${crf} @ ${fps}fps (bt709) via FFmpeg...`,
    });

    const finRes = await fetch('/api/render/finalize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId }),
      signal,
    });
    if (!finRes.ok) {
      throw new Error('FFmpeg encoding failed.');
    }

    const finData = (await finRes.json()) as {
      previewUrl?: string;
      downloadUrl: string;
      fileSizeBytes: number;
      codec: string;
    };

    const safeName =
      project.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'silsilah-reel';
    const ext = exportIsMov ? 'mov' : 'mp4';

    setProgress({
      status: 'done',
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      message: exportIsMov
        ? '4K 60fps ProRes 422 HQ (.mov) broadcast master ready.'
        : 'Broadcast MP4 ready for Instagram Reels.',
      previewUrl: finData.previewUrl || finData.downloadUrl,
      downloadUrl: finData.downloadUrl,
      downloadFilename: `${safeName}-${preset.width}x${preset.height}-${fps}fps.${ext}`,
      fileSizeBytes: finData.fileSizeBytes,
      mimeUsed: finData.codec,
    });
  };

  const handleStartExport = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const now = performance.now();
    timingRef.current = {
      startedAtMs: now,
      lastSampleAtMs: now,
      lastSampleFrame: 0,
      emaMsPerFrame: null,
      encodingStartedAtMs: null,
      estimatedEncodingSec:
        format === 'mov'
          ? Math.max(4, totalDuration * 0.65)
          : preset.width === 2160
            ? Math.max(3, totalDuration * 0.45)
            : format === 'mp4'
              ? Math.max(2, totalDuration * 0.25)
              : 1.5,
    };
    setEtaText('Estimating…');

    const config: ExportConfig = {
      quality,
      format,
      codecProfile: isProRes ? 'prores_422_hq' : 'h264',
      includeAudio,
      showWatermark,
    };

    try {
      if (format === 'mov') {
        if (!ffmpegAvailable) {
          setProgress({
            status: 'error',
            currentFrame: 0,
            totalFrames: 0,
            percent: 0,
            message:
              '4K 60fps ProRes 422 HQ (.mov) requires server FFmpeg. Switch to PNG Sequence or MP4.',
          });
          return;
        }
        await runServerFFmpegExport(config, controller.signal);
        return;
      }

      if (format === 'mp4' && ffmpegAvailable) {
        try {
          await runServerFFmpegExport(config, controller.signal);
          return;
        } catch {
          if (controller.signal.aborted) return;
          // Automatic browser fallback
        }
      }

      await runProjectExport(
        project,
        config,
        imageCache,
        setProgress,
        controller.signal,
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        setProgress({
          status: 'error',
          currentFrame: 0,
          totalFrames: 0,
          percent: 0,
          message:
            err instanceof Error ? err.message : 'Export failed unexpectedly.',
        });
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="export-studio-backdrop"
          initial={backdropMotion.initial}
          animate={backdropMotion.animate}
          exit={backdropMotion.exit}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isBusy) {
              handleRequestClose();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Export Studio"
        >
          <motion.div
            key="export-studio-panel"
            initial={panelMotion.initial}
            animate={panelMotion.animate}
            exit={panelMotion.exit}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#C5C5D5] bg-[#FBF8FF] text-[#1A1B22] shadow-2xl dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C5C5D5] bg-[#F4F2FC] px-5 py-4 dark:border-[#444653] dark:bg-[#121319]">
              <div className="min-w-0">
                <h2 className="font-headline text-lg font-extrabold">
                  Export 9:16 Video Studio
                </h2>
                <p className="mt-0.5 text-xs text-[#444653] dark:text-[#C5C5D5] tabular-nums">
                  {ffmpegAvailable
                    ? isProRes
                      ? 'Server FFmpeg · 4K 60fps Apple ProRes 422 HQ (bt709) ready'
                      : `Server FFmpeg · H.264 CRF ${crf} (bt709) ready`
                    : 'In-browser Canvas renderer active (WebM / GIF / PNG Sequence)'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div
                  role="group"
                  aria-label="Quick CRF quality presets"
                  className="flex items-center gap-1 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] p-1 dark:border-[#444653] dark:bg-[#1E1F26]"
                >
                  {CRF_QUICK_PRESETS.map((item) => {
                    const isActive = !isProRes && crf === item.crf;
                    return (
                      <button
                        key={item.crf}
                        type="button"
                        disabled={isBusy}
                        aria-pressed={isActive}
                        onClick={() => handleSelectCrfPreset(item.crf)}
                        className={`min-h-[30px] cursor-pointer rounded-md px-2.5 py-1 font-code text-[11px] font-semibold tabular-nums transition whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50 ${
                          isActive
                            ? 'bg-[#3953BD] text-white shadow-sm dark:bg-[#B9C3FF] dark:text-[#002388]'
                            : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleRequestClose}
                  aria-label="Close export modal"
                  className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {/* Quality Tier */}
          <div>
            <p className="mb-2 text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Broadcast Export Profile &amp; Resolution
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Object.values(EXPORT_QUALITY_PRESETS).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSelectQuality(q.id)}
                  className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                    quality === q.id
                      ? q.id === 'prores4k'
                        ? 'border-[#006D37] bg-[#006D37]/10 dark:border-[#61DE8A] dark:bg-[#61DE8A]/10'
                        : 'border-[#3953BD] bg-[#E9E7F1] dark:border-[#B9C3FF] dark:bg-[#292931]'
                      : 'border-[#C5C5D5] bg-[#F4F2FC] hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:hover:border-[#B9C3FF]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold whitespace-nowrap">{q.label}</span>
                    {q.id === 'prores4k' && (
                      <span className="font-code text-[10px] font-semibold text-[#006D37] whitespace-nowrap dark:text-[#61DE8A]">
                        NLE Master
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-code text-[11px] text-[#444653] tabular-nums dark:text-[#C5C5D5]">
                    {q.note}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Export Format */}
          <div>
            <p className="mb-2 text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Output Container Format
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {(
                [
                  { id: 'mp4', label: 'MP4 (H.264)', sub: 'Instagram Reels' },
                  { id: 'mov', label: 'MOV (ProRes)', sub: '4K 60fps Master' },
                  { id: 'webm', label: 'WebM', sub: 'Web Preview' },
                  { id: 'gif', label: 'Animated GIF', sub: 'Quick Share' },
                  { id: 'png-zip', label: 'PNG Sequence', sub: 'Lossless ZIP' },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSelectFormat(fmt.id)}
                  className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                    format === fmt.id
                      ? 'border-[#006D37] bg-[#006D37]/10 dark:border-[#61DE8A] dark:bg-[#61DE8A]/10'
                      : 'border-[#C5C5D5] bg-[#F4F2FC] hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:hover:border-[#B9C3FF]'
                  }`}
                >
                  <div className="text-xs font-bold whitespace-nowrap">{fmt.label}</div>
                  <div className="text-[10px] text-[#444653] dark:text-[#C5C5D5]">
                    {fmt.sub}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Codec Profile / CRF & Options */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-3.5 sm:grid-cols-2 dark:border-[#444653] dark:bg-[#121319]">
            {isProRes ? (
              <div className="flex flex-col justify-center">
                <div className="text-xs font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                  Apple ProRes 422 HQ Profile
                </div>
                <div className="mt-1 font-code text-[11px] text-[#006D37] tabular-nums dark:text-[#61DE8A]">
                  prores_ks · Profile 3 (HQ) · yuv422p10le · PCM 48kHz
                </div>
                {!ffmpegAvailable && (
                  <div className="mt-1.5 text-[11px] text-[#BA1A1A] dark:text-[#FFB4AB]">
                    Server FFmpeg is offline. Switch to PNG Sequence or MP4.
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="mb-1 flex justify-between text-xs text-[#444653] dark:text-[#C5C5D5]">
                  <span>H.264 Quality (CRF)</span>
                  <span className="font-code tabular-nums text-[#735C00] dark:text-[#E5C457]">
                    CRF {crf}{' '}
                    {crf <= 15
                      ? '(Ultra)'
                      : crf <= 18
                        ? '(Master)'
                        : crf >= 22
                          ? '(Web)'
                          : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={24}
                  step={1}
                  disabled={isBusy}
                  value={crf}
                  onChange={(e) => setCrf(Number(e.target.value))}
                  aria-label="H.264 Quality CRF"
                  className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                />
              </div>
            )}

            <div className="flex flex-col justify-center gap-2">
              <label className="flex cursor-pointer items-center justify-between text-xs">
                <span>Include Audio Track</span>
                <input
                  type="checkbox"
                  disabled={isBusy}
                  checked={includeAudio}
                  onChange={(e) => setIncludeAudio(e.target.checked)}
                  className="h-4 w-4 accent-[#006D37] dark:accent-[#61DE8A]"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-xs">
                <span>Render Custom Watermark</span>
                <input
                  type="checkbox"
                  disabled={isBusy}
                  checked={showWatermark}
                  onChange={(e) => setShowWatermark(e.target.checked)}
                  className="h-4 w-4 accent-[#006D37] dark:accent-[#61DE8A]"
                />
              </label>
            </div>
          </div>

          {/* Saved Reusable Creator Presets */}
          <div className="space-y-2.5 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-3.5 dark:border-[#444653] dark:bg-[#121319]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                Saved Creator Presets
              </span>
              <span className="text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                {presetNotice
                  ? presetNotice
                  : firebaseUser?.emailVerified
                    ? 'Browser storage · Cloud sync active'
                    : 'Saved in browser storage'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
              <input
                type="text"
                maxLength={80}
                disabled={isBusy}
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isBusy) {
                    e.preventDefault();
                    void handleSaveCreatorPreset();
                  }
                }}
                placeholder="Preset name (e.g. IG Master CRF 18)"
                aria-label="Creator export preset name"
                className="min-h-[36px] flex-1 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs text-[#1A1B22] placeholder:text-[#444653]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3953BD] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB] dark:placeholder:text-[#C5C5D5]/60 dark:focus-visible:ring-[#B9C3FF]"
              />
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleSaveCreatorPreset()}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#3953BD] bg-[#3953BD]/10 px-3 py-1.5 text-xs font-semibold text-[#3953BD] transition hover:bg-[#3953BD]/20 whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/10 dark:text-[#B9C3FF] dark:hover:bg-[#B9C3FF]/20"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>Save Creator Preset</span>
              </button>
            </div>

            {creatorPresets.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {creatorPresets.map((item) => {
                  const pInfo = EXPORT_QUALITY_PRESETS[item.quality];
                  const isApplied =
                    quality === item.quality &&
                    format === item.format &&
                    crf === item.crf &&
                    includeAudio === item.includeAudio &&
                    showWatermark === item.showWatermark;

                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 transition ${
                        isApplied
                          ? 'border-[#3953BD] bg-[#E9E7F1] dark:border-[#B9C3FF] dark:bg-[#292931]'
                          : 'border-[#C5C5D5] bg-[#FBF8FF] dark:border-[#444653] dark:bg-[#1E1F26]'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApplyCreatorPreset(item)}
                        className="min-w-0 flex-1 cursor-pointer text-left disabled:cursor-not-allowed"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-[#1A1B22] dark:text-[#E3E1EB]">
                            {item.name}
                          </span>
                          {isApplied && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#006D37] dark:text-[#61DE8A]" />
                          )}
                        </div>
                        <div className="mt-0.5 truncate font-code text-[10px] tabular-nums text-[#444653] dark:text-[#C5C5D5]">
                          {pInfo.width}×{pInfo.height} · {item.format.toUpperCase()}
                          {item.format !== 'mov' ? ` · CRF ${item.crf}` : ' · ProRes'}
                          {item.includeAudio ? ' · Audio' : ' · Muted'}
                          {item.showWatermark ? ' · Watermark' : ''}
                        </div>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeleteCreatorPreset(item)}
                        aria-label={`Delete preset ${item.name}`}
                        title="Delete preset"
                        className="flex min-h-[28px] min-w-[28px] shrink-0 cursor-pointer items-center justify-center rounded border border-transparent text-[#444653] transition hover:border-[#BA1A1A]/30 hover:bg-[#BA1A1A]/10 hover:text-[#BA1A1A] disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#C5C5D5] dark:hover:text-[#FFB4AB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 9:16 Cover Frame PNG Generator & SRT Subtitles Export */}
          <div className="space-y-3 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-3.5 dark:border-[#444653] dark:bg-[#121319]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                Cover Frame (9:16 PNG) &amp; Subtitles (.srt)
              </span>
              <span className="font-code text-[11px] tabular-nums text-[#006D37] dark:text-[#61DE8A]">
                {assetNotice || `${preset.width}×${preset.height} · SRT ready`}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
              {/* Live 9:16 Cover Miniature Preview */}
              <div className="mx-auto flex flex-col items-center gap-1 sm:mx-0">
                <div className="relative h-[192px] w-[108px] overflow-hidden rounded-lg border border-[#C5C5D5] bg-[#09090B] shadow-md dark:border-[#444653]">
                  <canvas
                    ref={coverCanvasRef}
                    width={162}
                    height={288}
                    aria-label="9:16 cover frame preview"
                    className="block h-full w-full object-cover"
                  />
                </div>
                <span className="font-code text-[10px] tabular-nums text-[#444653] dark:text-[#C5C5D5]">
                  {coverTimeSec.toFixed(2)}s / {totalDuration.toFixed(1)}s
                </span>
              </div>

              {/* Cover Timestamp Scrubber + PNG & SRT Exports */}
              <div className="flex flex-col gap-3">
                <div className="space-y-1.5 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-2.5 dark:border-[#444653] dark:bg-[#1E1F26]">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                      Cover Timestamp Scrubber
                    </span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { label: 'Start', t: 0 },
                          { label: 'Mid', t: totalDuration * 0.5 },
                          {
                            label: 'End',
                            t: Math.max(0, totalDuration - 0.1),
                          },
                        ] as const
                      ).map((jump) => (
                        <button
                          key={jump.label}
                          type="button"
                          disabled={isBusy || isExportingCover}
                          onClick={() =>
                            setCoverTimeSec(Number(jump.t.toFixed(2)))
                          }
                          className="cursor-pointer rounded border border-[#C5C5D5] bg-[#EEEDF6] px-1.5 py-0.5 font-code text-[10px] font-medium text-[#444653] transition hover:border-[#3953BD] hover:text-[#3953BD] disabled:opacity-50 dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5] dark:hover:border-[#B9C3FF] dark:hover:text-[#B9C3FF]"
                        >
                          {jump.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={totalDuration}
                    step={0.05}
                    disabled={isBusy || isExportingCover}
                    aria-label="9:16 cover frame timestamp"
                    value={coverTimeSec}
                    onChange={(e) => setCoverTimeSec(Number(e.target.value))}
                    className="w-full cursor-pointer accent-[#3953BD] dark:accent-[#B9C3FF]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="font-code text-[10px] tabular-nums text-[#444653] dark:text-[#C5C5D5]">
                      Matches profile · {preset.width}×{preset.height} PNG
                    </span>
                    <button
                      type="button"
                      disabled={isBusy || isExportingCover}
                      onClick={() => void handleDownloadCoverPng()}
                      className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#3953BD] bg-[#3953BD]/10 px-3 py-1 text-xs font-semibold text-[#3953BD] transition hover:bg-[#3953BD]/20 whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/10 dark:text-[#B9C3FF] dark:hover:bg-[#B9C3FF]/20"
                    >
                      {isExportingCover ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImageIcon className="h-3.5 w-3.5" />
                      )}
                      <span>
                        Export {preset.width}×{preset.height} Cover PNG
                      </span>
                    </button>
                  </div>
                </div>

                {/* SRT Subtitles Export */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-2.5 dark:border-[#444653] dark:bg-[#1E1F26]">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#006D37] dark:text-[#61DE8A]" />
                      <span>SRT Subtitles Sidecar</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-code text-[10px] tabular-nums text-[#444653] dark:text-[#C5C5D5]">
                      <span>{exportSrtResult.cues.length} cues</span>
                      <span aria-hidden="true">·</span>
                      <span>{exportSrtResult.sourceLabel}</span>
                      {exportSrtResult.hasSceneFallback && (
                        <button
                          type="button"
                          onClick={() =>
                            setSrtSourceMode((m) =>
                              m === 'auto' ? 'scenes' : 'auto',
                            )
                          }
                          className="cursor-pointer font-sans font-semibold text-[#3953BD] hover:underline dark:text-[#B9C3FF]"
                        >
                          {srtSourceMode === 'auto'
                            ? 'Use Scene Text'
                            : 'Use Karaoke Cues'}
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy || exportSrtResult.cues.length === 0}
                    onClick={handleDownloadSrt}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#006D37] bg-[#006D37]/10 px-3 py-1 text-xs font-semibold text-[#006D37] transition hover:bg-[#006D37]/20 whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#61DE8A] dark:bg-[#61DE8A]/10 dark:text-[#61DE8A] dark:hover:bg-[#61DE8A]/20"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export .srt</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Render Progress & 9:16 VideoPlayer Output */}
          {progress.status !== 'idle' && (
            <div className="space-y-3 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 dark:border-[#444653] dark:bg-[#121319]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold">{progress.message}</span>
                <span className="font-code tabular-nums text-[#3953BD] dark:text-[#B9C3FF]">
                  {progress.percent}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.percent}
                aria-label="Export progress and estimated countdown"
                className="relative h-7 w-full overflow-hidden rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26]"
              >
                <div
                  className="h-full bg-[#006D37] transition-[width] duration-150 dark:bg-[#61DE8A]"
                  style={{ width: `${progress.percent}%` }}
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-between px-2 font-code text-[11px] font-semibold tabular-nums">
                  <span className="rounded bg-[#FBF8FF]/92 px-1.5 py-0.5 text-[#1A1B22] shadow-xs dark:bg-[#121319]/92 dark:text-[#E3E1EB]">
                    {progress.totalFrames > 0
                      ? `${progress.currentFrame}/${progress.totalFrames} frames`
                      : progress.status === 'encoding'
                        ? 'Encoding'
                        : 'Processing'}
                  </span>
                  <span className="rounded bg-[#FBF8FF]/92 px-1.5 py-0.5 text-[#1A1B22] shadow-xs dark:bg-[#121319]/92 dark:text-[#E3E1EB]">
                    {etaText}
                  </span>
                </div>
              </div>

              {progress.status === 'done' && progress.downloadUrl && (
                <VideoPlayer
                  videoUrl={progress.previewUrl || progress.downloadUrl}
                  downloadUrl={progress.downloadUrl}
                  filename={progress.downloadFilename}
                  fileSizeBytes={progress.fileSizeBytes}
                  codecLabel={progress.mimeUsed}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-[#C5C5D5] bg-[#F4F2FC] px-5 py-3.5 dark:border-[#444653] dark:bg-[#121319]">
          <span className="font-code text-xs tabular-nums text-[#444653] dark:text-[#C5C5D5]">
            Duration: {totalDuration.toFixed(1)}s · {preset.width}×{preset.height} @ {preset.fps}fps
            {isProRes ? ' · ProRes 422 HQ' : ''}
          </span>

          <div className="flex items-center gap-2">
            {isBusy ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="min-h-[40px] cursor-pointer rounded-lg border border-[#BA1A1A]/40 bg-[#BA1A1A]/15 px-4 py-2 text-xs font-bold text-[#BA1A1A] hover:bg-[#BA1A1A]/25 dark:border-[#FFB4AB]/40 dark:bg-[#FFB4AB]/15 dark:text-[#FFB4AB]"
              >
                Cancel Render
              </button>
            ) : (
              <button
                type="button"
                disabled={isProRes && !ffmpegAvailable}
                onClick={handleStartExport}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[#006D37] px-5 py-2 text-xs font-bold text-white transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#61DE8A] dark:text-[#00391A]"
              >
                {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span className="whitespace-nowrap">
                  {isProRes ? 'Start ProRes MOV Render' : 'Start Render'}
                </span>
              </button>
            )}
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
