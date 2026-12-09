import { CheckCircle2, Download, Film, Loader2 } from 'lucide-react';
import { useState } from 'react';

interface VideoPlayerProps {
  videoUrl: string;
  downloadUrl?: string;
  filename?: string;
  codecLabel?: string;
  fileSizeBytes?: number;
  compact?: boolean;
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function VideoPlayer({
  videoUrl,
  downloadUrl,
  filename,
  codecLabel,
  fileSizeBytes,
  compact = false,
}: VideoPlayerProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [videoPlaybackFailed, setVideoPlaybackFailed] = useState(false);

  if (!videoUrl) return null;

  const targetDownloadUrl = downloadUrl || videoUrl;
  const resolvedFilename = filename || 'deen-tech-reel.mp4';
  const lowerName = resolvedFilename.toLowerCase();
  const isGif = lowerName.endsWith('.gif');
  const isZip = lowerName.endsWith('.zip');
  const isMov = lowerName.endsWith('.mov');

  const handleDownload = async () => {
    setIsDownloading(true);
    setDownloadError(null);

    try {
      const response = await fetch(targetDownloadUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.setAttribute('download', resolvedFilename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(objectUrl);
    } catch {
      setDownloadError('Download failed. Please retry or check server status.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#C5C5D5] bg-[#FBF8FF] text-[#1A1B22] shadow-lg dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]">
      {/* 9:16 Inline Preview */}
      {isZip ? (
        <div className="flex flex-col items-center justify-center gap-1.5 border-b border-[#C5C5D5] bg-[#EEEDF6] px-4 py-5 dark:border-[#444653] dark:bg-[#1E1F26]">
          <Film className="h-6 w-6 text-[#3953BD] dark:text-[#B9C3FF]" />
          <span className="text-xs font-semibold">
            Lossless PNG Sequence Archive Ready
          </span>
        </div>
      ) : isMov || videoPlaybackFailed ? (
        <div className="flex flex-col items-center justify-center gap-1.5 border-b border-[#C5C5D5] bg-[#EEEDF6] px-4 py-6 text-center dark:border-[#444653] dark:bg-[#1E1F26]">
          <Film className="h-6 w-6 text-[#0F766E] dark:text-[#61DE8A]" />
          <span className="text-xs font-bold">
            Apple ProRes 422 HQ (.mov) Master Ready
          </span>
          <span className="font-code text-[10px] text-[#444653] tabular-nums dark:text-[#C5C5D5]">
            2160×3840 · 60fps · 10-bit 4:2:2 · Import into NLE
          </span>
        </div>
      ) : (
        <div
          className={`relative mx-auto aspect-[9/16] bg-black ${
            compact ? 'max-h-[240px]' : 'max-h-[340px]'
          }`}
        >
          {isGif ? (
            <img
              src={videoUrl}
              alt="Rendered animated GIF preview"
              className="h-full w-full object-contain"
            />
          ) : (
            <video
              key={videoUrl}
              src={videoUrl}
              controls
              playsInline
              onError={() => setVideoPlaybackFailed(true)}
              className="h-full w-full object-contain"
            >
              Your browser does not support video playback.
            </video>
          )}
        </div>
      )}

      {/* Ready Summary & Forced Blob Download */}
      <div className="space-y-2.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#006D37] dark:text-[#61DE8A]" />
            <span className="text-xs font-bold">Your Reel is Ready!</span>
          </div>
          {fileSizeBytes !== undefined && (
            <span className="font-code text-[11px] font-semibold tabular-nums text-[#3953BD] dark:text-[#B9C3FF]">
              {formatFileSize(fileSizeBytes)}
            </span>
          )}
        </div>

        {codecLabel && (
          <p className="font-code truncate text-[10px] text-[#444653] dark:text-[#C5C5D5]">
            {codecLabel}
          </p>
        )}

        {downloadError && (
          <div className="rounded border border-[#BA1A1A]/40 bg-[#BA1A1A]/10 px-2.5 py-1.5 text-[11px] text-[#BA1A1A] dark:border-[#FFB4AB]/40 dark:bg-[#FFB4AB]/10 dark:text-[#FFB4AB]">
            {downloadError}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={isDownloading}
          className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#006D37] px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-65 dark:bg-[#61DE8A] dark:text-[#00391A]"
        >
          {isDownloading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Downloading...</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" />
              <span>
                Download {isGif ? 'GIF' : isZip ? 'ZIP' : isMov ? 'MOV' : 'MP4'}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
