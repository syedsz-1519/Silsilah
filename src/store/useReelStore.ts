import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  CaptionSourceMode,
  KaraokeStyleId,
  KaraokeTypographyId,
} from '../engine/autoCaptions';
import {
  DEFAULT_WAVEFORM_CONFIG,
  type WaveformVisualizerConfig,
} from '../engine/audioWaveform';
import type { BroadcastRenderResult, WatermarkPosition } from '../engine/broadcastRenderer';
import type { ArabicFontFamily } from '../types/animator';

export type ConfiguratorTab = 'content' | 'visuals' | 'audio' | 'export';
export type StudioViewMode = 'split' | 'advanced';
export type MusicMoodOption = 'none' | 'nature' | 'soft' | 'tech-minimal' | 'energetic';
export type VoiceLanguage = 'en' | 'ar' | 'bilingual';
export type VoiceIdOption = 'none' | 'adam' | 'rachel' | 'antoni' | 'bella' | 'ambient-synth';
export type ToastKind = 'success' | 'error' | 'info' | 'warning';

export type ChapterRole = 'hook' | 'context' | 'evidence' | 'application' | 'cta';

export interface ReelChapter {
  id: string;
  title: string;
  role: ChapterRole;
  durationSec: number;
  summary: string;
}

export type CitationSourceType = 'quran' | 'hadith' | 'scholar' | 'none';
export type CitationStatus = 'unverified' | 'verified' | 'warning';

export interface CitationConfig {
  sourceType: CitationSourceType;
  reference: string;
  status: CitationStatus;
  arabicVerifiedText: string;
  translationSnippet: string;
  gradingLabel: string;
  sourceUrl: string;
  checkedAt: string | null;
}

export interface SilsilahLineage {
  originTemplateId: string;
  originTitle: string;
  chainSlug: string;
  attributionChain: string[];
  remixDepth: number;
}

export interface ToastItem {
  id: string;
  kind: ToastKind;
  title: string;
  message?: string;
}

export interface SavedReelHistoryItem {
  id: string;
  title: string;
  templateId: string;
  themeId: string;
  prompt: string;
  headline: string;
  subtitle: string;
  arabicText: string;
  codeSnippet: string;
  ctaLabel: string;
  durationSec: number;
  resolution: '1080p' | '4k';
  format: 'mp4' | 'mov' | 'gif';
  musicMood: MusicMoodOption;
  createdAt: string;
  previewUrl?: string;
  downloadUrl?: string;
  filename?: string;
  fileSizeBytes?: number;
  codecLabel?: string;
  citationRef?: string;
  originTemplateId?: string;
  lineageChain?: string[];
}

export function rebalanceChaptersToDuration(
  chapters: ReelChapter[],
  targetDurationSec: number,
): ReelChapter[] {
  const clampedTarget = Math.max(5, Math.min(60, Math.round(targetDurationSec)));
  if (!chapters || chapters.length === 0) {
    return buildDefaultChapters(
      clampedTarget,
      'Code With Purpose & Ihsaan',
      'When engineering serves sacred knowledge',
      'وَقُل رَّبِّ زِدْنِي عِلْمًا',
      'Follow @deen.and.tech',
    );
  }
  const totalCurrent = chapters.reduce(
    (sum, c) => sum + Math.max(1, c.durationSec),
    0,
  );
  if (totalCurrent <= 0) return chapters;

  const raw = chapters.map((ch) =>
    Math.max(2, Math.round((Math.max(1, ch.durationSec) / totalCurrent) * clampedTarget)),
  );
  let diff = clampedTarget - raw.reduce((a, b) => a + b, 0);
  let idx = raw.length - 1;
  let guard = 0;
  while (diff !== 0 && guard < 120) {
    guard += 1;
    if (diff > 0) {
      raw[idx] += 1;
      diff -= 1;
    } else if (raw[idx] > 2) {
      raw[idx] -= 1;
      diff += 1;
    }
    idx = idx === 0 ? raw.length - 1 : idx - 1;
  }
  return chapters.map((ch, i) => ({ ...ch, durationSec: raw[i] }));
}

export function buildDefaultChapters(
  durationSec: number,
  headline: string,
  subtitle: string,
  arabicText: string,
  ctaLabel: string,
): ReelChapter[] {
  const target = Math.max(5, Math.min(60, Math.round(durationSec)));
  const template: ReelChapter[] = [
    {
      id: 'ch-hook',
      title: '01. Hook & Intention',
      role: 'hook',
      durationSec: 8,
      summary: headline || 'Open with a clear purpose and visual hook.',
    },
    {
      id: 'ch-evidence',
      title: '02. Sacred Evidence',
      role: 'evidence',
      durationSec: 18,
      summary: arabicText || 'Present verified Quranic or Hadith anchor.',
    },
    {
      id: 'ch-application',
      title: '03. Engineering Insight',
      role: 'application',
      durationSec: 22,
      summary: subtitle || 'Connect the sacred principle to real-world systems.',
    },
    {
      id: 'ch-cta',
      title: '04. Reflection & CTA',
      role: 'cta',
      durationSec: 12,
      summary: ctaLabel || 'Invite the viewer to reflect and share the chain.',
    },
  ];
  return rebalanceChaptersToDuration(template, target);
}

export const DEFAULT_CITATION: CitationConfig = {
  sourceType: 'quran',
  reference: '20:114',
  status: 'unverified',
  arabicVerifiedText: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
  translationSnippet: 'And say, "My Lord, increase me in knowledge."',
  gradingLabel: 'Surah Taha (20:114) · Click Verify to confirm Uthmani script',
  sourceUrl: 'https://quran.com/20/114',
  checkedAt: null,
};

export const DEFAULT_LINEAGE: SilsilahLineage = {
  originTemplateId: 'gsap-fusion-digital-scholar',
  originTitle: 'The Digital Scholar',
  chainSlug: 'silsilah-digital-scholar',
  attributionChain: ['Silsilah Root Library', 'The Digital Scholar'],
  remixDepth: 1,
};

export interface ReelStoreState {
  // Navigation & Tabs
  studioView: StudioViewMode;
  configuratorTab: ConfiguratorTab;

  // Content Tab
  projectName: string;
  prompt: string;
  headline: string;
  subtitle: string;
  arabicText: string;
  codeSnippet: string;
  ctaLabel: string;
  badge: string;
  selectedTemplateId: string;
  avatarId: string;
  customAvatarDataUrl: string | null;
  autoCaptionsEnabled: boolean;
  captionStyle: KaraokeStyleId;
  captionTypographyId: KaraokeTypographyId;
  captionTimingOffsetSec: number;
  captionSourceMode: CaptionSourceMode;
  customCaptionText: string;
  broadcastCaptionsEnabled: boolean;
  broadcastCaptionLines: string;

  // 60s Chapters, Authenticity & Silsilah Lineage
  chapters: ReelChapter[];
  citation: CitationConfig;
  showCitationBadge: boolean;
  uthmaniLock: boolean;
  lineage: SilsilahLineage;

  // Visuals Tab
  themeId: string;
  fontPairingId: string;
  arabicFont: ArabicFontFamily;
  watermarkEnabled: boolean;
  watermarkText: string;
  watermarkPosition: WatermarkPosition;

  // Audio Tab (3-Layer Architecture)
  voiceId: VoiceIdOption;
  voiceLanguage: VoiceLanguage;
  voiceSpeed: number;
  voicePitch: number;
  autoPaceVoice: boolean;
  smartTrimToVoice: boolean;
  musicMood: MusicMoodOption;
  sfxEnabled: boolean;
  waveformConfig: WaveformVisualizerConfig;

  // Export Tab
  durationSec: number;
  fps: 30 | 60;
  crf: number;
  resolution: '1080p' | '4k';
  exportFormat: 'mp4' | 'mov' | 'gif';

  // Transient Render & Audio State (not persisted)
  voiceoverDataUrl: string | null;
  renderStatus: 'idle' | 'rendering' | 'completed' | 'error';
  renderProgress: number;
  renderStepMessage: string;
  renderedOutput: BroadcastRenderResult | null;
  toasts: ToastItem[];

  // Saved History ("My Reels")
  projectHistory: SavedReelHistoryItem[];

  // Actions
  setStudioView: (view: StudioViewMode) => void;
  setConfiguratorTab: (tab: ConfiguratorTab) => void;
  patchConfig: (
    patch: Partial<
      Pick<
        ReelStoreState,
        | 'projectName'
        | 'prompt'
        | 'headline'
        | 'subtitle'
        | 'arabicText'
        | 'codeSnippet'
        | 'ctaLabel'
        | 'badge'
        | 'selectedTemplateId'
        | 'avatarId'
        | 'customAvatarDataUrl'
        | 'autoCaptionsEnabled'
        | 'captionStyle'
        | 'captionTypographyId'
        | 'captionTimingOffsetSec'
        | 'captionSourceMode'
        | 'customCaptionText'
        | 'broadcastCaptionsEnabled'
        | 'broadcastCaptionLines'
        | 'showCitationBadge'
        | 'uthmaniLock'
        | 'themeId'
        | 'fontPairingId'
        | 'arabicFont'
        | 'watermarkEnabled'
        | 'watermarkText'
        | 'watermarkPosition'
        | 'voiceId'
        | 'voiceLanguage'
        | 'voiceSpeed'
        | 'voicePitch'
        | 'autoPaceVoice'
        | 'smartTrimToVoice'
        | 'musicMood'
        | 'sfxEnabled'
        | 'durationSec'
        | 'fps'
        | 'crf'
        | 'resolution'
        | 'exportFormat'
      >
    >,
  ) => void;
  setChapters: (chapters: ReelChapter[]) => void;
  updateChapter: (id: string, patch: Partial<ReelChapter>) => void;
  applyDurationPreset: (sec: 15 | 30 | 45 | 60) => void;
  patchCitation: (patch: Partial<CitationConfig>) => void;
  setLineage: (lineage: SilsilahLineage) => void;
  setWaveformConfig: (patch: Partial<WaveformVisualizerConfig>) => void;
  setVoiceoverDataUrl: (url: string | null) => void;
  setRenderState: (patch: {
    renderStatus?: ReelStoreState['renderStatus'];
    renderProgress?: number;
    renderStepMessage?: string;
    renderedOutput?: BroadcastRenderResult | null;
  }) => void;
  addHistoryEntry: (entry: SavedReelHistoryItem) => void;
  removeHistoryEntry: (id: string) => void;
  loadHistoryEntry: (entry: SavedReelHistoryItem) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
}

const INITIAL_HEADLINE = 'Code With Purpose & Ihsaan';
const INITIAL_SUBTITLE = 'When engineering serves sacred knowledge';
const INITIAL_ARABIC = 'وَقُل رَّبِّ زِدْنِي عِلْمًا';
const INITIAL_CTA = 'Follow @deen.and.tech';

export const useReelStore = create<ReelStoreState>()(
  persist(
    (set) => ({
      studioView: 'split',
      configuratorTab: 'content',

      projectName: 'Untitled Islamic-Tech Reel',
      prompt:
        'Explain how sincere intention (Niyyah) and clean software engineering unite to serve the Ummah with Ihsaan.',
      headline: INITIAL_HEADLINE,
      subtitle: INITIAL_SUBTITLE,
      arabicText: INITIAL_ARABIC,
      codeSnippet: `async function buildForUmmah() {\n  const niyyah = "Sincere";\n  return deployWithIhsaan(niyyah);\n}`,
      ctaLabel: INITIAL_CTA,
      badge: 'DEEN + TECH',
      selectedTemplateId: 'gsap-fusion-digital-scholar',
      avatarId: 'char_001_tariq',
      customAvatarDataUrl: null,
      autoCaptionsEnabled: true,
      captionStyle: 'karaoke-gold',
      captionTypographyId: 'bold-sans',
      captionTimingOffsetSec: 0,
      captionSourceMode: 'script',
      customCaptionText: '',
      broadcastCaptionsEnabled: true,
      broadcastCaptionLines: '',

      chapters: buildDefaultChapters(
        60,
        INITIAL_HEADLINE,
        INITIAL_SUBTITLE,
        INITIAL_ARABIC,
        INITIAL_CTA,
      ),
      citation: DEFAULT_CITATION,
      showCitationBadge: true,
      uthmaniLock: true,
      lineage: DEFAULT_LINEAGE,

      themeId: 'ramadan-nights',
      fontPairingId: 'jakarta-amiri-quran',
      arabicFont: 'Amiri Quran',
      watermarkEnabled: true,
      watermarkText: '@deen.and.tech',
      watermarkPosition: 'bottom-right',

      voiceId: 'adam',
      voiceLanguage: 'bilingual',
      voiceSpeed: 1.0,
      voicePitch: 1.0,
      autoPaceVoice: true,
      smartTrimToVoice: false,
      musicMood: 'soft',
      sfxEnabled: true,
      waveformConfig: DEFAULT_WAVEFORM_CONFIG,

      durationSec: 60,
      fps: 60,
      crf: 18,
      resolution: '1080p',
      exportFormat: 'mp4',

      voiceoverDataUrl: null,
      renderStatus: 'idle',
      renderProgress: 0,
      renderStepMessage: '',
      renderedOutput: null,
      toasts: [],

      projectHistory: [],

      setStudioView: (studioView) => set({ studioView }),
      setConfiguratorTab: (configuratorTab) => set({ configuratorTab }),
      patchConfig: (patch) =>
        set((state) => {
          const next = { ...state, ...patch };
          if (patch.exportFormat === 'mov') {
            next.resolution = '4k';
            next.fps = 60;
          } else if (
            state.exportFormat === 'mov' &&
            patch.exportFormat === undefined &&
            (patch.resolution === '1080p' || patch.fps === 30)
          ) {
            next.exportFormat = 'mp4';
          }
          if (
            typeof patch.durationSec === 'number' &&
            patch.durationSec !== state.durationSec
          ) {
            next.chapters = rebalanceChaptersToDuration(
              state.chapters,
              patch.durationSec,
            );
          }
          return next;
        }),

      setChapters: (chapters) =>
        set(() => {
          const total = Math.max(
            5,
            Math.min(
              60,
              chapters.reduce((sum, c) => sum + Math.max(2, Math.round(c.durationSec)), 0),
            ),
          );
          return {
            chapters: rebalanceChaptersToDuration(chapters, total),
            durationSec: total,
          };
        }),

      updateChapter: (id, patch) =>
        set((state) => {
          const updated = state.chapters.map((c) =>
            c.id === id ? { ...c, ...patch } : c,
          );
          if (typeof patch.durationSec === 'number') {
            const rawSum = updated.reduce(
              (sum, c) => sum + Math.max(2, Math.round(c.durationSec)),
              0,
            );
            const clampedTotal = Math.max(5, Math.min(60, rawSum));
            return {
              chapters:
                rawSum > 60
                  ? rebalanceChaptersToDuration(updated, 60)
                  : updated,
              durationSec: clampedTotal,
            };
          }
          return { chapters: updated };
        }),

      applyDurationPreset: (sec) =>
        set((state) => ({
          durationSec: sec,
          chapters: rebalanceChaptersToDuration(state.chapters, sec),
        })),

      patchCitation: (patch) =>
        set((state) => ({
          citation: { ...state.citation, ...patch },
        })),

      setLineage: (lineage) => set({ lineage }),
      setWaveformConfig: (patch) =>
        set((state) => ({
          waveformConfig: { ...state.waveformConfig, ...patch },
        })),
      setVoiceoverDataUrl: (voiceoverDataUrl) => set({ voiceoverDataUrl }),
      setRenderState: (patch) => set((state) => ({ ...state, ...patch })),

      addHistoryEntry: (entry) =>
        set((state) => ({
          projectHistory: [
            entry,
            ...state.projectHistory.filter((item) => item.id !== entry.id),
          ].slice(0, 20),
        })),

      removeHistoryEntry: (id) =>
        set((state) => ({
          projectHistory: state.projectHistory.filter((item) => item.id !== id),
        })),

      loadHistoryEntry: (entry) =>
        set((state) => ({
          selectedTemplateId: entry.templateId,
          themeId: entry.themeId,
          prompt: entry.prompt,
          headline: entry.headline,
          subtitle: entry.subtitle,
          arabicText: entry.arabicText,
          codeSnippet: entry.codeSnippet,
          ctaLabel: entry.ctaLabel,
          durationSec: Math.max(5, Math.min(60, entry.durationSec)),
          chapters: rebalanceChaptersToDuration(
            state.chapters,
            Math.max(5, Math.min(60, entry.durationSec)),
          ),
          resolution: entry.resolution,
          exportFormat: entry.format,
          musicMood: entry.musicMood,
          lineage: entry.lineageChain
            ? {
                originTemplateId: entry.originTemplateId || entry.templateId,
                originTitle: entry.title,
                chainSlug: `silsilah-${entry.templateId}`,
                attributionChain: entry.lineageChain,
                remixDepth: entry.lineageChain.length,
              }
            : state.lineage,
          renderedOutput:
            entry.previewUrl && entry.downloadUrl
              ? {
                  previewUrl: entry.previewUrl,
                  downloadUrl: entry.downloadUrl,
                  filename: entry.filename || 'silsilah-reel.mp4',
                  fileSizeBytes: entry.fileSizeBytes || 0,
                  codecLabel: entry.codecLabel || 'H.264 60fps',
                }
              : null,
        })),

      addToast: (toast) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        set((state) => ({
          toasts: [...state.toasts.slice(-3), { ...toast, id }],
        }));
        if (typeof window !== 'undefined') {
          window.setTimeout(() => {
            set((state) => ({
              toasts: state.toasts.filter((t) => t.id !== id),
            }));
          }, 4800);
        }
      },

      removeToast: (id) =>
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        })),
    }),
    {
      name: 'deentech_saas_reel_store_v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        studioView: state.studioView,
        configuratorTab: state.configuratorTab,
        projectName: state.projectName,
        prompt: state.prompt,
        headline: state.headline,
        subtitle: state.subtitle,
        arabicText: state.arabicText,
        codeSnippet: state.codeSnippet,
        ctaLabel: state.ctaLabel,
        badge: state.badge,
        selectedTemplateId: state.selectedTemplateId,
        avatarId: state.avatarId,
        customAvatarDataUrl: state.customAvatarDataUrl,
        autoCaptionsEnabled: state.autoCaptionsEnabled,
        captionStyle: state.captionStyle,
        captionTypographyId: state.captionTypographyId,
        captionTimingOffsetSec: state.captionTimingOffsetSec,
        captionSourceMode: state.captionSourceMode,
        customCaptionText: state.customCaptionText,
        broadcastCaptionsEnabled: state.broadcastCaptionsEnabled,
        broadcastCaptionLines: state.broadcastCaptionLines,
        chapters: state.chapters,
        citation: state.citation,
        showCitationBadge: state.showCitationBadge,
        uthmaniLock: state.uthmaniLock,
        lineage: state.lineage,
        themeId: state.themeId,
        fontPairingId: state.fontPairingId,
        arabicFont: state.arabicFont,
        watermarkEnabled: state.watermarkEnabled,
        watermarkText: state.watermarkText,
        watermarkPosition: state.watermarkPosition,
        voiceId: state.voiceId,
        voiceLanguage: state.voiceLanguage,
        voiceSpeed: state.voiceSpeed,
        voicePitch: state.voicePitch,
        autoPaceVoice: state.autoPaceVoice,
        smartTrimToVoice: state.smartTrimToVoice,
        musicMood: state.musicMood,
        sfxEnabled: state.sfxEnabled,
        waveformConfig: state.waveformConfig,
        durationSec: state.durationSec,
        fps: state.fps,
        crf: state.crf,
        resolution: state.resolution,
        exportFormat: state.exportFormat,
        projectHistory: state.projectHistory,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const p = Number(state.voicePitch);
        if (!Number.isFinite(p) || p < 0.5 || p > 2.0) {
          state.voicePitch = 1.0;
        }
        const d = Number(state.durationSec);
        if (!Number.isFinite(d) || d < 5 || d > 60) {
          state.durationSec = 60;
        }
        if (!Array.isArray(state.chapters) || state.chapters.length === 0) {
          state.chapters = buildDefaultChapters(
            state.durationSec,
            state.headline,
            state.subtitle,
            state.arabicText,
            state.ctaLabel,
          );
        }
        if (
          state.exportFormat !== 'mp4' &&
          state.exportFormat !== 'mov' &&
          state.exportFormat !== 'gif'
        ) {
          state.exportFormat = 'mp4';
        }
        if (state.exportFormat === 'mov') {
          state.resolution = '4k';
          state.fps = 60;
        }
        if (!state.citation) {
          state.citation = DEFAULT_CITATION;
        }
        if (!state.lineage) {
          state.lineage = DEFAULT_LINEAGE;
        }
        if (
          state.captionStyle !== 'karaoke-gold' &&
          state.captionStyle !== 'emerald-spot' &&
          state.captionStyle !== 'editorial-bar'
        ) {
          state.captionStyle = 'karaoke-gold';
        }
        if (
          state.captionSourceMode !== 'script' &&
          state.captionSourceMode !== 'bilingual' &&
          state.captionSourceMode !== 'custom'
        ) {
          state.captionSourceMode = 'script';
        }
        if (typeof state.customCaptionText !== 'string') {
          state.customCaptionText = '';
        }
        if (
          state.captionTypographyId !== 'bold-sans' &&
          state.captionTypographyId !== 'editorial-serif' &&
          state.captionTypographyId !== 'studio-mono'
        ) {
          state.captionTypographyId = 'bold-sans';
        }
        const offset = Number(state.captionTimingOffsetSec);
        if (!Number.isFinite(offset) || offset < -2 || offset > 2) {
          state.captionTimingOffsetSec = 0;
        }
        if (typeof state.broadcastCaptionsEnabled !== 'boolean') {
          state.broadcastCaptionsEnabled = true;
        }
        if (typeof state.broadcastCaptionLines !== 'string') {
          state.broadcastCaptionLines = '';
        }
        const wf = state.waveformConfig as Partial<WaveformVisualizerConfig> | undefined;
        const validStyle =
          wf?.style === 'symmetric-bars' ||
          wf?.style === 'smooth-ribbon' ||
          wf?.style === 'mirror-pulse'
            ? wf.style
            : DEFAULT_WAVEFORM_CONFIG.style;
        state.waveformConfig = {
          enabled: typeof wf?.enabled === 'boolean' ? wf.enabled : DEFAULT_WAVEFORM_CONFIG.enabled,
          style: validStyle,
          color: typeof wf?.color === 'string' && wf.color ? wf.color : DEFAULT_WAVEFORM_CONFIG.color,
          smoothing:
            typeof wf?.smoothing === 'number' && Number.isFinite(wf.smoothing)
              ? Math.max(0, Math.min(0.95, wf.smoothing))
              : DEFAULT_WAVEFORM_CONFIG.smoothing,
          gain:
            typeof wf?.gain === 'number' && Number.isFinite(wf.gain)
              ? Math.max(0.5, Math.min(2.5, wf.gain))
              : DEFAULT_WAVEFORM_CONFIG.gain,
        };
      },
    },
  ),
);
