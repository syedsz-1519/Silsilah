import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import JSZip from 'jszip';
import { EXPORT_QUALITY_PRESETS } from '../data/themesAndAssets';
import type {
  AudioTrackConfig,
  ExportConfig,
  ExportProgressState,
  ProjectDocument,
} from '../types/animator';
import { getTotalDuration, renderProjectFrame } from './canvasRenderer';

function pickSupportedVideoMime(preferred: 'mp4' | 'webm'): {
  mimeType: string;
  extension: 'mp4' | 'webm';
} {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];

  const ordered =
    preferred === 'mp4'
      ? [...mp4Candidates, ...webmCandidates]
      : [...webmCandidates, ...mp4Candidates];

  for (const candidate of ordered) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return {
        mimeType: candidate,
        extension: candidate.startsWith('video/mp4') ? 'mp4' : 'webm',
      };
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

async function setupAudioStream(
  tracks: AudioTrackConfig[],
  totalDurationSec: number,
): Promise<{
  audioTracks: MediaStreamTrack[];
  cleanup: () => void;
}> {
  if (tracks.length === 0) {
    return { audioTracks: [], cleanup: () => {} };
  }

  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();
  const sources: AudioNode[] = [];

  for (const track of tracks) {
    if (track.kind === 'uploaded' && track.objectUrl) {
      try {
        const res = await fetch(track.objectUrl);
        const buf = await res.arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(buf);
        const src = audioCtx.createBufferSource();
        src.buffer = decoded;
        const gain = audioCtx.createGain();
        gain.gain.value = track.volume;
        src.connect(gain);
        gain.connect(dest);
        src.start(audioCtx.currentTime + track.startOffsetSec);
        sources.push(src);
      } catch {
        // Ignore broken audio decode
      }
    } else if (track.kind === 'ambient-synth') {
      // Gentle warm harmonic pad synthesized directly via Web Audio
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.value = 220;
      osc2.frequency.value = 329.63;
      gain.gain.value = track.volume * 0.14;
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(dest);
      osc1.start();
      osc2.start();
      osc1.stop(audioCtx.currentTime + totalDurationSec + 0.5);
      osc2.stop(audioCtx.currentTime + totalDurationSec + 0.5);
      sources.push(osc1, osc2);
    }
  }

  return {
    audioTracks: dest.stream.getAudioTracks(),
    cleanup: () => {
      try {
        void audioCtx.close();
      } catch {
        // Ignore
      }
    },
  };
}

export async function runProjectExport(
  project: ProjectDocument,
  config: ExportConfig,
  imageCache: Map<string, HTMLImageElement>,
  onProgress: (state: ExportProgressState) => void,
  signal: AbortSignal,
): Promise<void> {
  if (config.format === 'mov') {
    throw new Error(
      '4K 60fps Apple ProRes 422 HQ (.mov) export requires server FFmpeg.',
    );
  }
  const quality = EXPORT_QUALITY_PRESETS[config.quality];
  const totalDuration = Math.max(1, getTotalDuration(project));
  const safeBaseName =
    project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'deentech-reel';

  const exportProject: ProjectDocument = {
    ...project,
    watermark: {
      ...project.watermark,
      enabled: config.showWatermark ? true : false,
      text: project.watermark.text || project.handleText || '@deen.and.tech',
    },
  };

  if (config.format === 'png-zip') {
    const fps = quality.fps;
    const totalFrames = Math.max(1, Math.round(totalDuration * fps));
    const canvas = document.createElement('canvas');
    canvas.width = quality.width;
    canvas.height = quality.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    const zip = new JSZip();
    const folder = zip.folder(safeBaseName) ?? zip;

    for (let f = 0; f < totalFrames; f += 1) {
      if (signal.aborted) {
        onProgress({
          status: 'cancelled',
          currentFrame: f,
          totalFrames,
          percent: 0,
          message: 'Export cancelled.',
        });
        return;
      }

      const t = (f / fps) % totalDuration;
      renderProjectFrame(ctx, exportProject, t, quality.width, quality.height, {
        isExport: true,
        imageCache,
      });

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      );
      if (blob) {
        const name = `frame_${String(f + 1).padStart(4, '0')}.png`;
        folder.file(name, blob);
      }

      onProgress({
        status: 'rendering',
        currentFrame: f + 1,
        totalFrames,
        percent: Math.round(((f + 1) / totalFrames) * 88),
        message: `Rendering lossless PNG frame ${f + 1} / ${totalFrames}`,
      });

      if (f % 4 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress({
      status: 'encoding',
      currentFrame: totalFrames,
      totalFrames,
      percent: 94,
      message: 'Packaging PNG sequence archive...',
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    onProgress({
      status: 'done',
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      message: 'PNG sequence ready for download.',
      downloadUrl: url,
      downloadFilename: `${safeBaseName}-${quality.width}x${quality.height}-frames.zip`,
      fileSizeBytes: zipBlob.size,
      mimeUsed: 'application/zip',
    });
    return;
  }

  if (config.format === 'gif') {
    const gifWidth = 360;
    const gifHeight = 640;
    const gifFps = 12;
    const totalFrames = Math.max(1, Math.round(totalDuration * gifFps));
    const canvas = document.createElement('canvas');
    canvas.width = gifWidth;
    canvas.height = gifHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    const gif = GIFEncoder();
    const delayMs = Math.round(1000 / gifFps);

    for (let f = 0; f < totalFrames; f += 1) {
      if (signal.aborted) {
        onProgress({
          status: 'cancelled',
          currentFrame: f,
          totalFrames,
          percent: 0,
          message: 'Export cancelled.',
        });
        return;
      }

      const t = (f / gifFps) % totalDuration;
      renderProjectFrame(ctx, exportProject, t, gifWidth, gifHeight, {
        isExport: true,
        imageCache,
      });

      const { data } = ctx.getImageData(0, 0, gifWidth, gifHeight);
      const palette = quantize(data, 256);
      const index = applyPalette(data, palette);
      gif.writeFrame(index, gifWidth, gifHeight, {
        palette,
        delay: delayMs,
        repeat: 0,
      });

      onProgress({
        status: 'rendering',
        currentFrame: f + 1,
        totalFrames,
        percent: Math.round(((f + 1) / totalFrames) * 95),
        message: `Encoding GIF frame ${f + 1} / ${totalFrames}`,
      });

      if (f % 3 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    gif.finish();
    const bytes = gif.bytes();
    const gifBlob = new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
    const url = URL.createObjectURL(gifBlob);

    onProgress({
      status: 'done',
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      message: 'Animated GIF ready for download.',
      downloadUrl: url,
      downloadFilename: `${safeBaseName}.gif`,
      fileSizeBytes: gifBlob.size,
      mimeUsed: 'image/gif',
    });
    return;
  }

  // Video Export (MP4 or WebM via Canvas captureStream + MediaRecorder)
  const fps = quality.fps;
  const totalFrames = Math.max(1, Math.round(totalDuration * fps));
  const canvas = document.createElement('canvas');
  canvas.width = quality.width;
  canvas.height = quality.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const preferred = config.format === 'mp4' ? 'mp4' : 'webm';
  const { mimeType, extension } = pickSupportedVideoMime(preferred);

  const activeTracks: AudioTrackConfig[] = [];
  if (config.includeAudio) {
    if (project.musicTrack) activeTracks.push(project.musicTrack);
    if (project.voiceoverTrack) activeTracks.push(project.voiceoverTrack);
  }

  const audioBundle = await setupAudioStream(activeTracks, totalDuration);
  const videoStream = canvas.captureStream(fps);
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioBundle.audioTracks,
  ]);

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: quality.bitrateMbps * 1_000_000,
  });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const stoppedPromise = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  // Render first frame before starting recorder
  renderProjectFrame(ctx, exportProject, 0, quality.width, quality.height, {
    isExport: true,
    imageCache,
  });

  recorder.start(250);

  const frameIntervalMs = 1000 / fps;
  const startWall = performance.now();

  for (let f = 0; f < totalFrames; f += 1) {
    if (signal.aborted) {
      recorder.stop();
      audioBundle.cleanup();
      await stoppedPromise;
      onProgress({
        status: 'cancelled',
        currentFrame: f,
        totalFrames,
        percent: 0,
        message: 'Video export cancelled.',
      });
      return;
    }

    const t = f / fps;
    renderProjectFrame(ctx, exportProject, t, quality.width, quality.height, {
      isExport: true,
      imageCache,
    });

    onProgress({
      status: 'rendering',
      currentFrame: f + 1,
      totalFrames,
      percent: Math.round(((f + 1) / totalFrames) * 95),
      message: `Capturing ${quality.width}x${quality.height} @ ${fps}fps (${f + 1}/${totalFrames})`,
      mimeUsed: mimeType,
    });

    const targetTime = startWall + (f + 1) * frameIntervalMs;
    const waitMs = Math.max(4, targetTime - performance.now());
    await new Promise((r) => setTimeout(r, waitMs));
  }

  onProgress({
    status: 'encoding',
    currentFrame: totalFrames,
    totalFrames,
    percent: 98,
    message: 'Finalizing video container...',
    mimeUsed: mimeType,
  });

  recorder.stop();
  await stoppedPromise;
  audioBundle.cleanup();

  const videoBlob = new Blob(chunks, { type: mimeType });
  const url = URL.createObjectURL(videoBlob);

  onProgress({
    status: 'done',
    currentFrame: totalFrames,
    totalFrames,
    percent: 100,
    message:
      extension === 'mp4'
        ? 'MP4 (H.264) reel ready for Instagram.'
        : 'WebM video ready (browser encoded via VP9/VP8).',
    downloadUrl: url,
    downloadFilename: `${safeBaseName}-${quality.width}x${quality.height}.${extension}`,
    fileSizeBytes: videoBlob.size,
    mimeUsed: mimeType,
  });
}

export function generateProjectCSSSnapshot(project: ProjectDocument): string {
  const lines: string[] = [
    `/* DeenTech Animator — Generated CSS Keyframes (${project.name}) */`,
    `.reel-canvas-9-16 {`,
    `  aspect-ratio: 9 / 16;`,
    `  width: 1080px;`,
    `  height: 1920px;`,
    `  overflow: hidden;`,
    `}`,
    ``,
    `@keyframes dtSlideUpFade {`,
    `  from { opacity: 0; transform: translate3d(0, 48px, 0); }`,
    `  to { opacity: 1; transform: translate3d(0, 0, 0); }`,
    `}`,
    ``,
  ];

  project.scenes.forEach((scene, idx) => {
    lines.push(`/* Scene ${idx + 1}: ${scene.title} (${scene.durationSec}s) */`);
    scene.layers.forEach((l) => {
      lines.push(
        `.layer-${l.id} { left: ${l.x}%; top: ${l.y}%; width: ${l.width}%; opacity: ${l.opacity}; animation: dtSlideUpFade ${l.animDurationSec}s cubic-bezier(0.4, 0, 0.2, 1) ${l.delaySec}s forwards; }`,
      );
    });
    lines.push('');
  });

  return lines.join('\n');
}
