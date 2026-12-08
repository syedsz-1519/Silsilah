import { GoogleGenAI } from '@google/genai';
import {
  Compass,
  ImagePlus,
  Loader2,
  Play,
  Send,
  Square,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface GenieWorldViewportProps {
  externalSeedDataUrl?: string | null;
  onClearExternalSeed?: () => void;
}

const WORLD_PRESETS = [
  {
    label: 'Cordoba Courtyard Walk',
    prompt:
      'Continuous first-person POV walking forward through a sunlit Andalusian marble courtyard with horseshoe arches, trickling fountain water reflections, crisp footsteps on stone tiles, and swaying cypress shadows.',
  },
  {
    label: 'Astrolabe Observatory Terrace',
    prompt:
      'Continuous first-person POV gliding forward across a high mountain stone observatory terrace at dusk filled with brass astrolabes and clear starlight, crisp breeze and metallic footsteps.',
  },
  {
    label: 'Future Eco-Masjid Atrium',
    prompt:
      'Continuous first-person POV walking forward into a luminous glass-and-limestone futuristic mosque atrium with clean water channels and geometric light lattice projections on the floor.',
  },
];

type GenieMovementKey =
  | 'key_w'
  | 'key_a'
  | 'key_s'
  | 'key_d'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_left'
  | 'arrow_right';

const KEY_CODE_MAP: Record<string, GenieMovementKey> = {
  KeyW: 'key_w',
  KeyA: 'key_a',
  KeyS: 'key_s',
  KeyD: 'key_d',
  ArrowUp: 'arrow_up',
  ArrowDown: 'arrow_down',
  ArrowLeft: 'arrow_left',
  ArrowRight: 'arrow_right',
};

async function compressTo16by9JpegBase64(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const targetW = 640;
      const targetH = 360;
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas unavailable'));
        return;
      }
      const scale = Math.max(targetW / img.width, targetH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.drawImage(img, (targetW - drawW) / 2, (targetH - drawH) / 2, drawW, drawH);

      let quality = 0.72;
      let out = canvas.toDataURL('image/jpeg', quality);
      // Keep raw JPEG bytes comfortably under 45 KB for WebRTC DataChannel limit
      while (out.length * 0.75 > 44_000 && quality > 0.25) {
        quality -= 0.1;
        out = canvas.toDataURL('image/jpeg', quality);
      }
      resolve(out.split(',')[1] ?? '');
    };
    img.onerror = () => reject(new Error('Failed to load seed image'));
    img.src = dataUrl;
  });
}

export function GenieWorldViewport({
  externalSeedDataUrl,
  onClearExternalSeed,
}: GenieWorldViewportProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stopRef = useRef<(() => Promise<void>) | null>(null);
  const sendKeyRef = useRef<
    ((action: 'key_down' | 'key_up', input: GenieMovementKey) => Promise<void>) | null
  >(null);
  const steerRef = useRef<((text: string) => Promise<void>) | null>(null);

  const [worldPrompt, setWorldPrompt] = useState(WORLD_PRESETS[0].prompt);
  const [seedPreviewUrl, setSeedPreviewUrl] = useState<string | null>(
    externalSeedDataUrl ?? null,
  );
  const [steerInput, setSteerInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'ended' | 'error'>(
    'idle',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [steerCooldown, setSteerCooldown] = useState(false);

  useEffect(() => {
    if (externalSeedDataUrl) {
      setSeedPreviewUrl(externalSeedDataUrl);
    }
  }, [externalSeedDataUrl]);

  const handleStopWorld = useCallback(async () => {
    const stopper = stopRef.current;
    stopRef.current = null;
    sendKeyRef.current = null;
    steerRef.current = null;
    if (stopper) {
      await stopper();
    }
    setStatus((prev) => (prev === 'live' || prev === 'connecting' ? 'ended' : prev));
  }, []);

  // Mandatory cleanup on unmount so server-side Genie 4 billing stops immediately
  useEffect(() => {
    return () => {
      void handleStopWorld();
    };
  }, [handleStopWorld]);

  // Countdown timer when live (120s hard Genie 4 cap)
  useEffect(() => {
    if (status !== 'live') return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  // Keyboard movement bindings when live
  useEffect(() => {
    if (status !== 'live') return undefined;

    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      const mapped = KEY_CODE_MAP[e.code];
      if (!mapped || e.repeat) return;
      e.preventDefault();
      void sendKeyRef.current?.('key_down', mapped);
    };

    const up = (e: KeyboardEvent) => {
      const mapped = KEY_CODE_MAP[e.code];
      if (!mapped) return;
      void sendKeyRef.current?.('key_up', mapped);
    };

    const blur = () => {
      Object.values(KEY_CODE_MAP).forEach((k) => {
        void sendKeyRef.current?.('key_up', k);
      });
    };

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [status]);

  const handleStartWorld = async () => {
    const cleanedPrompt = worldPrompt.trim();
    if (!cleanedPrompt || !videoRef.current) return;

    await handleStopWorld();
    setStatus('connecting');
    setErrorMsg(null);
    setSecondsLeft(120);

    try {
      const mintResp = await fetch('/api/ai/genie/session', { method: 'POST' });
      const mintData = (await mintResp.json()) as {
        interactionId?: string;
        authToken?: string;
        error?: string;
      };
      if (!mintResp.ok || !mintData.interactionId || !mintData.authToken) {
        throw new Error(mintData.error || 'Failed to mint Genie 4 session token.');
      }

      const clientAi = new GoogleGenAI({
        apiKey: mintData.authToken,
        apiVersion: 'v1beta',
      });

      const session = await clientAi.interactions.connect(mintData.interactionId, {
        transport: 'webrtc',
      });
      session.transport.setVideoElement(videoRef.current);

      const ended = (async () => {
        try {
          for await (const event of session.receive()) {
            const ev = event as {
              event_type?: string;
              error?: { message?: string };
            };
            if (ev.event_type === 'error') {
              setErrorMsg(ev.error?.message || 'Genie 4 stream reported an error.');
              setStatus('error');
            } else if (ev.event_type === 'interaction.completed') {
              setStatus('ended');
            }
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
          setStatus('error');
        }
      })();

      let base64Seed: string | null = null;
      if (seedPreviewUrl) {
        base64Seed = await compressTo16by9JpegBase64(seedPreviewUrl);
      }

      await session.send({
        event_type: 'world_setup',
        world_prompt: { text: cleanedPrompt },
        ...(base64Seed
          ? {
              reference_image: {
                mime_type: 'image/jpeg',
                data: base64Seed,
              },
            }
          : {}),
      });

      let cooldownUntil = 0;
      sendKeyRef.current = (action, input) =>
        session.send({ event_type: 'user_action', action, input });

      steerRef.current = async (text: string) => {
        if (Date.now() < cooldownUntil) return;
        cooldownUntil = Date.now() + 2000;
        setSteerCooldown(true);
        window.setTimeout(() => setSteerCooldown(false), 2000);
        for (let i = 0; i < 10; i += 1) {
          await session.send(text);
          await new Promise((r) => setTimeout(r, 150));
        }
      };

      stopRef.current = async () => {
        try {
          await session.complete();
          await ended;
        } catch {
          session.detach();
        }
      };

      setStatus('live');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to start Genie 4 world session.',
      );
      setStatus('error');
    }
  };

  const handleUploadSeed = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setSeedPreviewUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSteerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = steerInput.trim();
    if (!cleaned || !steerRef.current || steerCooldown) return;
    setSteerInput('');
    await steerRef.current(cleaned);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: World Setup & Controls */}
      <div className="space-y-4 rounded-2xl border border-[#C5C5D5] bg-white p-5 lg:col-span-4 dark:border-[#444653] dark:bg-[#1A1B22]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-headline text-sm font-bold text-[#1A1B22] dark:text-[#E3E1EB]">
              Playable Genie 4 World
            </h3>
            <p className="text-[11px] text-[#444653] dark:text-[#C5C5D5]">
              720p @ 24fps WebRTC interactive simulation (paid API key)
            </p>
          </div>
          {status === 'live' && (
            <span className="font-code text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {secondsLeft}s
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WORLD_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setWorldPrompt(p.prompt)}
              className="cursor-pointer rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
            Continuous First-Person World Prompt
          </label>
          <textarea
            rows={4}
            value={worldPrompt}
            onChange={(e) => setWorldPrompt(e.target.value)}
            disabled={status === 'live' || status === 'connecting'}
            className="w-full rounded-xl border border-[#C5C5D5] bg-[#FBF8FF] p-3 text-xs leading-relaxed text-[#1A1B22] focus:border-emerald-500 focus:outline-none dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
          />
        </div>

        {/* Optional Reference Seed Image */}
        <div className="rounded-xl border border-dashed border-[#C5C5D5] p-3 dark:border-[#444653]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Optional 16:9 Seed Image
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-200 dark:bg-slate-800 dark:text-slate-200">
              <ImagePlus className="h-3 w-3" />
              <span>Upload</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadSeed}
                className="hidden"
              />
            </label>
          </div>
          {seedPreviewUrl && (
            <div className="relative mt-2 overflow-hidden rounded-lg">
              <img
                src={seedPreviewUrl}
                alt="Genie world seed"
                className="aspect-video w-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  setSeedPreviewUrl(null);
                  onClearExternalSeed?.();
                }}
                aria-label="Remove seed image"
                className="absolute top-1.5 right-1.5 cursor-pointer rounded-md bg-black/75 p-1 text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="flex gap-2">
          {status === 'live' || status === 'connecting' ? (
            <button
              type="button"
              onClick={() => void handleStopWorld()}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
            >
              <Square className="h-3.5 w-3.5" />
              <span>Stop & End Session</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleStartWorld()}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Launch Interactive World</span>
            </button>
          )}
        </div>
      </div>

      {/* Right: WebRTC Video Viewport + Steering */}
      <div className="flex flex-col gap-3 lg:col-span-8">
        <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-[#C5C5D5] bg-[#0c0f17] dark:border-[#444653]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="h-full w-full object-cover"
          />
          {status === 'idle' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-zinc-300">
              <Compass className="mb-3 h-10 w-10 text-emerald-400" />
              <p className="font-headline text-sm font-bold text-white">
                Genie 4 Real-Time World Viewport
              </p>
              <p className="mt-1 max-w-md text-xs text-zinc-400">
                Enter an Islamic architecture or sci-fi environment prompt and press Launch. Control camera & motion with WASD or Arrow keys.
              </p>
            </div>
          )}
          {status === 'connecting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-white">
              <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
              <span className="text-xs font-semibold">
                Connecting WebRTC stream to Genie 4...
              </span>
            </div>
          )}
        </div>

        {/* Live Text Steering Bar */}
        <form onSubmit={handleSteerSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={steerInput}
            onChange={(e) => setSteerInput(e.target.value)}
            disabled={status !== 'live'}
            placeholder={
              status === 'live'
                ? 'Steer live world (e.g., Golden sunset light enters the courtyard)...'
                : 'Launch a world session first to enable WASD movement & live steering'
            }
            className="flex-1 rounded-xl border border-[#C5C5D5] bg-white px-3.5 py-2 text-xs text-[#1A1B22] focus:border-emerald-500 focus:outline-none disabled:opacity-60 dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]"
          />
          <button
            type="submit"
            disabled={status !== 'live' || steerCooldown || !steerInput.trim()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{steerCooldown ? 'Cooldown...' : 'Steer'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
