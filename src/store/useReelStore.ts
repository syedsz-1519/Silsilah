import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { BroadcastRenderResult, WatermarkPosition } from '../engine/broadcastRenderer';
import type { ArabicFontFamily } from '../types/animator';

export type ConfiguratorTab = 'content' | 'visuals' | 'audio' | 'export';
export type StudioViewMode = 'split' | 'advanced';
export type MusicMoodOption = 'none' | 'nature' | 'soft' | 'tech-minimal' | 'energetic';
export type VoiceLanguage = 'en' | 'ar' | 'bilingual';
export type VoiceIdOption = 'none' | 'adam' | 'rachel' | 'antoni' | 'bella' | 'ambient-synth';
export type ToastKind = 'success' | 'error' | 'info' | 'warning';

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
  format: 'mp4' | 'gif';
  musicMood: MusicMoodOption;
  createdAt: string;
  previewUrl?: string;
  downloadUrl?: string;
  filename?: string;
  fileSizeBytes?: number;
  codecLabel?: string;
}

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
  autoPaceVoice: boolean;
  smartTrimToVoice: boolean;
  musicMood: MusicMoodOption;
  sfxEnabled: boolean;

  // Export Tab
  durationSec: number;
  fps: 30 | 60;
  crf: number;
  resolution: '1080p' | '4k';
  exportFormat: 'mp4' | 'gif';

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
        | 'themeId'
        | 'fontPairingId'
        | 'arabicFont'
        | 'watermarkEnabled'
        | 'watermarkText'
        | 'watermarkPosition'
        | 'voiceId'
        | 'voiceLanguage'
        | 'voiceSpeed'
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

export const useReelStore = create<ReelStoreState>()(
  persist(
    (set) => ({
      studioView: 'split',
      configuratorTab: 'content',

      projectName: 'Untitled Islamic-Tech Reel',
      prompt:
        'Explain how sincere intention (Niyyah) and clean software engineering unite to serve the Ummah with Ihsaan.',
      headline: 'Code With Purpose & Ihsaan',
      subtitle: 'When engineering serves sacred knowledge',
      arabicText: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
      codeSnippet: `async function buildForUmmah() {\n  const niyyah = "Sincere";\n  return deployWithIhsaan(niyyah);\n}`,
      ctaLabel: 'Follow @deen.and.tech',
      badge: 'DEEN + TECH',
      selectedTemplateId: 'gsap-fusion-digital-scholar',
      avatarId: 'char_001_tariq',
      customAvatarDataUrl: null,
      autoCaptionsEnabled: true,

      themeId: 'ramadan-nights',
      fontPairingId: 'inter-amiri',
      arabicFont: 'Amiri',
      watermarkEnabled: true,
      watermarkText: '@deen.and.tech',
      watermarkPosition: 'bottom-right',

      voiceId: 'adam',
      voiceLanguage: 'bilingual',
      voiceSpeed: 1.0,
      autoPaceVoice: true,
      smartTrimToVoice: false,
      musicMood: 'soft',
      sfxEnabled: true,

      durationSec: 15,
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
      patchConfig: (patch) => set((state) => ({ ...state, ...patch })),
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
        set({
          selectedTemplateId: entry.templateId,
          themeId: entry.themeId,
          prompt: entry.prompt,
          headline: entry.headline,
          subtitle: entry.subtitle,
          arabicText: entry.arabicText,
          codeSnippet: entry.codeSnippet,
          ctaLabel: entry.ctaLabel,
          durationSec: entry.durationSec,
          resolution: entry.resolution,
          exportFormat: entry.format,
          musicMood: entry.musicMood,
          renderedOutput:
            entry.previewUrl && entry.downloadUrl
              ? {
                  previewUrl: entry.previewUrl,
                  downloadUrl: entry.downloadUrl,
                  filename: entry.filename || 'deen-tech-reel.mp4',
                  fileSizeBytes: entry.fileSizeBytes || 0,
                  codecLabel: entry.codecLabel || 'H.264 60fps',
                }
              : null,
        }),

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
        themeId: state.themeId,
        fontPairingId: state.fontPairingId,
        arabicFont: state.arabicFont,
        watermarkEnabled: state.watermarkEnabled,
        watermarkText: state.watermarkText,
        watermarkPosition: state.watermarkPosition,
        voiceId: state.voiceId,
        voiceLanguage: state.voiceLanguage,
        voiceSpeed: state.voiceSpeed,
        autoPaceVoice: state.autoPaceVoice,
        smartTrimToVoice: state.smartTrimToVoice,
        musicMood: state.musicMood,
        sfxEnabled: state.sfxEnabled,
        durationSec: state.durationSec,
        fps: state.fps,
        crf: state.crf,
        resolution: state.resolution,
        exportFormat: state.exportFormat,
        projectHistory: state.projectHistory,
      }),
    },
  ),
);
