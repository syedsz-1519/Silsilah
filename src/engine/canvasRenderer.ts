import { THEME_PRESETS } from '../data/themesAndAssets';
import type {
  CameraFX,
  ColorGradePreset,
  EasingType,
  LayerNode,
  ProjectDocument,
  SceneNode,
  ThemePalette,
  VectorKind,
} from '../types/animator';

export const REF_WIDTH = 1080;
export const REF_HEIGHT = 1920;

export interface RenderOptions {
  selectedLayerId?: string | null;
  showSafeZones?: boolean;
  isExport?: boolean;
  imageCache?: Map<string, HTMLImageElement>;
}

export interface SceneTimingResult {
  scene: SceneNode;
  sceneIndex: number;
  sceneStart: number;
  localTime: number;
  totalDuration: number;
}

export function getTotalDuration(project: ProjectDocument): number {
  return project.scenes.reduce((sum, s) => sum + Math.max(0.5, s.durationSec), 0);
}

export function getActivePalette(project: ProjectDocument): ThemePalette {
  if (project.customPalette && project.themeId === project.customPalette.id) {
    return project.customPalette;
  }
  return (
    THEME_PRESETS.find((t) => t.id === project.themeId) ?? THEME_PRESETS[0]
  );
}

export function getSceneAtTime(
  project: ProjectDocument,
  timeSec: number,
): SceneTimingResult {
  const totalDuration = Math.max(0.5, getTotalDuration(project));
  const t = Math.max(0, Math.min(totalDuration - 0.0001, timeSec));
  let acc = 0;
  for (let i = 0; i < project.scenes.length; i += 1) {
    const s = project.scenes[i];
    const dur = Math.max(0.5, s.durationSec);
    if (t < acc + dur || i === project.scenes.length - 1) {
      return {
        scene: s,
        sceneIndex: i,
        sceneStart: acc,
        localTime: Math.max(0, t - acc),
        totalDuration,
      };
    }
    acc += dur;
  }
  return {
    scene: project.scenes[0],
    sceneIndex: 0,
    sceneStart: 0,
    localTime: 0,
    totalDuration,
  };
}

export function applyEasing(t: number, easing: EasingType): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-out-cubic':
      return 1 - Math.pow(1 - x, 3);
    case 'ease-out-back': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'ease-in-out-expo':
      if (x === 0) return 0;
      if (x === 1) return 1;
      return x < 0.5
        ? Math.pow(2, 20 * x - 10) / 2
        : (2 - Math.pow(2, -20 * x + 10)) / 2;
    case 'material-standard':
    default: {
      // Approximation of cubic-bezier(0.4, 0, 0.2, 1)
      return x < 0.5
        ? 4 * x * x * x
        : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const rawLines = text.split('\n');
  const lines: string[] = [];
  for (const raw of rawLines) {
    const words = raw.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawBackgroundPattern(
  ctx: CanvasRenderingContext2D,
  fx: CameraFX,
  timeSec: number,
) {
  if (fx.bgPattern === 'none') return;

  ctx.save();
  if (fx.depthBlur > 0) {
    ctx.filter = `blur(${fx.depthBlur}px)`;
  }

  ctx.translate(REF_WIDTH / 2, REF_HEIGHT / 2);
  ctx.rotate((timeSec * 0.04) % (Math.PI * 2));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.085)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.085)';
  ctx.lineWidth = 2;

  const span = 1280;
  const step = 192;

  if (fx.bgPattern === 'islamic-star') {
    for (let gx = -span; gx <= span; gx += step) {
      for (let gy = -span; gy <= span; gy += step) {
        ctx.save();
        ctx.translate(gx, gy);
        // 8-point star
        ctx.beginPath();
        for (let k = 0; k < 16; k += 1) {
          const angle = (k * Math.PI) / 8;
          const r = k % 2 === 0 ? 74 : 32;
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (fx.bgPattern === 'arabesque-grid') {
    for (let gx = -span; gx <= span; gx += step) {
      for (let gy = -span; gy <= span; gy += step) {
        ctx.beginPath();
        ctx.arc(gx, gy, 84, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.rect(gx - 56, gy - 56, 112, 112);
        ctx.stroke();
      }
    }
  } else if (fx.bgPattern === 'minimal-dots') {
    for (let gx = -span; gx <= span; gx += 120) {
      for (let gy = -span; gy <= span; gy += 120) {
        ctx.beginPath();
        ctx.arc(gx, gy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  fx: CameraFX,
  palette: ThemePalette,
  timeSec: number,
  localTime: number,
  sceneIndex: number,
) {
  if (!fx.particlesEnabled) return;
  const count = Math.max(8, Math.min(80, fx.particleDensity));
  const colors = [
    'rgba(255, 255, 255, 0.55)',
    palette.accentPrimary,
    palette.accentSecondary,
  ];

  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const startX = seededRand(i * 3 + 1) * REF_WIDTH;
    const startY = seededRand(i * 3 + 2) * REF_HEIGHT;
    const speedY = 48 + seededRand(i * 3 + 3) * 85;
    const driftX = (seededRand(i * 5 + 7) - 0.5) * 28;
    const radius = 3.5 + seededRand(i * 7 + 2) * 6;

    const y = ((startY - timeSec * speedY) % (REF_HEIGHT + 80) + REF_HEIGHT + 80) % (REF_HEIGHT + 80) - 40;
    const x = startX + Math.sin(timeSec * 1.4 + i) * 18 + driftX * 0.4;

    ctx.globalAlpha = 0.55;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deterministic burst on scene entry (first 0.9s)
  if (localTime < 0.9) {
    const burstProgress = localTime / 0.9;
    const burstAlpha = (1 - burstProgress) * 0.75;
    for (let b = 0; b < 14; b += 1) {
      const angle = seededRand(sceneIndex * 100 + b * 11) * Math.PI * 2;
      const dist = (60 + seededRand(sceneIndex * 100 + b * 17) * 260) * applyEasing(burstProgress, 'ease-out-cubic');
      const bx = REF_WIDTH / 2 + Math.cos(angle) * dist;
      const by = REF_HEIGHT / 2 + Math.sin(angle) * dist;
      ctx.globalAlpha = burstAlpha;
      ctx.fillStyle = colors[b % colors.length];
      ctx.beginPath();
      ctx.arc(bx, by, 5 + (b % 4) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawVectorElement(
  ctx: CanvasRenderingContext2D,
  kind: VectorKind,
  layer: LayerNode,
  localTime: number,
  palette: ThemePalette,
) {
  const size = (layer.width / 100) * REF_WIDTH;
  const r = size / 2;

  ctx.save();
  if (kind === 'merge-ring') {
    const pulse = 1 + Math.sin(localTime * 3.2) * 0.04;
    ctx.scale(pulse, pulse);
    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 6;
    ctx.strokeStyle = layer.color || palette.accentPrimary;
    ctx.shadowColor = 'rgba(246, 211, 101, 0.45)';
    ctx.shadowBlur = 28;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = `700 ${layer.fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(layer.content || '💻 🕌', 0, 4);
  } else if (kind === 'crescent') {
    ctx.fillStyle = layer.color || palette.accentPrimary;
    ctx.shadowColor = 'rgba(246, 211, 101, 0.5)';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(r * 0.34, -r * 0.14, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // Small star beside crescent
    ctx.fillStyle = layer.color || palette.accentPrimary;
    ctx.beginPath();
    const sx = r * 0.45;
    const sy = -r * 0.32;
    for (let i = 0; i < 10; i += 1) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 0.18 : r * 0.08;
      if (i === 0) ctx.moveTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
      else ctx.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'mosque') {
    const col = layer.color || palette.accentPrimary;
    ctx.fillStyle = col;
    // Central dome
    ctx.beginPath();
    ctx.arc(0, -r * 0.12, r * 0.48, Math.PI, 0);
    ctx.lineTo(r * 0.55, r * 0.55);
    ctx.lineTo(-r * 0.55, r * 0.55);
    ctx.closePath();
    ctx.fill();
    // Minarets
    ctx.fillRect(-r * 0.78, -r * 0.35, r * 0.16, r * 0.9);
    ctx.fillRect(r * 0.62, -r * 0.35, r * 0.16, r * 0.9);
    // Archway door
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.arc(0, r * 0.3, r * 0.18, Math.PI, 0);
    ctx.lineTo(r * 0.18, r * 0.55);
    ctx.lineTo(-r * 0.18, r * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'tasbih') {
    const beads = 18;
    const activeIdx = Math.floor(localTime * 3) % beads;
    for (let i = 0; i < beads; i += 1) {
      const a = (i / beads) * Math.PI * 2 - Math.PI / 2;
      const bx = Math.cos(a) * r * 0.72;
      const by = Math.sin(a) * r * 0.72;
      ctx.fillStyle = i === activeIdx ? '#ffffff' : layer.color || palette.accentPrimary;
      ctx.beginPath();
      ctx.arc(bx, by, i === activeIdx ? r * 0.11 : r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(r * 0.34)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${(Math.floor(localTime * 3) % 33) + 1}/33`, 0, 0);
  } else if (kind === 'qibla') {
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const wobble = Math.sin(localTime * 2) * 0.14;
    ctx.rotate(-0.4 + wobble);
    ctx.fillStyle = layer.color || palette.accentSecondary;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.58);
    ctx.lineTo(r * 0.16, 0);
    ctx.lineTo(-r * 0.16, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(0, r * 0.58);
    ctx.lineTo(r * 0.16, 0);
    ctx.lineTo(-r * 0.16, 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'halal') {
    ctx.fillStyle = '#27ae60';
    ctx.strokeStyle = layer.color || '#f6d365';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(r * 0.52)}px "Amiri", serif`;
    ctx.fillText('حلال', 0, -r * 0.12);
    ctx.font = `800 ${Math.round(r * 0.24)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('HALAL', 0, r * 0.34);
  } else if (kind === 'hijri-calendar') {
    const w = size * 0.86;
    const h = size * 0.86;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.fill();
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h * 0.32, 26);
    ctx.fillStyle = '#27ae60';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(h * 0.15)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('RAMADAN', 0, -h * 0.34);
    ctx.fillStyle = '#2c3e50';
    ctx.font = `800 ${Math.round(h * 0.32)}px "JetBrains Mono", monospace`;
    ctx.fillText('1448', 0, h * 0.08);
    ctx.font = `700 ${Math.round(h * 0.14)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('HIJRI', 0, h * 0.34);
  }
  ctx.restore();
}

function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: LayerNode,
  localTime: number,
  sceneDuration: number,
  palette: ThemePalette,
  options: RenderOptions,
) {
  if (!layer.visible) return;

  const delay = Math.max(0, layer.delaySec);
  const animDur = Math.max(0.15, layer.animDurationSec);
  const rawProgress = (localTime - delay) / animDur;

  if (localTime < delay && layer.animationPreset !== 'none') {
    return;
  }

  const eased =
    layer.animationPreset === 'none'
      ? 1
      : applyEasing(Math.max(0, Math.min(1, rawProgress)), layer.easing);

  let offsetX = 0;
  let offsetY = 0;
  let animScale = 1;
  let animAlpha = 1;

  switch (layer.animationPreset) {
    case 'slide-up':
      offsetY = (1 - eased) * 48;
      animAlpha = eased;
      break;
    case 'slide-right':
      offsetX = -(1 - eased) * 68;
      animAlpha = eased;
      break;
    case 'kinetic-pop':
      offsetY = (1 - eased) * 34;
      animScale = 0.86 + 0.14 * eased;
      animAlpha = Math.min(1, eased * 1.15);
      break;
    case 'scale-reveal':
      animScale = 0.82 + 0.18 * eased;
      animAlpha = eased;
      break;
    case 'float':
      animAlpha = Math.min(1, eased);
      offsetY = Math.sin(localTime * 2.4) * 14;
      break;
    case 'pulse':
      animAlpha = Math.min(1, eased);
      animScale = 1 + Math.abs(Math.sin(localTime * 2.8)) * 0.14;
      break;
    case 'none':
    default:
      break;
  }

  const cx = (layer.x / 100) * REF_WIDTH + offsetX;
  const cy = (layer.y / 100) * REF_HEIGHT + offsetY;
  const boxWidth = (layer.width / 100) * REF_WIDTH;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(layer.scale * animScale, layer.scale * animScale);
  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity * animAlpha));

  if (layer.type === 'text') {
    ctx.font = `${layer.fontWeight ?? 800} ${layer.fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(15, 23, 42, 0.34)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;

    const lines = wrapTextLines(ctx, layer.content, boxWidth);
    const lineH = layer.fontSize * 1.18;
    const startY = -((lines.length - 1) * lineH) / 2;

    lines.forEach((line, idx) => {
      // Special gold accent coloring for + and = in titles if accentColor set
      if (layer.accentColor && (line.includes(' + ') || line.includes(' = '))) {
        const parts = line.split(/(\s[+=]\s)/);
        const totalW = ctx.measureText(line).width;
        let cursor = -totalW / 2;
        ctx.textAlign = 'left';
        for (const part of parts) {
          ctx.fillStyle =
            part.trim() === '+' || part.trim() === '='
              ? layer.accentColor
              : layer.color || palette.textPrimary;
          ctx.fillText(part, cursor, startY + idx * lineH);
          cursor += ctx.measureText(part).width;
        }
        ctx.textAlign = 'center';
      } else {
        ctx.fillStyle = layer.color || palette.textPrimary;
        ctx.fillText(line, 0, startY + idx * lineH);
      }
    });
  } else if (layer.type === 'arabic') {
    const fontName = layer.arabicFont || 'Amiri';
    ctx.direction = layer.rtl === false ? 'ltr' : 'rtl';
    ctx.font = `700 ${layer.fontSize}px "${fontName}", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(246, 211, 101, 0.36)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = layer.color || palette.accentPrimary;

    const lines = wrapTextLines(ctx, layer.content, boxWidth);
    const lineH = layer.fontSize * 1.42;
    const startY = -((lines.length - 1) * lineH) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lineH);
    });
  } else if (layer.type === 'icon') {
    ctx.font = `700 ${layer.fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = layer.color || '#ffffff';
    ctx.fillText(layer.content, 0, 0);
  } else if (layer.type === 'vector') {
    drawVectorElement(
      ctx,
      layer.vectorKind ?? 'crescent',
      layer,
      localTime,
      palette,
    );
  } else if (layer.type === 'cta') {
    const h = Math.max(66, layer.fontSize * 2.1);
    const radius = layer.borderRadius ?? 999;
    ctx.shadowColor = 'rgba(15, 23, 42, 0.3)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    drawRoundedRect(ctx, -boxWidth / 2, -h / 2, boxWidth, h, radius);
    ctx.fillStyle = layer.bgColor || palette.accentSecondary;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = layer.color || '#ffffff';
    ctx.font = `800 ${layer.fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(layer.content, 0, 2);
  } else if (layer.type === 'card') {
    const hasSub = Boolean(layer.subContent && layer.subContent.trim().length > 0);
    const isArabicSub = Boolean(layer.subContent && /[\u0600-\u06FF]/.test(layer.subContent));
    const cardH = hasSub && !isArabicSub ? Math.max(140, layer.fontSize * 3.6) : Math.max(114, layer.fontSize * 2.75);
    const radius = layer.borderRadius ?? 28;

    ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    drawRoundedRect(ctx, -boxWidth / 2, -cardH / 2, boxWidth, cardH, radius);
    ctx.fillStyle = layer.bgColor || palette.cardBg;
    ctx.fill();

    // Accent strip
    if (layer.accentColor) {
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = layer.accentColor;
      drawRoundedRect(ctx, -boxWidth / 2, -cardH / 2, 12, cardH, 6);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    if (isArabicSub && layer.subContent) {
      // Pillar row layout: left title, right Arabic
      ctx.fillStyle = layer.color || palette.cardText;
      ctx.font = `800 ${layer.fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.content, -boxWidth / 2 + 40, 2);

      ctx.direction = 'rtl';
      ctx.fillStyle = layer.accentColor || '#27ae60';
      ctx.font = `700 ${Math.round(layer.fontSize * 1.1)}px "Amiri", serif`;
      ctx.textAlign = 'right';
      ctx.fillText(layer.subContent, boxWidth / 2 - 36, 2);
    } else if (layer.subContent === '✓') {
      ctx.fillStyle = layer.color || palette.cardText;
      ctx.font = `800 ${layer.fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.content, -boxWidth / 2 + 40, 2);

      ctx.fillStyle = layer.accentColor || '#27ae60';
      ctx.beginPath();
      ctx.arc(boxWidth / 2 - 48, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = `800 30px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText('✓', boxWidth / 2 - 48, 2);
    } else {
      ctx.fillStyle = layer.color || palette.cardText;
      ctx.font = `800 ${layer.fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const titleY = hasSub ? -cardH * 0.14 : 2;
      ctx.fillText(layer.content, 0, titleY);

      if (hasSub && layer.subContent) {
        ctx.globalAlpha *= 0.8;
        ctx.font = `600 ${Math.round(layer.fontSize * 0.72)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(layer.subContent, 0, cardH * 0.2);
      }
    }
  } else if (layer.type === 'code') {
    const lines = layer.content.split('\n');
    const lineH = layer.fontSize * 1.55;
    const h = Math.max(120, lines.length * lineH + 56);
    drawRoundedRect(ctx, -boxWidth / 2, -h / 2, boxWidth, h, 24);
    ctx.fillStyle = layer.bgColor || '#141b2d';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = layer.accentColor || 'rgba(246, 211, 101, 0.45)';
    ctx.stroke();

    ctx.font = `600 ${layer.fontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = layer.color || '#a5f3fc';
    const startY = -((lines.length - 1) * lineH) / 2;
    lines.forEach((l, idx) => {
      ctx.fillText(l, -boxWidth / 2 + 34, startY + idx * lineH);
    });
  } else if (layer.type === 'progress') {
    const pct = Math.min(1, Math.max(0.08, localTime / Math.max(1, sceneDuration)));
    const barH = 26;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${layer.fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(layer.content, 0, -34);

    drawRoundedRect(ctx, -boxWidth / 2, 4, boxWidth, barH, 999);
    ctx.fillStyle = layer.bgColor || 'rgba(255,255,255,0.22)';
    ctx.fill();

    drawRoundedRect(ctx, -boxWidth / 2, 4, boxWidth * pct, barH, 999);
    ctx.fillStyle = layer.color || palette.accentPrimary;
    ctx.fill();
  } else if (layer.type === 'shape') {
    const h = 160;
    drawRoundedRect(ctx, -boxWidth / 2, -h / 2, boxWidth, h, layer.borderRadius ?? 28);
    ctx.fillStyle = layer.bgColor || 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = layer.color || 'rgba(255,255,255,0.35)';
    ctx.stroke();
  } else if (layer.type === 'image' && layer.imageUrl) {
    const img = options.imageCache?.get(layer.imageUrl);
    const imgW = boxWidth;
    const imgH = imgW * 0.72;
    drawRoundedRect(ctx, -imgW / 2, -imgH / 2, imgW, imgH, layer.borderRadius ?? 28);
    ctx.save();
    ctx.clip();
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -imgW / 2, -imgH / 2, imgW, imgH);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(-imgW / 2, -imgH / 2, imgW, imgH);
    }
    ctx.restore();
  }

  // Selection outline in editor preview only
  if (!options.isExport && options.selectedLayerId === layer.id) {
    const outlineW = Math.max(180, boxWidth + 28);
    const outlineH = layer.type === 'card' ? 164 : layer.type === 'vector' ? outlineW : 130;
    ctx.globalAlpha = 1;
    ctx.setLineDash([12, 8]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f6d365';
    drawRoundedRect(ctx, -outlineW / 2, -outlineH / 2, outlineW, outlineH, 20);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawPostProcessing(
  ctx: CanvasRenderingContext2D,
  project: ProjectDocument,
  timeSec: number,
  options: RenderOptions,
) {
  const fx = project.cameraFX;

  // Color grading tint
  const gradeTints: Record<ColorGradePreset, string | null> = {
    none: null,
    'cinematic-warm': 'rgba(245, 158, 11, 0.08)',
    'crisp-studio': 'rgba(56, 189, 248, 0.06)',
    'golden-hour': 'rgba(251, 191, 36, 0.11)',
    'deep-velvet': 'rgba(88, 28, 135, 0.12)',
  };
  const tint = gradeTints[fx.colorGrade];
  if (tint) {
    ctx.save();
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, REF_WIDTH, REF_HEIGHT);
    ctx.restore();
  }

  // Light leak / lens flare
  if (fx.lightLeak) {
    ctx.save();
    const drift = Math.sin(timeSec * 0.7) * 80;
    const leak = ctx.createRadialGradient(
      REF_WIDTH * 0.18 + drift,
      REF_HEIGHT * 0.16,
      20,
      REF_WIDTH * 0.18 + drift,
      REF_HEIGHT * 0.16,
      540,
    );
    leak.addColorStop(0, 'rgba(246, 211, 101, 0.16)');
    leak.addColorStop(1, 'rgba(246, 211, 101, 0)');
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, REF_WIDTH, REF_HEIGHT);
    ctx.restore();
  }

  // Vignette
  if (fx.vignette) {
    ctx.save();
    const vig = ctx.createRadialGradient(
      REF_WIDTH / 2,
      REF_HEIGHT / 2,
      REF_WIDTH * 0.36,
      REF_WIDTH / 2,
      REF_HEIGHT / 2,
      REF_HEIGHT * 0.68,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5, 8, 18, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, REF_WIDTH, REF_HEIGHT);
    ctx.restore();
  }

  // Subtle film grain (deterministic sparse speckling)
  if (fx.filmGrain) {
    ctx.save();
    const frameBucket = Math.floor(timeSec * 24);
    for (let g = 0; g < 160; g += 1) {
      const gx = seededRand(frameBucket * 211 + g * 3) * REF_WIDTH;
      const gy = seededRand(frameBucket * 211 + g * 7) * REF_HEIGHT;
      ctx.fillStyle = g % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(gx, gy, 3, 3);
    }
    ctx.restore();
  }

  // Top segmented progress bar (part of Reel template)
  if (project.showProgressBar && project.scenes.length > 0) {
    ctx.save();
    const marginX = 36;
    const barY = 38;
    const gap = 10;
    const totalW = REF_WIDTH - marginX * 2;
    const segW = (totalW - gap * (project.scenes.length - 1)) / project.scenes.length;

    let acc = 0;
    project.scenes.forEach((s, idx) => {
      const dur = Math.max(0.5, s.durationSec);
      let pct = 0;
      if (timeSec >= acc + dur) pct = 1;
      else if (timeSec > acc) pct = (timeSec - acc) / dur;

      const sx = marginX + idx * (segW + gap);
      drawRoundedRect(ctx, sx, barY, segW, 9, 999);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fill();

      if (pct > 0) {
        drawRoundedRect(ctx, sx, barY, segW * pct, 9, 999);
        ctx.fillStyle = '#f6d365';
        ctx.fill();
      }
      acc += dur;
    });
    ctx.restore();
  }

  // Watermark
  if (project.watermark.enabled && project.watermark.text.trim()) {
    ctx.save();
    ctx.globalAlpha = project.watermark.opacity;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 28px "Plus Jakarta Sans", sans-serif`;
    if (project.watermark.position === 'top-right') {
      ctx.textAlign = 'right';
      ctx.fillText(project.watermark.text, REF_WIDTH - 48, 104);
    } else if (project.watermark.position === 'bottom-center') {
      ctx.textAlign = 'center';
      ctx.fillText(project.watermark.text, REF_WIDTH / 2, REF_HEIGHT - 88);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText(project.watermark.text, REF_WIDTH - 48, REF_HEIGHT - 88);
    }
    ctx.restore();
  }

  // Editor-only Instagram Reels Safe-Zone Overlay
  if (!options.isExport && options.showSafeZones) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    // Center safe box (top 12%, bottom 18%, left 7%, right 14%)
    const safeX = REF_WIDTH * 0.07;
    const safeY = REF_HEIGHT * 0.12;
    const safeW = REF_WIDTH * 0.79;
    const safeH = REF_HEIGHT * 0.70;
    ctx.strokeRect(safeX, safeY, safeW, safeH);
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.font = `700 24px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.fillText('IG REELS SAFE ZONE', safeX + 12, safeY - 14);
    ctx.restore();
  }
}

export function renderProjectFrame(
  ctx: CanvasRenderingContext2D,
  project: ProjectDocument,
  timeSec: number,
  width: number,
  height: number,
  options: RenderOptions = {},
): SceneTimingResult {
  const palette = getActivePalette(project);
  const timing = getSceneAtTime(project, timeSec);
  const { scene, sceneIndex, localTime } = timing;

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.scale(width / REF_WIDTH, height / REF_HEIGHT);

  // Background gradient
  const bgStart = scene.bgStartOverride || palette.bgStart;
  const bgEnd = scene.bgEndOverride || palette.bgEnd;
  const grad = ctx.createLinearGradient(0, 0, REF_WIDTH * 0.45, REF_HEIGHT);
  grad.addColorStop(0, bgStart);
  grad.addColorStop(1, bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, REF_WIDTH, REF_HEIGHT);

  // Ambient corner glows
  const g1 = ctx.createRadialGradient(
    REF_WIDTH * 0.2,
    REF_HEIGHT * 0.2,
    10,
    REF_WIDTH * 0.2,
    REF_HEIGHT * 0.2,
    560,
  );
  g1.addColorStop(0, 'rgba(246, 211, 101, 0.16)');
  g1.addColorStop(1, 'rgba(246, 211, 101, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, REF_WIDTH, REF_HEIGHT);

  const g2 = ctx.createRadialGradient(
    REF_WIDTH * 0.82,
    REF_HEIGHT * 0.8,
    10,
    REF_WIDTH * 0.82,
    REF_HEIGHT * 0.8,
    560,
  );
  g2.addColorStop(0, 'rgba(39, 174, 96, 0.18)');
  g2.addColorStop(1, 'rgba(39, 174, 96, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, REF_WIDTH, REF_HEIGHT);

  // Geometric Pattern
  drawBackgroundPattern(ctx, project.cameraFX, timeSec);

  // Particles
  drawParticles(ctx, project.cameraFX, palette, timeSec, localTime, sceneIndex);

  // Simulated Camera Motion + Scene Transition
  ctx.save();
  const zoomScale = project.cameraFX.zoomMotion
    ? 1 + (localTime / Math.max(1, scene.durationSec)) * 0.045
    : 1;
  const panX = project.cameraFX.panMotion
    ? Math.sin(timeSec * 0.65) * 18
    : 0;

  let transAlpha = 1;
  let transX = 0;
  let transScale = 1;
  if (localTime < 0.35) {
    const p = applyEasing(localTime / 0.35, 'ease-out-cubic');
    transAlpha = p;
    if (scene.transition === 'slide-fade') transX = (1 - p) * 70;
    if (scene.transition === 'zoom-dissolve') transScale = 0.94 + 0.06 * p;
  }

  ctx.globalAlpha = transAlpha;
  ctx.translate(REF_WIDTH / 2 + panX + transX, REF_HEIGHT / 2);
  ctx.scale(zoomScale * transScale, zoomScale * transScale);
  ctx.translate(-REF_WIDTH / 2, -REF_HEIGHT / 2);

  // Draw Layers in stack order
  for (const layer of scene.layers) {
    drawLayer(ctx, layer, localTime, scene.durationSec, palette, options);
  }
  ctx.restore();

  // Post-processing, progress bar, watermark, safe zone guides
  drawPostProcessing(ctx, project, timeSec, options);

  ctx.restore();
  return timing;
}

export function hitTestLayer(
  project: ProjectDocument,
  timeSec: number,
  normX: number,
  normY: number,
): LayerNode | null {
  const { scene } = getSceneAtTime(project, timeSec);
  // Check top-most visible unlocked layer first
  for (let i = scene.layers.length - 1; i >= 0; i -= 1) {
    const l = scene.layers[i];
    if (!l.visible) continue;
    const halfW = l.width / 2;
    const halfH = l.type === 'vector' ? halfW * 0.6 : 5.5;
    if (
      normX >= l.x - halfW &&
      normX <= l.x + halfW &&
      normY >= l.y - halfH &&
      normY <= l.y + halfH
    ) {
      return l;
    }
  }
  return null;
}
