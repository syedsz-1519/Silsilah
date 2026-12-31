import 'dotenv/config';
import { GoogleGenAI, Type } from '@google/genai';
import { execFile } from 'child_process';
import crypto from 'crypto';
import { EventEmitter } from 'events';
import express from 'express';
import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import { createServer as createViteServer } from 'vite';
import {
  buildAtempoChain,
  probeAudioDurationSec,
  writeProceduralBgmWav,
  writeProceduralDingWav,
  writeProceduralWhooshWav,
  type BgmMood,
} from './server/audioSynth';
import { createGeminiClients, createGeminiHubRouter } from './server/geminiHub';
import { attachLiveWsBridge } from './server/liveWsBridge';

const geminiClients = createGeminiClients();
const geminiAi = geminiClients.ai;

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const RENDER_BASE_DIR = path.resolve(os.tmpdir(), 'silsilah-studio-renders');
fs.mkdirSync(RENDER_BASE_DIR, { recursive: true });

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ELEVENLABS_VOICE_ALLOWLIST: Record<string, string> = {
  adam: 'pNInz6obpgDQGcFmaJgB',
  rachel: '21m00Tcm4TlvDq8ikWAM',
  antoni: 'ErXwobaYiN019PkySvjV',
  bella: 'EXAVITQu4vr4xnSDxMaL',
};

interface RenderJobMeta {
  id: string;
  dir: string;
  width: number;
  height: number;
  fps: 30 | 60;
  crf: number;
  bitrateMbps: number;
  format: 'mp4' | 'mov' | 'gif';
  codecProfile: 'h264' | 'prores_422_hq';
  totalFrames: number;
  receivedFrames: number;
  progress: number;
  state: 'collecting' | 'queued' | 'encoding' | 'completed' | 'failed';
  filmGrain: boolean;
  sharpen: boolean;
  colorGrade: string;
  audioFile?: string;
  voiceFile?: string;
  voiceSpeed: number;
  autoPaceVoice: boolean;
  smartTrimToVoice: boolean;
  musicMood: BgmMood;
  sfxEnabled: boolean;
  cueTimesMs: number[];
  webhookUrl?: string;
  createdAt: number;
  outputFile?: string;
  fileSizeBytes?: number;
  codec?: string;
  error?: string;
}

const jobs = new Map<string, RenderJobMeta>();
const jobEvents = new EventEmitter();
jobEvents.setMaxListeners(100);

const encodeQueue: string[] = [];
let activeEncodeWorker = false;

function isSafeWebhookUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host === '169.254.169.254'
    ) {
      return null;
    }
    if (net.isIPv4(host)) {
      const parts = host.split('.').map(Number);
      if (
        parts[0] === 10 ||
        parts[0] === 127 ||
        (parts[0] === 169 && parts[1] === 254) ||
        (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
        (parts[0] === 192 && parts[1] === 168)
      ) {
        return null;
      }
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

async function notifyWebhook(job: RenderJobMeta) {
  if (!job.webhookUrl) return;
  try {
    await fetch(job.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: job.id,
        state: job.state,
        progress: job.progress,
        receivedFrames: job.receivedFrames,
        totalFrames: job.totalFrames,
        fileSizeBytes: job.fileSizeBytes,
        error: job.error,
        timestamp: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Non-blocking webhook delivery
  }
}

function emitJobUpdate(job: RenderJobMeta) {
  jobEvents.emit(job.id, {
    jobId: job.id,
    state: job.state,
    progress: job.progress,
    receivedFrames: job.receivedFrames,
    totalFrames: job.totalFrames,
    format: job.format,
    fileSizeBytes: job.fileSizeBytes,
    codec: job.codec,
    previewUrl:
      job.state === 'completed' ? `/api/render/stream/${job.id}` : undefined,
    downloadUrl:
      job.state === 'completed' ? `/api/render/download/${job.id}` : undefined,
    error: job.error,
  });
  void notifyWebhook(job);
}

function resolveJobPath(jobId: string, ...segments: string[]): string | null {
  if (!UUID_REGEX.test(jobId)) return null;
  const base = path.resolve(RENDER_BASE_DIR, jobId);
  if (!base.startsWith(RENDER_BASE_DIR + path.sep)) return null;
  if (segments.length === 0) return base;
  const target = path.resolve(base, ...segments);
  if (!target.startsWith(base + path.sep)) return null;
  return target;
}

let ffmpegAvailableCache: boolean | null = null;
let proresAvailableCache: boolean | null = null;
async function checkFFmpegAvailable(): Promise<boolean> {
  if (ffmpegAvailableCache !== null) return ffmpegAvailableCache;
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 3000 });
    ffmpegAvailableCache = true;
  } catch {
    ffmpegAvailableCache = false;
  }
  return ffmpegAvailableCache;
}

async function checkProResAvailable(): Promise<boolean> {
  if (proresAvailableCache !== null) return proresAvailableCache;
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-encoders'], { timeout: 3000 });
    proresAvailableCache = /\bprores_ks\b/.test(stdout);
  } catch {
    proresAvailableCache = false;
  }
  return proresAvailableCache;
}

async function processEncodeJob(job: RenderJobMeta): Promise<void> {
  const inputPattern = resolveJobPath(job.id, 'frame_%06d.png');
  const outFilename =
    job.format === 'gif'
      ? 'output.gif'
      : job.format === 'mov'
        ? 'output.mov'
        : 'output.mp4';
  const outputFile = resolveJobPath(job.id, outFilename);
  if (!inputPattern || !outputFile) {
    throw new Error('Invalid render paths');
  }

  const vfParts: string[] = [];
  if (job.sharpen) {
    vfParts.push('unsharp=5:5:0.45:5:5:0.0');
  }
  if (job.colorGrade === 'cinematic-warm') {
    vfParts.push('eq=contrast=1.04:saturation=1.08,colorbalance=rs=0.04:bs=-0.03');
  } else if (job.colorGrade === 'crisp-studio') {
    vfParts.push('eq=contrast=1.06:saturation=1.05');
  } else if (job.colorGrade === 'golden-hour') {
    vfParts.push('eq=saturation=1.12,colorbalance=rs=0.06:gs=0.02:bs=-0.05');
  } else if (job.colorGrade === 'deep-velvet') {
    vfParts.push('eq=contrast=1.08:brightness=-0.02,colorbalance=bs=0.05');
  }
  if (job.filmGrain) {
    vfParts.push('noise=alls=4:allf=t+u');
  }

  job.state = 'encoding';
  job.progress = 85;
  emitJobUpdate(job);

  if (job.format === 'gif') {
    const gifFps = Math.min(20, job.fps);
    const gifWidth = Math.min(720, job.width);
    const filterChain = `${vfParts.join(',')}${vfParts.length > 0 ? ',' : ''}fps=${gifFps},scale=${gifWidth}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer`;
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        String(job.fps),
        '-i',
        inputPattern,
        '-lavfi',
        filterChain,
        '-loop',
        '0',
        outputFile,
      ],
      { timeout: 180_000 },
    );
    const stat = fs.statSync(outputFile);
    job.outputFile = outputFile;
    job.fileSizeBytes = stat.size;
    job.codec = `GIF Animated (${gifWidth}px · ${gifFps}fps · 128-color palette)`;
    job.progress = 100;
    job.state = 'completed';
    emitJobUpdate(job);
    return;
  }

  const isProRes = job.format === 'mov' || job.codecProfile === 'prores_422_hq';
  vfParts.push(isProRes ? 'format=yuv422p10le' : 'format=yuv420p');

  const baseDurationSec = Math.max(1, job.totalFrames / job.fps);
  const activeVoicePath =
    job.voiceFile && fs.existsSync(job.voiceFile)
      ? job.voiceFile
      : job.audioFile && fs.existsSync(job.audioFile)
        ? job.audioFile
        : null;

  let voiceDurationSec: number | null = null;
  if (activeVoicePath) {
    voiceDurationSec = await probeAudioDurationSec(activeVoicePath);
  }

  // Smart Trimming: optionally trim video frames to match voiceover length + 1s fade buffer
  let targetFrameCount = job.totalFrames;
  if (job.smartTrimToVoice && voiceDurationSec && voiceDurationSec > 1.2) {
    const trimmedSec = Math.min(baseDurationSec, Math.max(2, voiceDurationSec + 1.0));
    targetFrameCount = Math.max(
      1,
      Math.min(job.totalFrames, Math.ceil(trimmedSec * job.fps)),
    );
  }
  const effectiveDurationSec = Math.max(1, targetFrameCount / job.fps);

  const args: string[] = [
    '-y',
    '-framerate',
    String(job.fps),
    '-i',
    inputPattern,
  ];

  // Build 3-Layer Synchronized Audio Filter Complex
  let nextInputIdx = 1;
  const filterSteps: string[] = [];
  const masterLayerRefs: string[] = [];

  const hasBgm = job.musicMood !== 'none';
  let hasVoice = false;

  if (activeVoicePath) {
    hasVoice = true;
    const voiceIdx = nextInputIdx;
    nextInputIdx += 1;
    args.push('-i', activeVoicePath);

    let tempo = Math.max(0.8, Math.min(1.5, job.voiceSpeed || 1.0));
    if (job.autoPaceVoice && voiceDurationSec) {
      const outroMargin = effectiveDurationSec >= 5 ? 2.0 : 0.8;
      const speechBudget = Math.max(1.5, effectiveDurationSec - outroMargin);
      if (voiceDurationSec / tempo > speechBudget) {
        tempo = Math.min(1.65, voiceDurationSec / speechBudget);
      }
    }

    const atempoFilter = Math.abs(tempo - 1.0) > 0.01 ? `,${buildAtempoChain(tempo)}` : '';
    filterSteps.push(
      `[${voiceIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${atempoFilter},apad=whole_dur=${effectiveDurationSec.toFixed(2)},atrim=0:${effectiveDurationSec.toFixed(2)}[a_voice_raw]`,
    );

    if (hasBgm) {
      filterSteps.push('[a_voice_raw]asplit=2[a_voice][a_voice_sc]');
    } else {
      filterSteps.push('[a_voice_raw]acopy[a_voice]');
    }
    masterLayerRefs.push('[a_voice]');
  }

  if (hasBgm) {
    const bgmPath = resolveJobPath(job.id, 'bgm_layer.wav');
    if (bgmPath) {
      writeProceduralBgmWav(
        job.musicMood as Exclude<BgmMood, 'none'>,
        effectiveDurationSec,
        bgmPath,
      );
      const bgmIdx = nextInputIdx;
      nextInputIdx += 1;
      args.push('-i', bgmPath);

      if (hasVoice) {
        // Auto-duck BGM by ~60% whenever voiceover speaks, then smoothly recover
        filterSteps.push(
          `[${bgmIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=0.58[bgm_pre]`,
        );
        filterSteps.push(
          '[bgm_pre][a_voice_sc]sidechaincompress=threshold=0.025:ratio=4.5:attack=25:release=380:makeup=1[a_bgm]',
        );
      } else {
        filterSteps.push(
          `[${bgmIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=0.68[a_bgm]`,
        );
      }
      masterLayerRefs.push('[a_bgm]');
    }
  }

  if (job.sfxEnabled) {
    const maxCueMs = Math.max(300, Math.round(effectiveDurationSec * 1000 - 450));
    const cleanedCues = (
      job.cueTimesMs.length > 0 ? job.cueTimesMs : [150, 750, 1500, 2300]
    )
      .map((ms) => Math.max(0, Math.min(maxCueMs, Math.round(ms))))
      .filter((ms, idx, arr) => arr.indexOf(ms) === idx)
      .slice(0, 4);

    if (cleanedCues.length > 0) {
      const whooshPath = resolveJobPath(job.id, 'sfx_whoosh.wav');
      const dingPath = resolveJobPath(job.id, 'sfx_ding.wav');
      if (whooshPath && dingPath) {
        writeProceduralWhooshWav(whooshPath);
        writeProceduralDingWav(dingPath);

        const sfxRefs: string[] = [];
        cleanedCues.forEach((delayMs, idx) => {
          const sfxIdx = nextInputIdx;
          nextInputIdx += 1;
          args.push('-i', idx === 0 ? whooshPath : dingPath);
          const tag = `[sfx_${idx}]`;
          // Subtle -15dB (0.178 linear gain) at key GSAP animation points
          filterSteps.push(
            `[${sfxIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${delayMs}|${delayMs},volume=0.178${tag}`,
          );
          sfxRefs.push(tag);
        });

        if (sfxRefs.length === 1) {
          filterSteps.push(
            `${sfxRefs[0]}apad=whole_dur=${effectiveDurationSec.toFixed(2)},atrim=0:${effectiveDurationSec.toFixed(2)}[a_sfx]`,
          );
        } else {
          filterSteps.push(
            `${sfxRefs.join('')}amix=inputs=${sfxRefs.length}:duration=longest:normalize=0,apad=whole_dur=${effectiveDurationSec.toFixed(2)},atrim=0:${effectiveDurationSec.toFixed(2)}[a_sfx]`,
          );
        }
        masterLayerRefs.push('[a_sfx]');
      }
    }
  }

  const hasAudioPipeline = masterLayerRefs.length > 0;
  if (hasAudioPipeline) {
    const fadeOutStart = Math.max(0.5, effectiveDurationSec - 1.0).toFixed(2);
    if (masterLayerRefs.length === 1) {
      filterSteps.push(
        `${masterLayerRefs[0]}afade=t=in:st=0:d=0.5,afade=t=out:st=${fadeOutStart}:d=1.0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a_out]`,
      );
    } else {
      filterSteps.push(
        `${masterLayerRefs.join('')}amix=inputs=${masterLayerRefs.length}:duration=longest:dropout_transition=2:normalize=0,afade=t=in:st=0:d=0.5,afade=t=out:st=${fadeOutStart}:d=1.0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a_out]`,
      );
    }
    filterSteps.unshift(`[0:v]${vfParts.join(',')}[v_out]`);
    args.push('-filter_complex', filterSteps.join(';'), '-map', '[v_out]', '-map', '[a_out]');
  } else {
    args.push('-vf', vfParts.join(','));
  }

  if (isProRes) {
    args.push(
      '-frames:v',
      String(targetFrameCount),
      '-c:v',
      'prores_ks',
      '-profile:v',
      '3',
      '-pix_fmt',
      'yuv422p10le',
      '-vendor',
      'apl0',
      '-r',
      String(job.fps),
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-movflags',
      '+faststart',
    );

    if (hasAudioPipeline) {
      args.push('-c:a', 'pcm_s24le', '-ar', '48000', '-ac', '2', '-shortest');
    }

    args.push(outputFile);

    await execFileAsync('ffmpeg', args, { timeout: 480_000 });
    const stat = fs.statSync(outputFile);
    job.outputFile = outputFile;
    job.fileSizeBytes = stat.size;
    const audioLabel = hasAudioPipeline ? ' · PCM 24-bit 48kHz (-14 LUFS)' : '';
    job.codec = `Apple ProRes 422 HQ (prores_ks · ${job.width}×${job.height} · 10-bit 4:2:2 · ${job.fps}fps${audioLabel})`;
    job.progress = 100;
    job.state = 'completed';
    emitJobUpdate(job);
    return;
  }

  args.push(
    '-frames:v',
    String(targetFrameCount),
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    String(job.crf),
    '-maxrate',
    `${job.bitrateMbps}M`,
    '-bufsize',
    `${job.bitrateMbps * 2}M`,
    '-r',
    String(job.fps),
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-movflags',
    '+faststart',
  );

  if (hasAudioPipeline) {
    args.push('-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-shortest');
  }

  args.push(outputFile);

  await execFileAsync('ffmpeg', args, { timeout: 360_000 });
  const stat = fs.statSync(outputFile);
  job.outputFile = outputFile;
  job.fileSizeBytes = stat.size;
  const audioLabel = hasAudioPipeline ? ' · AAC 48kHz Stereo (-14 LUFS)' : '';
  job.codec = `H.264 (libx264 · ${job.width}×${job.height} · CRF ${job.crf} · ${job.fps}fps${audioLabel})`;
  job.progress = 100;
  job.state = 'completed';
  emitJobUpdate(job);
}

async function runQueueWorker() {
  if (activeEncodeWorker) return;
  activeEncodeWorker = true;
  try {
    while (encodeQueue.length > 0) {
      const nextId = encodeQueue.shift();
      if (!nextId) continue;
      const job = jobs.get(nextId);
      if (!job) continue;
      try {
        await processEncodeJob(job);
      } catch (err) {
        job.state = 'failed';
        job.error =
          err instanceof Error
            ? `FFmpeg encoding failed: ${err.message}`
            : 'FFmpeg encoding failed';
        emitJobUpdate(job);
      }
    }
  } finally {
    activeEncodeWorker = false;
  }
}

// Cleanup expired jobs (> 20 minutes old)
setInterval(() => {
  const now = Date.now();
  for (const [id, job] of jobs.entries()) {
    if (now - job.createdAt > 20 * 60 * 1000) {
      jobs.delete(id);
      fs.rm(job.dir, { recursive: true, force: true }, () => {});
    }
  }
}, 5 * 60 * 1000).unref();

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));
  app.use('/api/ai', createGeminiHubRouter(geminiClients));

  app.get('/api/render/capabilities', async (_req, res) => {
    const ffmpegAvailable = await checkFFmpegAvailable();
    const proresAvailable = ffmpegAvailable ? await checkProResAvailable() : false;
    res.json({
      ffmpegAvailable,
      proresAvailable,
      encoders: ffmpegAvailable
        ? proresAvailable
          ? ['libx264', 'prores_ks', 'aac', 'pcm_s24le', 'gif']
          : ['libx264', 'aac', 'gif']
        : [],
      maxResolution: '2160x3840',
      maxFps: 60,
      aiDirectorAvailable: Boolean(geminiAi),
      elevenLabsAvailable: Boolean(process.env.ELEVENLABS_API_KEY),
      queueDepth: encodeQueue.length,
    });
  });

  app.post('/api/ai/enhance-prompt', async (req, res) => {
    if (!geminiAi) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable Magic Enhance.',
      });
      return;
    }

    const body = req.body ?? {};
    const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!rawPrompt || rawPrompt.length > 1000) {
      res.status(400).json({
        error: 'Prompt must be between 1 and 1000 characters.',
      });
      return;
    }

    try {
      const response = await geminiAi.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Enhance this Islamic-Tech Instagram Reel concept into punchy, high-retention reel copy and visual direction:\n"${rawPrompt}"`,
        config: {
          systemInstruction: `You are a Senior Creative Director for an Islamic-Tech Reel studio.
Refine the user's rough idea into concise, inspiring copy:
- enhancedPrompt: Vivid 1-2 sentence production prompt (<= 220 chars)
- headline: High-impact 3-6 word hook
- subtitle: Supporting 6-12 word insight
- arabicText: Authentic Arabic phrase or ayah snippet with tashkeel diacritics
- codeSnippet: Short 3-4 line meaningful TypeScript/Python snippet if tech-themed
- recommendedTemplateId: One of "digital-scholar", "ayah-algorithm", "halal-tech-stack", "masjid-future", "prompt-to-reel"`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              enhancedPrompt: { type: Type.STRING },
              headline: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              arabicText: { type: Type.STRING },
              codeSnippet: { type: Type.STRING },
              recommendedTemplateId: { type: Type.STRING },
            },
          },
        },
      });

      const enhanced = JSON.parse((response.text ?? '{}').trim());
      res.json({ ok: true, enhanced });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? `Magic Enhance failed: ${err.message}`
            : 'Magic Enhance failed.',
      });
    }
  });

  app.post('/api/tts/synthesize', async (req, res) => {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'ELEVENLABS_API_KEY is not configured in server secrets. Add it in Settings > Secrets to generate AI voiceovers.',
      });
      return;
    }

    const body = req.body ?? {};
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const voiceKey = typeof body.voiceKey === 'string' ? body.voiceKey.toLowerCase() : 'adam';
    const voiceId = ELEVENLABS_VOICE_ALLOWLIST[voiceKey];
    const voiceSpeed = Math.max(0.8, Math.min(1.2, Number(body.voiceSpeed) || 1.0));
    const rawPitch = Number(body.voicePitch);
    const voicePitch = Number.isFinite(rawPitch)
      ? Math.max(0.5, Math.min(2.0, Number(rawPitch.toFixed(2))))
      : 1.0;
    const language =
      body.language === 'ar' || body.language === 'bilingual' ? body.language : 'en';

    // Map 0.5..2.0 pitch/depth multiplier dynamically onto ElevenLabs voice_settings
    const pitchDivergence = Math.min(1, Math.abs(voicePitch - 1.0) / 0.8);
    const baseStability = language === 'ar' ? 0.68 : 0.62;
    const voiceSettings = {
      stability: Number(
        Math.max(0.28, Math.min(0.82, baseStability - pitchDivergence * 0.28)).toFixed(2),
      ),
      similarity_boost: 0.78,
      style: Number(
        Math.min(0.85, Math.max(0.05, 0.15 + pitchDivergence * 0.7)).toFixed(2),
      ),
      use_speaker_boost: true,
      speed: voiceSpeed,
    };

    if (!voiceId) {
      res.status(400).json({ error: 'Invalid voice selection.' });
      return;
    }
    if (!text || text.length > 800) {
      res.status(400).json({ error: 'Voiceover text must be 1 to 800 characters.' });
      return;
    }

    try {
      const ttsResp = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        {
          method: 'POST',
          headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify({
            text,
            model_id: 'eleven_multilingual_v2',
            voice_settings: voiceSettings,
          }),
          signal: AbortSignal.timeout(25_000),
        },
      );

      if (!ttsResp.ok) {
        const errText = await ttsResp.text().catch(() => '');
        res.status(ttsResp.status).json({
          error: `ElevenLabs TTS failed (${ttsResp.status})${errText ? `: ${errText.slice(0, 140)}` : ''}`,
        });
        return;
      }

      let audioBuf: Buffer = Buffer.from(await ttsResp.arrayBuffer());

      // Apply tempo-preserving acoustic pitch shift when voicePitch !== 1.0
      if (Math.abs(voicePitch - 1.0) >= 0.01) {
        const token = crypto.randomUUID();
        const rawMp3 = path.join(RENDER_BASE_DIR, `tts-raw-${token}.mp3`);
        const pitchedMp3 = path.join(RENDER_BASE_DIR, `tts-pitched-${token}.mp3`);
        try {
          fs.writeFileSync(rawMp3, audioBuf);
          const atempo = buildAtempoChain(1 / voicePitch);
          const pitchedFilter = `asetrate=44100*${voicePitch.toFixed(3)},aresample=44100,${atempo}`;
          await execFileAsync(
            'ffmpeg',
            [
              '-y',
              '-i',
              rawMp3,
              '-af',
              pitchedFilter,
              '-codec:a',
              'libmp3lame',
              '-b:a',
              '128k',
              pitchedMp3,
            ],
            { timeout: 15_000 },
          );
          if (fs.existsSync(pitchedMp3)) {
            audioBuf = fs.readFileSync(pitchedMp3);
          }
        } catch {
          // Fall back gracefully to unshifted ElevenLabs audio if FFmpeg filter fails
        } finally {
          fs.rmSync(rawMp3, { force: true });
          fs.rmSync(pitchedMp3, { force: true });
        }
      }

      res.json({
        ok: true,
        mimeType: 'audio/mpeg',
        voiceKey,
        voiceSpeed,
        voicePitch,
        voiceSettings,
        language,
        base64Audio: `data:audio/mpeg;base64,${audioBuf.toString('base64')}`,
      });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? `Voiceover synthesis failed: ${err.message}`
            : 'Voiceover synthesis failed.',
      });
    }
  });

  app.get('/api/audio/bgm-preview', (req, res) => {
    const rawMood = String(req.query.mood ?? 'soft');
    const allowedMoods = new Set<string>(['nature', 'soft', 'tech-minimal', 'energetic']);
    if (!allowedMoods.has(rawMood)) {
      res.status(400).json({ error: 'Invalid mood parameter.' });
      return;
    }
    const durationSec = Math.max(3, Math.min(12, Number(req.query.duration) || 6));
    const tmpWav = path.join(
      RENDER_BASE_DIR,
      `bgm-preview-${rawMood}-${durationSec}s.wav`,
    );
    try {
      writeProceduralBgmWav(
        rawMood as Exclude<BgmMood, 'none'>,
        durationSec,
        tmpWav,
      );
      res.sendFile(tmpWav, { headers: { 'Content-Type': 'audio/wav' } });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed generating BGM preview.',
      });
    }
  });

  app.post('/api/islamic/verify-citation', async (req, res) => {
    const body = req.body ?? {};
    const sourceType =
      body.sourceType === 'hadith' || body.sourceType === 'scholar'
        ? body.sourceType
        : 'quran';
    const rawReference =
      typeof body.reference === 'string' ? body.reference.trim() : '';
    const rawArabic =
      typeof body.arabicText === 'string' ? body.arabicText.trim() : '';

    if (!rawReference && !rawArabic) {
      res.status(400).json({
        error: 'Provide a Surah:Ayah (e.g. 20:114) or Hadith/scholar reference.',
      });
      return;
    }

    if (rawReference.length > 200 || rawArabic.length > 500) {
      res.status(400).json({ error: 'Citation query exceeds allowed length.' });
      return;
    }

    const fetchAlQuranAyah = async (surah: number, ayah: number) => {
      const resp = await fetch(
        `https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/editions/quran-uthmani,en.sahih`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!resp.ok) return null;
      const json = (await resp.json()) as {
        code?: number;
        data?: Array<{
          text?: string;
          numberInSurah?: number;
          surah?: { englishName?: string; name?: string; number?: number };
        }>;
      };
      if (!Array.isArray(json.data) || json.data.length < 2) return null;
      const uthmani = json.data[0];
      const en = json.data[1];
      if (!uthmani?.text) return null;
      const surahNum = uthmani.surah?.number ?? surah;
      const ayahNum = uthmani.numberInSurah ?? ayah;
      const surahName = uthmani.surah?.englishName || `Surah ${surahNum}`;
      return {
        ok: true,
        status: 'verified' as const,
        sourceType: 'quran' as const,
        reference: `${surahName} (${surahNum}:${ayahNum})`,
        arabicVerifiedText: uthmani.text,
        translationSnippet: (en?.text || '').slice(0, 280),
        gradingLabel: 'Quran · Mutawatir (AlQuran Cloud Uthmani)',
        sourceUrl: `https://quran.com/${surahNum}/${ayahNum}`,
        checkedAt: new Date().toISOString(),
      };
    };

    try {
      if (sourceType === 'quran') {
        const refMatch = rawReference.match(/\b(\d{1,3})\s*[:\/]\s*(\d{1,3})\b/);
        if (refMatch) {
          const surah = Number(refMatch[1]);
          const ayah = Number(refMatch[2]);
          if (surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286) {
            const quranResult = await fetchAlQuranAyah(surah, ayah);
            if (quranResult) {
              res.json(quranResult);
              return;
            }
          }
          res.status(404).json({
            error: `Could not verify Quran reference ${surah}:${ayah}. Confirm the Surah (1-114) and Ayah number.`,
          });
          return;
        }
      }

      if (!geminiAi) {
        res.status(sourceType === 'quran' ? 400 : 503).json({
          error:
            sourceType === 'quran'
              ? 'Enter Quran references as Surah:Ayah (for example 20:114 or 94:5) for direct Uthmani verification.'
              : 'GEMINI_API_KEY is not configured for Search-grounded Hadith verification. Use Surah:Ayah (e.g. 20:114) for direct Quran verification.',
        });
        return;
      }

      const groundingPrompt = `Verify this Islamic ${sourceType} citation honestly using Google Search. Never guess or fabricate a grading.
Reference: "${rawReference || 'Unspecified'}"
Arabic text (if provided): "${rawArabic || 'None'}"

Respond using these exact single-line labels:
STATUS: VERIFIED | WARNING | UNVERIFIED
SURAH_AYAH: <number:number if Quran else NONE>
NORMALIZED_REF: <canonical book + number or Surah Name (x:y)>
GRADING: <e.g. Quran Mutawatir | Sahih (al-Bukhari) | Hasan | Da'if - Caution | Unconfirmed>
ARABIC: <exact Arabic text with tashkeel if confirmed, else NONE>
TRANSLATION: <concise accurate English translation, max 240 chars>`;

      const response = await geminiAi.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: groundingPrompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const txt = response.text ?? '';
      const readField = (key: string) => {
        const m = txt.match(new RegExp(`^${key}:\\s*(.+)$`, 'mi'));
        return m ? m[1].trim() : '';
      };

      const surahAyahStr = readField('SURAH_AYAH');
      const resolvedPair = surahAyahStr.match(/\b(\d{1,3})\s*[:\/]\s*(\d{1,3})\b/);
      if (sourceType === 'quran' && resolvedPair) {
        const quranResult = await fetchAlQuranAyah(
          Number(resolvedPair[1]),
          Number(resolvedPair[2]),
        );
        if (quranResult) {
          res.json(quranResult);
          return;
        }
      }

      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const firstUrl =
        chunks.find((c) => c.web?.uri)?.web?.uri ||
        (sourceType === 'hadith'
          ? `https://sunnah.com/search?q=${encodeURIComponent(rawReference)}`
          : 'https://quran.com');

      const rawStatus = readField('STATUS').toUpperCase();
      const gradingLabel =
        readField('GRADING') || 'Search-grounded verification completed';
      const normalizedRef = readField('NORMALIZED_REF') || rawReference;
      const arabicCandidate = readField('ARABIC');
      const translationCandidate = readField('TRANSLATION');

      const isWeakOrWarning =
        rawStatus === 'WARNING' ||
        rawStatus === 'UNVERIFIED' ||
        /da'?if|weak|mawdu|fabricated|unconfirmed/i.test(gradingLabel);

      res.json({
        ok: true,
        status:
          rawStatus === 'VERIFIED' && !isWeakOrWarning ? 'verified' : 'warning',
        sourceType,
        reference: normalizedRef,
        arabicVerifiedText:
          arabicCandidate && arabicCandidate.toUpperCase() !== 'NONE'
            ? arabicCandidate
            : rawArabic,
        translationSnippet:
          translationCandidate && translationCandidate.toUpperCase() !== 'NONE'
            ? translationCandidate.slice(0, 280)
            : '',
        gradingLabel,
        sourceUrl: firstUrl,
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? `Source verification failed: ${err.message}`
            : 'Source verification failed.',
      });
    }
  });

  app.post('/api/islamic/narrator-dossier', async (req, res) => {
    const body = req.body ?? {};
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const reference =
      typeof body.reference === 'string' ? body.reference.trim() : '';
    const arabicText =
      typeof body.arabicText === 'string' ? body.arabicText.trim() : '';
    const mode =
      body.mode === 'cross-references' ? 'cross-references' : 'narrator';

    if (!query && !reference && !arabicText) {
      res.status(400).json({
        error: 'Provide a narrator name, hadith reference, or Arabic excerpt.',
      });
      return;
    }

    if (query.length > 200 || reference.length > 200 || arabicText.length > 600) {
      res.status(400).json({ error: 'Lookup query exceeds allowed length.' });
      return;
    }

    if (!geminiAi) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured for live Search-grounded lookup. Curated classical entries remain available offline.',
      });
      return;
    }

    const safeHttpUrl = (candidate: unknown): string => {
      if (typeof candidate !== 'string') return '';
      try {
        const parsed = new URL(candidate.trim());
        return parsed.protocol === 'https:' || parsed.protocol === 'http:'
          ? parsed.toString()
          : '';
      } catch {
        return '';
      }
    };

    const dossierSchema = {
      type: 'object',
      properties: {
        found: { type: 'boolean' },
        narrator: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            arabicName: { type: 'string' },
            kunya: { type: 'string' },
            tabaqah: { type: 'string' },
            lifespanAH: { type: 'string' },
            lifespanCE: { type: 'string' },
            region: { type: 'string' },
            summary: { type: 'string' },
            reliabilityTier: {
              type: 'string',
              enum: [
                'mutawatir',
                'sahabi',
                'thiqah-thabt',
                'thiqah',
                'saduq',
                'review',
              ],
            },
            reliabilityLabel: { type: 'string' },
            collections: { type: 'array', items: { type: 'string' } },
            verdicts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  scholar: { type: 'string' },
                  era: { type: 'string' },
                  verdict: { type: 'string' },
                  note: { type: 'string' },
                },
                required: ['scholar', 'verdict'],
              },
            },
            teachers: { type: 'array', items: { type: 'string' } },
            students: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'name',
            'arabicName',
            'tabaqah',
            'summary',
            'reliabilityTier',
            'reliabilityLabel',
          ],
        },
        parallelMatn: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              collection: { type: 'string' },
              reference: { type: 'string' },
              bookLabel: { type: 'string' },
              arabicText: { type: 'string' },
              translation: { type: 'string' },
              grading: { type: 'string' },
              reliability: {
                type: 'string',
                enum: ['mutawatir', 'sahih', 'hasan', 'review'],
              },
              deltaNote: { type: 'string' },
              isnadSummary: { type: 'string' },
              sourceUrl: { type: 'string' },
              sourceType: {
                type: 'string',
                enum: ['quran', 'hadith', 'scholar'],
              },
            },
            required: [
              'collection',
              'reference',
              'translation',
              'grading',
              'reliability',
              'deltaNote',
              'sourceType',
            ],
          },
        },
      },
      required: ['found', 'parallelMatn'],
    };

    const prompt = `You are a careful, honest Islamic scholarship research assistant using Google Search grounding.
Look up classical biographical ('ilm al-rijal / jarh wa ta'dil) details and canonical parallel matn cross-references.
Never fabricate hadith numbers, Arabic texts, or classical scholar verdicts. If a detail is uncertain or disputed, mark reliability as "review" and state that clearly.

Lookup mode: ${mode}
Narrator / topic query: "${query || 'Unspecified'}"
Reference (optional): "${reference || 'None'}"
Arabic snippet (optional): "${arabicText || 'None'}"

Return concise, accurate JSON matching the schema:
- Set "found": true only if you confirmed real historical/canonical information via search.
- Provide up to 4 scholar verdicts, up to 5 teachers, up to 5 students, and up to 4 canonical parallel matn cross-references (prefer Sahih al-Bukhari, Sahih Muslim, Jami' at-Tirmidhi, Sunan Abi Dawud, an-Nasa'i, Ibn Majah, or Quran).
- Only include verified sunnah.com or quran.com or scholarly URLs in sourceUrl (leave empty if unconfirmed).`;

    try {
      const interaction = await geminiAi.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: dossierSchema,
        },
      });

      const groundedSources: Array<{ label: string; url: string }> = [];
      const seenUrls = new Set<string>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url) {
                  const cleanUrl = safeHttpUrl(ann.url);
                  if (cleanUrl && !seenUrls.has(cleanUrl)) {
                    seenUrls.add(cleanUrl);
                    groundedSources.push({
                      label:
                        typeof ann.title === 'string' && ann.title.trim()
                          ? ann.title.trim().slice(0, 64)
                          : new URL(cleanUrl).hostname,
                      url: cleanUrl,
                    });
                  }
                }
              }
            }
          }
        }
      }

      const rawText = (interaction.output_text ?? '').trim();
      const jsonText = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      let parsed: {
        found?: boolean;
        narrator?: {
          name?: string;
          arabicName?: string;
          kunya?: string;
          tabaqah?: string;
          lifespanAH?: string;
          lifespanCE?: string;
          region?: string;
          summary?: string;
          reliabilityTier?: string;
          reliabilityLabel?: string;
          collections?: string[];
          verdicts?: Array<{
            scholar?: string;
            era?: string;
            verdict?: string;
            note?: string;
          }>;
          teachers?: string[];
          students?: string[];
        };
        parallelMatn?: Array<{
          collection?: string;
          reference?: string;
          bookLabel?: string;
          arabicText?: string;
          translation?: string;
          grading?: string;
          reliability?: string;
          deltaNote?: string;
          isnadSummary?: string;
          sourceUrl?: string;
          sourceType?: string;
        }>;
      } = {};

      if (jsonText) {
        parsed = JSON.parse(jsonText) as typeof parsed;
      }

      const validTiers = new Set([
        'mutawatir',
        'sahabi',
        'thiqah-thabt',
        'thiqah',
        'saduq',
        'review',
      ]);
      const validRel = new Set(['mutawatir', 'sahih', 'hasan', 'review']);
      const checkedAt = new Date().toISOString();

      const narrator =
        parsed.narrator && typeof parsed.narrator.name === 'string' && parsed.narrator.name.trim()
          ? {
              id: `ai-${parsed.narrator.name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')}`,
              name: parsed.narrator.name.trim(),
              arabicName: (parsed.narrator.arabicName || '').trim(),
              aliases: [query.toLowerCase()].filter(Boolean),
              kunya: (parsed.narrator.kunya || '').trim() || undefined,
              tabaqah: (parsed.narrator.tabaqah || 'Classical Authority').trim(),
              lifespanAH: (parsed.narrator.lifespanAH || 'Check primary source').trim(),
              lifespanCE: (parsed.narrator.lifespanCE || 'Check primary source').trim(),
              region: (parsed.narrator.region || 'Historical Islamic World').trim(),
              summary: (parsed.narrator.summary || '').trim(),
              reliabilityTier: validTiers.has(parsed.narrator.reliabilityTier || '')
                ? parsed.narrator.reliabilityTier
                : 'review',
              reliabilityLabel: (
                parsed.narrator.reliabilityLabel || 'Verify with classical rijal works'
              ).trim(),
              collections: Array.isArray(parsed.narrator.collections)
                ? parsed.narrator.collections.filter(Boolean).slice(0, 6)
                : [],
              verdicts: Array.isArray(parsed.narrator.verdicts)
                ? parsed.narrator.verdicts
                    .filter((v) => v?.scholar && v?.verdict)
                    .slice(0, 5)
                    .map((v) => ({
                      scholar: String(v.scholar).trim(),
                      era: v.era ? String(v.era).trim() : undefined,
                      verdict: String(v.verdict).trim(),
                      note: v.note ? String(v.note).trim() : undefined,
                    }))
                : [],
              teachers: Array.isArray(parsed.narrator.teachers)
                ? parsed.narrator.teachers
                    .filter(Boolean)
                    .slice(0, 6)
                    .map((t) => ({ label: String(t).trim() }))
                : [],
              students: Array.isArray(parsed.narrator.students)
                ? parsed.narrator.students
                    .filter(Boolean)
                    .slice(0, 6)
                    .map((s) => ({ label: String(s).trim() }))
                : [],
              crossReferenceIds: [],
              externalUrls: groundedSources.slice(0, 5),
              provenance: 'ai-grounded' as const,
              checkedAt,
              disclaimer:
                'AI-assisted summary grounded in web search. Confirm sensitive gradings against primary rijal manuals or qualified scholars.',
            }
          : null;

      const parallelMatn = Array.isArray(parsed.parallelMatn)
        ? parsed.parallelMatn
            .filter((m) => m?.collection && m?.reference && m?.translation)
            .slice(0, 5)
            .map((m, idx) => {
              const fallbackUrl =
                m.sourceType === 'quran'
                  ? 'https://quran.com'
                  : `https://sunnah.com/search?q=${encodeURIComponent(String(m.reference))}`;
              return {
                id: `ai-matn-${Date.now()}-${idx}`,
                collection: String(m.collection).trim(),
                reference: String(m.reference).trim(),
                bookLabel: m.bookLabel ? String(m.bookLabel).trim() : undefined,
                arabicText: (m.arabicText || '').trim(),
                translation: String(m.translation).trim(),
                grading: (m.grading || 'Confirm grading externally').trim(),
                reliability: validRel.has(m.reliability || '')
                  ? m.reliability
                  : 'review',
                deltaNote: (
                  m.deltaNote ||
                  'Retrieved as a thematic or wording parallel for comparative review.'
                ).trim(),
                isnadSummary: (m.isnadSummary || 'See primary collection for full chain.').trim(),
                sourceUrl: safeHttpUrl(m.sourceUrl) || groundedSources[idx]?.url || fallbackUrl,
                sourceType:
                  m.sourceType === 'quran' || m.sourceType === 'scholar'
                    ? m.sourceType
                    : 'hadith',
                narratorIds: [],
                provenance: 'ai-grounded' as const,
              };
            })
        : [];

      res.json({
        ok: true,
        found: Boolean(parsed.found && (narrator || parallelMatn.length > 0)),
        narrator,
        parallelMatn,
        sources: groundedSources.slice(0, 6),
        checkedAt,
      });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? `Narrator lookup failed: ${err.message}`
            : 'Narrator lookup failed.',
      });
    }
  });

  app.post('/api/ai/video-spec', async (req, res) => {
    if (!geminiAi) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to use the AI Reel Director.',
      });
      return;
    }

    const body = req.body ?? {};
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > 1000) {
      res.status(400).json({
        error: 'Prompt must be between 1 and 1000 characters.',
      });
      return;
    }

    const seed = Math.max(
      1,
      Math.min(999999, Math.round(Number(body.characterSeed) || 12345)),
    );

    try {
      const response = await geminiAi.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a structured 9:16 Islamic-Tech Instagram Reel animation spec for this prompt:\n"${prompt}"`,
        config: {
          seed,
          systemInstruction: `You are an expert Motion Graphics Director for Silsilah Studio (9:16 vertical Instagram Reels).
Choose the single best templateId from: "digital-scholar", "ayah-algorithm", "halal-tech-stack", "masjid-future", or "prompt-to-reel".
Provide concise, crisp copy (headline <= 6 words, subtitle <= 12 words), authentic Arabic text with proper diacritics (tashkeel), a consistent character profile tied to seed ${seed}, and an ordered GSAP animationSequence.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              templateId: { type: Type.STRING },
              headline: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              arabicText: { type: Type.STRING },
              codeSnippet: { type: Type.STRING },
              ctaLabel: { type: Type.STRING },
              characterDescription: { type: Type.STRING },
              characterSeed: { type: Type.INTEGER },
              backgroundElements: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              colorPalette: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              animationSequence: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    target: { type: Type.STRING },
                    content: { type: Type.STRING },
                    duration: { type: Type.NUMBER },
                  },
                },
              },
              duration: { type: Type.INTEGER },
            },
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const spec = JSON.parse(rawText);
      res.json({ ok: true, spec });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? `AI Reel Director failed: ${err.message}`
            : 'AI Reel Director failed.',
      });
    }
  });

  app.post('/api/render/start', async (req, res) => {
    const ffmpegAvailable = await checkFFmpegAvailable();
    if (!ffmpegAvailable) {
      res.status(503).json({
        error: 'FFmpeg binary not available on server; use browser fallback.',
      });
      return;
    }

    const body = req.body ?? {};
    const format: 'mp4' | 'mov' | 'gif' =
      body.format === 'mov' ? 'mov' : body.format === 'gif' ? 'gif' : 'mp4';
    const codecProfile: 'h264' | 'prores_422_hq' =
      format === 'mov' || body.codecProfile === 'prores_422_hq'
        ? 'prores_422_hq'
        : 'h264';

    if (format === 'mov' || codecProfile === 'prores_422_hq') {
      const proresAvailable = await checkProResAvailable();
      if (!proresAvailable) {
        res.status(503).json({
          error: 'Apple ProRes (prores_ks) encoder is unavailable on server FFmpeg.',
        });
        return;
      }
    }

    let width = 1080;
    let height = 1920;
    if (format === 'mov' || codecProfile === 'prores_422_hq') {
      width = 2160;
      height = 3840;
    } else if (body.width === 720) {
      width = 720;
      height = 1280;
    } else if (body.width === 2160 || body.resolution === '4k') {
      width = 2160;
      height = 3840;
    }

    const fps: 30 | 60 =
      format === 'mov' || codecProfile === 'prores_422_hq'
        ? 60
        : body.fps === 30
          ? 30
          : 60;
    const crf = Math.max(14, Math.min(28, Number(body.crf) || 18));
    const defaultBitrate =
      codecProfile === 'prores_422_hq' ? 220 : width === 2160 ? 22 : 10;
    const bitrateMbps = Math.max(
      4,
      Math.min(250, Number(body.bitrateMbps) || defaultBitrate),
    );
    const totalFrames = Math.max(1, Math.min(3600, Math.round(Number(body.totalFrames) || 60)));
    const filmGrain = Boolean(body.filmGrain);
    const sharpen = body.sharpen !== false;
    const allowedGrades = new Set([
      'none',
      'cinematic-warm',
      'crisp-studio',
      'golden-hour',
      'deep-velvet',
    ]);
    const colorGrade = allowedGrades.has(String(body.colorGrade))
      ? String(body.colorGrade)
      : 'none';

    const rawWebhook =
      typeof body.webhookUrl === 'string' && body.webhookUrl.trim().length > 0
        ? body.webhookUrl.trim()
        : null;
    const webhookUrl = rawWebhook ? isSafeWebhookUrl(rawWebhook) ?? undefined : undefined;

    const jobId = crypto.randomUUID();
    const jobDir = resolveJobPath(jobId);
    if (!jobDir) {
      res.status(500).json({ error: 'Failed to allocate render workspace.' });
      return;
    }

    fs.mkdirSync(jobDir, { recursive: true });
    const meta: RenderJobMeta = {
      id: jobId,
      dir: jobDir,
      width,
      height,
      fps,
      crf,
      bitrateMbps,
      format,
      codecProfile,
      totalFrames,
      receivedFrames: 0,
      progress: 2,
      state: 'collecting',
      filmGrain,
      sharpen,
      colorGrade,
      voiceSpeed: 1.0,
      autoPaceVoice: true,
      smartTrimToVoice: false,
      musicMood: 'none',
      sfxEnabled: false,
      cueTimesMs: [],
      webhookUrl,
      createdAt: Date.now(),
    };
    jobs.set(jobId, meta);
    emitJobUpdate(meta);

    res.json({
      jobId,
      width,
      height,
      fps,
      crf,
      bitrateMbps,
      format,
      codecProfile,
      totalFrames,
    });
  });

  app.post('/api/render/frames', (req, res) => {
    const { jobId, frames } = req.body ?? {};
    if (typeof jobId !== 'string' || !UUID_REGEX.test(jobId)) {
      res.status(400).json({ error: 'Invalid jobId' });
      return;
    }
    const job = jobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: 'Render job not found' });
      return;
    }
    if (!Array.isArray(frames) || frames.length === 0 || frames.length > 30) {
      res.status(400).json({ error: 'Frames must be a non-empty batch (max 30)' });
      return;
    }

    for (const item of frames) {
      const idx = Number(item?.frameIndex);
      const dataUrl = String(item?.dataUrl ?? '');
      if (!Number.isInteger(idx) || idx < 0 || idx >= job.totalFrames) {
        res.status(400).json({ error: 'Invalid frameIndex' });
        return;
      }
      const prefix = 'data:image/png;base64,';
      if (!dataUrl.startsWith(prefix)) {
        res.status(400).json({ error: 'Frame must be PNG data URL' });
        return;
      }
      const rawBuf = Buffer.from(dataUrl.slice(prefix.length), 'base64');
      if (
        rawBuf.length < 8 ||
        rawBuf[0] !== 0x89 ||
        rawBuf[1] !== 0x50 ||
        rawBuf[2] !== 0x4e ||
        rawBuf[3] !== 0x47
      ) {
        res.status(400).json({ error: 'Invalid PNG payload' });
        return;
      }
      const frameName = `frame_${String(idx + 1).padStart(6, '0')}.png`;
      const framePath = resolveJobPath(jobId, frameName);
      if (!framePath) {
        res.status(400).json({ error: 'Invalid frame path' });
        return;
      }
      fs.writeFileSync(framePath, rawBuf);
    }

    job.receivedFrames = Math.min(job.totalFrames, job.receivedFrames + frames.length);
    job.progress = Math.min(80, Math.round((job.receivedFrames / job.totalFrames) * 80));
    emitJobUpdate(job);
    res.json({ ok: true, count: frames.length, receivedFrames: job.receivedFrames, progress: job.progress });
  });

  app.post('/api/render/audio', (req, res) => {
    const { jobId, base64Audio, ext } = req.body ?? {};
    if (typeof jobId !== 'string' || !UUID_REGEX.test(jobId)) {
      res.status(400).json({ error: 'Invalid jobId' });
      return;
    }
    const job = jobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: 'Render job not found' });
      return;
    }
    const allowedExt = new Set(['mp3', 'wav', 'ogg', 'm4a', 'webm']);
    const safeExt = allowedExt.has(String(ext).toLowerCase())
      ? String(ext).toLowerCase()
      : 'mp3';
    if (typeof base64Audio !== 'string' || base64Audio.length > 28_000_000) {
      res.status(400).json({ error: 'Invalid or oversized audio payload' });
      return;
    }
    const cleanBase64 = base64Audio.includes(',')
      ? base64Audio.split(',')[1]
      : base64Audio;
    const buf = Buffer.from(cleanBase64, 'base64');
    const audioPath = resolveJobPath(jobId, `audio.${safeExt}`);
    if (!audioPath) {
      res.status(400).json({ error: 'Invalid audio path' });
      return;
    }
    fs.writeFileSync(audioPath, buf);
    job.audioFile = audioPath;
    res.json({ ok: true });
  });

  app.post('/api/render/audio-mix', (req, res) => {
    const body = req.body ?? {};
    const jobId = body.jobId;
    if (typeof jobId !== 'string' || !UUID_REGEX.test(jobId)) {
      res.status(400).json({ error: 'Invalid jobId' });
      return;
    }
    const job = jobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: 'Render job not found' });
      return;
    }

    const allowedMoods = new Set<BgmMood>([
      'none',
      'nature',
      'soft',
      'tech-minimal',
      'energetic',
    ]);
    const mood = allowedMoods.has(body.musicMood) ? (body.musicMood as BgmMood) : 'none';
    job.musicMood = mood;
    job.voiceSpeed = Math.max(0.8, Math.min(1.2, Number(body.voiceSpeed) || 1.0));
    job.autoPaceVoice = body.autoPaceVoice !== false;
    job.smartTrimToVoice = Boolean(body.smartTrimToVoice);
    job.sfxEnabled = Boolean(body.sfxEnabled);

    if (Array.isArray(body.cueTimesMs)) {
      job.cueTimesMs = body.cueTimesMs
        .map((n: unknown) => Number(n))
        .filter((n: number) => Number.isFinite(n) && n >= 0)
        .slice(0, 8);
    }

    if (typeof body.base64Voice === 'string' && body.base64Voice.length > 0) {
      if (body.base64Voice.length > 28_000_000) {
        res.status(400).json({ error: 'Oversized voiceover payload' });
        return;
      }
      const allowedExt = new Set(['mp3', 'wav', 'ogg', 'm4a', 'webm']);
      const safeExt = allowedExt.has(String(body.voiceExt || '').toLowerCase())
        ? String(body.voiceExt).toLowerCase()
        : 'mp3';
      const cleanBase64 = body.base64Voice.includes(',')
        ? body.base64Voice.split(',')[1]
        : body.base64Voice;
      const buf = Buffer.from(cleanBase64, 'base64');
      const voicePath = resolveJobPath(jobId, `voice.${safeExt}`);
      if (!voicePath) {
        res.status(400).json({ error: 'Invalid voice path' });
        return;
      }
      fs.writeFileSync(voicePath, buf);
      job.voiceFile = voicePath;
    }

    res.json({
      ok: true,
      musicMood: job.musicMood,
      sfxEnabled: job.sfxEnabled,
      autoPaceVoice: job.autoPaceVoice,
      smartTrimToVoice: job.smartTrimToVoice,
    });
  });

  app.post('/api/render/finalize', async (req, res) => {
    const { jobId } = req.body ?? {};
    if (typeof jobId !== 'string' || !UUID_REGEX.test(jobId)) {
      res.status(400).json({ error: 'Invalid jobId' });
      return;
    }
    const job = jobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: 'Render job not found' });
      return;
    }

    // Queue job and await completion cleanly for caller while also streaming SSE/webhook events
    job.state = 'queued';
    job.progress = 82;
    emitJobUpdate(job);

    if (!encodeQueue.includes(jobId)) {
      encodeQueue.push(jobId);
    }

    const donePromise = new Promise<void>((resolve, reject) => {
      const onUpdate = (payload: { state: string; error?: string }) => {
        if (payload.state === 'completed') {
          jobEvents.off(jobId, onUpdate);
          resolve();
        } else if (payload.state === 'failed') {
          jobEvents.off(jobId, onUpdate);
          reject(new Error(payload.error || 'Encoding failed'));
        }
      };
      jobEvents.on(jobId, onUpdate);
    });

    void runQueueWorker();

    try {
      await donePromise;
      res.json({
        ok: true,
        jobId,
        format: job.format,
        previewUrl: `/api/render/stream/${jobId}`,
        downloadUrl: `/api/render/download/${jobId}`,
        fileSizeBytes: job.fileSizeBytes ?? 0,
        codec: job.codec ?? 'H.264',
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'FFmpeg encoding failed',
      });
    }
  });

  app.get('/api/render/events/:jobId', (req, res) => {
    const jobId = String(req.params.jobId ?? '');
    if (!UUID_REGEX.test(jobId)) {
      res.status(400).json({ error: 'Invalid jobId' });
      return;
    }
    const job = jobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: 'Render job not found' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const sendPayload = (payload: unknown) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    sendPayload({
      jobId: job.id,
      state: job.state,
      progress: job.progress,
      receivedFrames: job.receivedFrames,
      totalFrames: job.totalFrames,
      format: job.format,
      fileSizeBytes: job.fileSizeBytes,
      codec: job.codec,
      previewUrl:
        job.state === 'completed' ? `/api/render/stream/${job.id}` : undefined,
      downloadUrl:
        job.state === 'completed' ? `/api/render/download/${job.id}` : undefined,
      error: job.error,
    });

    const listener = (payload: unknown) => sendPayload(payload);
    jobEvents.on(jobId, listener);

    req.on('close', () => {
      jobEvents.off(jobId, listener);
    });
  });

  app.get('/api/render/status/:jobId', (req, res) => {
    const jobId = String(req.params.jobId ?? '');
    if (!UUID_REGEX.test(jobId)) {
      res.status(400).json({ error: 'Invalid jobId' });
      return;
    }
    const job = jobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: 'Render job not found' });
      return;
    }
    res.json({
      jobId: job.id,
      state: job.state,
      progress: job.progress,
      receivedFrames: job.receivedFrames,
      totalFrames: job.totalFrames,
      format: job.format,
      fileSizeBytes: job.fileSizeBytes,
      codec: job.codec,
      previewUrl:
        job.state === 'completed' ? `/api/render/stream/${jobId}` : undefined,
      downloadUrl:
        job.state === 'completed' ? `/api/render/download/${jobId}` : undefined,
      error: job.error,
    });
  });

  app.get('/api/render/stream/:jobId', (req, res) => {
    const jobId = String(req.params.jobId ?? '');
    if (!UUID_REGEX.test(jobId)) {
      res.status(400).json({ error: 'Invalid jobId' });
      return;
    }
    const job = jobs.get(jobId);
    const ext =
      job?.format === 'gif' ? 'gif' : job?.format === 'mov' ? 'mov' : 'mp4';
    const outputFile = resolveJobPath(jobId, `output.${ext}`);
    if (!outputFile || !fs.existsSync(outputFile)) {
      res.status(404).json({ error: 'Rendered media not found' });
      return;
    }
    const contentType =
      ext === 'gif'
        ? 'image/gif'
        : ext === 'mov'
          ? 'video/quicktime'
          : 'video/mp4';
    res.sendFile(outputFile, {
      headers: { 'Content-Type': contentType },
    });
  });

  app.get('/api/render/download/:jobId', (req, res) => {
    const jobId = String(req.params.jobId ?? '');
    if (!UUID_REGEX.test(jobId)) {
      res.status(400).json({ error: 'Invalid jobId' });
      return;
    }
    const job = jobs.get(jobId);
    const ext =
      job?.format === 'gif' ? 'gif' : job?.format === 'mov' ? 'mov' : 'mp4';
    const outputFile = resolveJobPath(jobId, `output.${ext}`);
    if (!outputFile || !fs.existsSync(outputFile)) {
      res.status(404).json({ error: 'Rendered media not found' });
      return;
    }
    res.download(outputFile, `silsilah-reel-${jobId.slice(0, 8)}.${ext}`);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Silsilah Studio server running at http://0.0.0.0:${PORT}`);
  });
  attachLiveWsBridge(httpServer, geminiClients.liveAi);
}

createApp().catch((err) => {
  console.error('Failed to start Silsilah Studio server:', err);
  process.exit(1);
});
