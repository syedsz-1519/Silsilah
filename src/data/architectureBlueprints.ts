export interface ArchitectureBlueprint {
  id: string;
  title: string;
  subtitle: string;
  sourceLabel: string;
  highlights: string[];
  codeSnippet: string;
  presetActionLabel?: string;
}

export const ARCHITECTURE_BLUEPRINTS: ArchitectureBlueprint[] = [
  {
    id: 'gsap-engine',
    title: 'GSAP Motion Engine',
    subtitle: 'React Architecture · useGSAPTimeline & TemplateProvider',
    sourceLabel: 'GSAP_ENGINE_ARCHITECTURE.md',
    highlights: [
      'Hook exposes play, pause, seek(sec), reverse, restart, and setSpeed with gsap.context() cleanup.',
      'Preloads document.fonts.ready for Amiri, Scheherazade New, Noto Naskh Arabic, and Sora before starting timelines.',
      'Enforces GPU compositing via will-change: transform, opacity and absolute positioning within the center 80% safe zone.',
    ],
    codeSnippet: `const tl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });
// Safe Zone container: 80% center box inside 1080x1920 vertical stage
tl.from("#emblem", { scale: 0.7, opacity: 0, duration: 0.8 })
  .from("#headline", { y: 36, opacity: 0, duration: 0.7 }, "-=0.4")
  .from("#arabic", { y: 24, opacity: 0, duration: 0.8 }, "-=0.3");`,
    presetActionLabel: 'Apply Broadcast GSAP Defaults',
  },
  {
    id: 'frame-capture',
    title: 'Frame Capture Pipeline',
    subtitle: 'Deterministic 60fps 1080×1920 @ 2x Frame Stepping',
    sourceLabel: 'PUPPETEER_CAPTURE_SERVICE.md',
    highlights: [
      'Replaces real-time screen capture with deterministic frame stepping (t = frameIndex / 60) so zero frames drop.',
      'Supersamples internal drawing at 2x scale before downsampling onto crisp 1080×1920 PNG buffers.',
      'Injects subpixel font smoothing, 2% anti-banding film grain, and hides editor overlays during capture.',
    ],
    codeSnippet: `for (let frame = 0; frame < totalFrames; frame++) {
  const timestampSec = frame / 60;
  renderDeterministicFrame(ctx, doc, timestampSec, 1080, 1920);
  await uploadFrameBatch(jobId, frame, canvas.toDataURL("image/png"));
}`,
  },
  {
    id: 'ffmpeg-worker',
    title: 'FFmpeg Encoding Worker',
    subtitle: 'H.264 CRF 18 · bt.709 · 10 Mbps VBR · Faststart MP4',
    sourceLabel: 'FFMPEG_ENCODING_WORKER.md',
    highlights: [
      'Encodes sequential PNGs at locked 60fps using libx264 with CRF 18 near-lossless fidelity.',
      'Applies unsharp crispness, 2% temporal grain dithering, and explicit bt.709 color primaries for Instagram Reels.',
      'Outputs fragmented/faststart MP4 under 50 MB with optional 128 kbps AAC audio track muxing.',
    ],
    codeSnippet: `ffmpeg -y -framerate 60 -i frame_%06d.png -i audio.mp3 \\
  -vf "unsharp=5:5:0.45:5:5:0.0,noise=alls=4:allf=t+u,format=yuv420p" \\
  -c:v libx264 -preset medium -crf 18 -maxrate 10M -bufsize 20M \\
  -r 60 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \\
  -movflags +faststart output.mp4`,
    presetActionLabel: 'Lock CRF 18 · 60fps Spec',
  },
  {
    id: 'batch-queue',
    title: 'Batch Queue & Storage',
    subtitle: 'Bounded Batch Streaming · Isolated Job Workspaces',
    sourceLabel: 'BATCH_QUEUE_CLOUD_ARCHITECTURE.md',
    highlights: [
      'Assigns a cryptographically random UUID v4 job directory confined under the temporary render workspace.',
      'Validates PNG magic bytes and frame bounds on every uploaded chunk (max 30 frames per batch).',
      'Runs automatic TTL cleanup after 20 minutes while serving direct MP4 downloads.',
    ],
    codeSnippet: `POST /api/render/start   -> { jobId, width: 1080, height: 1920, fps: 60 }
POST /api/render/frames  -> { jobId, frames: [{ frameIndex, dataUrl }] }
POST /api/render/audio   -> { jobId, base64Audio, ext }
POST /api/render/finalize-> { downloadUrl, fileSizeBytes, codec }`,
  },
  {
    id: 'mobile-preview',
    title: 'iPhone 14 Pro & FPS Monitor',
    subtitle: 'Dynamic Island Bezel · 60fps Telemetry · Safe Zone',
    sourceLabel: 'MOBILE_PREVIEW_UX.md',
    highlights: [
      'Wraps the 9:16 stage in an optional iPhone 14 Pro hardware shell to verify Dynamic Island and bottom caption margins.',
      'Measures real requestAnimationFrame cadence to verify 0 dropped frames during playback and scrubbing.',
      'Toggles the 80% Instagram Safe Zone mask without affecting exported video frames.',
    ],
    codeSnippet: `// Live Preview Frame Telemetry
const deltaMs = now - prevNow;
const instantFps = Math.min(60, Math.round(1000 / Math.max(1, deltaMs)));
const dropped = deltaMs > 24 ? 1 : 0;`,
    presetActionLabel: 'Enable iPhone Bezel & Safe Zone',
  },
  {
    id: 'monorepo-blueprint',
    title: 'DeenTech Reels Monorepo',
    subtitle: 'Unified Client Studio · Express Render API · Shared Schema',
    sourceLabel: 'MONOREPO_BLUEPRINT.md',
    highlights: [
      'Shares strongly-typed ProjectDocument, ThemePalette, and CameraFX contracts across client preview and server encoding.',
      'Supports instant browser persistence with downloadable .deentech.json schemas and CSS keyframe snapshots.',
      'Provides automatic browser WebM/GIF/PNG-ZIP fallback whenever server FFmpeg is offline.',
    ],
    codeSnippet: `ProjectDocument (JSON)
  ├── Storyboard Scenes & Layers (1080x1920 normalized)
  ├── GSAP Timeline Script & 24 Preset Templates
  └── Export Config (CRF 18 · 60fps · bt.709 · AAC Audio)`,
  },
];
