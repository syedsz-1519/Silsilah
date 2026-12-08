export interface CaptionCue {
  id: number;
  startSec: number;
  endSec: number;
  text: string;
}

/**
 * Lightweight client-side kinetic subtitle generator from prompt & hook text.
 */
export function generateAutoCaptions(
  promptText: string,
  headline: string,
  durationSec: number,
): CaptionCue[] {
  const source = (promptText || headline || 'Faith and technology serving humanity with ihsaan')
    .replace(/\s+/g, ' ')
    .trim();
  const words = source.split(' ').filter(Boolean);
  if (words.length === 0) return [];

  const chunkSize = words.length <= 6 ? 2 : 3;
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '));
  }

  const startOffset = 0.6;
  const activeSpan = Math.max(2, durationSec - 1.4);
  const slot = activeSpan / chunks.length;

  return chunks.map((text, idx) => ({
    id: idx + 1,
    startSec: Number((startOffset + idx * slot).toFixed(2)),
    endSec: Number((startOffset + (idx + 1) * slot).toFixed(2)),
    text,
  }));
}

export function getActiveCaptionAtTime(
  cues: CaptionCue[],
  timeSec: number,
): CaptionCue | null {
  for (const cue of cues) {
    if (timeSec >= cue.startSec && timeSec < cue.endSec) {
      return cue;
    }
  }
  return null;
}

export function drawCaptionOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
) {
  if (!text) return;
  const scale = width / 1080;
  ctx.save();
  ctx.font = `700 ${Math.round(42 * scale)}px "Plus Jakarta Sans", "Inter", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(text);
  const padX = 28 * scale;
  const boxW = Math.min(width * 0.82, metrics.width + padX * 2);
  const boxH = 74 * scale;
  const bx = (width - boxW) / 2;
  const by = height * 0.78 - boxH / 2;
  const rad = 18 * scale;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, rad);
  ctx.fill();

  ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.fillText(text, width / 2, height * 0.78);
  ctx.restore();
}
