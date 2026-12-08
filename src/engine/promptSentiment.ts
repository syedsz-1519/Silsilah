import type { SentimentMode } from '../gsap/TemplateContext';

export interface PromptSentimentResult {
  sentiment: 'positive' | 'tech' | 'balanced';
  label: string;
  particlePrimary: string;
  particleSecondary: string;
  glowColor: string;
  bgTintStart: string;
  bgTintEnd: string;
  headlineWords: string[];
  arabicCompanion: string;
}

const POSITIVE_SPIRITUAL_KEYWORDS = [
  'deen',
  'barakah',
  'ummah',
  'quran',
  'allah',
  'jannah',
  'salah',
  'prayer',
  'mercy',
  'hope',
  'light',
  'masjid',
  'eid',
  'ramadan',
  'grateful',
  'gratitude',
  'peace',
  'faith',
  'bless',
  'ikhlas',
  'sadaqah',
  'charity',
  'impact',
  'love',
  'heart',
];

const TECH_KEYWORDS = [
  'code',
  'coding',
  'python',
  'react',
  'typescript',
  'javascript',
  'ai',
  'ml',
  'llm',
  'algorithm',
  'data',
  'cloud',
  'api',
  'server',
  'gpu',
  'software',
  'engineer',
  'build',
  'app',
  'system',
  'network',
  'graph',
  'circuit',
  'ffmpeg',
  'gsap',
  'render',
  'tech',
];

export function analyzePromptForReel(
  rawPrompt: string,
  override: SentimentMode = 'auto',
): PromptSentimentResult {
  const cleaned = rawPrompt.trim() || 'Build ethical AI with Barakah for the Ummah';
  const lower = cleaned.toLowerCase();

  let positiveScore = 0;
  let techScore = 0;

  for (const kw of POSITIVE_SPIRITUAL_KEYWORDS) {
    if (lower.includes(kw)) positiveScore += 1;
  }
  for (const kw of TECH_KEYWORDS) {
    if (lower.includes(kw)) techScore += 1;
  }

  let sentiment: 'positive' | 'tech' | 'balanced' = 'balanced';
  if (override && override !== 'auto') {
    sentiment = override;
  } else if (positiveScore > techScore) {
    sentiment = 'positive';
  } else if (techScore > positiveScore) {
    sentiment = 'tech';
  } else if (positiveScore > 0 && techScore > 0) {
    sentiment = 'balanced';
  }

  const words = cleaned.split(/\s+/).filter(Boolean).slice(0, 14);

  if (sentiment === 'positive') {
    return {
      sentiment,
      label: 'Positive & Spiritual Sentiment',
      particlePrimary: '#61DE8A',
      particleSecondary: '#27ae60',
      glowColor: 'rgba(97, 222, 138, 0.28)',
      bgTintStart: '#0b291e',
      bgTintEnd: '#103f2c',
      headlineWords: words,
      arabicCompanion: 'بَرَكَةٌ وَنُورٌ لِلْأُمَّةِ',
    };
  }

  if (sentiment === 'tech') {
    return {
      sentiment,
      label: 'Tech & Engineering Sentiment',
      particlePrimary: '#60a5fa',
      particleSecondary: '#3953BD',
      glowColor: 'rgba(96, 165, 250, 0.28)',
      bgTintStart: '#0d1730',
      bgTintEnd: '#192a56',
      headlineWords: words,
      arabicCompanion: 'العِلْمُ وَالبِنَاءُ التِّقْنِيُّ',
    };
  }

  return {
    sentiment: 'balanced',
    label: 'Deen + Tech Balanced Harmony',
    particlePrimary: '#f6d365',
    particleSecondary: '#B9C3FF',
    glowColor: 'rgba(246, 211, 101, 0.26)',
    bgTintStart: '#18182e',
    bgTintEnd: '#2e2550',
    headlineWords: words,
    arabicCompanion: 'الدِّينُ وَالتِّقْنِيَةُ مَعًا',
  };
}
