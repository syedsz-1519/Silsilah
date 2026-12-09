import { createContext, useContext, type ReactNode } from 'react';
import type {
  ArabicFontFamily,
  CameraFX,
  ThemePalette,
} from '../types/animator';

export type GSAPEngineId =
  | 'islamic-geometric'
  | 'tech-code'
  | 'quote-typography'
  | 'app-showcase'
  | 'particle-flow'
  | 'digital-scholar'
  | 'ayah-algorithm'
  | 'halal-tech-stack'
  | 'masjid-future'
  | 'prompt-to-reel';

export type SentimentMode = 'auto' | 'positive' | 'tech' | 'balanced';

export interface GSAPChapterMeta {
  id: string;
  title: string;
  role: string;
  durationSec: number;
  summary: string;
}

export interface GSAPCitationMeta {
  sourceType: 'quran' | 'hadith' | 'scholar' | 'none';
  reference: string;
  status: 'unverified' | 'verified' | 'warning';
  gradingLabel?: string;
}

export interface GSAPTemplateData {
  badge: string;
  headline: string;
  subtitle: string;
  arabicText: string;
  arabicFont: ArabicFontFamily;
  codeSnippet: string;
  codeLanguage: string;
  mockupHeader: string;
  mockupCards: { emoji: string; title: string; subtitle: string }[];
  ctaLabel: string;
  handle: string;
  promptText?: string;
  sentimentOverride?: SentimentMode;
  stackItems?: string[];
  chapters?: GSAPChapterMeta[];
  citation?: GSAPCitationMeta;
  showCitationBadge?: boolean;
  uthmaniLock?: boolean;
  lineageSlug?: string;
}

export interface TemplateContextValue {
  templateId: GSAPEngineId;
  data: GSAPTemplateData;
  theme: ThemePalette;
  cameraFX: CameraFX;
  safeZoneVisible: boolean;
  durationSec: number;
  initialAutoPlay?: boolean;
  initialSeekSec?: number;
}

const TemplateContext = createContext<TemplateContextValue | null>(null);

interface TemplateProviderProps {
  templateId: GSAPEngineId;
  data: GSAPTemplateData;
  theme: ThemePalette;
  cameraFX: CameraFX;
  safeZoneVisible: boolean;
  durationSec: number;
  initialAutoPlay?: boolean;
  initialSeekSec?: number;
  children: ReactNode;
}

export function TemplateProvider({
  templateId,
  data,
  theme,
  cameraFX,
  safeZoneVisible,
  durationSec,
  initialAutoPlay = true,
  initialSeekSec = 0,
  children,
}: TemplateProviderProps) {
  return (
    <TemplateContext.Provider
      value={{
        templateId,
        data,
        theme,
        cameraFX,
        safeZoneVisible,
        durationSec,
        initialAutoPlay,
        initialSeekSec,
      }}
    >
      {children}
    </TemplateContext.Provider>
  );
}

export function useTemplateContext(): TemplateContextValue {
  const ctx = useContext(TemplateContext);
  if (!ctx) {
    throw new Error('useTemplateContext must be used inside TemplateProvider');
  }
  return ctx;
}
