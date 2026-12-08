import type { GSAPPresetTemplate } from '../data/gsapTemplates';

export type GSAPTargetKey =
  | 'emblem'
  | 'badge'
  | 'headline'
  | 'subtitle'
  | 'arabic'
  | 'code'
  | 'cta'
  | 'particles';

export type GSAPEaseName =
  | 'power3.out'
  | 'power2.out'
  | 'back.out'
  | 'cubic-bezier'
  | 'linear';

export interface GSAPTimelineStep {
  lineNumber: number;
  method: 'from' | 'to';
  target: GSAPTargetKey;
  rawSelector: string;
  duration: number;
  startAt: number;
  vars: {
    x?: number;
    y?: number;
    scale?: number;
    opacity?: number;
    rotation?: number;
  };
  ease: GSAPEaseName;
}

export interface ParsedGSAPScript {
  valid: boolean;
  errors: string[];
  defaultEase: GSAPEaseName;
  steps: GSAPTimelineStep[];
  computedDurationSec: number;
}

export interface ElementTransformState {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  rotation: number;
}

export interface VideoStylesheetConfig {
  subpixelAntialias: boolean;
  filmGrain2Pct: boolean;
  gpuTranslate3d: boolean;
  bt709Dither: boolean;
}

export const DEFAULT_VIDEO_STYLESHEET_CSS = `* {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}
.gpu-layer {
  will-change: transform, opacity;
  transform: translate3d(0, 0, 0);
}
.film-grain-2pct {
  opacity: 0.02;
  mix-blend-mode: overlay;
}`;

const ALLOWED_TARGETS = new Set<GSAPTargetKey>([
  'emblem',
  'badge',
  'headline',
  'subtitle',
  'arabic',
  'code',
  'cta',
  'particles',
]);

function normalizeEase(raw: string | undefined): GSAPEaseName {
  if (!raw) return 'power3.out';
  const v = raw.toLowerCase();
  if (v.includes('back')) return 'back.out';
  if (v.includes('power2')) return 'power2.out';
  if (v.includes('linear')) return 'linear';
  if (v.includes('bezier')) return 'cubic-bezier';
  return 'power3.out';
}

function evalEase(t: number, ease: GSAPEaseName): number {
  const x = Math.max(0, Math.min(1, t));
  switch (ease) {
    case 'linear':
      return x;
    case 'power2.out':
      return 1 - (1 - x) * (1 - x);
    case 'back.out': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'cubic-bezier':
      // Approximation of cubic-bezier(0.4, 0, 0.2, 1)
      return x < 0.5
        ? 2 * x * x
        : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'power3.out':
    default:
      return 1 - Math.pow(1 - x, 3);
  }
}

export function buildDefaultGSAPScript(preset: GSAPPresetTemplate): string {
  const headerComment = `// Frame-locked GSAP Timeline (1080x1920 @ 60fps)\n// Preset: ${preset.name}`;
  if (preset.engineId === 'tech-code') {
    return `${headerComment}
const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

tl.from("#badge", { scale: 0.85, opacity: 0, duration: 0.55 })
  .from("#headline", { y: 36, opacity: 0, duration: 0.7 }, "-=0.3")
  .from("#code", { y: 42, scale: 0.94, opacity: 0, duration: 0.8 }, "-=0.25")
  .from("#arabic", { y: 24, opacity: 0, duration: 0.75 }, "-=0.35")
  .from("#cta", { scale: 0.88, opacity: 0, duration: 0.6 }, "-=0.25")
  .to("#particles", { opacity: 1, duration: 1.2 }, 0);`;
  }

  if (preset.engineId === 'app-showcase') {
    return `${headerComment}
const tl = gsap.timeline({ defaults: { ease: "back.out(1.4)" } });

tl.from("#badge", { y: -18, opacity: 0, duration: 0.5 })
  .from("#headline", { y: 30, opacity: 0, duration: 0.7 }, "-=0.25")
  .from("#emblem", { scale: 0.78, rotation: -6, opacity: 0, duration: 0.9 }, "-=0.3")
  .from("#subtitle", { y: 22, opacity: 0, duration: 0.65 }, "-=0.35")
  .from("#arabic", { y: 20, opacity: 0, duration: 0.75 }, "-=0.3")
  .from("#cta", { scale: 0.85, opacity: 0, duration: 0.6 }, "-=0.2");`;
  }

  if (preset.engineId === 'digital-scholar') {
    return `${headerComment}
// Digital Scholar: Blink cycle + live typing code + glowing Quranic verses
const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

tl.from("#badge", { scale: 0.85, opacity: 0, duration: 0.5 })
  .from("#headline", { y: 28, opacity: 0, duration: 0.7 }, "-=0.3")
  .from("#emblem", { scale: 0.9, opacity: 0, duration: 0.8 }, "-=0.4")
  .from("#code", { y: 30, opacity: 0, duration: 0.75 }, "-=0.35")
  .from("#cta", { scale: 0.88, opacity: 0, duration: 0.6 }, "-=0.25");`;
  }

  if (
    preset.engineId === 'ayah-algorithm' ||
    preset.engineId === 'halal-tech-stack' ||
    preset.engineId === 'masjid-future' ||
    preset.engineId === 'prompt-to-reel'
  ) {
    return `${headerComment}
const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

tl.from("#badge", { y: -12, opacity: 0, duration: 0.5 })
  .from("#headline", { y: 28, opacity: 0, duration: 0.7 }, "-=0.25")
  .from("#arabic", { y: 20, opacity: 0, duration: 0.8 }, "-=0.3")
  .from("#cta", { scale: 0.9, opacity: 0, duration: 0.55 }, "-=0.2")
  .to("#particles", { opacity: 1, duration: 1.2 }, 0);`;
  }

  return `${headerComment}
const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

tl.from("#emblem", { scale: 0.7, opacity: 0, duration: 0.8 })
  .from("#badge", { y: -14, opacity: 0, duration: 0.55 }, "-=0.5")
  .from("#headline", { y: 36, opacity: 0, duration: 0.7 }, "-=0.4")
  .from("#subtitle", { y: 22, opacity: 0, duration: 0.65 }, "-=0.45")
  .from("#arabic", { y: 24, opacity: 0, duration: 0.8 }, "-=0.3")
  .from("#cta", { scale: 0.9, opacity: 0, duration: 0.55 }, "-=0.25")
  .to("#particles", { opacity: 1, duration: 1.2 }, 0);`;
}

/**
 * Safely parses GSAP timeline directives (.from / .to) without eval or dynamic JS execution.
 */
export function parseGSAPScript(source: string): ParsedGSAPScript {
  const errors: string[] = [];
  const steps: GSAPTimelineStep[] = [];

  if (!source.trim()) {
    return {
      valid: false,
      errors: ['GSAP timeline script cannot be empty.'],
      defaultEase: 'power3.out',
      steps: [],
      computedDurationSec: 1,
    };
  }

  // Block dangerous constructs proactively
  if (/\b(eval|Function|window|document\.write|fetch|XMLHttpRequest|import)\b/.test(source)) {
    return {
      valid: false,
      errors: ['Disallowed runtime call detected. Use pure gsap.timeline() directives only.'],
      defaultEase: 'power3.out',
      steps: [],
      computedDurationSec: 1,
    };
  }

  let defaultEase: GSAPEaseName = 'power3.out';
  const defaultEaseMatch = source.match(/defaults\s*:\s*\{[^}]*ease\s*:\s*['"]([^'"]+)['"]/i);
  if (defaultEaseMatch) {
    defaultEase = normalizeEase(defaultEaseMatch[1]);
  }

  // Match .from("#sel", { ... }, optionalOffset) or .to("#sel", { ... }, optionalOffset)
  const callRegex = /\.(from|to)\(\s*['"]([^'"]+)['"]\s*,\s*\{([^}]*)\}(?:\s*,\s*([^)]+))?\s*\)/g;
  let cursor = 0;
  let maxEnd = 0;
  let match: RegExpExecArray | null;

  while ((match = callRegex.exec(source)) !== null) {
    const method = match[1] as 'from' | 'to';
    const rawSelector = match[2].trim();
    const cleanTarget = rawSelector.replace(/^[#.]/, '') as GSAPTargetKey;
    const varsBody = match[3];
    const offsetRaw = match[4]?.trim();
    const lineNumber = source.slice(0, match.index).split('\n').length;

    if (!ALLOWED_TARGETS.has(cleanTarget)) {
      errors.push(
        `Line ${lineNumber}: Unknown selector "${rawSelector}". Supported: #emblem, #badge, #headline, #subtitle, #arabic, #code, #cta, #particles.`,
      );
      continue;
    }

    const extractNum = (key: string): number | undefined => {
      const m = varsBody.match(new RegExp(`\\b${key}\\s*:\\s*(-?\\d+(?:\\.\\d+)?)`));
      return m ? Number(m[1]) : undefined;
    };

    const duration = Math.max(0.05, Math.min(15, extractNum('duration') ?? 0.65));
    const easeMatch = varsBody.match(/\bease\s*:\s*['"]([^'"]+)['"]/i);
    const ease = easeMatch ? normalizeEase(easeMatch[1]) : defaultEase;

    let startAt = cursor;
    if (offsetRaw) {
      const unquoted = offsetRaw.replace(/^['"]|['"]$/g, '').trim();
      if (unquoted.startsWith('-=')) {
        startAt = Math.max(0, cursor - (Number(unquoted.slice(2)) || 0));
      } else if (unquoted.startsWith('+=')) {
        startAt = cursor + (Number(unquoted.slice(2)) || 0);
      } else if (!Number.isNaN(Number(unquoted))) {
        startAt = Math.max(0, Number(unquoted));
      }
    }

    steps.push({
      lineNumber,
      method,
      target: cleanTarget,
      rawSelector,
      duration,
      startAt,
      vars: {
        x: extractNum('x'),
        y: extractNum('y'),
        scale: extractNum('scale'),
        opacity: extractNum('opacity'),
        rotation: extractNum('rotation'),
      },
      ease,
    });

    cursor = startAt + duration;
    maxEnd = Math.max(maxEnd, cursor);
  }

  if (steps.length === 0 && errors.length === 0) {
    errors.push('No valid tl.from(...) or tl.to(...) animation calls found.');
  }

  return {
    valid: errors.length === 0 && steps.length > 0,
    errors,
    defaultEase,
    steps,
    computedDurationSec: Math.max(1, maxEnd),
  };
}

/**
 * Evaluates deterministic transform/opacity for a target at exact time `timeSec`.
 */
export function evaluateTargetAtTime(
  parsed: ParsedGSAPScript,
  target: GSAPTargetKey,
  timeSec: number,
): ElementTransformState {
  const state: ElementTransformState = {
    x: 0,
    y: 0,
    scale: 1,
    opacity: target === 'particles' ? 0.35 : 1,
    rotation: 0,
  };

  const targetSteps = parsed.steps.filter((s) => s.target === target);
  for (const step of targetSteps) {
    const rawProgress = (timeSec - step.startAt) / step.duration;
    const clamped = Math.max(0, Math.min(1, rawProgress));
    const eased = evalEase(clamped, step.ease);

    if (step.method === 'from') {
      const inv = 1 - eased;
      if (step.vars.x !== undefined) state.x += step.vars.x * inv;
      if (step.vars.y !== undefined) state.y += step.vars.y * inv;
      if (step.vars.rotation !== undefined) state.rotation += step.vars.rotation * inv;
      if (step.vars.scale !== undefined) {
        state.scale = step.vars.scale + (1 - step.vars.scale) * eased;
      }
      if (step.vars.opacity !== undefined) {
        state.opacity = step.vars.opacity + (1 - step.vars.opacity) * eased;
      }
    } else {
      if (step.vars.x !== undefined) state.x += step.vars.x * eased;
      if (step.vars.y !== undefined) state.y += step.vars.y * eased;
      if (step.vars.rotation !== undefined) state.rotation += step.vars.rotation * eased;
      if (step.vars.scale !== undefined) {
        state.scale = 1 + (step.vars.scale - 1) * eased;
      }
      if (step.vars.opacity !== undefined) {
        const base = state.opacity;
        state.opacity = base + (step.vars.opacity - base) * eased;
      }
    }
  }

  return state;
}
