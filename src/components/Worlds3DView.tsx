import { Box, Compass } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GenieWorldViewport } from './GenieWorldViewport';
import { ThreeStageViewport } from './ThreeStageViewport';

interface Worlds3DViewProps {
  externalSeedDataUrl?: string | null;
  onClearExternalSeed?: () => void;
  onSendImageToReel?: (dataUrl: string) => void;
}

export function Worlds3DView({
  externalSeedDataUrl,
  onClearExternalSeed,
  onSendImageToReel,
}: Worlds3DViewProps) {
  const [subMode, setSubMode] = useState<'three' | 'genie'>('three');
  const [seedForGenie, setSeedForGenie] = useState<string | null>(
    externalSeedDataUrl ?? null,
  );

  useEffect(() => {
    if (externalSeedDataUrl) {
      setSeedForGenie(externalSeedDataUrl);
      setSubMode('genie');
    }
  }, [externalSeedDataUrl]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
        <div>
          <h1 className="font-headline text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            3D Stages & Playable Worlds
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Inspect interactive WebGL Islamic-Tech assemblies or stream real-time 720p WebRTC environments with Genie 4.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setSubMode('three')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              subMode === 'three'
                ? 'bg-white text-emerald-700 shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-slate-300'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            <span>Three.js 3D Stages</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode('genie')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              subMode === 'genie'
                ? 'bg-white text-emerald-700 shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-slate-300'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Genie 4 Worlds</span>
          </button>
        </div>
      </div>

      {subMode === 'three' ? (
        <ThreeStageViewport
          onCaptureToReel={onSendImageToReel}
          onCaptureToGenieSeed={(dataUrl) => {
            setSeedForGenie(dataUrl);
            setSubMode('genie');
          }}
        />
      ) : (
        <GenieWorldViewport
          externalSeedDataUrl={seedForGenie}
          onClearExternalSeed={() => {
            setSeedForGenie(null);
            onClearExternalSeed?.();
          }}
        />
      )}
    </div>
  );
}
