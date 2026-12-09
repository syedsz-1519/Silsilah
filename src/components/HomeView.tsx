import {
  ArrowRight,
  Box,
  Film,
  Loader2,
  MessageSquare,
  PenTool,
  Wand2,
} from 'lucide-react';
import { useState } from 'react';
import { GSAP_PRESET_TEMPLATES } from '../data/gsapTemplates';
import { useReelStore } from '../store/useReelStore';

interface HomeViewProps {
  onOpenEditor: (autoGenerate?: boolean) => void;
  onBrowseTemplates: () => void;
  onOpenMediaLab?: () => void;
  onOpenWorlds?: () => void;
  onOpenLiveChat?: () => void;
}

const STARTER_PROMPTS = [
  {
    label: 'AI & Quran Memorization',
    prompt:
      'Explain how spaced-repetition AI algorithms assist Huffaz in revising Quran with consistency and Barakah.',
    templateId: 'gsap-fusion-ayah-algorithm',
  },
  {
    label: 'Code With Ihsaan',
    prompt:
      'A cinematic reel showing a Muslim software engineer building ethical AI with sincere Niyyah and Ihsaan.',
    templateId: 'gsap-fusion-digital-scholar',
  },
  {
    label: 'Halal Tech Stack',
    prompt:
      'Break down a modern ethical engineering stack combining Python AI, TypeScript, and privacy-first data.',
    templateId: 'gsap-fusion-halal-tech-stack',
  },
  {
    label: 'Masjid of the Future',
    prompt:
      'Visualize smart energy-efficient mosque architecture blending sacred Islamic geometry with clean silicon.',
    templateId: 'gsap-fusion-masjid-future',
  },
];

export function HomeView({
  onOpenEditor,
  onBrowseTemplates,
  onOpenMediaLab,
  onOpenWorlds,
  onOpenLiveChat,
}: HomeViewProps) {
  const { prompt, patchConfig, addToast } = useReelStore();
  const [isPreparing, setIsPreparing] = useState(false);

  const handleGenerateClick = async () => {
    const cleaned = prompt.trim();
    if (!cleaned) {
      addToast({
        kind: 'warning',
        title: 'Describe your reel first',
        message: 'Enter an Islamic-tech topic or pick a starter prompt below.',
      });
      return;
    }

    setIsPreparing(true);
    try {
      const resp = await fetch('/api/ai/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: cleaned }),
      });

      if (resp.ok) {
        const data = (await resp.json()) as {
          enhanced?: {
            enhancedPrompt?: string;
            headline?: string;
            subtitle?: string;
            arabicText?: string;
            codeSnippet?: string;
            recommendedTemplateId?: string;
          };
        };
        const enh = data.enhanced;
        if (enh) {
          const matchedTpl = GSAP_PRESET_TEMPLATES.find(
            (t) => t.engineId === enh.recommendedTemplateId,
          );
          patchConfig({
            prompt: enh.enhancedPrompt || cleaned,
            headline: enh.headline || cleaned.slice(0, 48),
            subtitle: enh.subtitle || 'Faith & Technology Unified',
            ...(enh.arabicText ? { arabicText: enh.arabicText } : {}),
            ...(enh.codeSnippet ? { codeSnippet: enh.codeSnippet } : {}),
            ...(matchedTpl ? { selectedTemplateId: matchedTpl.id } : {}),
          });
        }
      }
    } catch {
      // Proceed cleanly into Studio Editor even if Magic Enhance isn't configured
    } finally {
      setIsPreparing(false);
      onOpenEditor(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center px-5 py-12 text-center">
      <p className="mb-3 text-xs font-medium text-[#6B6A65] dark:text-[#A1A09A]">
        Silsilah Studio <span aria-hidden="true">·</span> @deen.and.tech <span aria-hidden="true">·</span> 9:16 &amp; 3D Creation Hub
      </p>

      <h1 className="font-headline text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl dark:text-[#F4F3EE]" style={{ textWrap: 'balance' }}>
        What should we create today?
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#6B6A65] sm:text-base dark:text-[#A1A09A]">
        Produce 60fps 9:16 Islamic-Tech reels, interactive Three.js &amp; Genie 4 worlds, AI research scripts, and live multilingual voiceovers.
      </p>

      {/* Claude & Gemini Style Centered Prompt Composer */}
      <div className="relative mt-8 w-full max-w-3xl rounded-2xl border border-[#E5E3DC] bg-white p-2.5 shadow-sm transition focus-within:border-[#0F766E] focus-within:ring-2 focus-within:ring-[#0F766E]/15 dark:border-[#2F2F2C] dark:bg-[#21211F] dark:focus-within:border-[#34D399]">
        <textarea
          value={prompt}
          onChange={(e) => patchConfig({ prompt: e.target.value })}
          rows={4}
          placeholder="Describe your Islamic-Tech reel idea (e.g., How AI helps in Quran memorization with Scholar Tariq & calm oud lo-fi)..."
          className="w-full resize-none bg-transparent px-3 pt-2 pb-10 text-sm leading-relaxed text-[#18181B] placeholder:text-[#8D8B84] focus:outline-none sm:text-base dark:text-[#F4F3EE] dark:placeholder:text-[#7C7B75]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE7DF] px-2 pt-2.5 pb-1 dark:border-[#2F2F2C]">
          <button
            type="button"
            onClick={onBrowseTemplates}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#6B6A65] transition hover:bg-[#F3F1EC] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#2B2B28] dark:hover:text-[#F4F3EE]"
          >
            <span>Browse 1,080+ Templates</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenEditor(false)}
              className="cursor-pointer rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] px-3.5 py-2 text-xs font-semibold text-[#18181B] transition hover:bg-[#F3F1EC] dark:border-[#343430] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:bg-[#2B2B28]"
            >
              Open Reel Studio
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateClick()}
              disabled={isPreparing}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0D655E] disabled:cursor-not-allowed disabled:opacity-65 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
            >
              {isPreparing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" />
              )}
              <span>{isPreparing ? 'Directing...' : 'Generate Reel'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Starter Prompt Chips */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {STARTER_PROMPTS.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() =>
              patchConfig({
                prompt: item.prompt,
                selectedTemplateId: item.templateId,
              })
            }
            className="cursor-pointer rounded-xl border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#52524E] transition hover:border-[#0F766E]/50 hover:bg-[#F3F1EC] hover:text-[#0F766E] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A] dark:hover:border-[#34D399]/50 dark:hover:text-[#34D399]"
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Silsilah Hub Modules Grid */}
      <div className="mt-10 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onOpenEditor(false)}
          className="group cursor-pointer rounded-2xl border border-[#E5E3DC] bg-white p-4 transition hover:border-[#0F766E]/50 hover:shadow-xs dark:border-[#2F2F2C] dark:bg-[#21211F] dark:hover:border-[#34D399]/50"
        >
          <PenTool className="h-5 w-5 text-[#0F766E] dark:text-[#34D399]" />
          <div className="mt-2.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
            9:16 Reel Studio
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
            60fps GSAP stage · FFmpeg CRF 18 · -14 LUFS 3-layer audio.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenMediaLab?.()}
          className="group cursor-pointer rounded-2xl border border-[#E5E3DC] bg-white p-4 transition hover:border-[#0F766E]/50 hover:shadow-xs dark:border-[#2F2F2C] dark:bg-[#21211F] dark:hover:border-[#34D399]/50"
        >
          <Film className="h-5 w-5 text-[#0F766E] dark:text-[#34D399]" />
          <div className="mt-2.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
            AI Media &amp; Research
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
            Image edit · Omni Flash video · Autonomous Deep Research.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenWorlds?.()}
          className="group cursor-pointer rounded-2xl border border-[#E5E3DC] bg-white p-4 transition hover:border-[#0F766E]/50 hover:shadow-xs dark:border-[#2F2F2C] dark:bg-[#21211F] dark:hover:border-[#34D399]/50"
        >
          <Box className="h-5 w-5 text-[#0F766E] dark:text-[#34D399]" />
          <div className="mt-2.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
            3D Stages &amp; Genie 4
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
            Astrolabe &amp; Masjid WebGL · WebRTC interactive worlds.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenLiveChat?.()}
          className="group cursor-pointer rounded-2xl border border-[#E5E3DC] bg-white p-4 transition hover:border-[#0F766E]/50 hover:shadow-xs dark:border-[#2F2F2C] dark:bg-[#21211F] dark:hover:border-[#34D399]/50"
        >
          <MessageSquare className="h-5 w-5 text-[#0F766E] dark:text-[#34D399]" />
          <div className="mt-2.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
            Live Voice &amp; Chat
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
            Live voice · 70+ language translator · Search-grounded chat.
          </p>
        </button>
      </div>
    </div>
  );
}
