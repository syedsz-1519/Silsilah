import { Rocket } from 'lucide-react';

interface StudioHeaderProps {
  primaryActionLabel: string;
  onOpenTemplates: () => void;
  onOpenAudio: () => void;
  onOpenQA: () => void;
  onOpenBlueprints: () => void;
  onOpenCloudReels: () => void;
  onPrimaryAction: () => void;
}

export function StudioHeader({
  primaryActionLabel,
  onOpenTemplates,
  onOpenAudio,
  onOpenQA,
  onOpenBlueprints,
  onOpenCloudReels,
  onPrimaryAction,
}: StudioHeaderProps) {
  return (
    <header className="sticky top-0 z-40 h-[52px] shrink-0 border-b border-[#C5C5D5] bg-[#F4F2FC]/95 backdrop-blur-md dark:border-[#444653] dark:bg-[#1A1B22]/95">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#667eea] to-[#764ba2]"
            aria-hidden="true"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M14.5 3.5a8.5 8.5 0 1 0 6 14.5A7 7 0 0 1 14.5 3.5Z"
                fill="#f6d365"
              />
              <polygon points="12,8.5 18.5,12 12,15.5" fill="#ffffff" />
            </svg>
          </div>
          <span className="font-headline text-sm font-bold tracking-tight text-[#1A1B22] dark:text-[#E3E1EB]">
            DeenTech Animator
          </span>
        </div>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav
          className="hidden items-center gap-6 text-xs font-semibold text-[#444653] md:flex dark:text-[#C5C5D5]"
          aria-label="Studio navigation"
        >
          <button
            type="button"
            onClick={onOpenTemplates}
            className="cursor-pointer transition-colors hover:text-[#1A1B22] hover:underline underline-offset-8 whitespace-nowrap shrink-0 dark:hover:text-[#E3E1EB]"
          >
            Templates
          </button>
          <button
            type="button"
            onClick={onOpenAudio}
            className="cursor-pointer transition-colors hover:text-[#1A1B22] hover:underline underline-offset-8 whitespace-nowrap shrink-0 dark:hover:text-[#E3E1EB]"
          >
            Audio
          </button>
          <button
            type="button"
            onClick={onOpenQA}
            className="cursor-pointer transition-colors hover:text-[#1A1B22] hover:underline underline-offset-8 whitespace-nowrap shrink-0 dark:hover:text-[#E3E1EB]"
          >
            QA Check
          </button>
          <button
            type="button"
            onClick={onOpenBlueprints}
            className="cursor-pointer transition-colors hover:text-[#1A1B22] hover:underline underline-offset-8 whitespace-nowrap shrink-0 dark:hover:text-[#E3E1EB]"
          >
            Blueprints
          </button>
          <button
            type="button"
            onClick={onOpenCloudReels}
            className="cursor-pointer transition-colors hover:text-[#1A1B22] hover:underline underline-offset-8 whitespace-nowrap shrink-0 dark:hover:text-[#E3E1EB]"
          >
            Cloud Reels
          </button>
        </nav>

        {/* Zone 3: Primary Action CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg bg-[#3953BD] px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 active:scale-95 whitespace-nowrap shrink-0 dark:bg-[#B9C3FF] dark:text-[#002388]"
          >
            <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{primaryActionLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
