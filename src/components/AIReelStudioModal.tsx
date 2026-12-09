import { Loader2, Play, Sparkles, Wand2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  getBackdropMotion,
  getModalPanelMotion,
  getStageOverlayMotion,
} from '../lib/motionPresets';

export interface AIVideoSpec {
  templateId: string;
  headline: string;
  subtitle: string;
  arabicText: string;
  codeSnippet?: string;
  ctaLabel?: string;
  characterDescription?: string;
  characterSeed: number;
  backgroundElements?: string[];
  colorPalette?: string[];
  animationSequence?: {
    type: string;
    target: string;
    content?: string;
    duration?: number;
  }[];
  duration: number;
  promptText?: string;
}

interface AIReelStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  aiDirectorAvailable: boolean;
  onApplySpec: (spec: AIVideoSpec, options?: { autoRender?: boolean }) => void;
}

const SAMPLE_PROMPTS = [
  {
    label: 'Digital Scholar + Code',
    prompt:
      'Ek video jisme ek developer Quran padh raha ho aur background mein code chal raha ho with glowing verses',
  },
  {
    label: 'Ayah & Network Graph',
    prompt:
      'Split screen Arabic calligraphy of Ummah unity syncing with a glowing distributed node network graph',
  },
  {
    label: 'Masjid Circuit Future',
    prompt:
      'Futuristic masjid outline built from PCB circuit traces with electricity pulses rising to the minaret',
  },
  {
    label: 'Halal Tech Stack',
    prompt:
      'Isometric 3D Islamic geometric blocks stacking Python, React, TypeScript, and Ethical AI with impact rings',
  },
];

export function AIReelStudioModal({
  isOpen,
  onClose,
  aiDirectorAvailable,
  onApplySpec,
}: AIReelStudioModalProps) {
  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[0].prompt);
  const [characterSeed, setCharacterSeed] = useState<number>(12345);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedSpec, setGeneratedSpec] = useState<AIVideoSpec | null>(null);

  const prefersReducedMotion = Boolean(useReducedMotion());
  const backdropMotion = getBackdropMotion(prefersReducedMotion);
  const panelMotion = getModalPanelMotion(prefersReducedMotion);
  const cardMotion = getStageOverlayMotion(prefersReducedMotion);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setError('Please enter a prompt describing your Islamic-Tech Reel.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/video-spec', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          characterSeed,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        spec?: AIVideoSpec;
        error?: string;
      };

      if (!res.ok || !payload.spec) {
        throw new Error(
          payload.error || 'AI Reel Director could not generate a spec.',
        );
      }

      setGeneratedSpec({
        ...payload.spec,
        characterSeed: Number(payload.spec.characterSeed) || characterSeed,
        promptText: trimmed,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to reach AI Reel Director.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="ai-reel-studio-backdrop"
          initial={backdropMotion.initial}
          animate={backdropMotion.animate}
          exit={backdropMotion.exit}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="AI Reel Studio"
        >
          <motion.div
            key="ai-reel-studio-panel"
            initial={panelMotion.initial}
            animate={panelMotion.animate}
            exit={panelMotion.exit}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#C5C5D5] bg-[#FBF8FF] text-[#1A1B22] shadow-2xl dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]"
          >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C5C5D5] bg-[#F4F2FC] px-5 py-4 dark:border-[#444653] dark:bg-[#121319]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3953BD]/15 text-[#3953BD] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]">
              <Wand2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-headline text-base font-bold">
                AI Reel Studio · Prompt-to-Spec Director
              </h2>
              <p className="text-xs text-[#444653] dark:text-[#C5C5D5]">
                Convert a natural-language prompt into a structured GSAP Reel spec &amp; consistent character seed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Reel Studio"
            className="flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          {!aiDirectorAvailable && (
            <div className="rounded-xl border border-[#735C00]/40 bg-[#E5C457]/15 px-3.5 py-2.5 text-xs text-[#735C00] dark:border-[#E5C457]/40 dark:text-[#E5C457]">
              Server Gemini API key is not configured yet. Set{' '}
              <span className="font-code font-semibold">GEMINI_API_KEY</span> in
              environment secrets to enable AI spec generation.
            </div>
          )}

          {/* Quick Example Prompts */}
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#444653] dark:text-[#C5C5D5]">
              Example Director Prompts
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setPrompt(item.prompt)}
                  className="min-h-[30px] cursor-pointer rounded-md border border-[#C5C5D5] bg-[#EEEDF6] px-2.5 py-1 text-[11px] font-semibold text-[#1A1B22] transition hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB] dark:hover:border-[#B9C3FF]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Prompt + Character Seed Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-3">
              <label
                htmlFor="ai-reel-prompt"
                className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]"
              >
                Describe your Reel (English, Roman Urdu, or Arabic cues)
              </label>
              <textarea
                id="ai-reel-prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the scene, character, verses, and tech concept..."
                className="w-full rounded-xl border border-[#C5C5D5] bg-[#EEEDF6] p-3 text-xs leading-relaxed text-[#1A1B22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB] dark:focus-visible:ring-[#B9C3FF]"
              />
            </div>

            <div className="flex flex-col justify-between gap-2">
              <div>
                <label
                  htmlFor="ai-char-seed"
                  className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]"
                >
                  Character Seed
                </label>
                <input
                  id="ai-char-seed"
                  type="number"
                  min={1}
                  max={999999}
                  value={characterSeed}
                  onChange={(e) =>
                    setCharacterSeed(
                      Math.max(1, Math.min(999999, Number(e.target.value) || 12345)),
                    )
                  }
                  className="font-code min-h-[38px] w-full rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] px-2.5 text-xs tabular-nums text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                />
                <p className="mt-1 text-[10px] text-[#444653] dark:text-[#C5C5D5]">
                  Locks vector face &amp; palette identity across renders.
                </p>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGenerate()}
                className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3953BD] px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#B9C3FF] dark:text-[#002388]"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Directing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Generate Spec</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[#BA1A1A]/40 bg-[#BA1A1A]/10 px-3.5 py-2.5 text-xs text-[#BA1A1A] dark:border-[#FFB4AB]/40 dark:bg-[#FFB4AB]/10 dark:text-[#FFB4AB]">
              {error}
            </div>
          )}

          {/* Generated Video Spec Output */}
          <AnimatePresence>
            {generatedSpec && (
              <motion.div
                key="ai-generated-spec-card"
                initial={cardMotion.initial}
                animate={cardMotion.animate}
                exit={cardMotion.exit}
                className="space-y-3 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 dark:border-[#444653] dark:bg-[#121319]"
              >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-code rounded bg-[#3953BD]/15 px-2 py-0.5 font-semibold text-[#3953BD] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]">
                    {generatedSpec.templateId}
                  </span>
                  <span className="font-code text-[#006D37] dark:text-[#61DE8A]">
                    char_{generatedSpec.characterSeed}
                  </span>
                  <span className="text-[#444653] dark:text-[#C5C5D5]">
                    · {generatedSpec.duration || 18}s @ 60fps
                  </span>
                </div>

                {Array.isArray(generatedSpec.colorPalette) &&
                  generatedSpec.colorPalette.length > 0 && (
                    <div className="flex items-center gap-1">
                      {generatedSpec.colorPalette.slice(0, 4).map((hex, i) => (
                        <span
                          key={`${hex}-${i}`}
                          title={hex}
                          className="h-4 w-4 rounded-full border border-[#C5C5D5] dark:border-[#444653]"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-3 dark:border-[#444653] dark:bg-[#1A1B22]">
                  <div className="text-[11px] font-semibold text-[#444653] dark:text-[#C5C5D5]">
                    Directed Stage Copy
                  </div>
                  <div className="mt-1 text-sm font-bold">
                    {generatedSpec.headline}
                  </div>
                  <div className="mt-0.5 text-xs text-[#444653] dark:text-[#C5C5D5]">
                    {generatedSpec.subtitle}
                  </div>
                  <div
                    dir="rtl"
                    className="font-arabic mt-2 text-base font-bold text-[#735C00] dark:text-[#E5C457]"
                  >
                    {generatedSpec.arabicText}
                  </div>
                </div>

                <div className="rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-3 dark:border-[#444653] dark:bg-[#1A1B22]">
                  <div className="text-[11px] font-semibold text-[#444653] dark:text-[#C5C5D5]">
                    Character Profile &amp; Sequence
                  </div>
                  <p className="mt-1 text-xs leading-relaxed">
                    {generatedSpec.characterDescription ||
                      `Consistent scholar profile tied to seed ${generatedSpec.characterSeed}`}
                  </p>
                  {Array.isArray(generatedSpec.animationSequence) &&
                    generatedSpec.animationSequence.length > 0 && (
                      <ul className="mt-2 space-y-1 font-code text-[10px] text-[#006D37] dark:text-[#61DE8A]">
                        {generatedSpec.animationSequence
                          .slice(0, 4)
                          .map((step, idx) => (
                            <li key={idx} className="truncate">
                              {idx + 1}. {step.type}({step.target}) ·{' '}
                              {step.duration ?? 1}s
                            </li>
                          ))}
                      </ul>
                    )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onApplySpec(generatedSpec, { autoRender: false });
                    onClose();
                  }}
                  className="min-h-[38px] cursor-pointer rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-4 py-1.5 text-xs font-semibold text-[#1A1B22] transition hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB]"
                >
                  Load into Studio Stage
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplySpec(generatedSpec, { autoRender: true });
                    onClose();
                  }}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#006D37] px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#61DE8A] dark:text-[#00391A]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Load &amp; Start CRF 18 Render</span>
                </button>
              </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
