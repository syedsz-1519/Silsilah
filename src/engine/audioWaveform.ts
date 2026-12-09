export type WaveformStyleId = 'symmetric-bars' | 'smooth-ribbon' | 'mirror-pulse';

export interface WaveformVisualizerConfig {
  enabled: boolean;
  style: WaveformStyleId;
  color: string;
  smoothing: number; // 0.00 (raw transient) to 0.95 (heavy damping)
  gain: number; // 0.50 to 2.50 amplitude sensitivity boost
}

export const DEFAULT_WAVEFORM_CONFIG: WaveformVisualizerConfig = {
  enabled: true,
  style: 'symmetric-bars',
  color: '#61DE8A',
  smoothing: 0.72,
  gain: 1.0,
};

export const WAVEFORM_COLOR_SWATCHES: readonly { label: string; hex: string }[] = [
  { label: 'Emerald', hex: '#61DE8A' },
  { label: 'Gold', hex: '#F6D365' },
  { label: 'Indigo', hex: '#B9C3FF' },
  { label: 'Amber', hex: '#E5C457' },
  { label: 'White', hex: '#FFFFFF' },
];

export interface AudioEnvelopeData {
  sampleRateHz: number;
  durationSec: number;
  sourceKind: 'decoded' | 'ambient';
  bass: Float32Array;
  mid: Float32Array;
  high: Float32Array;
}

function decodeDataUrlToArrayBuffer(dataUrl: string): ArrayBuffer | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  if (header.includes(';base64')) {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
  const text = decodeURIComponent(body);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    bytes[i] = text.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Decodes an audio file URL or data:audio URL into compact 30Hz 3-band spectral energy buckets
 * so scrubbing, 60fps canvas preview, and offline PNG frame export match identically.
 */
export async function extractAudioEnvelopeFromUrl(
  audioUrl: string,
  signal?: AbortSignal,
): Promise<AudioEnvelopeData | null> {
  if (!audioUrl || typeof window === 'undefined') return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  let arrayBuffer: ArrayBuffer | null = null;
  if (audioUrl.startsWith('data:')) {
    arrayBuffer = decodeDataUrlToArrayBuffer(audioUrl);
  } else {
    const res = await fetch(audioUrl, { signal });
    if (!res.ok) return null;
    arrayBuffer = await res.arrayBuffer();
  }
  if (!arrayBuffer || signal?.aborted) return null;

  const audioCtx = new AudioCtx();
  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    if (signal?.aborted) return null;

    const pcmRate = decoded.sampleRate;
    const totalSamples = decoded.length;
    const channelCount = Math.max(1, decoded.numberOfChannels);
    const mono = new Float32Array(totalSamples);
    for (let ch = 0; ch < channelCount; ch += 1) {
      const data = decoded.getChannelData(ch);
      for (let i = 0; i < totalSamples; i += 1) {
        mono[i] += data[i] / channelCount;
      }
    }

    const envelopeHz = 30;
    const samplesPerBucket = Math.max(1, Math.floor(pcmRate / envelopeHz));
    const bucketCount = Math.max(1, Math.ceil(totalSamples / samplesPerBucket));

    const bass = new Float32Array(bucketCount);
    const mid = new Float32Array(bucketCount);
    const high = new Float32Array(bucketCount);

    // Lightweight 1-pole crossover filters tuned around ~300Hz & ~2400Hz
    const lowAlpha = Math.min(0.25, (2 * Math.PI * 300) / Math.max(8000, pcmRate));
    const midAlpha = Math.min(0.65, (2 * Math.PI * 2400) / Math.max(8000, pcmRate));
    let lpLow = 0;
    let lpMid = 0;

    for (let b = 0; b < bucketCount; b += 1) {
      const start = b * samplesPerBucket;
      const end = Math.min(totalSamples, start + samplesPerBucket);
      const count = Math.max(1, end - start);

      let sumLowSq = 0;
      let sumMidSq = 0;
      let sumHighSq = 0;

      for (let i = start; i < end; i += 1) {
        const s = mono[i];
        lpLow += lowAlpha * (s - lpLow);
        lpMid += midAlpha * (s - lpMid);
        const lowBand = lpLow;
        const midBand = lpMid - lpLow;
        const highBand = s - lpMid;

        sumLowSq += lowBand * lowBand;
        sumMidSq += midBand * midBand;
        sumHighSq += highBand * highBand;
      }

      bass[b] = Math.min(1, Math.tanh(Math.sqrt(sumLowSq / count) * 3.8));
      mid[b] = Math.min(1, Math.tanh(Math.sqrt(sumMidSq / count) * 4.4));
      high[b] = Math.min(1, Math.tanh(Math.sqrt(sumHighSq / count) * 5.2));
    }

    return {
      sampleRateHz: envelopeHz,
      durationSec: Math.max(0.5, decoded.duration),
      sourceKind: 'decoded',
      bass,
      mid,
      high,
    };
  } catch {
    return null;
  } finally {
    await audioCtx.close().catch(() => undefined);
  }
}

function sampleEnvelopeBandsAtTime(
  timeSec: number,
  envelope?: AudioEnvelopeData | null,
): { bass: number; mid: number; high: number } {
  if (envelope && envelope.bass.length > 0) {
    const dur = Math.max(0.25, envelope.durationSec);
    const wrappedT = ((timeSec % dur) + dur) % dur;
    const exactIdx = wrappedT * envelope.sampleRateHz;
    const i0 = Math.min(envelope.bass.length - 1, Math.floor(exactIdx));
    const i1 = Math.min(envelope.bass.length - 1, i0 + 1);
    const frac = Math.max(0, Math.min(1, exactIdx - i0));
    return {
      bass: envelope.bass[i0] * (1 - frac) + envelope.bass[i1] * frac,
      mid: envelope.mid[i0] * (1 - frac) + envelope.mid[i1] * frac,
      high: envelope.high[i0] * (1 - frac) + envelope.high[i1] * frac,
    };
  }

  // Deterministic reactive ambient speech-cadence harmonic fallback when no track is loaded
  const t = Math.max(0, timeSec);
  const phrasePulse = 0.5 + 0.5 * Math.sin(t * 1.45 - 0.35);
  const syllableGate = Math.pow(0.5 + 0.5 * Math.sin(t * 7.8 + Math.sin(t * 2.1)), 1.35);
  const bass = Math.min(
    1,
    0.22 + 0.42 * (0.5 + 0.5 * Math.sin(t * 2.6)) + 0.2 * phrasePulse,
  );
  const mid = Math.min(
    1,
    0.16 + 0.56 * syllableGate * (0.45 + 0.55 * phrasePulse),
  );
  const high = Math.min(
    1,
    0.12 + 0.48 * Math.abs(Math.sin(t * 11.3 + 0.9)) * syllableGate,
  );
  return { bass, mid, high };
}

function computeRawBarsAtTime(
  timeSec: number,
  barCount: number,
  envelope?: AudioEnvelopeData | null,
  gain = 1.0,
): number[] {
  const { bass, mid, high } = sampleEnvelopeBandsAtTime(timeSec, envelope);
  const half = (barCount - 1) / 2;
  const clampedGain = Math.max(0.5, Math.min(2.5, Number.isFinite(gain) ? gain : 1.0));
  const out = new Array<number>(barCount);

  for (let i = 0; i < barCount; i += 1) {
    const normDist = half > 0 ? Math.abs(i - half) / half : 0; // 0 center .. 1 outer edge
    const bandEnergy =
      normDist < 0.33
        ? bass * 0.62 + mid * 0.38
        : normDist < 0.68
          ? mid * 0.68 + bass * 0.16 + high * 0.16
          : high * 0.7 + mid * 0.3;

    const ripple =
      0.8 +
      0.2 * Math.sin(timeSec * 8.4 + normDist * 5.2 + (i % 3) * 0.7);
    const symmetryTaper = 1 - normDist * 0.34;
    const floor = 0.08 + (1 - normDist) * 0.05;
    const boosted = floor + bandEnergy * ripple * symmetryTaper * clampedGain;
    out[i] = Math.max(0.08, Math.min(1, boosted));
  }

  return out;
}

/**
 * Evaluates normalized [0..1] bar heights deterministically at `timeSec`
 * with exponential causal lookback smoothing (`0.00`..`0.95`) and amplitude gain (`0.50`..`2.50`).
 */
export function evaluateWaveformBars(
  timeSec: number,
  smoothing: number,
  barCount = 24,
  envelope?: AudioEnvelopeData | null,
  gain = 1.0,
): number[] {
  const alpha = Math.max(0, Math.min(0.95, Number.isFinite(smoothing) ? smoothing : 0.72));
  if (alpha <= 0.01) {
    return computeRawBarsAtTime(timeSec, barCount, envelope, gain);
  }

  const lookbackSteps = 16;
  const stepDt = 1 / 30;
  const tStart = Math.max(0, timeSec - (lookbackSteps - 1) * stepDt);
  const smoothed = computeRawBarsAtTime(tStart, barCount, envelope, gain);

  for (let s = 1; s < lookbackSteps; s += 1) {
    const t = Math.min(timeSec, tStart + s * stepDt);
    const target = computeRawBarsAtTime(t, barCount, envelope, gain);
    for (let i = 0; i < barCount; i += 1) {
      smoothed[i] = alpha * smoothed[i] + (1 - alpha) * target[i];
    }
  }

  return smoothed;
}

/**
 * Evaluates both smoothed bar magnitudes and causal decaying peak caps for Mirror Pulse mode.
 */
export function evaluateWaveformWithPeaks(
  timeSec: number,
  smoothing: number,
  barCount = 24,
  envelope?: AudioEnvelopeData | null,
  gain = 1.0,
): { bars: number[]; peaks: number[] } {
  const alpha = Math.max(0, Math.min(0.95, Number.isFinite(smoothing) ? smoothing : 0.72));
  const lookbackSteps = 16;
  const stepDt = 1 / 30;
  const tStart = Math.max(0, timeSec - (lookbackSteps - 1) * stepDt);
  const smoothed = computeRawBarsAtTime(tStart, barCount, envelope, gain);
  const peaks = [...smoothed];

  for (let s = 1; s < lookbackSteps; s += 1) {
    const t = Math.min(timeSec, tStart + s * stepDt);
    const target = computeRawBarsAtTime(t, barCount, envelope, gain);
    for (let i = 0; i < barCount; i += 1) {
      smoothed[i] =
        alpha <= 0.01 ? target[i] : alpha * smoothed[i] + (1 - alpha) * target[i];
      peaks[i] = Math.max(smoothed[i], peaks[i] * 0.935);
    }
  }

  return { bars: smoothed, peaks };
}

function drawRoundedRectPath(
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

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(97, 222, 138, ${alpha})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Renders the bottom safe-zone audio waveform layer onto the 9:16 canvas.
 * Supports Symmetric Bars, Smooth Ribbon, and Mirror Pulse modes at y = 87.9%.
 */
export function drawWaveformOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  config: WaveformVisualizerConfig,
  timeSec: number,
  width: number,
  height: number,
  envelope?: AudioEnvelopeData | null,
) {
  if (!config.enabled) return;

  const sf = width / 1080;
  const barCount = 24;
  const style = config.style ?? 'symmetric-bars';
  const gain = config.gain ?? 1.0;

  const { bars: magnitudes, peaks } = evaluateWaveformWithPeaks(
    timeSec,
    config.smoothing,
    barCount,
    envelope,
    gain,
  );

  const centerX = width * 0.5;
  const centerY = height * 0.879;
  const barWidth = 10 * sf;
  const barGap = 11 * sf;
  const totalBarsW = barCount * barWidth + (barCount - 1) * barGap;
  const padX = 24 * sf;
  const maxBarHeight = 52 * sf;
  const containerW = totalBarsW + padX * 2;
  const containerH = maxBarHeight + 20 * sf;
  const containerX = centerX - containerW / 2;
  const containerY = centerY - containerH / 2;

  ctx.save();

  // Subtle translucent acoustic plate for contrast across light/dark Reel themes
  drawRoundedRectPath(ctx, containerX, containerY, containerW, containerH, 16 * sf);
  ctx.fillStyle = 'rgba(12, 16, 26, 0.58)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1, 1.5 * sf);
  ctx.stroke();

  const startX = centerX - totalBarsW / 2;
  const barColor = config.color || '#61DE8A';
  ctx.shadowColor = barColor;
  ctx.shadowBlur = 10 * sf;

  if (style === 'smooth-ribbon') {
    const stepX = totalBarsW / (barCount - 1);
    const halfMax = maxBarHeight * 0.52;
    const ptsTop = magnitudes.map((mag, idx) => ({
      x: startX + idx * stepX,
      y: centerY - Math.max(3.5 * sf, mag * halfMax),
    }));
    const ptsBot = magnitudes.map((mag, idx) => ({
      x: startX + idx * stepX,
      y: centerY + Math.max(3.5 * sf, mag * halfMax),
    }));

    ctx.beginPath();
    ctx.moveTo(ptsTop[0].x, ptsTop[0].y);
    for (let i = 0; i < ptsTop.length - 1; i += 1) {
      const mx = (ptsTop[i].x + ptsTop[i + 1].x) / 2;
      const my = (ptsTop[i].y + ptsTop[i + 1].y) / 2;
      ctx.quadraticCurveTo(ptsTop[i].x, ptsTop[i].y, mx, my);
    }
    ctx.lineTo(ptsTop[ptsTop.length - 1].x, ptsTop[ptsTop.length - 1].y);
    ctx.lineTo(ptsBot[ptsBot.length - 1].x, ptsBot[ptsBot.length - 1].y);
    for (let i = ptsBot.length - 1; i > 0; i -= 1) {
      const mx = (ptsBot[i].x + ptsBot[i - 1].x) / 2;
      const my = (ptsBot[i].y + ptsBot[i - 1].y) / 2;
      ctx.quadraticCurveTo(ptsBot[i].x, ptsBot[i].y, mx, my);
    }
    ctx.lineTo(ptsBot[0].x, ptsBot[0].y);
    ctx.closePath();

    const grad = ctx.createLinearGradient(startX, 0, startX + totalBarsW, 0);
    grad.addColorStop(0, hexToRgba(barColor, 0.34));
    grad.addColorStop(0.5, hexToRgba(barColor, 0.86));
    grad.addColorStop(1, hexToRgba(barColor, 0.34));
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = barColor;
    ctx.lineWidth = Math.max(1.5, 2.2 * sf);
    ctx.stroke();

    // Fine horizon spine inside the ribbon
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = Math.max(1, 1.2 * sf);
    ctx.beginPath();
    ctx.moveTo(startX, centerY);
    ctx.lineTo(startX + totalBarsW, centerY);
    ctx.stroke();
  } else if (style === 'mirror-pulse') {
    const horizonGap = 3 * sf;
    const halfMax = (maxBarHeight - horizonGap) * 0.48;

    // Horizon line
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = Math.max(1, 1 * sf);
    ctx.beginPath();
    ctx.moveTo(startX, centerY);
    ctx.lineTo(startX + totalBarsW, centerY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = barColor;
    for (let i = 0; i < barCount; i += 1) {
      const mag = magnitudes[i];
      const peakMag = peaks[i];
      const bx = startX + i * (barWidth + barGap);
      const armH = Math.max(3.5 * sf, mag * halfMax);
      const peakOffset = Math.max(armH + 2 * sf, peakMag * halfMax);

      ctx.globalAlpha = 0.72 + mag * 0.28;
      // Top pulse arm
      drawRoundedRectPath(
        ctx,
        bx,
        centerY - horizonGap * 0.5 - armH,
        barWidth,
        armH,
        barWidth * 0.42,
      );
      ctx.fill();
      // Bottom mirrored arm
      drawRoundedRectPath(
        ctx,
        bx,
        centerY + horizonGap * 0.5,
        barWidth,
        armH,
        barWidth * 0.42,
      );
      ctx.fill();

      // Peak caps (top & bottom)
      ctx.globalAlpha = 0.95;
      const capH = Math.max(2, 2.6 * sf);
      ctx.fillRect(bx, centerY - horizonGap * 0.5 - peakOffset - capH, barWidth, capH);
      ctx.fillRect(bx, centerY + horizonGap * 0.5 + peakOffset, barWidth, capH);
    }
  } else {
    ctx.fillStyle = barColor;
    for (let i = 0; i < barCount; i += 1) {
      const mag = magnitudes[i];
      const barH = Math.max(7 * sf, mag * maxBarHeight);
      const bx = startX + i * (barWidth + barGap);
      const by = centerY - barH / 2;

      ctx.globalAlpha = 0.76 + mag * 0.24;
      drawRoundedRectPath(ctx, bx, by, barWidth, barH, barWidth / 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
