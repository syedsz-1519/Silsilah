import type { ArabicFontFamily, ThemePalette } from '../types/animator';

export interface StudioThemePreset extends ThemePalette {
  swatchColors: [string, string, string];
}

export const STUDIO_CURATED_THEMES: StudioThemePreset[] = [
  {
    id: 'ramadan-nights',
    name: 'Ramadan Nights',
    subtitle: 'Midnight Slate, Emerald & Gold',
    bgStart: '#0f172a',
    bgEnd: '#1e1b4b',
    accentPrimary: '#fbbf24',
    accentSecondary: '#10b981',
    cardBg: 'rgba(15, 23, 42, 0.88)',
    cardText: '#f8fafc',
    textPrimary: '#ffffff',
    swatchColors: ['#0f172a', '#10b981', '#fbbf24'],
  },
  {
    id: 'tech-minimal',
    name: 'Tech Minimal',
    subtitle: 'Deep Obsidian & Electric Emerald',
    bgStart: '#020617',
    bgEnd: '#0f172a',
    accentPrimary: '#10b981',
    accentSecondary: '#38bdf8',
    cardBg: 'rgba(15, 23, 42, 0.92)',
    cardText: '#f1f5f9',
    textPrimary: '#ffffff',
    swatchColors: ['#020617', '#10b981', '#38bdf8'],
  },
  {
    id: 'golden-age',
    name: 'Golden Age',
    subtitle: 'Andalusian Amber & Deep Navy',
    bgStart: '#171226',
    bgEnd: '#2e1d42',
    accentPrimary: '#fbbf24',
    accentSecondary: '#f59e0b',
    cardBg: 'rgba(23, 18, 38, 0.9)',
    cardText: '#fefce8',
    textPrimary: '#ffffff',
    swatchColors: ['#171226', '#fbbf24', '#f59e0b'],
  },
  {
    id: 'emerald-sanctuary',
    name: 'Emerald Sanctuary',
    subtitle: 'Sacred Teal & Warm Ivory',
    bgStart: '#064e3b',
    bgEnd: '#0f172a',
    accentPrimary: '#34d399',
    accentSecondary: '#fbbf24',
    cardBg: 'rgba(6, 78, 59, 0.88)',
    cardText: '#ecfdf5',
    textPrimary: '#ffffff',
    swatchColors: ['#064e3b', '#34d399', '#fbbf24'],
  },
  {
    id: 'midnight-circuit',
    name: 'Midnight Circuit',
    subtitle: 'Cobalt Silicon & Gold Leaf',
    bgStart: '#0b132b',
    bgEnd: '#1c2541',
    accentPrimary: '#fbbf24',
    accentSecondary: '#60a5fa',
    cardBg: 'rgba(11, 19, 43, 0.9)',
    cardText: '#f8fafc',
    textPrimary: '#ffffff',
    swatchColors: ['#0b132b', '#60a5fa', '#fbbf24'],
  },
];

export interface FontPairingOption {
  id: string;
  label: string;
  uiFont: string;
  arabicFont: ArabicFontFamily;
  sampleEn: string;
  sampleAr: string;
}

export const STUDIO_FONT_PAIRINGS: FontPairingOption[] = [
  {
    id: 'jakarta-amiri-quran',
    label: 'Plus Jakarta + Amiri Quran (Uthmani)',
    uiFont: 'Plus Jakarta Sans',
    arabicFont: 'Amiri Quran',
    sampleEn: 'Uthmani Mushaf Script',
    sampleAr: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
  },
  {
    id: 'inter-amiri',
    label: 'Inter + Amiri (Classical)',
    uiFont: 'Inter',
    arabicFont: 'Amiri',
    sampleEn: 'Clean Modern UI',
    sampleAr: 'عِلْمٌ نَافِعٌ',
  },
  {
    id: 'jakarta-scheherazade',
    label: 'Plus Jakarta + Scheherazade New',
    uiFont: 'Plus Jakarta Sans',
    arabicFont: 'Scheherazade New',
    sampleEn: 'Editorial & Tashkeel',
    sampleAr: 'اقْرَأْ بِاسْمِ رَبِّكَ',
  },
  {
    id: 'sora-naskh',
    label: 'Sora + Noto Naskh Arabic',
    uiFont: 'Sora',
    arabicFont: 'Noto Naskh Arabic',
    sampleEn: 'Geometric Tech',
    sampleAr: 'إِتْقَانُ العَمَلِ',
  },
];

export interface CharacterAvatarOption {
  id: string;
  name: string;
  role: string;
  seed: number;
  accentHex: string;
  robeHex: string;
  description: string;
}

export const CONSISTENT_AVATARS: CharacterAvatarOption[] = [
  {
    id: 'char_001_tariq',
    name: 'Scholar Tariq',
    role: 'AI & Ethics Researcher',
    seed: 1024,
    accentHex: '#10b981',
    robeHex: '#1e293b',
    description: 'Young Muslim tech scholar with neat beard, dark hoodie, glasses',
  },
  {
    id: 'char_002_maryam',
    name: 'Engineer Maryam',
    role: 'Systems Architect',
    seed: 2048,
    accentHex: '#fbbf24',
    robeHex: '#064e3b',
    description: 'Muslim female software architect in emerald hijab at workstation',
  },
  {
    id: 'char_003_yusuf',
    name: 'Founder Yusuf',
    role: 'Halal Fintech Builder',
    seed: 4096,
    accentHex: '#38bdf8',
    robeHex: '#172554',
    description: 'Clean studio portrait, navy blazer, crisp minimal aesthetic',
  },
  {
    id: 'char_004_zayd',
    name: 'Calligrapher Zayd',
    role: 'Sacred Geometry Designer',
    seed: 8192,
    accentHex: '#f59e0b',
    robeHex: '#312e81',
    description: 'Artisanal motion designer blending Kufic calligraphy with shaders',
  },
];

export interface VoiceoverOption {
  id: 'none' | 'adam' | 'rachel' | 'antoni' | 'bella' | 'ambient-synth';
  label: string;
  provider: 'none' | 'elevenlabs' | 'synth';
  description: string;
}

export const STUDIO_VOICE_OPTIONS: VoiceoverOption[] = [
  {
    id: 'none',
    label: 'No Voiceover (Silent / Music Only)',
    provider: 'none',
    description: 'Pure visual reel export',
  },
  {
    id: 'adam',
    label: 'ElevenLabs · Adam (Warm Narrator)',
    provider: 'elevenlabs',
    description: 'Deep, grounded storytelling tone',
  },
  {
    id: 'rachel',
    label: 'ElevenLabs · Rachel (Clear Tech)',
    provider: 'elevenlabs',
    description: 'Crisp studio explainer narration',
  },
  {
    id: 'antoni',
    label: 'ElevenLabs · Antoni (Balanced Host)',
    provider: 'elevenlabs',
    description: 'Engaging short-form cadence',
  },
  {
    id: 'bella',
    label: 'ElevenLabs · Bella (Calm Reflection)',
    provider: 'elevenlabs',
    description: 'Soft contemplative narration',
  },
  {
    id: 'ambient-synth',
    label: 'Built-in Ambient Pad (No API Key)',
    provider: 'synth',
    description: 'Gentle offline harmonic chord synth',
  },
];

export interface MusicMoodMeta {
  id: 'none' | 'nature' | 'soft' | 'tech-minimal' | 'energetic';
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
}

export const STUDIO_MUSIC_MOODS: MusicMoodMeta[] = [
  {
    id: 'none',
    label: 'None (Silent Bed)',
    shortLabel: 'None',
    badge: 'Pure',
    description: 'No background bed — pure voiceover or silent reel',
  },
  {
    id: 'nature',
    label: 'Vocals Only · Rain & Wind',
    shortLabel: 'Nature',
    badge: 'Halal Safe',
    description: 'Subtle organic rain and breeze ambience with zero instruments',
  },
  {
    id: 'soft',
    label: 'Spiritual Lo-fi · Oud / Nay',
    shortLabel: 'Soft',
    badge: '72 BPM',
    description: 'Warm acoustic Hijaz intervals with gentle lo-fi pulse',
  },
  {
    id: 'tech-minimal',
    label: 'Tech Minimal · Synth Pulse',
    shortLabel: 'Tech',
    badge: '118 BPM',
    description: 'Clean glass arpeggios and crisp silicon sub-pulse',
  },
  {
    id: 'energetic',
    label: 'Cinematic Epic · Swells',
    shortLabel: 'Energetic',
    badge: '128 BPM',
    description: 'Motivational harmonic brass swells for high-impact quotes',
  },
];

