import { Check, Copy, Layers, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { ARCHITECTURE_BLUEPRINTS } from '../data/architectureBlueprints';

interface BlueprintsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyPresetAction: (blueprintId: string) => void;
}

export function BlueprintsDrawer({
  isOpen,
  onClose,
  onApplyPresetAction,
}: BlueprintsDrawerProps) {
  const [activeId, setActiveId] = useState<string>(ARCHITECTURE_BLUEPRINTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeBlueprint =
    ARCHITECTURE_BLUEPRINTS.find((b) => b.id === activeId) ??
    ARCHITECTURE_BLUEPRINTS[0];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Architecture Blueprints"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#C5C5D5] bg-[#FBF8FF] text-[#1A1B22] shadow-2xl dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C5C5D5] px-5 py-4 dark:border-[#444653]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-headline text-base font-bold">
                System Architecture Blueprints
              </h2>
              <p className="text-xs text-[#444653] dark:text-[#C5C5D5]">
                6 motion-rendering specs integrated into DeenTech Animator
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close blueprints drawer"
            className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] text-[#1A1B22] transition hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#292931] dark:text-[#E3E1EB] dark:hover:bg-[#34343C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Blueprint Selector Grid */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-[#C5C5D5] bg-[#F4F2FC] p-3 sm:grid-cols-3 dark:border-[#444653] dark:bg-[#121319]">
          {ARCHITECTURE_BLUEPRINTS.map((bp, index) => {
            const active = bp.id === activeBlueprint.id;
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => setActiveId(bp.id)}
                className={`min-h-[40px] cursor-pointer rounded-md border px-3 py-2 text-left text-xs font-semibold transition whitespace-nowrap truncate ${
                  active
                    ? 'border-[#3953BD] bg-[#3953BD] text-white dark:border-[#B9C3FF] dark:bg-[#B9C3FF] dark:text-[#002388]'
                    : 'border-[#C5C5D5] bg-[#EEEDF6] text-[#1A1B22] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB] dark:hover:bg-[#292931]'
                }`}
              >
                0{index + 1}. {bp.title}
              </button>
            );
          })}
        </div>

        {/* Active Blueprint Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#444653] dark:text-[#C5C5D5]">
              <span className="font-code font-medium text-[#3953BD] dark:text-[#B9C3FF]">
                {activeBlueprint.sourceLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeBlueprint.subtitle}</span>
            </div>
            <h3 className="font-headline mt-1.5 text-xl font-bold">
              {activeBlueprint.title}
            </h3>
          </div>

          <ul className="space-y-2.5">
            {activeBlueprint.highlights.map((item) => (
              <li
                key={item}
                className="rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] px-3.5 py-2.5 text-xs leading-relaxed text-[#1A1B22] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB]"
              >
                {item}
              </li>
            ))}
          </ul>

          <div className="rounded-lg border border-[#C5C5D5] bg-[#F4F2FC] p-3.5 dark:border-[#444653] dark:bg-[#121319]">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                Reference Configuration
              </span>
              <button
                type="button"
                onClick={() => handleCopy(activeBlueprint.id, activeBlueprint.codeSnippet)}
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded border border-[#C5C5D5] bg-[#EEEDF6] px-2.5 py-1 text-xs font-semibold text-[#1A1B22] hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#292931] dark:text-[#E3E1EB]"
              >
                {copiedId === activeBlueprint.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#006D37] dark:text-[#61DE8A]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="font-code overflow-x-auto text-[11px] leading-relaxed text-[#006D37] dark:text-[#61DE8A]">
              {activeBlueprint.codeSnippet}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#C5C5D5] px-5 py-3.5 dark:border-[#444653]">
          <span className="text-xs text-[#444653] dark:text-[#C5C5D5]">
            Live Studio Integration Ready
          </span>
          <div className="flex items-center gap-2">
            {activeBlueprint.presetActionLabel && (
              <button
                type="button"
                onClick={() => {
                  onApplyPresetAction(activeBlueprint.id);
                  onClose();
                }}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#006D37] px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 dark:bg-[#61DE8A] dark:text-[#00391A]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{activeBlueprint.presetActionLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] cursor-pointer rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] px-4 py-2 text-xs font-semibold text-[#1A1B22] hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#292931] dark:text-[#E3E1EB]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
