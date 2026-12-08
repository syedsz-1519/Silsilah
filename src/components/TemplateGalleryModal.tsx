import { X } from 'lucide-react';
import { useState } from 'react';
import {
  GSAP_PRESET_TEMPLATES,
  type GSAPPresetTemplate,
} from '../data/gsapTemplates';
import { STUDIO_TEMPLATES, type StudioTemplate } from '../data/templates';

interface TemplateGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectStoryboardTemplate: (template: StudioTemplate) => void;
  onSelectGSAPTemplate: (preset: GSAPPresetTemplate) => void;
}

const CATEGORIES = [
  'All',
  'Deen+Tech Fusion',
  'Multi-Scene Reels',
  'Islamic Geometric',
  'Tech Code',
  'Quote Typography',
  'App Showcase',
  'Particle Flow',
] as const;

export function TemplateGalleryModal({
  isOpen,
  onClose,
  onSelectStoryboardTemplate,
  onSelectGSAPTemplate,
}: TemplateGalleryModalProps) {
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>('All');

  if (!isOpen) return null;

  const showStoryboard = filter === 'All' || filter === 'Multi-Scene Reels';
  const filteredGSAP =
    filter === 'All'
      ? GSAP_PRESET_TEMPLATES
      : filter === 'Multi-Scene Reels'
        ? []
        : GSAP_PRESET_TEMPLATES.filter((t) => t.category === filter);

  const totalCount =
    (showStoryboard ? STUDIO_TEMPLATES.length : 0) + filteredGSAP.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Template Gallery"
    >
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#C5C5D5] bg-[#FBF8FF] text-[#1A1B22] shadow-2xl dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C5C5D5] bg-[#F4F2FC] px-5 py-4 dark:border-[#444653] dark:bg-[#121319]">
          <div>
            <h2 className="font-headline text-lg font-extrabold">
              Islamic-Tech Template Gallery ({totalCount})
            </h2>
            <p className="mt-0.5 text-xs text-[#444653] dark:text-[#C5C5D5]">
              {GSAP_PRESET_TEMPLATES.length} GSAP presets across 10 engines +{' '}
              {STUDIO_TEMPLATES.length} multi-scene 9:16 Reels
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close template gallery"
            className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-[#C5C5D5] bg-[#EEEDF6] px-5 py-3 dark:border-[#444653] dark:bg-[#121319]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`min-h-[34px] cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                filter === cat
                  ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                  : 'border border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:text-[#1A1B22] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {showStoryboard &&
            STUDIO_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  onSelectStoryboardTemplate(tpl);
                  onClose();
                }}
                className="flex cursor-pointer flex-col justify-between rounded-xl border border-[#735C00]/40 bg-[#F4F2FC] p-4 text-left transition hover:border-[#735C00] dark:border-[#E5C457]/40 dark:bg-[#1E1F26] dark:hover:border-[#E5C457]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#735C00] dark:text-[#E5C457]">
                    <span>Multi-Scene Canvas</span>
                    <span className="font-code tabular-nums">
                      {tpl.durationLabel}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold">{tpl.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#444653] dark:text-[#C5C5D5]">
                    {tpl.description}
                  </p>
                </div>
                <span className="mt-3 text-xs font-bold text-[#006D37] dark:text-[#61DE8A]">
                  Load Storyboard →
                </span>
              </button>
            ))}

          {filteredGSAP.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onSelectGSAPTemplate(preset);
                onClose();
              }}
              className="flex cursor-pointer flex-col justify-between rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 text-left transition hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:border-[#B9C3FF]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#444653] dark:text-[#C5C5D5]">
                  <span>{preset.category}</span>
                  <span className="font-code tabular-nums">
                    {preset.durationSec}s · 60fps
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-bold">{preset.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#444653] dark:text-[#C5C5D5]">
                  {preset.description}
                </p>
              </div>
              <span className="mt-3 text-xs font-bold text-[#3953BD] dark:text-[#B9C3FF]">
                Open in Studio Stage →
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
