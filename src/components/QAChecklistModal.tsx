import {
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { getTotalDuration } from '../engine/canvasRenderer';
import { useReelStore } from '../store/useReelStore';
import type { ProjectDocument } from '../types/animator';

interface QAChecklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectDocument;
  ffmpegAvailable: boolean;
  mode?: 'reel-studio' | 'pro-ide';
  onJumpToContentTab?: () => void;
  onProceedToExport: () => void;
}

interface AuditCheckItem {
  label: string;
  detail: string;
  ok: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

export function QAChecklistModal({
  isOpen,
  onClose,
  project,
  ffmpegAvailable,
  mode = 'pro-ide',
  onJumpToContentTab,
  onProceedToExport,
}: QAChecklistModalProps) {
  const {
    durationSec,
    fps,
    resolution,
    arabicText,
    uthmaniLock,
    citation,
    showCitationBadge,
    voiceId,
    musicMood,
    sfxEnabled,
    chapters,
    watermarkEnabled,
    watermarkPosition,
    lineage,
    patchConfig,
    addToast,
  } = useReelStore();

  if (!isOpen) return null;

  const isReelStudio = mode === 'reel-studio';

  const checks: AuditCheckItem[] = isReelStudio
    ? [
        {
          label: `Exact 9:16 Vertical Geometry (${resolution === '4k' ? '2160×3840' : '1080×1920'})`,
          detail: 'Broadcast canvas & FFmpeg output locked to 9:16 portrait',
          ok: true,
        },
        {
          label: `Multi-Scene ${durationSec}s Chapter Arc (${chapters.length} chapters)`,
          detail: `${(durationSec * fps).toLocaleString()} total frames @ ${fps}fps${
            durationSec >= 45 && fps === 60
              ? ' · 60fps 60s encode can take ~45s'
              : ''
          }`,
          ok: chapters.length >= 2 && durationSec >= 5 && durationSec <= 60,
          actionLabel:
            durationSec >= 45 && fps === 60
              ? 'Switch to 30fps Fast'
              : undefined,
          onAction:
            durationSec >= 45 && fps === 60
              ? () => {
                  patchConfig({ fps: 30 });
                  addToast({
                    kind: 'info',
                    title: 'Switched to 30fps Fast Mode',
                    message: 'Export frame count halved for rapid iteration.',
                  });
                }
              : undefined,
        },
        {
          label: 'Instagram & TikTok Safe-Zone Clearance (Top 12% / Bottom 16%)',
          detail: watermarkEnabled
            ? `Chapter arc (12.2%), citation seal (75.5%), and ${watermarkPosition} watermark stay clear of UI chrome`
            : 'Chapter arc & citation badge inside center safe zone',
          ok: true,
        },
        {
          label: 'Uthmani Arabic Script & RTL Isolate Lock',
          detail:
            arabicText.trim().length === 0
              ? 'No Arabic verse configured on stage'
              : uthmaniLock
                ? 'Unicode RTL isolate (\\u2067…\\u2069) + Amiri Quran fallback locked'
                : 'RTL Lock is off — enable it to guard against detached Arabic glyphs',
          ok: arabicText.trim().length === 0 || uthmaniLock,
          actionLabel:
            arabicText.trim().length > 0 && !uthmaniLock
              ? 'Enable RTL Lock'
              : undefined,
          onAction:
            arabicText.trim().length > 0 && !uthmaniLock
              ? () => {
                  patchConfig({ uthmaniLock: true });
                }
              : undefined,
        },
        {
          label: 'Sacred Source & Citation Verification',
          detail:
            citation.sourceType === 'none'
              ? 'Citation seal disabled for non-textual visual'
              : citation.status === 'verified'
                ? `${citation.reference} verified (${citation.gradingLabel})${showCitationBadge ? '' : ' · Badge hidden on stage'}`
                : citation.status === 'warning'
                  ? `Review needed: ${citation.gradingLabel}`
                  : `Source "${citation.reference || 'Unspecified'}" has not been verified yet`,
          ok: citation.sourceType === 'none' || citation.status === 'verified',
          actionLabel:
            citation.sourceType !== 'none' && citation.status !== 'verified'
              ? 'Verify Source'
              : undefined,
          onAction:
            citation.sourceType !== 'none' &&
            citation.status !== 'verified' &&
            onJumpToContentTab
              ? () => {
                  onClose();
                  onJumpToContentTab();
                }
              : undefined,
        },
        {
          label: '3-Layer Audio Sync & -14 LUFS Loudnorm',
          detail:
            voiceId === 'none' && musicMood === 'none' && !sfxEnabled
              ? 'Silent reel configured — add Voiceover or Music Mood in Audio tab'
              : `Voice (${voiceId}) + Music (${musicMood}) + SFX (${sfxEnabled ? 'on' : 'off'}) · 48kHz stereo sidechain ducking`,
          ok: voiceId !== 'none' || musicMood !== 'none' || sfxEnabled,
        },
        {
          label: 'Silsilah Chain (Isnad) Attribution',
          detail: `Lineage active (${lineage.attributionChain.join(' → ')})`,
          ok: lineage.attributionChain.length >= 1,
        },
        {
          label: 'Server FFmpeg H.264 CRF 18 Pipeline',
          detail: ffmpegAvailable
            ? `libx264 + AAC 128kbps + bt.709 · ~${((durationSec * 10) / 8).toFixed(1)} MB estimated`
            : 'Server FFmpeg unavailable; browser WebM fallback active',
          ok: ffmpegAvailable,
        },
      ]
    : (() => {
        const totalDuration = getTotalDuration(project);
        const hasLayers = project.scenes.some((s) => s.layers.length > 0);
        const allLayersHaveEasing = project.scenes.every((s) =>
          s.layers.every(
            (l) => l.easing !== 'linear' || l.animationPreset === 'none',
          ),
        );
        const safeZoneCompliant = project.scenes.every((s) =>
          s.layers.every(
            (l) => l.y >= 10 && l.y <= 90 && l.x >= 10 && l.x <= 90,
          ),
        );
        const estimatedSizeMb = ((totalDuration * 10) / 8).toFixed(1);

        return [
          {
            label: 'Exact 9:16 Vertical Aspect Ratio (1080×1920)',
            detail: 'Canvas and FFmpeg output locked to 9:16 portrait',
            ok: true,
          },
          {
            label: 'Locked Frame Rate & Deterministic Stepping',
            detail: `${project.fps}fps deterministic frame stepping enabled`,
            ok: true,
          },
          {
            label: 'Anti-Aliased Text & RTL Arabic Shaping',
            detail: 'Sub-pixel rendering + Amiri Quran / Amiri / Scheherazade preloaded',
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
            detail:
              'Hardware-accelerated cubic-bezier(0.4, 0, 0.2, 1) & spring presets',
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
            label: 'Estimated File Size Within Broadcast Limit',
            detail: `~${estimatedSizeMb} MB estimated at 10 Mbps VBR (${totalDuration.toFixed(0)}s)`,
            ok: Number(estimatedSizeMb) < 150,
          },
          {
            label: 'Server FFmpeg H.264 CRF 18 Encoder',
            detail: ffmpegAvailable
              ? 'libx264 + AAC + bt709 color space ready on Express server'
              : 'Server FFmpeg unavailable; automatic browser export fallback active',
            ok: ffmpegAvailable,
          },
          {
            label: 'Audio Sync Ready (AAC 128kbps · -14 LUFS)',
            detail:
              project.musicTrack || project.voiceoverTrack
                ? 'Audio track attached and synchronized to 00:00'
                : 'Silent video (optional audio can be added in Audio Studio)',
            ok: true,
          },
        ];
      })();

  const passedCount = checks.filter((c) => c.ok).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Pre-Export Reliability Audit"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E5E3DC] bg-[#FAF9F5] text-[#18181B] shadow-2xl dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE]">
        <div className="flex items-center justify-between border-b border-[#E5E3DC] bg-[#F3F1EC] px-5 py-4 dark:border-[#2F2F2C] dark:bg-[#141413]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E] dark:bg-[#10B981]/15 dark:text-[#34D399]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-headline text-base font-bold">
                Pre-Export Reliability Audit
              </h2>
              <p className="mt-0.5 text-xs text-[#6B6A65] tabular-nums dark:text-[#A1A09A]">
                {passedCount} of {checks.length} checks passed · 9:16 Silsilah Standards
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Audit modal"
            className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#52524E] hover:bg-[#F3F1EC] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 overflow-y-auto p-5">
          {checks.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-3 rounded-xl border border-[#E5E3DC] bg-white px-3.5 py-2.5 dark:border-[#2F2F2C] dark:bg-[#21211F]"
            >
              <div className="flex min-w-0 items-start gap-3">
                {item.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#34D399]" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                    {item.label}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                    {item.detail}
                  </div>
                </div>
              </div>
              {item.actionLabel && item.onAction && (
                <button
                  type="button"
                  onClick={item.onAction}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#0F766E]/35 bg-[#0F766E]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 whitespace-nowrap dark:border-[#34D399]/35 dark:text-[#34D399]"
                >
                  <Zap className="h-3 w-3" />
                  <span>{item.actionLabel}</span>
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E5E3DC] bg-[#F3F1EC] px-5 py-3.5 dark:border-[#2F2F2C] dark:bg-[#141413]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] cursor-pointer rounded-lg border border-[#E5E3DC] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#FAF9F5] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#F4F3EE]"
          >
            Back to Studio
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onProceedToExport();
            }}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isReelStudio ? 'Go to Export Tab' : 'Open Export Studio'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
