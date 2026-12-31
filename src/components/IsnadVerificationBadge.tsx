import {
  AlertTriangle,
  BadgeCheck,
  BookOpenCheck,
  Globe2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type {
  DossierProvenance,
  NarratorReliabilityTier,
} from '../data/classicalNarrators';
import { REDUCED_FADE_TRANSITION } from '../lib/motionPresets';

export interface IsnadVerificationBadgeProps {
  tier: NarratorReliabilityTier;
  reliabilityLabel: string;
  provenance: DossierProvenance;
  isPending?: boolean;
  verdictCount?: number;
  teacherCount?: number;
  studentCount?: number;
  checkedAt?: string;
}

interface BadgeStyleConfig {
  shortLabel: string;
  statusTag: string;
  surfaceClass: string;
  iconClass: string;
  isAuthenticated: boolean;
  isWarning: boolean;
}

function getBadgeConfig(
  tier: NarratorReliabilityTier,
  isPending: boolean,
): BadgeStyleConfig {
  if (isPending || tier === 'review') {
    return {
      shortLabel: isPending ? 'Pending Verification' : 'Review Grading',
      statusTag: isPending ? 'Unchecked' : 'Needs Review',
      surfaceClass:
        'border-amber-500/40 bg-amber-500/8 text-amber-800 hover:bg-amber-500/14 dark:border-amber-400/35 dark:bg-amber-400/10 dark:text-amber-300 dark:hover:bg-amber-400/16',
      iconClass: 'text-amber-600 dark:text-amber-300',
      isAuthenticated: false,
      isWarning: true,
    };
  }

  switch (tier) {
    case 'mutawatir':
      return {
        shortLabel: 'Authenticated Isnad · Mutawatir',
        statusTag: 'Mass-Transmitted',
        surfaceClass:
          'border-[#0F766E]/40 bg-[#0F766E]/8 text-[#0F766E] hover:bg-[#0F766E]/14 dark:border-[#34D399]/40 dark:bg-[#10B981]/12 dark:text-[#34D399] dark:hover:bg-[#10B981]/18',
        iconClass: 'text-[#0F766E] dark:text-[#34D399]',
        isAuthenticated: true,
        isWarning: false,
      };
    case 'sahabi':
      return {
        shortLabel: 'Authenticated Isnad · Sahabi',
        statusTag: 'Unanimously ‘Adl',
        surfaceClass:
          'border-[#8A6A00]/35 bg-[#8A6A00]/8 text-[#7C5E00] hover:bg-[#8A6A00]/14 dark:border-[#E5C457]/35 dark:bg-[#E5C457]/12 dark:text-[#E5C457] dark:hover:bg-[#E5C457]/18',
        iconClass: 'text-[#8A6A00] dark:text-[#E5C457]',
        isAuthenticated: true,
        isWarning: false,
      };
    case 'thiqah-thabt':
      return {
        shortLabel: 'Authenticated Isnad · Thiqah Thabt',
        statusTag: 'Firmly Reliable',
        surfaceClass:
          'border-[#0F766E]/40 bg-[#0F766E]/8 text-[#0F766E] hover:bg-[#0F766E]/14 dark:border-[#34D399]/40 dark:bg-[#10B981]/12 dark:text-[#34D399] dark:hover:bg-[#10B981]/18',
        iconClass: 'text-[#0F766E] dark:text-[#34D399]',
        isAuthenticated: true,
        isWarning: false,
      };
    case 'thiqah':
      return {
        shortLabel: 'Authenticated Isnad · Thiqah',
        statusTag: 'Trustworthy',
        surfaceClass:
          'border-[#0F766E]/35 bg-[#0F766E]/7 text-[#0F766E] hover:bg-[#0F766E]/13 dark:border-[#34D399]/35 dark:bg-[#10B981]/10 dark:text-[#34D399] dark:hover:bg-[#10B981]/16',
        iconClass: 'text-[#0F766E] dark:text-[#34D399]',
        isAuthenticated: true,
        isWarning: false,
      };
    case 'saduq':
    default:
      return {
        shortLabel: 'Verified Isnad · Saduq',
        statusTag: 'Truthful',
        surfaceClass:
          'border-[#3953BD]/35 bg-[#3953BD]/8 text-[#2F47A8] hover:bg-[#3953BD]/14 dark:border-[#B9C3FF]/35 dark:bg-[#3953BD]/20 dark:text-[#B9C3FF] dark:hover:bg-[#3953BD]/28',
        iconClass: 'text-[#3953BD] dark:text-[#B9C3FF]',
        isAuthenticated: true,
        isWarning: false,
      };
  }
}

export function IsnadVerificationBadge({
  tier,
  reliabilityLabel,
  provenance,
  isPending = false,
  verdictCount = 0,
  teacherCount = 0,
  studentCount = 0,
  checkedAt,
}: IsnadVerificationBadgeProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const config = getBadgeConfig(tier, isPending);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  const formattedCheckedAt = checkedAt
    ? new Date(checkedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <div ref={containerRef} className="relative inline-flex max-w-full flex-col">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`${config.shortLabel} — click to inspect Isnad verification details`}
        className={`inline-flex min-h-[28px] max-w-full cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none ${config.surfaceClass}`}
      >
        {config.isWarning ? (
          <AlertTriangle className={`h-3.5 w-3.5 shrink-0 ${config.iconClass}`} />
        ) : config.isAuthenticated ? (
          <BadgeCheck className={`h-3.5 w-3.5 shrink-0 ${config.iconClass}`} />
        ) : (
          <ShieldCheck className={`h-3.5 w-3.5 shrink-0 ${config.iconClass}`} />
        )}
        <span className="truncate">{config.shortLabel}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Isnad verification details"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 6, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 4, scale: 0.98 }
            }
            transition={
              prefersReducedMotion
                ? REDUCED_FADE_TRANSITION
                : { duration: 0.14, ease: [0.16, 1, 0.3, 1] }
            }
            className="absolute top-full left-0 z-40 mt-2 w-72 rounded-xl border border-[#E5E3DC] bg-white p-3.5 text-left shadow-xl sm:w-80 dark:border-[#2F2F2C] dark:bg-[#21211F]"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#E5E3DC] pb-2.5 dark:border-[#2F2F2C]">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  Isnad Verification Record
                </p>
                <p className={`text-[11px] font-medium ${config.iconClass}`}>
                  {reliabilityLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close verification details"
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#6B6A65] hover:bg-[#F3F1EC] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#2F2F2C] dark:hover:text-[#F4F3EE]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <dl className="mt-2.5 space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Provenance</dt>
                <dd className="inline-flex items-center gap-1 font-medium text-[#18181B] dark:text-[#F4F3EE]">
                  {provenance === 'ai-grounded' ? (
                    <>
                      <Globe2 className="h-3 w-3 text-[#3953BD] dark:text-[#B9C3FF]" />
                      <span>Search-Grounded Lookup</span>
                    </>
                  ) : isPending ? (
                    <span>Unlisted Entry</span>
                  ) : (
                    <>
                      <BookOpenCheck className="h-3 w-3 text-[#0F766E] dark:text-[#34D399]" />
                      <span>Curated Classical</span>
                    </>
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Classification</dt>
                <dd className="font-code font-medium text-[#18181B] dark:text-[#F4F3EE]">
                  {config.statusTag}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Evidence</dt>
                <dd className="font-code tabular-nums text-[#18181B] dark:text-[#F4F3EE]">
                  {verdictCount} {verdictCount === 1 ? 'verdict' : 'verdicts'} ·{' '}
                  {teacherCount}↑ / {studentCount}↓ links
                </dd>
              </div>

              {formattedCheckedAt && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Last checked</dt>
                  <dd className="font-code tabular-nums text-[#52524E] dark:text-[#C5C3BC]">
                    {formattedCheckedAt}
                  </dd>
                </div>
              )}
            </dl>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
