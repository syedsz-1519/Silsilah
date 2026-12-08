import { Music, Trash2, Upload, Volume2, X } from 'lucide-react';
import { useRef } from 'react';
import type { AudioTrackConfig } from '../types/animator';

interface AudioStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  musicTrack: AudioTrackConfig | null;
  voiceoverTrack: AudioTrackConfig | null;
  onSetMusicTrack: (track: AudioTrackConfig | null) => void;
  onSetVoiceoverTrack: (track: AudioTrackConfig | null) => void;
}

export function AudioStudioModal({
  isOpen,
  onClose,
  musicTrack,
  voiceoverTrack,
  onSetMusicTrack,
  onSetVoiceoverTrack,
}: AudioStudioModalProps) {
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const voiceInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleAudioUpload = (
    file: File,
    target: 'music' | 'voice',
  ) => {
    const objectUrl = URL.createObjectURL(file);
    const track: AudioTrackConfig = {
      id: `aud-${Date.now()}`,
      name: file.name,
      kind: 'uploaded',
      objectUrl,
      volume: target === 'music' ? 0.55 : 0.9,
      startOffsetSec: 0,
      durationSec: 60,
    };
    if (target === 'music') onSetMusicTrack(track);
    else onSetVoiceoverTrack(track);
  };

  const handleAddAmbientPad = () => {
    onSetMusicTrack({
      id: `synth-${Date.now()}`,
      name: 'Warm Ambient Harmonic Pad (Built-in)',
      kind: 'ambient-synth',
      volume: 0.45,
      startOffsetSec: 0,
      durationSec: 60,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Audio Mixer Studio"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#C5C5D5] bg-[#FBF8FF] text-[#1A1B22] shadow-2xl dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]">
        <div className="flex items-center justify-between border-b border-[#C5C5D5] bg-[#F4F2FC] px-5 py-4 dark:border-[#444653] dark:bg-[#121319]">
          <div>
            <h2 className="font-headline text-lg font-extrabold">
              Audio &amp; Voiceover Sync
            </h2>
            <p className="mt-0.5 text-xs text-[#444653] dark:text-[#C5C5D5]">
              Mix background audio or voiceover directly into exported MP4 / WebM files
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audio modal"
            className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Background Music Track */}
          <div className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 dark:border-[#444653] dark:bg-[#121319]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Music className="h-4 w-4 text-[#735C00] dark:text-[#E5C457]" />
                <span className="text-sm font-bold">
                  Background Audio / Nasheed
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddAmbientPad}
                  className="min-h-[34px] cursor-pointer rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-1.5 text-xs font-semibold text-[#1A1B22] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB]"
                >
                  Use Ambient Pad
                </button>
                <button
                  type="button"
                  onClick={() => musicInputRef.current?.click()}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#006D37] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 dark:bg-[#61DE8A] dark:text-[#00391A]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload File</span>
                </button>
                <input
                  ref={musicInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAudioUpload(f, 'music');
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>

            {musicTrack ? (
              <div className="mt-3 space-y-2 border-t border-[#C5C5D5] pt-3 dark:border-[#444653]">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-semibold">
                    {musicTrack.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetMusicTrack(null)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[#BA1A1A] hover:opacity-80 dark:text-[#FFB4AB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
                {musicTrack.objectUrl && (
                  <audio controls src={musicTrack.objectUrl} className="h-8 w-full" />
                )}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                      <span>Volume</span>
                      <span className="font-code tabular-nums">
                        {Math.round(musicTrack.volume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={musicTrack.volume}
                      onChange={(e) =>
                        onSetMusicTrack({ ...musicTrack, volume: Number(e.target.value) })
                      }
                      className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                      <span>Start Offset</span>
                      <span className="font-code tabular-nums">
                        {musicTrack.startOffsetSec}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={15}
                      step={0.5}
                      value={musicTrack.startOffsetSec}
                      onChange={(e) =>
                        onSetMusicTrack({
                          ...musicTrack,
                          startOffsetSec: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#444653] dark:text-[#C5C5D5]">
                No background track attached yet. Upload MP3/WAV/M4A or select the built-in pad.
              </p>
            )}
          </div>

          {/* Voiceover Track */}
          <div className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 dark:border-[#444653] dark:bg-[#121319]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-[#3953BD] dark:text-[#B9C3FF]" />
                <span className="text-sm font-bold">
                  Voiceover Narration Track
                </span>
              </div>
              <button
                type="button"
                onClick={() => voiceInputRef.current?.click()}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-1.5 text-xs font-semibold text-[#1A1B22] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Voiceover</span>
              </button>
              <input
                ref={voiceInputRef}
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAudioUpload(f, 'voice');
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>

            {voiceoverTrack ? (
              <div className="mt-3 space-y-2 border-t border-[#C5C5D5] pt-3 dark:border-[#444653]">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-semibold">
                    {voiceoverTrack.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetVoiceoverTrack(null)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[#BA1A1A] hover:opacity-80 dark:text-[#FFB4AB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
                {voiceoverTrack.objectUrl && (
                  <audio controls src={voiceoverTrack.objectUrl} className="h-8 w-full" />
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#444653] dark:text-[#C5C5D5]">
                Optional spoken narration synced to timeline start (AAC 128kbps on export).
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
