import { Loader2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { VideoPlayer } from './VideoPlayer';
import { EXPORT_QUALITY_PRESETS } from '../data/themesAndAssets';
import { getTotalDuration, renderProjectFrame } from '../engine/canvasRenderer';
import { runProjectExport } from '../engine/videoExporter';
import type {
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
}

export function ExportStudioModal({
  isOpen,
  onClose,
  project,
  imageCache,
  ffmpegAvailable,
}: ExportStudioModalProps) {
  const [quality, setQuality] = useState<ExportQualityId>('hd');
  const [format, setFormat] = useState<ExportFormatId>('mp4');
  const [crf, setCrf] = useState<number>(18);
  const [includeAudio, setIncludeAudio] = useState<boolean>(true);
  const [showWatermark, setShowWatermark] = useState<boolean>(
    project.watermark.enabled,
  );
  const [progress, setProgress] = useState<ExportProgressState>({
    status: 'idle',
    currentFrame: 0,
    totalFrames: 0,
    percent: 0,
    message: '',
  });

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setShowWatermark(project.watermark.enabled);
  }, [project.watermark.enabled]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!isOpen) return null;

  const totalDuration = Math.max(1, getTotalDuration(project));
  const preset = EXPORT_QUALITY_PRESETS[quality];
  const isBusy =
    progress.status === 'rendering' || progress.status === 'encoding';

  const runServerFFmpegExport = async (
    config: ExportConfig,
    signal: AbortSignal,
  ) => {
    const fps = preset.fps;
    const totalFrames = Math.max(1, Math.round(totalDuration * fps));

    setProgress({
      status: 'rendering',
      currentFrame: 0,
      totalFrames,
      percent: 2,
      message: 'Allocating server FFmpeg render job...',
    });

    const startRes = await fetch('/api/render/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        width: preset.width,
        height: preset.height,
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
      throw new Error('Server render job rejected; switching to browser export.');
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

    const batchSize = 10;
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
      message: `Encoding H.264 CRF ${crf} @ ${fps}fps (bt709) via FFmpeg...`,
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

    setProgress({
      status: 'done',
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      message: 'Broadcast MP4 ready for Instagram Reels.',
      previewUrl: finData.previewUrl || finData.downloadUrl,
      downloadUrl: finData.downloadUrl,
      downloadFilename: `${safeName}-${preset.width}x${preset.height}-${fps}fps.mp4`,
      fileSizeBytes: finData.fileSizeBytes,
      mimeUsed: finData.codec,
    });
  };

  const handleStartExport = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const config: ExportConfig = {
      quality,
      format,
      includeAudio,
      showWatermark,
    };

    try {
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Export Studio"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#C5C5D5] bg-[#FBF8FF] text-[#1A1B22] shadow-2xl dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]">
        <div className="flex items-center justify-between border-b border-[#C5C5D5] bg-[#F4F2FC] px-5 py-4 dark:border-[#444653] dark:bg-[#121319]">
          <div>
            <h2 className="font-headline text-lg font-extrabold">
              Export 9:16 Video Studio
            </h2>
            <p className="mt-0.5 text-xs text-[#444653] dark:text-[#C5C5D5]">
              {ffmpegAvailable
                ? 'Server FFmpeg (H.264 CRF 18 · bt709) ready · Automatic browser fallback enabled'
                : 'In-browser Canvas renderer active (WebM / GIF / PNG Sequence)'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isBusy) abortRef.current?.abort();
              onClose();
            }}
            aria-label="Close export modal"
            className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {/* Quality Tier */}
          <div>
            <p className="mb-2 text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Resolution &amp; Bitrate
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(Object.values(EXPORT_QUALITY_PRESETS)).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => setQuality(q.id)}
                  className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                    quality === q.id
                      ? 'border-[#3953BD] bg-[#E9E7F1] dark:border-[#B9C3FF] dark:bg-[#292931]'
                      : 'border-[#C5C5D5] bg-[#F4F2FC] hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:hover:border-[#B9C3FF]'
                  }`}
                >
                  <div className="text-xs font-bold">{q.label}</div>
                  <div className="mt-1 text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    {q.note}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Export Format */}
          <div>
            <p className="mb-2 text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Output Format
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: 'mp4', label: 'MP4 (H.264)', sub: 'Instagram Reels' },
                  { id: 'webm', label: 'WebM', sub: 'Web Preview' },
                  { id: 'gif', label: 'Animated GIF', sub: 'Quick Share' },
                  { id: 'png-zip', label: 'PNG Sequence', sub: 'Lossless ZIP' },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => setFormat(fmt.id)}
                  className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                    format === fmt.id
                      ? 'border-[#006D37] bg-[#006D37]/10 dark:border-[#61DE8A] dark:bg-[#61DE8A]/10'
                      : 'border-[#C5C5D5] bg-[#F4F2FC] hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:hover:border-[#B9C3FF]'
                  }`}
                >
                  <div className="text-xs font-bold">{fmt.label}</div>
                  <div className="text-[10px] text-[#444653] dark:text-[#C5C5D5]">
                    {fmt.sub}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* CRF & Options */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-3.5 sm:grid-cols-2 dark:border-[#444653] dark:bg-[#121319]">
            <div>
              <div className="mb-1 flex justify-between text-xs text-[#444653] dark:text-[#C5C5D5]">
                <span>H.264 Quality (CRF)</span>
                <span className="font-code tabular-nums text-[#735C00] dark:text-[#E5C457]">
                  CRF {crf} {crf <= 18 ? '(Near-Lossless)' : ''}
                </span>
              </div>
              <input
                type="range"
                min={16}
                max={24}
                step={1}
                disabled={isBusy}
                value={crf}
                onChange={(e) => setCrf(Number(e.target.value))}
                className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
              />
            </div>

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

          {/* Render Progress & 9:16 VideoPlayer Output */}
          {progress.status !== 'idle' && (
            <div className="space-y-3 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 dark:border-[#444653] dark:bg-[#121319]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold">{progress.message}</span>
                <span className="font-code tabular-nums text-[#3953BD] dark:text-[#B9C3FF]">
                  {progress.percent}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#C5C5D5] dark:bg-[#444653]">
                <div
                  className="h-full rounded-full bg-[#006D37] transition-[width] duration-150 dark:bg-[#61DE8A]"
                  style={{ width: `${progress.percent}%` }}
                />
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
                onClick={handleStartExport}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[#006D37] px-5 py-2 text-xs font-bold text-white transition hover:opacity-90 active:scale-95 dark:bg-[#61DE8A] dark:text-[#00391A]"
              >
                {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Start Render</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
