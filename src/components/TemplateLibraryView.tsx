import { ArrowUpRight, ImagePlus, Loader2, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GSAP_PRESET_TEMPLATES,
  type GSAPPresetTemplate,
} from '../data/gsapTemplates';
import { STUDIO_CURATED_THEMES } from '../data/studioPresets';
import { useReelStore } from '../store/useReelStore';
import { TemplateThumbnailCard } from './TemplateThumbnailCard';

interface TemplateLibraryViewProps {
  onSelectAndOpenEditor: () => void;
}

const TOPIC_VARIATIONS = [
  {
    suffix: 'Niyyah & Focus',
    headlinePrefix: 'Build With Sincere',
    arabic: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ',
  },
  {
    suffix: 'Quran & AI Memory',
    headlinePrefix: 'Sacred Knowledge ×',
    arabic: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
  },
  {
    suffix: 'Ihsaan Engineering',
    headlinePrefix: 'Excellence In Every',
    arabic: 'إِتْقَانُ العَمَلِ',
  },
  {
    suffix: 'Halal Fintech Craft',
    headlinePrefix: 'Transparent Ethical',
    arabic: 'وَأَحَلَّ اللَّهُ البَيْعَ',
  },
  {
    suffix: 'Ummah Mesh Scale',
    headlinePrefix: 'Connected Ummah',
    arabic: 'وَاعْتَصِمُوا بِحَبْلِ اللَّهِ',
  },
  {
    suffix: 'Barakah Productivity',
    headlinePrefix: 'Dawn Deep Work &',
    arabic: 'بُورِكَ لِأُمَّتِي فِي بُكُورِهَا',
  },
  {
    suffix: 'Digital Amanah',
    headlinePrefix: 'Privacy As Sacred',
    arabic: 'إِنَّ اللَّهَ يَأْمُرُكُمْ أَن تُؤَدُّوا الأَمَانَاتِ',
  },
  {
    suffix: 'Ramadan Sprint',
    headlinePrefix: 'Nightly Clarity &',
    arabic: 'شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ',
  },
  {
    suffix: 'Open Source Sadaqah',
    headlinePrefix: 'Code As Ongoing',
    arabic: 'صَدَقَةٌ جَارِيَةٌ',
  },
];

interface LibraryEntry {
  uid: string;
  semanticKey: string;
  title: string;
  category: string;
  preset: GSAPPresetTemplate;
  themeIdx: number;
  headline: string;
  arabicText: string;
}

const CATEGORIES = [
  'All',
  'Deen+Tech Fusion',
  'Islamic Geometric',
  'Tech Code',
  'Quote Typography',
  'App Showcase',
  'Particle Flow',
] as const;

export function TemplateLibraryView({
  onSelectAndOpenEditor,
}: TemplateLibraryViewProps) {
  const patchConfig = useReelStore((s) => s.patchConfig);
  const setLineage = useReelStore((s) => s.setLineage);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [visibleCount, setVisibleCount] = useState(24);
  const [semanticScores, setSemanticScores] = useState<Map<string, number> | null>(
    null,
  );
  const [semanticBusy, setSemanticBusy] = useState(false);
  const [semanticError, setSemanticError] = useState<string | null>(null);
  const [refMediaName, setRefMediaName] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Deterministically assemble 1,080+ authentic Islamic-Tech template variations
  // from 24 GSAP engines × 9 Deen+Tech topic arcs × 5 curated color palettes.
  const catalog = useMemo<LibraryEntry[]>(() => {
    const items: LibraryEntry[] = [];
    GSAP_PRESET_TEMPLATES.forEach((base) => {
      TOPIC_VARIATIONS.forEach((topic, tIdx) => {
        STUDIO_CURATED_THEMES.forEach((_theme, thIdx) => {
          items.push({
            uid: `${base.id}-v${tIdx}-t${thIdx}`,
            semanticKey: `${base.id}-v${tIdx}`,
            title: `${base.name} · ${topic.suffix}`,
            category: base.category,
            preset: {
              ...base,
              data: {
                ...base.data,
                headline:
                  tIdx === 0 && thIdx === 0
                    ? base.data.headline
                    : `${topic.headlinePrefix} ${base.name.split(' ')[0]}`,
                arabicText: topic.arabic,
              },
            },
            themeIdx: thIdx,
            headline:
              tIdx === 0 && thIdx === 0
                ? base.data.headline
                : `${topic.headlinePrefix} ${base.name.split(' ')[0]}`,
            arabicText: topic.arabic,
          });
        });
      });
    });
    return items;
  }, []);

  // Build 216 representative semantic index entries (24 GSAP presets × 9 topics)
  const semanticIndex = useMemo(() => {
    const unique = new Map<string, string>();
    for (const item of catalog) {
      if (!unique.has(item.semanticKey)) {
        unique.set(
          item.semanticKey,
          `${item.title} | ${item.category} | ${item.preset.description} | ${item.headline}`,
        );
      }
    }
    return Array.from(unique.entries()).map(([id, text]) => ({ id, text }));
  }, [catalog]);

  const runSemanticSearch = async (opts?: {
    mediaBase64?: string;
    mediaMimeType?: string;
    mediaName?: string;
  }) => {
    const q = search.trim();
    if (!q && !opts?.mediaBase64) {
      setSemanticScores(null);
      return;
    }

    setSemanticBusy(true);
    setSemanticError(null);
    if (opts?.mediaName) setRefMediaName(opts.mediaName);

    try {
      const resp = await fetch('/api/ai/embeddings/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryText: q || undefined,
          mediaBase64: opts?.mediaBase64,
          mediaMimeType: opts?.mediaMimeType,
          items: semanticIndex,
        }),
      });
      const data = (await resp.json()) as {
        results?: { id: string; score: number }[];
        error?: string;
      };
      if (!resp.ok || !data.results) {
        throw new Error(data.error || 'Semantic search failed.');
      }
      const scoreMap = new Map<string, number>();
      data.results.forEach((r) => scoreMap.set(r.id, r.score));
      setSemanticScores(scoreMap);
      setVisibleCount(24);
    } catch (err) {
      setSemanticError(
        err instanceof Error ? err.message : 'Semantic search failed.',
      );
    } finally {
      setSemanticBusy(false);
    }
  };

  const handleUploadQueryMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      void runSemanticSearch({
        mediaBase64: String(reader.result),
        mediaMimeType: file.type || 'image/png',
        mediaName: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const baseList = catalog.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!semanticScores && q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.headline.toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (semanticScores) {
      return [...baseList].sort((a, b) => {
        const sa = semanticScores.get(a.semanticKey) ?? 0;
        const sb = semanticScores.get(b.semanticKey) ?? 0;
        return sb - sa;
      });
    }
    return baseList;
  }, [catalog, category, search, semanticScores]);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filtered.length, prev + 24));
        }
      },
      { rootMargin: '220px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [filtered.length, hasMore]);

  const handleUseEntry = (entry: LibraryEntry) => {
    const theme = STUDIO_CURATED_THEMES[entry.themeIdx] ?? STUDIO_CURATED_THEMES[0];
    patchConfig({
      selectedTemplateId: entry.preset.id,
      themeId: theme.id,
      headline: entry.headline,
      subtitle: entry.preset.data.subtitle,
      arabicText: entry.arabicText,
      codeSnippet: entry.preset.data.codeSnippet || '',
      badge: entry.preset.data.badge,
      durationSec: Math.min(60, Math.max(15, entry.preset.durationSec)),
    });
    setLineage({
      originTemplateId: entry.preset.id,
      originTitle: entry.title,
      chainSlug: `silsilah-${entry.preset.engineId}`,
      attributionChain: ['Silsilah Root Library', entry.title],
      remixDepth: 1,
    });
    onSelectAndOpenEditor();
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E3DC] pb-6 lg:flex-row lg:items-end dark:border-[#2F2F2C]">
        <div>
          <span className="font-code text-xs font-medium text-[#0F766E] tabular-nums dark:text-[#34D399]">
            {catalog.length.toLocaleString()} presets ready
          </span>
          <h1 className="mt-1 font-headline text-2xl font-semibold tracking-tight text-[#18181B] dark:text-[#F4F3EE]">
            Template Library
          </h1>
          <p className="mt-1 text-sm text-[#6B6A65] dark:text-[#A1A09A]">
            Keyword or multimodal AI semantic search across 1,080+ Islamic-Tech 9:16 presets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8D8B84]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (!e.target.value.trim() && !refMediaName) {
                  setSemanticScores(null);
                }
                setVisibleCount(24);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runSemanticSearch();
              }}
              placeholder="Search templates or concept..."
              className="w-full rounded-xl border border-[#E5E3DC] bg-white py-2 pr-3 pl-9 text-xs text-[#18181B] placeholder:text-[#8D8B84] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#F4F3EE]"
            />
          </div>

          <button
            type="button"
            disabled={semanticBusy || (!search.trim() && !refMediaName)}
            onClick={() => void runSemanticSearch()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0D655E] disabled:opacity-50 dark:bg-[#10B981] dark:text-[#042F2E]"
          >
            {semanticBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>AI Match</span>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-white px-3 py-2 text-xs font-semibold text-[#18181B] transition hover:bg-[#F3F1EC] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#F4F3EE] dark:hover:bg-[#2B2B28]">
            <ImagePlus className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
            <span>Match Image/Audio</span>
            <input
              type="file"
              accept="image/*,audio/*"
              onChange={handleUploadQueryMedia}
              className="hidden"
            />
          </label>

          {semanticScores && (
            <button
              type="button"
              onClick={() => {
                setSemanticScores(null);
                setRefMediaName(null);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#E5E3DC] bg-white px-2.5 py-2 text-xs text-[#6B6A65] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A]"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear AI Rank</span>
            </button>
          )}
        </div>
      </div>

      {semanticError && (
        <div className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
          {semanticError}
        </div>
      )}

      {/* Category Filter Strip */}
      <div className="mt-5 flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setCategory(cat);
              setVisibleCount(24);
            }}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              category === cat
                ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#34D399] dark:bg-[#10B981]/15 dark:text-[#34D399]'
                : 'border-[#E5E3DC] bg-white text-[#52524E] hover:bg-[#F3F1EC] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A] dark:hover:bg-[#2B2B28]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Infinite-Scroll Grid */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {visible.map((entry) => {
          const theme =
            STUDIO_CURATED_THEMES[entry.themeIdx] ?? STUDIO_CURATED_THEMES[0];
          const matchScore = semanticScores?.get(entry.semanticKey);
          return (
            <div
              key={entry.uid}
              className="flex flex-col items-center rounded-xl border border-[#E5E3DC] bg-white p-2.5 transition hover:border-[#0F766E]/50 dark:border-[#2F2F2C] dark:bg-[#21211F]"
            >
              <TemplateThumbnailCard
                preset={entry.preset}
                theme={theme}
                isSelected={false}
                onSelect={() => handleUseEntry(entry)}
              />
              {matchScore !== undefined && (
                <div className="mt-1.5 w-full truncate text-center font-code text-[10px] font-semibold text-[#0F766E] tabular-nums dark:text-[#34D399]">
                  {Math.max(1, Math.round(matchScore * 100))}% semantic match
                </div>
              )}
              <button
                type="button"
                onClick={() => handleUseEntry(entry)}
                className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#F3F1EC] py-1.5 text-[11px] font-semibold text-[#18181B] transition hover:bg-[#0F766E] hover:text-white dark:bg-[#2B2B28] dark:text-[#F4F3EE] dark:hover:bg-[#10B981] dark:hover:text-[#042F2E]"
              >
                <span>Open in Studio</span>
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Infinite Scroll Sentinel + Manual Load More */}
      <div
        ref={sentinelRef}
        className="mt-8 flex items-center justify-between border-t border-[#E5E3DC] pt-4 text-xs text-[#6B6A65] tabular-nums dark:border-[#2F2F2C] dark:text-[#A1A09A]"
      >
        <span>
          Showing {visible.length.toLocaleString()} of{' '}
          {filtered.length.toLocaleString()} presets
        </span>
        {hasMore && (
          <button
            type="button"
            onClick={() =>
              setVisibleCount((prev) => Math.min(filtered.length, prev + 24))
            }
            className="cursor-pointer rounded-lg border border-[#E5E3DC] bg-white px-3.5 py-1.5 font-semibold text-[#18181B] transition hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#F4F3EE]"
          >
            Load 24 More
          </button>
        )}
      </div>
    </div>
  );
}
