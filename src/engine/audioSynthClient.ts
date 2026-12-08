/**
 * Generates an offline 48kHz stereo ambient chord WAV data URL when
 * the user picks the "Built-in Ambient Pad (No API Key)" option.
 */
export function buildAmbientPadWavDataUrl(durationSec = 6): string {
  const sampleRate = 48_000;
  const channels = 2;
  const dur = Math.max(2, Math.min(20, durationSec));
  const numFrames = Math.floor(dur * sampleRate);
  const dataBytes = numFrames * channels * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  const freqs = [146.83, 220.0, 293.66, 349.23];
  let offset = 44;
  for (let i = 0; i < numFrames; i += 1) {
    const t = i / sampleRate;
    const env = Math.min(1, t / 0.4) * Math.min(1, (dur - t) / 0.6);
    let l = 0;
    let r = 0;
    for (let c = 0; c < freqs.length; c += 1) {
      const w = Math.sin(2 * Math.PI * freqs[c] * t) * 0.22;
      l += w * (c % 2 === 0 ? 0.6 : 0.4);
      r += w * (c % 2 === 0 ? 0.4 : 0.6);
    }
    const sampleL = Math.max(-0.95, Math.min(0.95, l * env));
    const sampleR = Math.max(-0.95, Math.min(0.95, r * env));
    view.setInt16(offset, Math.round(sampleL * 32767), true);
    view.setInt16(offset + 2, Math.round(sampleR * 32767), true);
    offset += 4;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}
