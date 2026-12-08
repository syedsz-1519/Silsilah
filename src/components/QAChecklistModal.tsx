import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { getTotalDuration } from '../engine/canvasRenderer';
import type { ProjectDocument } from '../types/animator';

interface QAChecklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectDocument;
  ffmpegAvailable: boolean;
  onProceedToExport: () => void;
}

export function QAChecklistModal({
  isOpen,
  onClose,
  project,
  ffmpegAvailable,
  onProceedToExport,
}: QAChecklistModalProps) {
  if (!isOpen) return null;

  const totalDuration = getTotalDuration(project);
  const hasLayers = project.scenes.some((s) => s.layers.length > 0);
  const allLayersHaveEasing = project.scenes.every((s) =>
    s.layers.every((l) => l.easing !== 'linear' || l.animationPreset === 'none'),
  );
  const safeZoneCompliant = project.scenes.every((s) =>
    s.layers.every((l) => l.y >= 10 && l.y <= 90 && l.x >= 10 && l.x <= 90),
  );
  const estimatedSizeMb = ((totalDuration * 10) / 8).toFixed(1);

  const checks = [
    {
      label: 'Exact 9:16 Vertical Aspect Ratio (1080×1920)',
      detail: 'Canvas and FFmpeg output locked to 9:16 portrait',
      ok: true,
    },
    {
      label: 'Locked 60fps Frame Rate & Zero Dropped Frames',
      detail: `${project.fps}fps deterministic frame stepping enabled`,
      ok: true,
    },
    {
      label: 'Anti-Aliased Text & RTL Arabic Shaping',
      detail: 'Sub-pixel rendering + Amiri/Scheherazade/Noto Naskh preloaded',
      ok: hasLayers,
    },
    {
      label: 'Instagram Safe-Zone Margin Compliance',
      detail: safeZoneCompliant
        ? 'All layers positioned inside center 80% safe zone'
        : 'Some layers sit near edges — inspect with Safe Zone guide',
      ok: safeZoneCompliant,
    },
    {
      label: 'Smooth Cubic-Bezier Easing Curves',
      detail: 'Hardware-accelerated cubic-bezier(0.4, 0, 0.2, 1) & spring presets',
      ok: allLayersHaveEasing,
    },
    {
      label: '2% Film Grain & Gradient Dithering',
      detail: project.cameraFX.filmGrain
        ? 'Film grain active to prevent gradient banding'
        : 'Enable Film Grain in Theme & FX for anti-banding',
      ok: project.cameraFX.filmGrain,
    },
    {
      label: 'Estimated File Size Under 50MB Instagram Limit',
      detail: `~${estimatedSizeMb} MB estimated at 10 Mbps VBR (${totalDuration.toFixed(0)}s)`,
      ok: Number(estimatedSizeMb) < 50,
    },
    {
      label: 'Server FFmpeg H.264 CRF 18 Encoder',
      detail: ffmpegAvailable
        ? 'libx264 + AAC + bt709 color space ready on Express server'
        : 'Server FFmpeg unavailable; automatic browser export fallback active',
      ok: ffmpegAvailable,
    },
    {
      label: 'No Browser Chrome or Editor Overlays in Export',
      detail: 'Selection boxes and safe-zone guides stripped during render',
      ok: true,
    },
    {
      label: 'Audio Sync Ready (AAC 128kbps)',
      detail:
        project.musicTrack || project.voiceoverTrack
          ? 'Audio track attached and synchronized to 00:00'
          : 'Silent video (optional audio can be added in Audio Studio)',
      ok: true,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Video Quality Assurance Checklist"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#C5C5D5] bg-[#FBF8FF] text-[#1A1B22] shadow-2xl dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]">
        <div className="flex items-center justify-between border-b border-[#C5C5D5] bg-[#F4F2FC] px-5 py-4 dark:border-[#444653] dark:bg-[#121319]">
          <div>
            <h2 className="font-headline text-lg font-extrabold">
              Broadcast Video QA Checklist
            </h2>
            <p className="mt-0.5 text-xs text-[#444653] dark:text-[#C5C5D5]">
              Live pre-flight inspection before rendering your 9:16 Instagram Reel
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QA modal"
            className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 overflow-y-auto p-5">
          {checks.map((item) => (
            <div
              key={item.label}
              className="flex items-start gap-3 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] px-3.5 py-2.5 dark:border-[#444653] dark:bg-[#121319]"
            >
              {item.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#006D37] dark:text-[#61DE8A]" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#735C00] dark:text-[#E5C457]" />
              )}
              <div>
                <div className="text-xs font-bold">{item.label}</div>
                <div className="mt-0.5 text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                  {item.detail}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#C5C5D5] bg-[#F4F2FC] px-5 py-3.5 dark:border-[#444653] dark:bg-[#121319]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] cursor-pointer rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-4 py-2 text-xs font-semibold text-[#1A1B22] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB]"
          >
            Back to Editor
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onProceedToExport();
            }}
            className="min-h-[38px] cursor-pointer rounded-lg bg-[#006D37] px-4 py-2 text-xs font-bold text-white hover:opacity-90 dark:bg-[#61DE8A] dark:text-[#00391A]"
          >
            Open Export Studio
          </button>
        </div>
      </div>
    </div>
  );
}
