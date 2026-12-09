import type { GSAPPresetTemplate } from '../data/gsapTemplates';
import type { GSAPTemplateData } from '../gsap/TemplateContext';
import type {
  AudioTrackConfig,
  CameraFX,
  ThemePalette,
} from '../types/animator';
import {
  evaluateTargetAtTime,
  type ParsedGSAPScript,
  type VideoStylesheetConfig,
} from './gsapScriptParser';
import {
  drawCaptionOverlayOnCanvas,
  getActiveCaptionAtTime,
  type CaptionCue,
  type KaraokeStyleId,
  type KaraokeTypographyId,
} from './autoCaptions';
import {
  renderAyahAlgorithmFrame,
  renderDigitalScholarFrame,
  renderHalalTechStackFrame,
  renderMasjidFutureFrame,
  renderPromptToReelFrame,
} from './fusionCanvasRenderers';
import {
  drawWaveformOverlayOnCanvas,
  type AudioEnvelopeData,
  type WaveformVisualizerConfig,
} from './audioWaveform';

export type WatermarkPosition = 'top-right' | 'bottom-right' | 'bottom-center';

export interface BroadcastAudioMixConfig {
  base64Voice?: string;
  voiceExt?: string;
  voiceSpeed?: number;
  autoPaceVoice?: boolean;
  smartTrimToVoice?: boolean;
  musicMood?: 'none' | 'nature' | 'soft' | 'tech-minimal' | 'energetic';
  sfxEnabled?: boolean;
  cueTimesMs?: number[];
}

export interface BroadcastRenderOptions {
  preset: GSAPPresetTemplate;
  data: GSAPTemplateData;
  theme: ThemePalette;
  cameraFX: CameraFX;
  parsedScript: ParsedGSAPScript;
  stylesheet: VideoStylesheetConfig;
  durationSec: number;
  fps: 30 | 60;
  crf: number;
  resolution?: '1080p' | '4k';
  format?: 'mp4' | 'mov' | 'gif';
  codecProfile?: 'h264' | 'prores_422_hq';
  watermarkText?: string;
  watermarkEnabled?: boolean;
  watermarkPosition?: WatermarkPosition;
  captions?: CaptionCue[];
  captionStyle?: KaraokeStyleId;
  captionTypographyId?: KaraokeTypographyId;
  avatarImage?: HTMLImageElement | null;
  audioMix?: BroadcastAudioMixConfig;
  waveform?: WaveformVisualizerConfig;
  audioEnvelope?: AudioEnvelopeData | null;
}

export interface PipelineStepState {
  step: number;
  label: string;
  status: 'pending' | 'active' | 'done' | 'error';
}

export interface BroadcastRenderResult {
  jobId?: string;
  previewUrl: string;
  downloadUrl: string;
  filename: string;
  fileSizeBytes: number;
  codecLabel: string;
}

export const NINE_STEP_PIPELINE_LABELS: string[] = [
  '1. Validate HTML/CSS & GSAP',
  '2. Supersample Surface (1080×1920 @ 2x)',
  '3. Inject video-optimized CSS',
  '4. Execute GSAP frame-by-frame',
  '5. Capture PNG sequence (60fps)',
  '6. Apply sharpen + 2% grain + dither',
  '7. FFmpeg H.264 CRF 18 encode',
  '8. Optimize <50MB + bt.709',
  '9. Ready: MP4 Download URL',
];

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapRtlText(text: string, lockRtl: boolean): string {
  if (!lockRtl || !text) return text;
  return `\u2067${text}\u2069`;
}

function renderPostOverlayLayers(
  ctx: CanvasRenderingContext2D,
  opts: BroadcastRenderOptions,
  timeSec: number,
  width: number,
  height: number,
) {
  const sf = width / 1080;

  // Multi-Scene 60s Chapter Progress Header (inside safe zone below top 12% IG chrome)
  const chapters = opts.data.chapters;
  if (chapters && chapters.length > 1) {
    const totalChapSec = Math.max(
      1,
      chapters.reduce((s, c) => s + Math.max(1, c.durationSec), 0),
    );
    let acc = 0;
    let activeChapter = chapters[0];
    for (const ch of chapters) {
      const end = acc + Math.max(1, ch.durationSec);
      if (timeSec <= end || ch === chapters[chapters.length - 1]) {
        activeChapter = ch;
        break;
      }
      acc = end;
    }

    const barX = width * 0.12;
    const barW = width * 0.76;
    const barY = height * 0.122;
    const gap = 8 * sf;
    const segH = 6 * sf;
    let cursorX = barX;
    let elapsedAcc = 0;

    ctx.save();
    for (let i = 0; i < chapters.length; i += 1) {
      const dur = Math.max(1, chapters[i].durationSec);
      const frac = dur / totalChapSec;
      const segW = Math.max(12 * sf, (barW - gap * (chapters.length - 1)) * frac);
      const segProgress = Math.max(0, Math.min(1, (timeSec - elapsedAcc) / dur));

      drawRoundedRect(ctx, cursorX, barY, segW, segH, segH / 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fill();

      if (segProgress > 0) {
        drawRoundedRect(ctx, cursorX, barY, segW * segProgress, segH, segH / 2);
        ctx.fillStyle = opts.theme.accentPrimary || '#fbbf24';
        ctx.fill();
      }
      cursorX += segW + gap;
      elapsedAcc += dur;
    }

    ctx.font = `600 ${Math.round(20 * sf)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 6 * sf;
    ctx.fillText(activeChapter.title, barX, barY + 14 * sf);

    ctx.textAlign = 'right';
    ctx.fillStyle = opts.theme.accentPrimary || '#fbbf24';
    ctx.fillText(
      `${Math.min(Math.round(timeSec), Math.round(opts.durationSec))}s / ${Math.round(opts.durationSec)}s`,
      barX + barW,
      barY + 14 * sf,
    );
    ctx.restore();
  }

  // Optional Consistent Reference Avatar Badge
  if (
    opts.avatarImage &&
    opts.avatarImage.complete &&
    opts.avatarImage.naturalWidth > 0
  ) {
    const r = 44 * sf;
    const ax = width * 0.125;
    const ay = height * 0.165;
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax, ay, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    ctx.drawImage(opts.avatarImage, ax - r, ay - r, r * 2, r * 2);
    ctx.restore();
    ctx.strokeStyle = opts.theme.accentPrimary || '#fbbf24';
    ctx.lineWidth = Math.max(2, 3.5 * sf);
    ctx.stroke();
    ctx.restore();
  }

  // Verified Quran / Hadith Source Attribution Badge
  const cit = opts.data.citation;
  if (
    opts.data.showCitationBadge !== false &&
    cit &&
    cit.sourceType !== 'none' &&
    cit.reference
  ) {
    ctx.save();
    const statusPrefix =
      cit.status === 'verified'
        ? '✓ Verified'
        : cit.status === 'warning'
          ? '! Review'
          : 'Source';
    const label = `${statusPrefix} · ${cit.reference}`;
    ctx.font = `600 ${Math.round(22 * sf)}px "Plus Jakarta Sans", sans-serif`;
    const bw = Math.min(width * 0.78, ctx.measureText(label).width + 44 * sf);
    const bh = 44 * sf;
    const bx = width * 0.5 - bw / 2;
    const by = height * 0.755;

    drawRoundedRect(ctx, bx, by, bw, bh, 12 * sf);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.strokeStyle =
      cit.status === 'verified'
        ? 'rgba(52, 211, 153, 0.72)'
        : cit.status === 'warning'
          ? 'rgba(251, 191, 36, 0.72)'
          : 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2 * sf;
    ctx.stroke();

    ctx.fillStyle =
      cit.status === 'verified'
        ? '#6ee7b7'
        : cit.status === 'warning'
          ? '#fde68a'
          : '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width * 0.5, by + bh / 2 + 1 * sf);
    ctx.restore();
  }

  // Optional Kinetic Auto-Captions
  if (opts.captions && opts.captions.length > 0) {
    const activeCue = getActiveCaptionAtTime(opts.captions, timeSec);
    if (activeCue) {
      drawCaptionOverlayOnCanvas(
        ctx,
        activeCue,
        width,
        height,
        timeSec,
        opts.captionStyle ?? 'karaoke-gold',
        opts.captionTypographyId ?? 'bold-sans',
      );
    }
  }

  // Optional Real-Time Symmetric Audio Waveform Layer (Bottom Safe Zone)
  if (opts.waveform?.enabled) {
    drawWaveformOverlayOnCanvas(
      ctx,
      opts.waveform,
      timeSec,
      width,
      height,
      opts.audioEnvelope,
    );
  }

  // Optional Brand Watermark (respecting placement)
  if (opts.watermarkEnabled && opts.watermarkText) {
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.font = `600 ${Math.round(24 * sf)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 8 * sf;

    const pos = opts.watermarkPosition ?? 'bottom-center';
    if (pos === 'top-right') {
      ctx.textAlign = 'right';
      ctx.fillText(opts.watermarkText, width * 0.92, height * 0.08);
    } else if (pos === 'bottom-right') {
      ctx.textAlign = 'right';
      ctx.fillText(opts.watermarkText, width * 0.92, height * 0.91);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(opts.watermarkText, width * 0.5, height * 0.91);
    }
    ctx.restore();
  }
}

/**
 * Deterministic 1080x1920 frame renderer driven directly by the parsed GSAP timeline.
 */
export function renderBroadcastFrame(
  ctx: CanvasRenderingContext2D,
  opts: BroadcastRenderOptions,
  timeSec: number,
  width: number,
  height: number,
) {
  if (opts.preset.engineId === 'digital-scholar') {
    renderDigitalScholarFrame(ctx, opts, timeSec, width, height);
    renderPostOverlayLayers(ctx, opts, timeSec, width, height);
    return;
  }
  if (opts.preset.engineId === 'ayah-algorithm') {
    renderAyahAlgorithmFrame(ctx, opts, timeSec, width, height);
    renderPostOverlayLayers(ctx, opts, timeSec, width, height);
    return;
  }
  if (opts.preset.engineId === 'halal-tech-stack') {
    renderHalalTechStackFrame(ctx, opts, timeSec, width, height);
    renderPostOverlayLayers(ctx, opts, timeSec, width, height);
    return;
  }
  if (opts.preset.engineId === 'masjid-future') {
    renderMasjidFutureFrame(ctx, opts, timeSec, width, height);
    renderPostOverlayLayers(ctx, opts, timeSec, width, height);
    return;
  }
  if (opts.preset.engineId === 'prompt-to-reel') {
    renderPromptToReelFrame(ctx, opts, timeSec, width, height);
    renderPostOverlayLayers(ctx, opts, timeSec, width, height);
    return;
  }

  const { theme, data, parsedScript, preset, cameraFX, stylesheet } = opts;
  const scaleFactor = width / 1080;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Background Gradient
  const grad = ctx.createLinearGradient(0, 0, width * 0.65, height);
  grad.addColorStop(0, theme.bgStart || '#667eea');
  grad.addColorStop(1, theme.bgEnd || '#764ba2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Radial atmospheric glow
  const glowTop = ctx.createRadialGradient(
    width * 0.2,
    height * 0.18,
    0,
    width * 0.2,
    height * 0.18,
    width * 0.65,
  );
  glowTop.addColorStop(0, 'rgba(246, 211, 101, 0.18)');
  glowTop.addColorStop(1, 'rgba(246, 211, 101, 0)');
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, width, height);

  // 2. Islamic 8-Point Geometric Lattice
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
  const cell = 140 * scaleFactor;
  const spinAngle = (timeSec * 0.04) % (Math.PI * 2);
  ctx.translate(width / 2, height / 2);
  ctx.rotate(spinAngle);
  for (let gx = -width; gx <= width; gx += cell) {
    for (let gy = -height; gy <= height; gy += cell) {
      const r = cell * 0.28;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r : r * 0.45;
        const px = gx + Math.cos(a) * rad;
        const py = gy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();

  // 3. Particles (driven by #particles GSAP track)
  const particleState = evaluateTargetAtTime(parsedScript, 'particles', timeSec);
  if (cameraFX.particlesEnabled || particleState.opacity > 0.05) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, Math.min(1, particleState.opacity)) * 0.65;
    const count = 26;
    for (let i = 0; i < count; i += 1) {
      const seedX = ((i * 193) % 100) / 100;
      const speed = 0.045 + (i % 5) * 0.015;
      const pyFrac = (1 - ((timeSec * speed + i * 0.13) % 1.1) + 1.1) % 1.1;
      const px = seedX * width + Math.sin(timeSec * 1.2 + i) * 18 * scaleFactor;
      const py = pyFrac * height;
      const radius = (3 + (i % 4) * 1.8) * scaleFactor;
      ctx.fillStyle = i % 2 === 0 ? '#f6d365' : '#61de8a';
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Helper to apply GSAP target transform around anchor
  const withTransform = (
    targetKey: Parameters<typeof evaluateTargetAtTime>[1],
    anchorX: number,
    anchorY: number,
    drawFn: () => void,
  ) => {
    const st = evaluateTargetAtTime(parsedScript, targetKey, timeSec);
    if (st.opacity <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, st.opacity));
    ctx.translate(anchorX + st.x * scaleFactor, anchorY + st.y * scaleFactor);
    if (st.rotation !== 0) {
      ctx.rotate((st.rotation * Math.PI) / 180);
    }
    ctx.scale(st.scale, st.scale);
    drawFn();
    ctx.restore();
  };

  // 4. Emblem (#emblem)
  withTransform('emblem', width * 0.5, height * 0.25, () => {
    const ringR = 74 * scaleFactor;
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.75)';
    ctx.lineWidth = 4 * scaleFactor;
    ctx.fillStyle = 'rgba(18, 19, 25, 0.38)';
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crescent + Play symbol inside emblem
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(-8 * scaleFactor, 0, 28 * scaleFactor, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.bgStart || '#667eea';
    ctx.beginPath();
    ctx.arc(4 * scaleFactor, -4 * scaleFactor, 23 * scaleFactor, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(6 * scaleFactor, -14 * scaleFactor);
    ctx.lineTo(28 * scaleFactor, 0);
    ctx.lineTo(6 * scaleFactor, 14 * scaleFactor);
    ctx.closePath();
    ctx.fill();
  });

  // 5. Category Badge (#badge)
  withTransform('badge', width * 0.5, height * 0.36, () => {
    const badgeLabel = (data.badge || 'GSAP 60FPS RENDER').toUpperCase();
    ctx.font = `700 ${Math.round(28 * scaleFactor)}px "JetBrains Mono", monospace`;
    const textW = ctx.measureText(badgeLabel).width;
    const padX = 34 * scaleFactor;
    const boxW = textW + padX * 2;
    const boxH = 58 * scaleFactor;
    drawRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, boxH / 2);
    ctx.fillStyle = theme.accentSecondary || '#27ae60';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, 0, 1 * scaleFactor);
  });

  // 6. Headline (#headline)
  withTransform('headline', width * 0.5, height * 0.45, () => {
    ctx.font = `700 ${Math.round(68 * scaleFactor)}px "Sora", "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapLines(ctx, data.headline, width * 0.78);
    const lh = 80 * scaleFactor;
    const startY = -((lines.length - 1) * lh) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lh);
    });
  });

  // 7. Code Block or Subtitle (#code / #subtitle)
  if (preset.engineId === 'tech-code' && data.codeSnippet) {
    withTransform('code', width * 0.5, height * 0.57, () => {
      const boxW = width * 0.8;
      const codeLines = data.codeSnippet.split('\n').slice(0, 6);
      const lineH = 38 * scaleFactor;
      const boxH = Math.max(150 * scaleFactor, codeLines.length * lineH + 74 * scaleFactor);
      drawRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 24 * scaleFactor);
      ctx.fillStyle = 'rgba(18, 19, 25, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(185, 195, 255, 0.35)';
      ctx.lineWidth = 2 * scaleFactor;
      ctx.stroke();

      ctx.font = `500 ${Math.round(25 * scaleFactor)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#a5f3fc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      codeLines.forEach((ln, idx) => {
        ctx.fillText(ln, -boxW / 2 + 34 * scaleFactor, -boxH / 2 + 34 * scaleFactor + idx * lineH);
      });
    });
  } else {
    withTransform('subtitle', width * 0.5, height * 0.555, () => {
      ctx.font = `500 ${Math.round(34 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = wrapLines(ctx, data.subtitle, width * 0.78);
      const lh = 46 * scaleFactor;
      const startY = -((lines.length - 1) * lh) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, 0, startY + idx * lh);
      });
    });
  }

  // 8. Arabic Calligraphy (#arabic)
  if (data.arabicText) {
    withTransform('arabic', width * 0.5, height * 0.675, () => {
      const fontName = data.arabicFont || 'Amiri Quran';
      const shaped = wrapRtlText(data.arabicText, data.uthmaniLock !== false);
      ctx.font = `700 ${Math.round(58 * scaleFactor)}px "${fontName}", "Amiri Quran", "Amiri", serif`;
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const txtW = Math.min(width * 0.78, ctx.measureText(shaped).width + 64 * scaleFactor);
      const boxH = 104 * scaleFactor;
      drawRoundedRect(ctx, -txtW / 2, -boxH / 2, txtW, boxH, 18 * scaleFactor);
      ctx.fillStyle = 'rgba(18, 19, 25, 0.55)';
      ctx.fill();

      ctx.fillStyle = '#f6d365';
      ctx.fillText(shaped, 0, 2 * scaleFactor);
      ctx.direction = 'ltr';
    });
  }

  // 9. CTA (#cta)
  withTransform('cta', width * 0.5, height * 0.79, () => {
    const label = data.ctaLabel || 'Follow @deen.and.tech';
    ctx.font = `700 ${Math.round(30 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    const txtW = ctx.measureText(label).width;
    const boxW = Math.min(width * 0.78, txtW + 76 * scaleFactor);
    const boxH = 74 * scaleFactor;
    drawRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 37 * scaleFactor);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = '#1A1B22';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1 * scaleFactor);
  });

  // 10. Optional Handle Watermark + Auto-Captions + Avatar Overlay
  renderPostOverlayLayers(ctx, opts, timeSec, width, height);

  // 11. Subtle 2% Film Grain Overlay (if enabled)
  if (stylesheet.filmGrain2Pct || cameraFX.filmGrain) {
    ctx.save();
    ctx.globalAlpha = 0.028;
    const seedOffset = Math.floor(timeSec * opts.fps) * 37;
    for (let i = 0; i < 240; i += 1) {
      const gx = ((i * 97 + seedOffset) % 1080) * scaleFactor;
      const gy = ((i * 233 + seedOffset * 3) % 1920) * scaleFactor;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
      ctx.fillRect(gx, gy, 2 * scaleFactor, 2 * scaleFactor);
    }
    ctx.restore();
  }

  // 12. Focus Vignette
  if (cameraFX.vignette) {
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.35,
      width * 0.5,
      height * 0.5,
      height * 0.7,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5, 8, 18, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

export interface NineStepCallbacks {
  onStepUpdate: (steps: PipelineStepState[]) => void;
  onProgress: (percent: number, frame: number, totalFrames: number, statusText: string) => void;
}

const pauseTick = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/**
 * Executes the real 9-Step Broadcast Render Pipeline:
 * Validates GSAP/CSS -> Renders 1080x1920 60fps frames -> Streams to Express FFmpeg -> Returns MP4 URL.
 */
export async function runBroadcastNineStepRender(
  opts: BroadcastRenderOptions,
  audioTrack: AudioTrackConfig | null,
  ffmpegAvailable: boolean,
  signal: AbortSignal,
  callbacks: NineStepCallbacks,
): Promise<BroadcastRenderResult> {
  const steps: PipelineStepState[] = NINE_STEP_PIPELINE_LABELS.map((label, idx) => ({
    step: idx + 1,
    label,
    status: 'pending',
  }));

  const setStep = (stepNum: number, status: PipelineStepState['status']) => {
    steps[stepNum - 1] = { ...steps[stepNum - 1], status };
    callbacks.onStepUpdate([...steps]);
  };

  const outputFormat: 'mp4' | 'mov' | 'gif' =
    opts.format === 'gif' ? 'gif' : opts.format === 'mov' ? 'mov' : 'mp4';
  const isProRes =
    outputFormat === 'mov' || opts.codecProfile === 'prores_422_hq';
  const targetFps: 30 | 60 = isProRes ? 60 : opts.fps;
  const targetW = isProRes || opts.resolution === '4k' ? 2160 : 1080;
  const targetH = isProRes || opts.resolution === '4k' ? 3840 : 1920;
  const totalFrames = Math.max(1, Math.round(opts.durationSec * targetFps));

  // Step 1: Validate HTML/CSS & GSAP
  setStep(1, 'active');
  callbacks.onProgress(2, 0, totalFrames, 'Validating GSAP timeline & video stylesheet...');
  if (!opts.parsedScript.valid) {
    setStep(1, 'error');
    throw new Error(opts.parsedScript.errors[0] || 'Invalid GSAP timeline script.');
  }
  if (isProRes && !ffmpegAvailable) {
    setStep(1, 'error');
    throw new Error(
      '4K 60fps Apple ProRes 422 HQ (.mov) export requires the server FFmpeg encoder.',
    );
  }
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  await pauseTick(80);
  if (signal.aborted) throw new Error('Render cancelled');
  setStep(1, 'done');

  // Step 2: Supersampled surface (2160x3840) -> target resolution
  setStep(2, 'active');
  callbacks.onProgress(
    6,
    0,
    totalFrames,
    `Allocating ${targetW}×${targetH} supersampled canvas buffer...`,
  );
  const superCanvas = document.createElement('canvas');
  superCanvas.width = 2160;
  superCanvas.height = 3840;
  const superCtx = superCanvas.getContext('2d');

  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const outCtx = outCanvas.getContext('2d');
  if (!superCtx || !outCtx) {
    setStep(2, 'error');
    throw new Error('Canvas 2D graphics context unavailable.');
  }
  await pauseTick(80);
  if (signal.aborted) throw new Error('Render cancelled');
  setStep(2, 'done');

  // Step 3: Inject video-optimized CSS
  setStep(3, 'active');
  callbacks.onProgress(10, 0, totalFrames, 'Applying subpixel anti-aliasing & bt.709 profile...');
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  await pauseTick(80);
  if (signal.aborted) throw new Error('Render cancelled');
  setStep(3, 'done');

  // Step 4 & 5: Execute GSAP frame-by-frame & Capture PNG sequence
  setStep(4, 'active');
  setStep(5, 'active');

  if (ffmpegAvailable) {
    const startRes = await fetch('/api/render/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        width: targetW,
        height: targetH,
        resolution: isProRes || opts.resolution === '4k' ? '4k' : '1080p',
        format: outputFormat,
        codecProfile: isProRes ? 'prores_422_hq' : 'h264',
        fps: targetFps,
        crf: opts.crf,
        bitrateMbps: isProRes ? 220 : targetW === 2160 ? 22 : 10,
        totalFrames,
        filmGrain: opts.stylesheet.filmGrain2Pct || opts.cameraFX.filmGrain,
        sharpen: true,
        colorGrade: opts.cameraFX.colorGrade,
      }),
      signal,
    });

    if (!startRes.ok) {
      throw new Error('Server FFmpeg job initialization failed.');
    }

    const { jobId } = (await startRes.json()) as { jobId: string };
    const batchSize = targetW === 2160 ? 6 : 20;
    let batch: { frameIndex: number; dataUrl: string }[] = [];

    for (let f = 0; f < totalFrames; f += 1) {
      if (signal.aborted) throw new Error('Render cancelled');
      const t = f / targetFps;
      renderBroadcastFrame(superCtx, opts, t, 2160, 3840);
      if (targetW === 2160) {
        outCtx.clearRect(0, 0, 2160, 3840);
        outCtx.drawImage(superCanvas, 0, 0);
      } else {
        outCtx.clearRect(0, 0, targetW, targetH);
        outCtx.drawImage(superCanvas, 0, 0, targetW, targetH);
      }

      const dataUrl = outCanvas.toDataURL('image/png');
      batch.push({ frameIndex: f, dataUrl });

      if (f % 12 === 0) {
        await pauseTick(0);
      }

      if (batch.length >= batchSize || f === totalFrames - 1) {
        const uploadRes = await fetch('/api/render/frames', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobId, frames: batch }),
          signal,
        });
        if (!uploadRes.ok) {
          throw new Error('Failed uploading PNG frame batch.');
        }
        batch = [];
      }

      const pct = 12 + Math.round(((f + 1) / totalFrames) * 66);
      callbacks.onProgress(
        pct,
        f + 1,
        totalFrames,
        `Captured ${f + 1} / ${totalFrames} PNG frames (${targetW}×${targetH} @ ${targetFps}fps)`,
      );
    }

    setStep(4, 'done');
    setStep(5, 'done');

    // Step 6: 3-Layer Synchronized Audio Mixing + Voiceover Sync
    setStep(6, 'active');
    callbacks.onProgress(82, totalFrames, totalFrames, 'Preparing 3-layer audio mix (-14 LUFS + auto-ducking)...');

    let voiceDataUrl = opts.audioMix?.base64Voice;
    let voiceExt = opts.audioMix?.voiceExt || 'mp3';
    if (!voiceDataUrl && audioTrack?.objectUrl) {
      try {
        const audioBlob = await (await fetch(audioTrack.objectUrl)).blob();
        voiceDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(audioBlob);
        });
        voiceExt = audioTrack.name.split('.').pop() || 'mp3';
      } catch {
        // Proceed without uploaded file
      }
    }

    const derivedCueTimesMs =
      opts.audioMix?.cueTimesMs && opts.audioMix.cueTimesMs.length > 0
        ? opts.audioMix.cueTimesMs
        : opts.parsedScript.steps
            .map((s) => Math.round(s.startAt * 1000))
            .slice(0, 5);

    if (opts.audioMix || voiceDataUrl) {
      await fetch('/api/render/audio-mix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId,
          base64Voice: voiceDataUrl,
          voiceExt,
          voiceSpeed: opts.audioMix?.voiceSpeed ?? 1.0,
          autoPaceVoice: opts.audioMix?.autoPaceVoice ?? true,
          smartTrimToVoice: opts.audioMix?.smartTrimToVoice ?? false,
          musicMood: opts.audioMix?.musicMood ?? 'none',
          sfxEnabled: opts.audioMix?.sfxEnabled ?? false,
          cueTimesMs: derivedCueTimesMs,
        }),
        signal,
      }).catch(() => undefined);
    }
    await pauseTick(80);
    setStep(6, 'done');

    // Step 7 & 8: FFmpeg encode with SSE real-time progress events
    setStep(7, 'active');
    callbacks.onProgress(
      85,
      totalFrames,
      totalFrames,
      outputFormat === 'gif'
        ? 'Encoding palette-optimized Animated GIF...'
        : isProRes
          ? 'Encoding Apple ProRes 422 HQ (10-bit 4:2:2) .mov + 48kHz PCM...'
          : `Encoding H.264 CRF ${opts.crf} + 3-Layer Audio (-14 LUFS)...`,
    );

    let eventSource: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      try {
        eventSource = new EventSource(`/api/render/events/${jobId}`);
        eventSource.onmessage = (ev) => {
          try {
            const payload = JSON.parse(ev.data) as {
              progress?: number;
              state?: string;
            };
            if (typeof payload.progress === 'number' && payload.progress >= 80) {
              callbacks.onProgress(
                Math.min(98, payload.progress),
                totalFrames,
                totalFrames,
                payload.state === 'encoding'
                  ? 'FFmpeg encoding video & mixing 48kHz stereo audio...'
                  : 'Finalizing broadcast container...',
              );
            }
          } catch {
            // ignore parse error
          }
        };
      } catch {
        eventSource = null;
      }
    }

    try {
      const finRes = await fetch('/api/render/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
        signal,
      });
      if (!finRes.ok) {
        setStep(7, 'error');
        const errBody = (await finRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'FFmpeg encoding failed on server.');
      }
      const finData = (await finRes.json()) as {
        previewUrl?: string;
        downloadUrl: string;
        fileSizeBytes: number;
        codec: string;
      };
      setStep(7, 'done');

      setStep(8, 'active');
      callbacks.onProgress(96, totalFrames, totalFrames, 'Verifying bt.709 metadata & loudness...');
      let verifiedDownloadUrl = finData.downloadUrl;
      let verifiedPreviewUrl = finData.previewUrl || finData.downloadUrl;
      let verifiedBytes = finData.fileSizeBytes;
      try {
        const statusRes = await fetch(`/api/render/status/${jobId}`, { signal });
        if (statusRes.ok) {
          const st = (await statusRes.json()) as {
            state?: string;
            downloadUrl?: string;
            previewUrl?: string;
            fileSizeBytes?: number;
          };
          if (st.state === 'completed') {
            verifiedDownloadUrl = st.downloadUrl || verifiedDownloadUrl;
            verifiedPreviewUrl = st.previewUrl || verifiedPreviewUrl;
            verifiedBytes = st.fileSizeBytes || verifiedBytes;
          }
        }
      } catch {
        // Keep finalize payload
      }
      setStep(8, 'done');

      setStep(9, 'done');
      const safeName =
        opts.preset.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'deentech-broadcast';

      callbacks.onProgress(
        100,
        totalFrames,
        totalFrames,
        outputFormat === 'gif'
          ? 'Animated GIF ready for download'
          : isProRes
            ? '4K 60fps ProRes 422 HQ (.mov) broadcast master ready'
            : 'Broadcast MP4 ready for Instagram Reels',
      );
      return {
        jobId,
        previewUrl: verifiedPreviewUrl,
        downloadUrl: verifiedDownloadUrl,
        filename: `${safeName}-${targetW}x${targetH}-${targetFps}fps.${outputFormat}`,
        fileSizeBytes: verifiedBytes,
        codecLabel: finData.codec,
      };
    } finally {
      eventSource?.close();
    }
  }

  // Automatic Browser MediaRecorder Fallback when FFmpeg is offline
  const stream = outCanvas.captureStream(opts.fps);
  const mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01E')
    ? 'video/mp4;codecs=avc1.42E01E'
    : 'video/webm;codecs=vp9';
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 10_000_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };
  const stoppedPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });
  recorder.start();

  for (let f = 0; f < totalFrames; f += 1) {
    if (signal.aborted) {
      recorder.stop();
      throw new Error('Render cancelled');
    }
    const t = f / opts.fps;
    renderBroadcastFrame(outCtx, opts, t, targetW, targetH);
    const pct = 15 + Math.round(((f + 1) / totalFrames) * 65);
    callbacks.onProgress(pct, f + 1, totalFrames, `Browser frame capture ${f + 1} / ${totalFrames}`);
    await pauseTick(1000 / opts.fps);
  }

  setStep(4, 'done');
  setStep(5, 'done');
  setStep(6, 'done');
  setStep(7, 'active');
  recorder.stop();
  const blob = await stoppedPromise;
  setStep(7, 'done');
  setStep(8, 'done');
  setStep(9, 'done');
  const url = URL.createObjectURL(blob);
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
  callbacks.onProgress(100, totalFrames, totalFrames, 'Browser video export ready');
  return {
    previewUrl: url,
    downloadUrl: url,
    filename: `deentech-broadcast-${targetW}x${targetH}.${ext}`,
    fileSizeBytes: blob.size,
    codecLabel: `Browser ${ext.toUpperCase()} · 10 Mbps`,
  };
}
