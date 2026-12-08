import { execFile } from 'child_process';
import fs from 'fs';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export type BgmMood = 'none' | 'nature' | 'soft' | 'tech-minimal' | 'energetic';

const SAMPLE_RATE = 48_000;
const CHANNELS = 2;

function writeStereoWavFromSamples(
  outPath: string,
  left: Float32Array,
  right: Float32Array,
): void {
  const numFrames = left.length;
  const dataBytes = numFrames * CHANNELS * 2;
  const buf = Buffer.allocUnsafe(44 + dataBytes);

  // RIFF Header
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);

  // fmt chunk
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(CHANNELS, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * CHANNELS * 2, 28); // Byte rate
  buf.writeUInt16LE(CHANNELS * 2, 32); // Block align
  buf.writeUInt16LE(16, 34); // Bits per sample

  // data chunk
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let offset = 44;
  for (let i = 0; i < numFrames; i += 1) {
    const l = Math.max(-0.98, Math.min(0.98, left[i]));
    const r = Math.max(-0.98, Math.min(0.98, right[i]));
    buf.writeInt16LE(Math.round(l * 32767), offset);
    buf.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }

  fs.writeFileSync(outPath, buf);
}

/**
 * Generates royalty-free, lossless 48kHz stereo WAV BGM / ambience beds:
 * - 'nature': Subtle calming rain & soft breeze for Vocals Only mode
 * - 'soft': Spiritual Lo-fi (warm Hijaz/D-minor oud + breathy nay flute harmonics)
 * - 'tech-minimal': Clean rhythmic synth pulses & glass arpeggio
 * - 'energetic': Cinematic ambient brass/pad swell with steady pulse
 */
export function writeProceduralBgmWav(
  mood: Exclude<BgmMood, 'none'>,
  durationSec: number,
  outPath: string,
): void {
  const safeDur = Math.max(1, Math.min(65, durationSec));
  const totalSamples = Math.floor(safeDur * SAMPLE_RATE);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  if (mood === 'nature') {
    let seed = 4242;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647) * 2 - 1;
    };
    let lpL = 0;
    let lpR = 0;
    let windL = 0;
    let windR = 0;
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / SAMPLE_RATE;
      const windSwell = 0.55 + 0.45 * Math.sin(2 * Math.PI * 0.16 * t);
      const rL = nextRand();
      const rR = nextRand();
      // Rain texture (soft high-damped noise)
      lpL = lpL + 0.085 * (rL - lpL);
      lpR = lpR + 0.085 * (rR - lpR);
      // Gentle wind bed (ultra-lowpass noise)
      windL = windL + 0.004 * (rL - windL);
      windR = windR + 0.004 * (rR - windR);
      const masterFade = Math.min(1, t / 0.5) * Math.min(1, (safeDur - t) / 0.8);
      left[i] = (lpL * 0.14 + windL * 0.42 * windSwell) * masterFade;
      right[i] = (lpR * 0.14 + windR * 0.42 * windSwell) * masterFade;
    }
  } else if (mood === 'soft') {
    // D-minor / Spiritual Lo-fi chord progression (D3, A3, F4, A4, C5)
    const chords = [
      [146.83, 220.0, 349.23, 440.0],
      [130.81, 196.0, 329.63, 392.0],
      [116.54, 174.61, 293.66, 349.23],
      [110.0, 164.81, 261.63, 329.63],
    ];
    const barSec = 2.5;
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / SAMPLE_RATE;
      const chordIdx = Math.floor(t / barSec) % chords.length;
      const localT = t % barSec;
      const chord = chords[chordIdx];

      // Breathy nay flute-like vibrato + warm oud pluck envelope
      const pluckEnv = Math.exp(-localT * 1.45) * 0.55 + 0.45;
      const fluteVibrato = 1 + 0.0045 * Math.sin(2 * Math.PI * 4.8 * t);

      let padL = 0;
      let padR = 0;
      for (let c = 0; c < chord.length; c += 1) {
        const freq = chord[c] * (c >= 2 ? fluteVibrato : 1);
        const phase = 2 * Math.PI * freq * t;
        const warm = Math.sin(phase) * 0.68 + Math.sin(phase * 2) * 0.14;
        const pan = c % 2 === 0 ? 0.6 : 0.4;
        padL += warm * pan * (c === 0 ? 0.34 : 0.18);
        padR += warm * (1 - pan) * (c === 0 ? 0.34 : 0.18);
      }

      // Soft lo-fi sub pulse at 72 BPM (0.833s)
      const beatT = t % 0.8333;
      const subPulse = Math.exp(-beatT * 9.5) * Math.sin(2 * Math.PI * 58 * beatT) * 0.18;

      const masterFade = Math.min(1, t / 0.4) * Math.min(1, (safeDur - t) / 0.5);
      left[i] = (padL * pluckEnv + subPulse) * 0.42 * masterFade;
      right[i] = (padR * pluckEnv + subPulse) * 0.42 * masterFade;
    }
  } else if (mood === 'tech-minimal') {
    // 118 BPM clean silicon arp (A3, C4, E4, G4, E4, C4)
    const stepSec = 60 / 118 / 2; // 16th-ish pulse (~0.254s)
    const arpNotes = [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / SAMPLE_RATE;
      const stepIdx = Math.floor(t / stepSec);
      const stepLocal = t % stepSec;
      const noteFreq = arpNotes[stepIdx % arpNotes.length];
      const arpEnv = Math.exp(-stepLocal * 11.5);
      const arpWave =
        Math.sin(2 * Math.PI * noteFreq * t) * 0.72 +
        Math.sin(2 * Math.PI * noteFreq * 2 * t) * 0.12;

      // Subtle clean kick on quarter beats
      const beatLocal = t % (stepSec * 2);
      const kickFreq = 48 + 70 * Math.exp(-beatLocal * 28);
      const kick = Math.exp(-beatLocal * 13) * Math.sin(2 * Math.PI * kickFreq * beatLocal) * 0.25;

      // Wide stereo shimmer pad
      const subPadL = Math.sin(2 * Math.PI * 110 * t) * 0.14;
      const subPadR = Math.sin(2 * Math.PI * 110.4 * t) * 0.14;

      const panL = stepIdx % 2 === 0 ? 0.65 : 0.35;
      const masterFade = Math.min(1, t / 0.35) * Math.min(1, (safeDur - t) / 0.45);
      left[i] = (arpWave * arpEnv * 0.28 * panL + kick + subPadL) * 0.52 * masterFade;
      right[i] = (arpWave * arpEnv * 0.28 * (1 - panL) + kick + subPadR) * 0.52 * masterFade;
    }
  } else {
    // 'energetic' Cinematic Epic: warm brass-like fifths + uplifting swell
    const roots = [130.81, 146.83, 164.81, 196.0]; // C3 -> D3 -> E3 -> G3
    const barSec = 2.0;
    const beatSec = 60 / 128;
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / SAMPLE_RATE;
      const root = roots[Math.floor(t / barSec) % roots.length];
      const swell = 0.65 + 0.35 * Math.sin((t / barSec) * Math.PI);

      const f1 = Math.sin(2 * Math.PI * root * t);
      const f2 = Math.sin(2 * Math.PI * (root * 1.5) * t);
      const f3 = Math.sin(2 * Math.PI * (root * 2.003) * t);
      const f4 = Math.sin(2 * Math.PI * (root * 3.0) * t) * 0.28;

      const beatLocal = t % beatSec;
      const epicPulse =
        Math.exp(-beatLocal * 12) * Math.sin(2 * Math.PI * 52 * beatLocal) * 0.28;

      const padL = (f1 * 0.34 + f2 * 0.26 + f3 * 0.22 + f4 * 0.18) * swell;
      const padR = (f1 * 0.32 + f2 * 0.28 + f3 * 0.24 + f4 * 0.18) * swell;

      const masterFade = Math.min(1, t / 0.4) * Math.min(1, (safeDur - t) / 0.5);
      left[i] = (padL * 0.45 + epicPulse) * 0.5 * masterFade;
      right[i] = (padR * 0.45 + epicPulse) * 0.5 * masterFade;
    }
  }

  writeStereoWavFromSamples(outPath, left, right);
}

/**
 * Generates a crisp subtle UI chime ('ding') at 48kHz stereo.
 */
export function writeProceduralDingWav(outPath: string): void {
  const dur = 0.55;
  const n = Math.floor(dur * SAMPLE_RATE);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  for (let i = 0; i < n; i += 1) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.008);
    const decay = Math.exp(-t * 7.5);
    const tone =
      Math.sin(2 * Math.PI * 1046.5 * t) * 0.55 + // C6
      Math.sin(2 * Math.PI * 1567.98 * t) * 0.28 + // G6
      Math.sin(2 * Math.PI * 2093.0 * t) * 0.12; // C7
    const sample = tone * attack * decay * 0.72;
    left[i] = sample;
    right[i] = sample * 0.96;
  }

  writeStereoWavFromSamples(outPath, left, right);
}

/**
 * Generates a soft aerodynamic transition 'whoosh' at 48kHz stereo.
 */
export function writeProceduralWhooshWav(outPath: string): void {
  const dur = 0.42;
  const n = Math.floor(dur * SAMPLE_RATE);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  let lpL = 0;
  let lpR = 0;
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };

  for (let i = 0; i < n; i += 1) {
    const t = i / SAMPLE_RATE;
    const progress = t / dur;
    const env = Math.sin(progress * Math.PI);
    const alpha = 0.03 + 0.12 * env;
    lpL = lpL + alpha * (nextRand() - lpL);
    lpR = lpR + alpha * (nextRand() - lpR);
    left[i] = lpL * env * 0.75;
    right[i] = lpR * env * 0.75;
  }

  writeStereoWavFromSamples(outPath, left, right);
}

/**
 * Probes exact audio duration in seconds using ffprobe.
 */
export async function probeAudioDurationSec(
  filePath: string,
): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { timeout: 5000 },
    );
    const parsed = Number.parseFloat(stdout.trim());
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Generates a chained FFmpeg atempo string safely supporting factors outside [0.5, 2.0].
 */
export function buildAtempoChain(speedFactor: number): string {
  let factor = Math.max(0.5, Math.min(2.5, speedFactor));
  const parts: string[] = [];
  while (factor > 2.0) {
    parts.push('atempo=2.0');
    factor /= 2.0;
  }
  while (factor < 0.5) {
    parts.push('atempo=0.5');
    factor /= 0.5;
  }
  parts.push(`atempo=${factor.toFixed(3)}`);
  return parts.join(',');
}
