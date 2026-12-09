export type LayerType =
  | 'text'
  | 'arabic'
  | 'icon'
  | 'card'
  | 'code'
  | 'progress'
  | 'cta'
  | 'vector'
  | 'shape'
  | 'image';

export type ArabicFontFamily =
  | 'Amiri Quran'
  | 'Amiri'
  | 'Scheherazade New'
  | 'Noto Naskh Arabic';

export type AnimationPreset =
  | 'slide-up'
  | 'slide-right'
  | 'kinetic-pop'
  | 'scale-reveal'
  | 'float'
  | 'pulse'
  | 'none';

export type EasingType =
  | 'ease-out-cubic'
  | 'material-standard'
  | 'ease-out-back'
  | 'ease-in-out-expo'
  | 'linear';

export type BackgroundPattern = 'islamic-star' | 'arabesque-grid' | 'minimal-dots' | 'none';

export type ColorGradePreset = 'none' | 'cinematic-warm' | 'crisp-studio' | 'golden-hour' | 'deep-velvet';

export type VectorKind =
  | 'crescent'
  | 'mosque'
  | 'tasbih'
  | 'qibla'
  | 'halal'
  | 'hijri-calendar'
  | 'merge-ring';

export interface ThemePalette {
  id: string;
  name: string;
  subtitle: string;
  bgStart: string;
  bgEnd: string;
  accentPrimary: string;
  accentSecondary: string;
  cardBg: string;
  cardText: string;
  textPrimary: string;
}

export interface CameraFX {
  zoomMotion: boolean;
  panMotion: boolean;
  filmGrain: boolean;
  lightLeak: boolean;
  vignette: boolean;
  depthBlur: number; // 0 to 6 px on background pattern
  motionBlur: boolean;
  colorGrade: ColorGradePreset;
  particlesEnabled: boolean;
  particleDensity: number; // 12 to 80
  bgPattern: BackgroundPattern;
}

export interface LayerNode {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  // Normalized 0..100 percentages of the 9:16 canvas (1080x1920 reference)
  x: number;
  y: number;
  width: number;
  scale: number;
  opacity: number;
  content: string;
  subContent?: string;
  badgeText?: string;
  fontSize: number; // reference px at 1080x1920 (e.g. 68 for hero title, 42 for body)
  fontWeight?: 500 | 600 | 700 | 800;
  arabicFont?: ArabicFontFamily;
  rtl?: boolean;
  color: string;
  bgColor?: string;
  accentColor?: string;
  borderRadius?: number;
  vectorKind?: VectorKind;
  imageUrl?: string;
  animationPreset: AnimationPreset;
  easing: EasingType;
  delaySec: number;
  animDurationSec: number;
}

export interface SceneNode {
  id: string;
  title: string;
  category: string;
  durationSec: number;
  transition: 'slide-fade' | 'zoom-dissolve' | 'cross-fade';
  bgStartOverride?: string;
  bgEndOverride?: string;
  layers: LayerNode[];
}

export interface AudioTrackConfig {
  id: string;
  name: string;
  kind: 'uploaded' | 'ambient-synth';
  objectUrl?: string;
  volume: number; // 0..1
  startOffsetSec: number;
  durationSec: number;
}

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  position: 'top-right' | 'bottom-right' | 'bottom-center';
  opacity: number;
}

export interface ProjectDocument {
  id: string;
  name: string;
  templateId: string;
  themeId: string;
  customPalette?: ThemePalette;
  fps: 30 | 60;
  showProgressBar: boolean;
  handleText: string;
  watermark: WatermarkConfig;
  cameraFX: CameraFX;
  musicTrack: AudioTrackConfig | null;
  voiceoverTrack: AudioTrackConfig | null;
  scenes: SceneNode[];
  updatedAt: string;
}

export type ExportQualityId = 'standard' | 'hd' | 'ultra' | 'prores4k';
export type ExportFormatId = 'mp4' | 'mov' | 'webm' | 'gif' | 'png-zip';
export type CodecProfileId = 'h264' | 'prores_422_hq';

export interface ExportConfig {
  quality: ExportQualityId;
  format: ExportFormatId;
  codecProfile?: CodecProfileId;
  includeAudio: boolean;
  showWatermark: boolean;
}

export interface ExportProgressState {
  status: 'idle' | 'rendering' | 'encoding' | 'done' | 'error' | 'cancelled';
  currentFrame: number;
  totalFrames: number;
  percent: number;
  message: string;
  previewUrl?: string;
  downloadUrl?: string;
  downloadFilename?: string;
  fileSizeBytes?: number;
  mimeUsed?: string;
}

export interface CreatorExportPreset {
  id: string;
  name: string;
  quality: ExportQualityId;
  format: ExportFormatId;
  crf: number;
  includeAudio: boolean;
  showWatermark: boolean;
  createdAtMs: number;
}
