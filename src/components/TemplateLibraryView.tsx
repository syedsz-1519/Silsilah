import { ArrowUpRight, Search } from 'lucide-react';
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
  const { patchConfig } = useReelStore();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [visibleCount, setVisibleCount] = useState(24);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Deterministically assemble 1,080+ authentic Islamic-Tech template variations
  // from 24 GSAP engines × 9 Deen+Tech topic arcs × 5 curated color palettes.
  const catalog = useMemo<LibraryEntry[]>(() => {
    const items: LibraryEntry[] = [];
    GSAP_PRESET_TEMPLATES.forEach((base) => {
      TOPIC_VARIATIONS.forEach((topic, tIdx) => {
        STUDIO_CURATED_THEMES.forEach((theme, thIdx) => {
          items.push({
            uid: `${base.id}-v${tIdx}-t${thIdx}`,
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
          void theme;
        });
      });
    });
    return items;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.headline.toLowerCase().includes(q)
      );
    });
  }, [catalog, category, search]);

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
      durationSec: Math.min(30, entry.preset.durationSec),
    });
    onSelectAndOpenEditor();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end dark:border-zinc-800">
        <div>
          <span className="font-code text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {catalog.length.toLocaleString()} COMBINATIONS READY
          </span>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Template Library
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Live 9:16 canvas-rendered Islamic-Tech motion presets across 5 themes and 24 GSAP timelines.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(24);
            }}
            placeholder="Search templates or topics..."
            className="w-full rounded-xl border border-zinc-200 bg-white py-2 pr-3 pl-9 text-xs text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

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
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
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
          return (
            <div
              key={entry.uid}
              className="flex flex-col items-center rounded-xl border border-zinc-200 bg-white p-2.5 transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/90"
            >
              <TemplateThumbnailCard
                preset={entry.preset}
                theme={theme}
                isSelected={false}
                onSelect={() => handleUseEntry(entry)}
              />
              <button
                type="button"
                onClick={() => handleUseEntry(entry)}
                className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-zinc-100 py-1.5 text-[11px] font-semibold text-zinc-800 transition hover:bg-emerald-600 hover:text-white dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-emerald-500 dark:hover:text-slate-950"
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
        className="mt-8 flex items-center justify-between border-t border-zinc-200 pt-4 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400"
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
            className="cursor-pointer rounded-lg border border-zinc-200 bg-white px-3.5 py-1.5 font-semibold text-zinc-700 transition hover:border-emerald-500 hover:text-emerald-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            Load 24 More
          </button>
        )}
      </div>
    </div>
  );
}
