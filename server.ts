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
  format: 'mp4' | 'gif';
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

async function processEncodeJob(job: RenderJobMeta): Promise<void> {
  const inputPattern = resolveJobPath(job.id, 'frame_%06d.png');
  const outFilename = job.format === 'gif' ? 'output.gif' : 'output.mp4';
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

  vfParts.push('format=yuv420p');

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

  await execFileAsync('ffmpeg', args, { timeout: 240_000 });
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
    res.json({
      ffmpegAvailable,
      encoders: ffmpegAvailable ? ['libx264', 'aac', 'gif'] : [],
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
    const language =
      body.language === 'ar' || body.language === 'bilingual' ? body.language : 'en';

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
            voice_settings: {
              stability: language === 'ar' ? 0.62 : 0.55,
              similarity_boost: 0.78,
              speed: voiceSpeed,
            },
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

      const audioBuf = Buffer.from(await ttsResp.arrayBuffer());
      res.json({
        ok: true,
        mimeType: 'audio/mpeg',
        voiceKey,
        voiceSpeed,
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
    let width = 1080;
    let height = 1920;
    if (body.width === 720) {
      width = 720;
      height = 1280;
    } else if (body.width === 2160 || body.resolution === '4k') {
      width = 2160;
      height = 3840;
    }

    const fps: 30 | 60 = body.fps === 30 ? 30 : 60;
    const crf = Math.max(14, Math.min(28, Number(body.crf) || 18));
    const bitrateMbps = Math.max(
      4,
      Math.min(28, Number(body.bitrateMbps) || (width === 2160 ? 22 : 10)),
    );
    const format: 'mp4' | 'gif' = body.format === 'gif' ? 'gif' : 'mp4';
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
    const ext = job?.format === 'gif' ? 'gif' : 'mp4';
    const outputFile = resolveJobPath(jobId, `output.${ext}`);
    if (!outputFile || !fs.existsSync(outputFile)) {
      res.status(404).json({ error: 'Rendered media not found' });
      return;
    }
    res.sendFile(outputFile, {
      headers: { 'Content-Type': ext === 'gif' ? 'image/gif' : 'video/mp4' },
    });
  });

  app.get('/api/render/download/:jobId', (req, res) => {
    const jobId = String(req.params.jobId ?? '');
    if (!UUID_REGEX.test(jobId)) {
      res.status(400).json({ error: 'Invalid jobId' });
      return;
    }
    const job = jobs.get(jobId);
    const ext = job?.format === 'gif' ? 'gif' : 'mp4';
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
