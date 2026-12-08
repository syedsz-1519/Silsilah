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
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-4xl flex-col items-center justify-center px-4 py-10 text-center">
      <div className="mb-3 font-code text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">
        Silsilah Studio · @deen.and.tech · Multimodal 9:16 & 3D Hub
      </div>

      <h1 className="font-headline text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-100">
        What should we create today?
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-500 sm:text-base dark:text-zinc-400">
        Produce 60fps 9:16 Islamic-Tech reels, interactive Three.js & Genie 4 worlds, AI research scripts, and live multilingual voiceovers.
      </p>

      {/* Claude-Style Centered Prompt Composer */}
      <div className="relative mt-7 w-full max-w-3xl rounded-2xl border border-zinc-200 bg-white p-2 shadow-sm transition focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900">
        <textarea
          value={prompt}
          onChange={(e) => patchConfig({ prompt: e.target.value })}
          rows={4}
          placeholder="E.g., A reel explaining how AI helps in Quran memorization, with Scholar Tariq & oud lo-fi audio..."
          className="w-full resize-none bg-transparent px-3 pt-2 pb-12 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:outline-none sm:text-base dark:text-zinc-100 dark:placeholder:text-zinc-500"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 px-2 pt-2.5 pb-1 dark:border-zinc-800">
          <button
            type="button"
            onClick={onBrowseTemplates}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <span>Browse 1,080+ Templates</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenEditor(false)}
              className="cursor-pointer rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Open Reel Studio
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateClick()}
              disabled={isPreparing}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-65 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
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
            className="cursor-pointer rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:border-emerald-500/50 hover:text-emerald-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-emerald-400/50 dark:hover:text-emerald-300"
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
          className="group cursor-pointer rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-emerald-500/60 dark:border-zinc-800 dark:bg-zinc-900/80"
        >
          <PenTool className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <div className="mt-2.5 text-xs font-bold text-zinc-900 dark:text-zinc-100">
            9:16 Reel Studio
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            60fps GSAP stage · FFmpeg CRF 18 · -14 LUFS 3-layer audio.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenMediaLab?.()}
          className="group cursor-pointer rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-emerald-500/60 dark:border-zinc-800 dark:bg-zinc-900/80"
        >
          <Film className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <div className="mt-2.5 text-xs font-bold text-zinc-900 dark:text-zinc-100">
            AI Media & Research
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Image edit · Omni Flash video · Autonomous Deep Research.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenWorlds?.()}
          className="group cursor-pointer rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-emerald-500/60 dark:border-zinc-800 dark:bg-zinc-900/80"
        >
          <Box className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <div className="mt-2.5 text-xs font-bold text-zinc-900 dark:text-zinc-100">
            3D Stages & Genie 4
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Astrolabe & Masjid WebGL · WebRTC interactive worlds.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenLiveChat?.()}
          className="group cursor-pointer rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-emerald-500/60 dark:border-zinc-800 dark:bg-zinc-900/80"
        >
          <MessageSquare className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <div className="mt-2.5 text-xs font-bold text-zinc-900 dark:text-zinc-100">
            Live Voice & Chat
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Live voice · 70+ language translator · Search-grounded chat.
          </p>
        </button>
      </div>
    </div>
  );
}
