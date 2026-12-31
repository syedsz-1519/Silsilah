import {
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronRight,
  Compass,
  ExternalLink,
  Globe2,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CURATED_NARRATORS,
  getCrossReferencesForNarrator,
  getNarratorById,
  getParallelMatnByReference,
  resolveNarratorFromQuery,
  searchCuratedNarrators,
  type NarratorDossierRecord,
  type ParallelMatnRecord,
} from '../data/classicalNarrators';
import { REDUCED_FADE_TRANSITION } from '../lib/motionPresets';
import { IsnadVerificationBadge } from './IsnadVerificationBadge';

export interface ActiveCitationContext {
  sourceType: 'quran' | 'hadith' | 'scholar' | 'none';
  reference: string;
  arabicText: string;
  translationSnippet?: string;
  gradingLabel?: string;
  sourceUrl?: string;
}

export interface AppliedCrossReferencePayload {
  sourceType: 'quran' | 'hadith' | 'scholar';
  reference: string;
  arabicText: string;
  translationSnippet: string;
  gradingLabel: string;
  sourceUrl: string;
}

export interface NarratorBiographyModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'studio' | 'public';
  initialQuery?: string;
  chainContext?: string[];
  activeCitation?: ActiveCitationContext;
  onApplyCrossReference?: (payload: AppliedCrossReferencePayload) => void;
}

interface CachedLookupEntry {
  narrator: NarratorDossierRecord | null;
  parallelMatn: ParallelMatnRecord[];
  sources: Array<{ label: string; url: string }>;
  found: boolean;
  checkedAt: string;
}

const CACHE_KEY = 'silsilah_narrator_lookup_cache_v1';

function readLookupCache(): Record<string, CachedLookupEntry> {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, CachedLookupEntry>)
      : {};
  } catch {
    return {};
  }
}

function writeLookupCache(cache: Record<string, CachedLookupEntry>) {
  try {
    const entries = Object.entries(cache).slice(-24);
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota failures
  }
}

function getMatnReliabilityClass(reliability: ParallelMatnRecord['reliability']) {
  if (reliability === 'review') {
    return 'text-amber-700 dark:text-amber-300';
  }
  if (reliability === 'hasan') {
    return 'text-[#3953BD] dark:text-[#B9C3FF]';
  }
  return 'text-[#0F766E] dark:text-[#34D399]';
}

function makeFallbackDossier(query: string): NarratorDossierRecord {
  const clean = query.trim() || 'Selected Narrator';
  return {
    id: `pending-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: clean,
    arabicName: '',
    aliases: [],
    tabaqah: 'Outside Curated Starter Catalog',
    lifespanAH: 'Pending lookup',
    lifespanCE: 'Pending lookup',
    region: '—',
    summary:
      'This figure is not yet included in the offline curated classical catalog. Run a live Search-grounded lookup to retrieve historical biographical notes, jarh wa ta‘dil verdicts, and parallel narrations.',
    reliabilityTier: 'review',
    reliabilityLabel: 'Awaiting verification',
    verdicts: [],
    collections: [],
    teachers: [],
    students: [],
    crossReferenceIds: [],
    provenance: 'curated',
  };
}

export function NarratorBiographyModal({
  isOpen,
  onClose,
  mode,
  initialQuery = '',
  chainContext = [],
  activeCitation,
  onApplyCrossReference,
}: NarratorBiographyModalProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [mobilePane, setMobilePane] = useState<'bio' | 'matn'>('bio');
  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const [activeNarrator, setActiveNarrator] = useState<NarratorDossierRecord>(
    () => CURATED_NARRATORS[0],
  );
  const [parallelMatnList, setParallelMatnList] = useState<ParallelMatnRecord[]>([]);
  const [selectedMatnId, setSelectedMatnId] = useState<string>('');
  const [groundedSources, setGroundedSources] = useState<
    Array<{ label: string; url: string }>
  >([]);

  const [lookupStatus, setLookupStatus] = useState<
    'idle' | 'loading' | 'resolved' | 'cached' | 'unavailable'
  >('idle');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [appliedMatnId, setAppliedMatnId] = useState<string | null>(null);

  const cacheRef = useRef<Record<string, CachedLookupEntry>>({});

  useEffect(() => {
    cacheRef.current = readLookupCache();
  }, []);

  // Build chain pills/breadcrumbs combining provided chainContext plus active citation
  const chainBreadcrumbs = useMemo(() => {
    const items: string[] = [];
    const seen = new Set<string>();
    for (const raw of [
      ...chainContext,
      activeCitation?.reference || '',
    ]) {
      const cleaned = raw.trim();
      if (!cleaned || cleaned.length > 72) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(cleaned);
    }
    return items.slice(0, 7);
  }, [activeCitation?.reference, chainContext]);

  const searchSuggestions = useMemo(
    () => searchCuratedNarrators(searchInput).slice(0, 6),
    [searchInput],
  );

  const runLiveLookup = useCallback(
    async (
      queryText: string,
      lookupMode: 'narrator' | 'cross-references',
      options?: { forceRefresh?: boolean; keepCurrentNarrator?: boolean },
    ) => {
      const normalizedKey = `${lookupMode}:${queryText.trim().toLowerCase()}:${(activeCitation?.reference || '').toLowerCase()}`;
      if (!options?.forceRefresh && cacheRef.current[normalizedKey]) {
        const hit = cacheRef.current[normalizedKey];
        if (hit.narrator && !options?.keepCurrentNarrator) {
          setActiveNarrator(hit.narrator);
        }
        if (hit.parallelMatn.length > 0) {
          setParallelMatnList((prev) => {
            const seen = new Set(prev.map((m) => m.reference.toLowerCase()));
            const merged = options?.keepCurrentNarrator ? [...prev] : [];
            for (const item of hit.parallelMatn) {
              if (!seen.has(item.reference.toLowerCase()) || !options?.keepCurrentNarrator) {
                merged.push(item);
              }
            }
            return merged.length > 0 ? merged : hit.parallelMatn;
          });
          setSelectedMatnId((prev) => prev || hit.parallelMatn[0].id);
        }
        setGroundedSources(hit.sources);
        setLookupStatus('cached');
        setLookupError(null);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLookupStatus('loading');
      setLookupError(null);

      try {
        const resp = await fetch('/api/islamic/narrator-dossier', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query: queryText,
            reference: activeCitation?.reference || '',
            arabicText: activeCitation?.arabicText || '',
            mode: lookupMode,
          }),
        });

        const data = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          found?: boolean;
          narrator?: NarratorDossierRecord | null;
          parallelMatn?: ParallelMatnRecord[];
          sources?: Array<{ label: string; url: string }>;
          checkedAt?: string;
          error?: string;
        };

        if (!resp.ok || !data.ok) {
          setLookupStatus('unavailable');
          setLookupError(
            data.error ||
              'Live Search-grounded lookup is unavailable right now. Browse the curated catalog or open external links below.',
          );
          return;
        }

        const nextMatn = Array.isArray(data.parallelMatn) ? data.parallelMatn : [];
        const nextSources = Array.isArray(data.sources) ? data.sources : [];

        if (!data.found && !data.narrator && nextMatn.length === 0) {
          setLookupStatus('unavailable');
          setLookupError(
            'No confirmed classical record was found automatically for this query. Try a canonical Arabic/transliterated name or verify externally.',
          );
          return;
        }

        const entry: CachedLookupEntry = {
          narrator: data.narrator ?? null,
          parallelMatn: nextMatn,
          sources: nextSources,
          found: Boolean(data.found),
          checkedAt: data.checkedAt || new Date().toISOString(),
        };
        cacheRef.current = { ...cacheRef.current, [normalizedKey]: entry };
        writeLookupCache(cacheRef.current);

        if (entry.narrator && !options?.keepCurrentNarrator) {
          setActiveNarrator(entry.narrator);
        }
        if (nextMatn.length > 0) {
          setParallelMatnList((prev) => {
            if (!options?.keepCurrentNarrator) return nextMatn;
            const existingRefs = new Set(prev.map((m) => m.reference.toLowerCase()));
            const additions = nextMatn.filter(
              (m) => !existingRefs.has(m.reference.toLowerCase()),
            );
            return [...prev, ...additions];
          });
          setSelectedMatnId((prev) =>
            options?.keepCurrentNarrator && prev ? prev : nextMatn[0].id,
          );
        }
        setGroundedSources(nextSources);
        setLookupStatus('resolved');
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setLookupStatus('unavailable');
        setLookupError('Could not reach the live scholarly lookup service.');
      }
    },
    [activeCitation?.arabicText, activeCitation?.reference],
  );

  const selectQueryOrNarrator = useCallback(
    (queryOrId: string, preferredNarrator?: NarratorDossierRecord | null) => {
      abortRef.current?.abort();
      setLookupError(null);
      setAppliedMatnId(null);

      const resolved =
        preferredNarrator ??
        getNarratorById(queryOrId) ??
        resolveNarratorFromQuery(queryOrId);

      if (resolved) {
        setActiveNarrator(resolved);
        const byRef = activeCitation?.reference
          ? getParallelMatnByReference(activeCitation.reference)
          : [];
        const byNarrator = getCrossReferencesForNarrator(resolved);
        const mergedMap = new Map<string, ParallelMatnRecord>();
        for (const item of [...byRef, ...byNarrator]) {
          mergedMap.set(item.id, item);
        }
        const merged = Array.from(mergedMap.values());
        setParallelMatnList(merged);
        setSelectedMatnId(merged[0]?.id ?? '');
        setGroundedSources(resolved.externalUrls ?? []);
        setLookupStatus('idle');
        return;
      }

      // Not in curated starter catalog -> show clean state + auto-check cache / offer live lookup
      const refMatches = getParallelMatnByReference(
        queryOrId || activeCitation?.reference || '',
      );
      setActiveNarrator(makeFallbackDossier(queryOrId));
      setParallelMatnList(refMatches);
      setSelectedMatnId(refMatches[0]?.id ?? '');
      setGroundedSources([]);
      const normalizedKey = `narrator:${queryOrId.trim().toLowerCase()}:${(activeCitation?.reference || '').toLowerCase()}`;
      if (cacheRef.current[normalizedKey]) {
        const hit = cacheRef.current[normalizedKey];
        if (hit.narrator) setActiveNarrator(hit.narrator);
        if (hit.parallelMatn.length > 0) {
          setParallelMatnList(hit.parallelMatn);
          setSelectedMatnId(hit.parallelMatn[0].id);
        }
        setGroundedSources(hit.sources);
        setLookupStatus('cached');
      } else {
        setLookupStatus('idle');
      }
    },
    [activeCitation?.reference],
  );

  // Initialize modal state whenever opened
  useEffect(() => {
    if (!isOpen) {
      abortRef.current?.abort();
      return;
    }
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setMobilePane('bio');
    setSearchInput('');
    setSearchFocused(false);

    const candidate =
      initialQuery.trim() ||
      activeCitation?.reference.trim() ||
      chainContext.find((step) => resolveNarratorFromQuery(step)) ||
      (activeCitation?.sourceType === 'quran'
        ? 'Hafs ibn Sulayman'
        : 'Imam al-Bukhari');

    selectQueryOrNarrator(candidate);

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 60);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialQuery, activeCitation?.reference, onClose]);

  const primaryMatn = useMemo(() => {
    if (parallelMatnList.length === 0) return null;
    return (
      parallelMatnList.find((m) => m.id === selectedMatnId) ??
      parallelMatnList.find((m) => m.isPrimary) ??
      parallelMatnList[0]
    );
  }, [parallelMatnList, selectedMatnId]);

  const secondaryMatnList = useMemo(
    () =>
      primaryMatn
        ? parallelMatnList.filter((m) => m.id !== primaryMatn.id)
        : parallelMatnList,
    [parallelMatnList, primaryMatn],
  );

  const isOutsideCatalog = activeNarrator.id.startsWith('pending-');

  const handleApply = (matn: ParallelMatnRecord) => {
    if (!onApplyCrossReference) return;
    onApplyCrossReference({
      sourceType: matn.sourceType,
      reference: matn.reference,
      arabicText: matn.arabicText,
      translationSnippet: matn.translation,
      gradingLabel: matn.grading,
      sourceUrl: matn.sourceUrl,
    });
    setAppliedMatnId(matn.id);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="narrator-dossier-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={
            prefersReducedMotion ? REDUCED_FADE_TRANSITION : { duration: 0.18 }
          }
          onClick={onClose}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#141413]/60 p-3 backdrop-blur-sm sm:p-5"
        >
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 14, scale: 0.985 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10, scale: 0.985 }
            }
            transition={
              prefersReducedMotion
                ? REDUCED_FADE_TRANSITION
                : { type: 'spring', stiffness: 360, damping: 32 }
            }
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#E5E3DC] bg-[#FAF9F5] text-[#18181B] shadow-2xl dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
          >
            {/* Header Bar */}
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DC] bg-white px-5 py-3.5 dark:border-[#2F2F2C] dark:bg-[#1B1B19]">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0F766E] dark:text-[#34D399]">
                    <BookOpenCheck className="h-3.5 w-3.5" />
                    <span>Scholar Dossier</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeNarrator.provenance === 'ai-grounded'
                      ? 'AI-Assisted Search Lookup'
                      : isOutsideCatalog
                        ? 'Unlisted Entry'
                        : 'Curated Classical Catalog'}
                  </span>
                  {lookupStatus === 'cached' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Cached</span>
                    </>
                  )}
                  {mode === 'public' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Read-only View</span>
                    </>
                  )}
                </div>
                <h2
                  id="narrator-dossier-title"
                  className="truncate font-headline text-lg font-semibold tracking-tight text-[#18181B] dark:text-[#F4F3EE]"
                >
                  Narrator Biography &amp; Parallel Matn Cross-References
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {/* Search / Lookup Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const q = searchInput.trim();
                    if (!q) return;
                    setSearchFocused(false);
                    const matched = resolveNarratorFromQuery(q);
                    if (matched) {
                      selectQueryOrNarrator(q, matched);
                    } else {
                      selectQueryOrNarrator(q);
                      void runLiveLookup(q, 'narrator');
                    }
                  }}
                  className="relative"
                >
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A65] dark:text-[#A1A09A]" />
                  <input
                    type="text"
                    value={searchInput}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search narrator or hadith..."
                    aria-label="Search curated classical narrators or look up online"
                    className="h-9 w-48 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] pr-3 pl-8 text-xs text-[#18181B] placeholder:text-[#8D8B84] focus:border-[#0F766E] focus:outline-none sm:w-60 dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE] dark:focus:border-[#34D399]"
                  />

                  {searchFocused && (
                    <div className="absolute right-0 z-30 mt-1.5 w-72 overflow-hidden rounded-xl border border-[#E5E3DC] bg-white shadow-lg dark:border-[#2F2F2C] dark:bg-[#1B1B19]">
                      <div className="max-h-56 overflow-y-auto divide-y divide-[#E5E3DC] dark:divide-[#2F2F2C]">
                        {searchSuggestions.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              selectQueryOrNarrator(n.id, n);
                              setSearchInput('');
                              setSearchFocused(false);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-[#F3F1EC] dark:hover:bg-[#232320]"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                                {n.name}
                              </p>
                              <p className="truncate text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                                {n.tabaqah}
                              </p>
                            </div>
                            <span
                              dir="rtl"
                              style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                              className="shrink-0 text-xs text-[#8A6A00] dark:text-[#E5C457]"
                            >
                              {n.arabicName.split(' ').slice(0, 2).join(' ')}
                            </span>
                          </button>
                        ))}
                      </div>
                      {searchInput.trim().length >= 2 && (
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            const q = searchInput.trim();
                            setSearchFocused(false);
                            selectQueryOrNarrator(q);
                            void runLiveLookup(q, 'narrator');
                          }}
                          className="flex w-full cursor-pointer items-center gap-2 border-t border-[#E5E3DC] bg-[#0F766E]/8 px-3 py-2 text-left text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 dark:border-[#2F2F2C] dark:bg-[#10B981]/12 dark:text-[#34D399]"
                        >
                          <Globe2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            Live Search lookup for “{searchInput.trim()}”
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </form>

                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={onClose}
                  aria-label="Close narrator biography modal"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] text-[#52524E] transition hover:border-[#18181B] hover:text-[#18181B] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#A1A09A] dark:hover:border-[#F4F3EE] dark:hover:text-[#F4F3EE]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Chain Breadcrumb Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E3DC] bg-[#F4F2EC]/70 px-5 py-2 dark:border-[#2F2F2C] dark:bg-[#181816]">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                <span className="inline-flex items-center gap-1 pr-1 font-code text-[11px] font-semibold text-[#6B6A65] dark:text-[#A1A09A]">
                  <Compass className="h-3.5 w-3.5" />
                  <span>Chain</span>
                </span>
                {chainBreadcrumbs.length > 0 ? (
                  chainBreadcrumbs.map((step, idx) => {
                    const hasCurated = Boolean(resolveNarratorFromQuery(step));
                    const isActive =
                      activeNarrator.name.toLowerCase().includes(step.toLowerCase()) ||
                      step.toLowerCase().includes(activeNarrator.name.toLowerCase().split(' ')[0]);
                    return (
                      <span key={`${step}-${idx}`} className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => selectQueryOrNarrator(step)}
                          className={`cursor-pointer rounded-md px-1.5 py-0.5 text-[11px] transition ${
                            isActive
                              ? 'font-semibold text-[#0F766E] underline decoration-[#0F766E]/50 underline-offset-4 dark:text-[#34D399]'
                              : hasCurated
                                ? 'font-medium text-[#18181B] hover:text-[#0F766E] dark:text-[#E5E3DC] dark:hover:text-[#34D399]'
                                : 'text-[#6B6A65] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]'
                          }`}
                        >
                          {step}
                        </button>
                        {idx < chainBreadcrumbs.length - 1 && (
                          <ChevronRight className="h-3 w-3 shrink-0 text-[#8D8B84]" />
                        )}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-[11px] text-[#6B6A65] dark:text-[#A1A09A]">
                    Select a scholar or teacher/student below to trace transmission links.
                  </span>
                )}
              </div>

              {/* Compact Mobile Section Switch */}
              <div className="flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white p-0.5 lg:hidden dark:border-[#2F2F2C] dark:bg-[#1B1B19]">
                <button
                  type="button"
                  onClick={() => setMobilePane('bio')}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    mobilePane === 'bio'
                      ? 'bg-[#0F766E] text-white dark:bg-[#10B981] dark:text-[#042F2E]'
                      : 'text-[#52524E] dark:text-[#A1A09A]'
                  }`}
                >
                  Bio &amp; Grading
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePane('matn')}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    mobilePane === 'matn'
                      ? 'bg-[#0F766E] text-white dark:bg-[#10B981] dark:text-[#042F2E]'
                      : 'text-[#52524E] dark:text-[#A1A09A]'
                  }`}
                >
                  Parallel Matn ({parallelMatnList.length})
                </button>
              </div>
            </div>

            {/* Side-by-Side Body */}
            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(340px,44%)_1fr]">
              {/* LEFT COLUMN: Narrator Biography & Jarh wa Ta'dil Grading */}
              <section
                aria-label="Narrator biography and authenticity grading"
                className={`flex flex-col gap-5 overflow-y-auto border-b border-[#E5E3DC] bg-white p-5 lg:border-r lg:border-b-0 dark:border-[#2F2F2C] dark:bg-[#1B1B19] ${
                  mobilePane !== 'bio' ? 'hidden lg:flex' : 'flex'
                }`}
              >
                {lookupStatus === 'loading' && !isOutsideCatalog && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#0F766E]/25 bg-[#0F766E]/8 px-3 py-2 text-xs text-[#0F766E] dark:border-[#34D399]/30 dark:bg-[#10B981]/12 dark:text-[#34D399]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                    <span>Searching classical references &amp; parallel narrations...</span>
                  </div>
                )}

                {lookupStatus === 'loading' && isOutsideCatalog ? (
                  <div className="space-y-4 py-2" aria-busy="true">
                    <div className="h-7 w-2/3 animate-pulse rounded-md bg-[#E5E3DC]/70 dark:bg-[#2F2F2C]" />
                    <div className="h-4 w-1/2 animate-pulse rounded-md bg-[#E5E3DC]/60 dark:bg-[#2F2F2C]/70" />
                    <div className="space-y-2 pt-2">
                      <div className="h-3.5 w-full animate-pulse rounded bg-[#E5E3DC]/50 dark:bg-[#2F2F2C]/60" />
                      <div className="h-3.5 w-5/6 animate-pulse rounded bg-[#E5E3DC]/50 dark:bg-[#2F2F2C]/60" />
                      <div className="h-3.5 w-3/4 animate-pulse rounded bg-[#E5E3DC]/50 dark:bg-[#2F2F2C]/60" />
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Identity Header */}
                    <div className="space-y-2 border-b border-[#E5E3DC] pb-4 dark:border-[#2F2F2C]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <IsnadVerificationBadge
                          tier={activeNarrator.reliabilityTier}
                          reliabilityLabel={activeNarrator.reliabilityLabel}
                          provenance={activeNarrator.provenance}
                          isPending={isOutsideCatalog}
                          verdictCount={activeNarrator.verdicts.length}
                          teacherCount={activeNarrator.teachers.length}
                          studentCount={activeNarrator.students.length}
                          checkedAt={activeNarrator.checkedAt}
                        />

                        {activeNarrator.provenance === 'ai-grounded' && (
                          <button
                            type="button"
                            onClick={() =>
                              void runLiveLookup(activeNarrator.name, 'narrator', {
                                forceRefresh: true,
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#6B6A65] hover:text-[#0F766E] dark:text-[#A1A09A] dark:hover:text-[#34D399]"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>Refresh</span>
                          </button>
                        )}
                      </div>

                      {activeNarrator.arabicName && (
                        <p
                          dir="rtl"
                          style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                          className="text-right text-2xl leading-[1.85] text-[#8A6A00] dark:text-[#E5C457]"
                        >
                          {activeNarrator.arabicName}
                        </p>
                      )}

                      <div>
                        <h3 className="font-headline text-xl font-semibold tracking-tight text-[#18181B] dark:text-[#F4F3EE]">
                          {activeNarrator.name}
                        </h3>
                        {activeNarrator.kunya && (
                          <p className="mt-0.5 text-xs text-[#6B6A65] dark:text-[#A1A09A]">
                            {activeNarrator.kunya}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Metadata Rows */}
                    <dl className="divide-y divide-[#E5E3DC] border-b border-[#E5E3DC] text-xs dark:divide-[#2F2F2C] dark:border-[#2F2F2C]">
                      <div className="flex items-start justify-between gap-3 py-2">
                        <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Generation</dt>
                        <dd className="text-right font-medium text-[#18181B] dark:text-[#F4F3EE]">
                          {activeNarrator.tabaqah}
                        </dd>
                      </div>
                      <div className="flex items-start justify-between gap-3 py-2">
                        <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Lifespan</dt>
                        <dd className="text-right font-code text-[11px] tabular-nums text-[#18181B] dark:text-[#F4F3EE]">
                          {activeNarrator.lifespanAH} · {activeNarrator.lifespanCE}
                        </dd>
                      </div>
                      <div className="flex items-start justify-between gap-3 py-2">
                        <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Center</dt>
                        <dd className="text-right text-[#18181B] dark:text-[#F4F3EE]">
                          {activeNarrator.region}
                        </dd>
                      </div>
                      {activeNarrator.collections.length > 0 && (
                        <div className="flex items-start justify-between gap-3 py-2">
                          <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Collections</dt>
                          <dd className="max-w-[65%] text-right text-[#52524E] dark:text-[#C5C3BC]">
                            {activeNarrator.collections.join(' · ')}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {/* Bio Summary */}
                    <div className="space-y-2">
                      <p className="text-xs leading-relaxed text-[#52524E] dark:text-[#C5C3BC]">
                        {activeNarrator.summary}
                      </p>

                      {isOutsideCatalog && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void runLiveLookup(activeNarrator.name, 'narrator')}
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E]"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Run Search-Grounded Lookup</span>
                          </button>
                          <a
                            href={`https://sunnah.com/search?q=${encodeURIComponent(activeNarrator.name)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E3DC] px-3 py-1.5 text-xs font-medium text-[#18181B] hover:border-[#0F766E] dark:border-[#2F2F2C] dark:text-[#F4F3EE]"
                          >
                            <span>Search Sunnah.com</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}

                      {lookupError && (
                        <div className="rounded-lg border border-amber-500/35 bg-amber-500/8 px-3 py-2 text-xs text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/10 dark:text-amber-200">
                          {lookupError}
                        </div>
                      )}
                    </div>

                    {/* Classical Authenticity Grading (Jarh wa Ta'dil) */}
                    {activeNarrator.verdicts.length > 0 && (
                      <div className="space-y-2.5 border-t border-[#E5E3DC] pt-4 dark:border-[#2F2F2C]">
                        <h4 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                          Classical Verdicts (Jarh wa Ta‘dil)
                        </h4>
                        <ul className="divide-y divide-[#E5E3DC] rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] dark:divide-[#2F2F2C] dark:border-[#2F2F2C] dark:bg-[#141413]">
                          {activeNarrator.verdicts.map((v, idx) => (
                            <li key={`${v.scholar}-${idx}`} className="space-y-0.5 px-3 py-2.5">
                              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                                <span className="font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                                  {v.scholar}
                                  {v.era && (
                                    <span className="ml-1.5 font-code text-[10px] font-normal text-[#6B6A65] dark:text-[#A1A09A]">
                                      ({v.era})
                                    </span>
                                  )}
                                </span>
                                <span className="text-[11px] font-medium text-[#0F766E] dark:text-[#34D399]">
                                  {v.verdict}
                                </span>
                              </div>
                              {v.note && (
                                <p className="text-[11px] leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                                  {v.note}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Transmission Network: Teachers & Students */}
                    {(activeNarrator.teachers.length > 0 ||
                      activeNarrator.students.length > 0) && (
                      <div className="grid grid-cols-1 gap-4 border-t border-[#E5E3DC] pt-4 sm:grid-cols-2 dark:border-[#2F2F2C]">
                        {activeNarrator.teachers.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6B6A65] dark:text-[#A1A09A]">
                              <Users className="h-3 w-3" />
                              <span>Teachers (Shuyukh)</span>
                            </p>
                            <ul className="space-y-1">
                              {activeNarrator.teachers.map((t, idx) => {
                                const target = t.narratorId
                                  ? getNarratorById(t.narratorId)
                                  : resolveNarratorFromQuery(t.label);
                                return (
                                  <li key={`${t.label}-${idx}`}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (target) {
                                          selectQueryOrNarrator(target.id, target);
                                        } else {
                                          selectQueryOrNarrator(t.label);
                                          void runLiveLookup(t.label, 'narrator');
                                        }
                                      }}
                                      className="inline-flex cursor-pointer items-center gap-1 text-left text-xs font-medium text-[#18181B] transition hover:text-[#0F766E] hover:underline dark:text-[#E5E3DC] dark:hover:text-[#34D399]"
                                    >
                                      <span>{t.label}</span>
                                      <ArrowRight className="h-3 w-3 shrink-0 opacity-50" />
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}

                        {activeNarrator.students.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6B6A65] dark:text-[#A1A09A]">
                              <Users className="h-3 w-3" />
                              <span>Students (Talamidh)</span>
                            </p>
                            <ul className="space-y-1">
                              {activeNarrator.students.map((s, idx) => {
                                const target = s.narratorId
                                  ? getNarratorById(s.narratorId)
                                  : resolveNarratorFromQuery(s.label);
                                return (
                                  <li key={`${s.label}-${idx}`}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (target) {
                                          selectQueryOrNarrator(target.id, target);
                                        } else {
                                          selectQueryOrNarrator(s.label);
                                          void runLiveLookup(s.label, 'narrator');
                                        }
                                      }}
                                      className="inline-flex cursor-pointer items-center gap-1 text-left text-xs font-medium text-[#18181B] transition hover:text-[#0F766E] hover:underline dark:text-[#E5E3DC] dark:hover:text-[#34D399]"
                                    >
                                      <span>{s.label}</span>
                                      <ArrowRight className="h-3 w-3 shrink-0 opacity-50" />
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Disclaimer / External References */}
                    <div className="mt-auto space-y-2 border-t border-[#E5E3DC] pt-3 text-[11px] text-[#6B6A65] dark:border-[#2F2F2C] dark:text-[#A1A09A]">
                      {activeNarrator.disclaimer && (
                        <p className="leading-relaxed">{activeNarrator.disclaimer}</p>
                      )}
                      {groundedSources.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          {groundedSources.map((src) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline dark:text-[#34D399]"
                            >
                              <span className="max-w-[180px] truncate">{src.label}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </section>

              {/* RIGHT COLUMN: Parallel Matn & Hadith Cross-References */}
              <section
                aria-label="Parallel matn and hadith cross-references"
                className={`flex flex-col gap-5 overflow-y-auto bg-[#FAF9F5] p-5 dark:bg-[#141413] ${
                  mobilePane !== 'matn' ? 'hidden lg:flex' : 'flex'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E3DC] pb-3 dark:border-[#2F2F2C]">
                  <div>
                    <h4 className="font-headline text-base font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                      Parallel Matn &amp; Cross-References
                    </h4>
                    <p className="mt-0.5 text-[11px] text-[#6B6A65] dark:text-[#A1A09A]">
                      Compare wording variants, grading notes, and isnād links across canonical collections.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={lookupStatus === 'loading'}
                    onClick={() =>
                      void runLiveLookup(
                        activeCitation?.reference || activeNarrator.name,
                        'cross-references',
                        { keepCurrentNarrator: !isOutsideCatalog },
                      )
                    }
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#0F766E]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/8 whitespace-nowrap shrink-0 disabled:opacity-50 dark:border-[#34D399]/40 dark:bg-[#1B1B19] dark:text-[#34D399]"
                  >
                    {lookupStatus === 'loading' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Globe2 className="h-3.5 w-3.5" />
                    )}
                    <span>Lookup More Parallels</span>
                  </button>
                </div>

                {primaryMatn ? (
                  <div className="space-y-4">
                    {/* Selected / Primary Narration */}
                    <article className="space-y-3 rounded-xl border border-[#0F766E]/35 bg-white p-4 shadow-xs dark:border-[#34D399]/30 dark:bg-[#1B1B19]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2 font-code text-[11px] font-semibold">
                          <span className="text-[#18181B] dark:text-[#F4F3EE]">
                            {primaryMatn.reference}
                          </span>
                          <span aria-hidden="true" className="text-[#8D8B84]">
                            ·
                          </span>
                          <span className={getMatnReliabilityClass(primaryMatn.reliability)}>
                            {primaryMatn.grading}
                          </span>
                        </div>
                        <span className="text-[10px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                          {primaryMatn.provenance === 'ai-grounded'
                            ? 'AI-Assisted'
                            : 'Primary Focus'}
                        </span>
                      </div>

                      {primaryMatn.bookLabel && (
                        <p className="text-[11px] text-[#6B6A65] dark:text-[#A1A09A]">
                          {primaryMatn.bookLabel}
                        </p>
                      )}

                      {primaryMatn.arabicText && (
                        <p
                          dir="rtl"
                          style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                          className="rounded-lg bg-[#FAF9F5] px-4 py-3 text-right text-xl leading-[2.15] text-[#8A6A00] dark:bg-[#141413] dark:text-[#E5C457]"
                        >
                          {primaryMatn.arabicText}
                        </p>
                      )}

                      <p className="text-sm leading-relaxed text-[#18181B] dark:text-[#F4F3EE]">
                        “{primaryMatn.translation}”
                      </p>

                      <div className="space-y-1.5 border-t border-[#E5E3DC] pt-3 text-xs dark:border-[#2F2F2C]">
                        <p className="text-[#52524E] dark:text-[#C5C3BC]">
                          <span className="font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                            Wording / context note:{' '}
                          </span>
                          {primaryMatn.deltaNote}
                        </p>
                        <p className="text-[11px] leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                          <span className="font-semibold">Isnād path: </span>
                          {primaryMatn.isnadSummary}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <a
                          href={primaryMatn.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline dark:text-[#34D399]"
                        >
                          <span>Verify at Source</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>

                        {mode === 'studio' && onApplyCrossReference && (
                          <button
                            type="button"
                            onClick={() => handleApply(primaryMatn)}
                            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E]"
                          >
                            {appliedMatnId === primaryMatn.id ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Loaded into Reel</span>
                              </>
                            ) : (
                              <span>Use in Active Citation</span>
                            )}
                          </button>
                        )}
                      </div>
                    </article>

                    {/* Secondary Parallel Narrations Comparator */}
                    {secondaryMatnList.length > 0 && (
                      <div className="space-y-2.5">
                        <p className="text-[11px] font-semibold text-[#6B6A65] dark:text-[#A1A09A]">
                          Parallel &amp; Linked Narrations ({secondaryMatnList.length})
                        </p>
                        <div className="space-y-2.5">
                          {secondaryMatnList.map((matn) => (
                            <article
                              key={matn.id}
                              className="space-y-2 rounded-xl border border-[#E5E3DC] bg-white p-3.5 transition hover:border-[#0F766E]/45 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:hover:border-[#34D399]/40"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => setSelectedMatnId(matn.id)}
                                  className="cursor-pointer font-code text-[11px] font-semibold text-[#18181B] hover:text-[#0F766E] hover:underline dark:text-[#F4F3EE] dark:hover:text-[#34D399]"
                                >
                                  {matn.reference}
                                </button>
                                <span
                                  className={`text-[11px] font-medium ${getMatnReliabilityClass(
                                    matn.reliability,
                                  )}`}
                                >
                                  {matn.grading}
                                </span>
                              </div>

                              {matn.arabicText && (
                                <p
                                  dir="rtl"
                                  style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                                  className="text-right text-base leading-[2] text-[#8A6A00] dark:text-[#E5C457]"
                                >
                                  {matn.arabicText}
                                </p>
                              )}

                              <p className="text-xs leading-relaxed text-[#52524E] dark:text-[#C5C3BC]">
                                “{matn.translation}”
                              </p>

                              <p className="text-[11px] leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                                {matn.deltaNote}
                              </p>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                                <div className="flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedMatnId(matn.id)}
                                    className="cursor-pointer font-semibold text-[#0F766E] hover:underline dark:text-[#34D399]"
                                  >
                                    Focus &amp; Compare
                                  </button>
                                  <a
                                    href={matn.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[#6B6A65] hover:text-[#18181B] hover:underline dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]"
                                  >
                                    <span>Source</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                </div>
                                {mode === 'studio' && onApplyCrossReference && (
                                  <button
                                    type="button"
                                    onClick={() => handleApply(matn)}
                                    className="cursor-pointer font-semibold text-[#3953BD] hover:underline dark:text-[#B9C3FF]"
                                  >
                                    {appliedMatnId === matn.id
                                      ? 'Loaded'
                                      : 'Use Citation'}
                                  </button>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#D5D1C8] bg-white/60 p-8 text-center dark:border-[#2F2F2C] dark:bg-[#1B1B19]/50">
                    <BookOpenCheck className="h-6 w-6 text-[#6B6A65] dark:text-[#A1A09A]" />
                    <p className="mt-3 text-sm font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                      No curated parallel matn matched yet
                    </p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                      Use live Search-grounded lookup above to find canonical parallels across Sahih al-Bukhari, Sahih Muslim, and the Sunan collections.
                    </p>
                  </div>
                )}

                {/* Quick Curated Narrators Switcher Strip */}
                <div className="mt-auto border-t border-[#E5E3DC] pt-3 dark:border-[#2F2F2C]">
                  <p className="mb-1.5 text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                    Browse foundational figures
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    {[
                      'imam-al-bukhari',
                      'imam-muslim',
                      'umar-ibn-al-khattab',
                      'abu-hurairah',
                      'aisha-bint-abi-bakr',
                      'malik-ibn-anas',
                      'hafs-ibn-sulayman',
                    ].map((id) => {
                      const n = getNarratorById(id);
                      if (!n) return null;
                      const active = activeNarrator.id === n.id;
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => selectQueryOrNarrator(n.id, n)}
                          className={`cursor-pointer transition ${
                            active
                              ? 'font-semibold text-[#0F766E] underline underline-offset-4 dark:text-[#34D399]'
                              : 'text-[#52524E] hover:text-[#18181B] hover:underline dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]'
                          }`}
                        >
                          {n.name.replace(/^Imam\s+/, '').split(' ibn ')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
