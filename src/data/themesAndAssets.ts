import type {
  AnimationPreset,
  ArabicFontFamily,
  ColorGradePreset,
  EasingType,
  ThemePalette,
  VectorKind,
} from '../types/animator';

export const THEME_PRESETS: ThemePalette[] = [
  {
    id: 'ramadan-special',
    name: 'Ramadan Special',
    subtitle: 'Gold & Deep Purple',
    bgStart: '#667eea',
    bgEnd: '#764ba2',
    accentPrimary: '#f6d365',
    accentSecondary: '#27ae60',
    cardBg: 'rgba(255, 255, 255, 0.95)',
    cardText: '#2c3e50',
    textPrimary: '#ffffff',
  },
  {
    id: 'eid-celebration',
    name: 'Eid Celebration',
    subtitle: 'Emerald & Crisp White',
    bgStart: '#0f766e',
    bgEnd: '#065f46',
    accentPrimary: '#f6d365',
    accentSecondary: '#34d399',
    cardBg: 'rgba(255, 255, 255, 0.96)',
    cardText: '#0f172a',
    textPrimary: '#ffffff',
  },
  {
    id: 'professional-tech',
    name: 'Professional Tech',
    subtitle: 'Cobalt Gradient',
    bgStart: '#1e3a8a',
    bgEnd: '#312e81',
    accentPrimary: '#38bdf8',
    accentSecondary: '#22c55e',
    cardBg: 'rgba(15, 23, 42, 0.88)',
    cardText: '#f8fafc',
    textPrimary: '#ffffff',
  },
  {
    id: 'minimalist-islamic',
    name: 'Minimalist Islamic',
    subtitle: 'Deep Teal & Warm Ivory',
    bgStart: '#134e4a',
    bgEnd: '#115e59',
    accentPrimary: '#fde68a',
    accentSecondary: '#10b981',
    cardBg: 'rgba(254, 252, 232, 0.96)',
    cardText: '#1e293b',
    textPrimary: '#fefce8',
  },
  {
    id: 'dark-mode-gold',
    name: 'Dark Mode',
    subtitle: 'Midnight Navy & Gold',
    bgStart: '#090d16',
    bgEnd: '#1e293b',
    accentPrimary: '#f6d365',
    accentSecondary: '#27ae60',
    cardBg: 'rgba(15, 23, 42, 0.9)',
    cardText: '#f8fafc',
    textPrimary: '#ffffff',
  },
];

export const ARABIC_FONTS: { id: ArabicFontFamily; label: string; sample: string }[] = [
  { id: 'Amiri', label: 'Amiri (Classical Naskh)', sample: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' },
  { id: 'Scheherazade New', label: 'Scheherazade New (Tashkeel)', sample: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ' },
  { id: 'Noto Naskh Arabic', label: 'Noto Naskh Arabic (Modern)', sample: 'الدين والتقنية • تأثير حقيقي' },
];

export const ARABIC_SNIPPETS: { label: string; arabic: string; translation: string }[] = [
  {
    label: 'Bismillah',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    translation: 'In the name of Allah, the Most Gracious, the Most Merciful',
  },
  {
    label: 'Surah Al-Alaq 96:1',
    arabic: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ',
    translation: 'Read in the name of your Lord who created',
  },
  {
    label: 'Deen & Tech',
    arabic: 'الدين والتقنية',
    translation: 'Faith & Technology',
  },
  {
    label: 'Rabbana Dua',
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً',
    translation: 'Good in this world & the Hereafter',
  },
  {
    label: 'Rabbi Zidni Ilma',
    arabic: 'رَبِّ زِدْنِي عِلْمًا',
    translation: 'My Lord, increase me in knowledge',
  },
];

export const ISLAMIC_TECH_ICONS: { emoji: string; label: string; group: 'Islamic' | 'Tech' }[] = [
  { emoji: '🕌', label: 'Masjid', group: 'Islamic' },
  { emoji: '🕋', label: 'Kaaba', group: 'Islamic' },
  { emoji: '🌙', label: 'Crescent', group: 'Islamic' },
  { emoji: '📿', label: 'Tasbih', group: 'Islamic' },
  { emoji: '📖', label: 'Quran', group: 'Islamic' },
  { emoji: '🤲', label: 'Dua', group: 'Islamic' },
  { emoji: '🧭', label: 'Qibla', group: 'Islamic' },
  { emoji: '💻', label: 'Code', group: 'Tech' },
  { emoji: '🤖', label: 'AI Brain', group: 'Tech' },
  { emoji: '🌐', label: 'Web', group: 'Tech' },
  { emoji: '⚡', label: 'Impact', group: 'Tech' },
  { emoji: '🚀', label: 'Launch', group: 'Tech' },
  { emoji: '💳', label: 'Fintech', group: 'Tech' },
  { emoji: '🎯', label: 'Focus', group: 'Tech' },
];

export const VECTOR_ELEMENTS: { kind: VectorKind; label: string; description: string }[] = [
  { kind: 'crescent', label: 'Crescent Moon', description: 'Luminous gold crescent & star' },
  { kind: 'mosque', label: 'Mosque Silhouette', description: 'Dome & twin minarets emblem' },
  { kind: 'tasbih', label: 'Prayer Beads', description: 'Animated 33-bead ring visualizer' },
  { kind: 'qibla', label: 'Qibla Compass', description: 'Animated directional needle' },
  { kind: 'halal', label: 'Halal Verified', description: 'Crisp certification seal' },
  { kind: 'hijri-calendar', label: 'Hijri Calendar', description: '1448 AH Islamic date badge' },
  { kind: 'merge-ring', label: 'Deen+Tech Ring', description: 'Pulsing golden emblem ring' },
];

export const ANIMATION_PRESETS: { id: AnimationPreset; label: string }[] = [
  { id: 'slide-up', label: 'Slide Up + Fade' },
  { id: 'slide-right', label: 'Slide In Right' },
  { id: 'kinetic-pop', label: 'Kinetic Word Pop' },
  { id: 'scale-reveal', label: 'Scale Reveal' },
  { id: 'float', label: 'Gentle Float' },
  { id: 'pulse', label: 'Soft Pulse' },
  { id: 'none', label: 'Static (No Motion)' },
];

export const EASING_OPTIONS: { id: EasingType; label: string; css: string }[] = [
  { id: 'material-standard', label: 'Smooth (0.4, 0, 0.2, 1)', css: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  { id: 'ease-out-cubic', label: 'Crisp Ease Out', css: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  { id: 'ease-out-back', label: 'Kinetic Overshoot', css: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  { id: 'ease-in-out-expo', label: 'Dramatic Expo', css: 'cubic-bezier(0.87, 0, 0.13, 1)' },
  { id: 'linear', label: 'Linear', css: 'linear' },
];

export const COLOR_GRADING_OPTIONS: { id: ColorGradePreset; label: string }[] = [
  { id: 'none', label: 'Original Palette' },
  { id: 'cinematic-warm', label: 'Cinematic Warm' },
  { id: 'crisp-studio', label: 'Crisp Studio' },
  { id: 'golden-hour', label: 'Golden Hour' },
  { id: 'deep-velvet', label: 'Deep Velvet' },
];

export const EXPORT_QUALITY_PRESETS = {
  standard: {
    id: 'standard' as const,
    label: 'Standard',
    width: 720,
    height: 1280,
    fps: 30 as const,
    bitrateMbps: 5,
    codecProfile: 'h264' as const,
    container: 'mp4' as const,
    note: '720×1280 · 30fps · 5 Mbps · Fast',
  },
  hd: {
    id: 'hd' as const,
    label: 'HD (Recommended)',
    width: 1080,
    height: 1920,
    fps: 60 as const,
    bitrateMbps: 10,
    codecProfile: 'h264' as const,
    container: 'mp4' as const,
    note: '1080×1920 · 60fps · 10 Mbps · Reels Ready',
  },
  ultra: {
    id: 'ultra' as const,
    label: 'Ultra Premium',
    width: 1080,
    height: 1920,
    fps: 60 as const,
    bitrateMbps: 15,
    codecProfile: 'h264' as const,
    container: 'mp4' as const,
    note: '1080×1920 · 60fps · 15 Mbps · Master',
  },
  prores4k: {
    id: 'prores4k' as const,
    label: '4K ProRes 422 HQ',
    width: 2160,
    height: 3840,
    fps: 60 as const,
    bitrateMbps: 220,
    codecProfile: 'prores_422_hq' as const,
    container: 'mov' as const,
    note: '2160×3840 · 60fps · 10-bit 4:2:2 · .mov',
  },
};
