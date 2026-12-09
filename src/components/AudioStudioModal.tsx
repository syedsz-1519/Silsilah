import {
  Loader2,
  Mic,
  Music,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { STUDIO_VOICE_OPTIONS } from '../data/studioPresets';
import { buildAmbientPadWavDataUrl } from '../engine/audioSynthClient';
import {
  useReelStore,
  type VoiceIdOption,
  type VoiceLanguage,
} from '../store/useReelStore';
import type { AudioTrackConfig } from '../types/animator';
import {
  WaveformTrackPlayer,
  type WaveformTrackPlayerHandle,
} from './WaveformTrackPlayer';

interface AudioStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  musicTrack: AudioTrackConfig | null;
  voiceoverTrack: AudioTrackConfig | null;
  onSetMusicTrack: (track: AudioTrackConfig | null) => void;
  onSetVoiceoverTrack: (track: AudioTrackConfig | null) => void;
}

function getPitchToneLabel(pitch: number): string {
  if (pitch < 0.85) return 'Deep · Grounded';
  if (pitch <= 1.15) return 'Balanced';
  return 'Bright · Expressive';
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
  const musicPlayerRef = useRef<WaveformTrackPlayerHandle | null>(null);
  const voicePlayerRef = useRef<WaveformTrackPlayerHandle | null>(null);
  const syncTimerRef = useRef<number | null>(null);

  const {
    voiceId,
    voiceLanguage,
    voiceSpeed,
    voicePitch,
    headline,
    subtitle,
    arabicText,
    prompt,
    patchConfig,
    setVoiceoverDataUrl,
    addToast,
  } = useReelStore();

  const elevenLabsVoices = useMemo(
    () => STUDIO_VOICE_OPTIONS.filter((v) => v.provider === 'elevenlabs'),
    [],
  );

  const activeElevenVoice: VoiceIdOption =
    voiceId === 'none' || voiceId === 'ambient-synth' ? 'adam' : voiceId;

  const clampedPitch = Math.max(
    0.5,
    Math.min(2.0, Number.isFinite(voicePitch) ? voicePitch : 1.0),
  );

  const defaultNarration = useMemo(() => {
    if (voiceLanguage === 'ar') return `${arabicText}. ${headline}`;
    if (voiceLanguage === 'bilingual') return `${headline}. ${subtitle}. ${arabicText}`;
    return `${headline}. ${subtitle}. ${prompt.slice(0, 180)}`;
  }, [arabicText, headline, prompt, subtitle, voiceLanguage]);

  const [narrationText, setNarrationText] = useState(defaultNarration);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthError, setSynthError] = useState<string | null>(null);
  const [isSyncPlaying, setIsSyncPlaying] = useState(false);

  const musicWaveUrl = useMemo(() => {
    if (!musicTrack) return undefined;
    if (musicTrack.objectUrl) return musicTrack.objectUrl;
    if (musicTrack.kind === 'ambient-synth') {
      return buildAmbientPadWavDataUrl(12);
    }
    return undefined;
  }, [musicTrack]);

  useEffect(() => {
    if (isOpen && !narrationText.trim()) {
      setNarrationText(defaultNarration);
    }
  }, [defaultNarration, isOpen, narrationText]);

  const stopSyncPreview = () => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    musicPlayerRef.current?.stopAndReset();
    voicePlayerRef.current?.stopAndReset();
    setIsSyncPlaying(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopSyncPreview();
    }
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const pitchDivergence = Math.min(1, Math.abs(clampedPitch - 1.0) / 0.8);
  const baseStability = voiceLanguage === 'ar' ? 0.68 : 0.62;
  const mappedStability = Math.max(
    0.28,
    Math.min(0.82, baseStability - pitchDivergence * 0.28),
  );
  const mappedStyle = Math.min(0.85, Math.max(0.05, 0.15 + pitchDivergence * 0.7));

  const handleAudioUpload = (
    file: File,
    target: 'music' | 'voice',
  ) => {
    stopSyncPreview();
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
    stopSyncPreview();
    onSetMusicTrack({
      id: `synth-${Date.now()}`,
      name: 'Warm Ambient Harmonic Pad (Built-in)',
      kind: 'ambient-synth',
      objectUrl: buildAmbientPadWavDataUrl(12),
      volume: 0.45,
      startOffsetSec: 0,
      durationSec: 60,
    });
  };

  const handleSynthesizeVoiceover = async () => {
    const cleaned = narrationText.trim();
    if (!cleaned) {
      setSynthError('Enter narration text before generating.');
      return;
    }

    stopSyncPreview();
    setIsSynthesizing(true);
    setSynthError(null);

    try {
      const resp = await fetch('/api/tts/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleaned.slice(0, 750),
          voiceKey: activeElevenVoice,
          voiceSpeed,
          voicePitch: clampedPitch,
          language: voiceLanguage,
        }),
      });

      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        base64Audio?: string;
        error?: string;
      };

      if (!resp.ok || !payload.base64Audio) {
        const message =
          payload.error ||
          'ElevenLabs synthesis unavailable. Upload an audio file or configure ELEVENLABS_API_KEY.';
        setSynthError(message);
        addToast({
          kind: 'error',
          title: 'Voiceover Generation Failed',
          message,
        });
        return;
      }

      setVoiceoverDataUrl(payload.base64Audio);
      onSetVoiceoverTrack({
        id: `eleven-${Date.now()}`,
        name: `ElevenLabs · ${activeElevenVoice} (${clampedPitch.toFixed(2)}x pitch)`,
        kind: 'uploaded',
        objectUrl: payload.base64Audio,
        volume: 0.95,
        startOffsetSec: 0,
        durationSec: 60,
      });
      addToast({
        kind: 'success',
        title: 'AI Voiceover Ready',
        message: `Synthesized with ${activeElevenVoice} at ${clampedPitch.toFixed(2)}x pitch.`,
      });
    } catch {
      const msg = 'Network error reaching /api/tts/synthesize.';
      setSynthError(msg);
      addToast({
        kind: 'error',
        title: 'Network Error',
        message: msg,
      });
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleToggleSyncPreview = () => {
    if (isSyncPlaying) {
      stopSyncPreview();
      return;
    }
    if (!musicWaveUrl && !voiceoverTrack?.objectUrl) return;

    stopSyncPreview();
    setIsSyncPlaying(true);

    if (voiceoverTrack?.objectUrl) {
      voicePlayerRef.current?.playFromStart();
    }

    if (musicWaveUrl && musicTrack) {
      const delayMs = Math.max(0, Math.round(musicTrack.startOffsetSec * 1000));
      if (delayMs === 0) {
        musicPlayerRef.current?.playFromStart();
      } else {
        syncTimerRef.current = window.setTimeout(() => {
          musicPlayerRef.current?.playFromStart();
          syncTimerRef.current = null;
        }, delayMs);
      }
    }
  };

  const hasAnyWaveform = Boolean(musicWaveUrl || voiceoverTrack?.objectUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Audio Mixer Studio"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#C5C5D5] bg-[#FBF8FF] text-[#1A1B22] shadow-2xl dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]">
        <div className="flex shrink-0 items-center justify-between border-b border-[#C5C5D5] bg-[#F4F2FC] px-5 py-4 dark:border-[#444653] dark:bg-[#121319]">
          <div>
            <h2 className="font-headline text-lg font-extrabold">
              Audio &amp; Voiceover Sync
            </h2>
            <p className="mt-0.5 text-xs text-[#444653] dark:text-[#C5C5D5]">
              Inspect waveforms, balance volume levels, and verify sync before rendering
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSyncPreview();
              onClose();
            }}
            aria-label="Close audio modal"
            className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] text-[#444653] hover:bg-[#EEEDF6] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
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
              <div className="mt-3 space-y-2.5 border-t border-[#C5C5D5] pt-3 dark:border-[#444653]">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-semibold">
                    {musicTrack.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      stopSyncPreview();
                      onSetMusicTrack(null);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 text-[#BA1A1A] hover:opacity-80 dark:text-[#FFB4AB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>

                {musicWaveUrl && (
                  <WaveformTrackPlayer
                    ref={musicPlayerRef}
                    url={musicWaveUrl}
                    volume={musicTrack.volume}
                    startOffsetSec={musicTrack.startOffsetSec}
                    accentTone="gold"
                    label="background music"
                  />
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
                      aria-label="Background music volume"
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
                        {musicTrack.startOffsetSec.toFixed(1)}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={15}
                      step={0.5}
                      value={musicTrack.startOffsetSec}
                      aria-label="Background music start offset"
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
                No background track attached yet. Upload MP3/WAV/M4A or select the built-in pad to inspect its waveform.
              </p>
            )}
          </div>

          {/* Voiceover Track + ElevenLabs Voice Pitch (0.5 - 2.0) */}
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

            {/* ElevenLabs Voice Settings & Pitch Control */}
            <div className="mt-3 space-y-3 border-t border-[#C5C5D5] pt-3 dark:border-[#444653]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    <label
                      htmlFor="audio-modal-voice-pitch"
                      className="font-semibold text-[#1A1B22] dark:text-[#E3E1EB]"
                    >
                      Voice Pitch
                    </label>
                    <span className="font-code tabular-nums">
                      {clampedPitch.toFixed(2)}x · {getPitchToneLabel(clampedPitch)}
                    </span>
                  </div>
                  <input
                    id="audio-modal-voice-pitch"
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.05}
                    value={clampedPitch}
                    aria-label="Voice Pitch"
                    onChange={(e) =>
                      patchConfig({ voicePitch: Number(e.target.value) })
                    }
                    className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                  />
                  <p className="mt-1 text-[11px] text-[#444653] tabular-nums dark:text-[#C5C5D5]">
                    ElevenLabs style {mappedStyle.toFixed(2)} · stability {mappedStability.toFixed(2)}
                  </p>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    <label
                      htmlFor="audio-modal-voice-speed"
                      className="font-semibold text-[#1A1B22] dark:text-[#E3E1EB]"
                    >
                      Voice Speed
                    </label>
                    <span className="font-code tabular-nums">
                      {voiceSpeed.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    id="audio-modal-voice-speed"
                    type="range"
                    min={0.8}
                    max={1.2}
                    step={0.05}
                    value={voiceSpeed}
                    aria-label="Voice Speed"
                    onChange={(e) =>
                      patchConfig({ voiceSpeed: Number(e.target.value) })
                    }
                    className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                  />
                  <p className="mt-1 text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    Controls ElevenLabs vocal pacing
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={activeElevenVoice}
                  aria-label="ElevenLabs voice profile"
                  onChange={(e) =>
                    patchConfig({ voiceId: e.target.value as VoiceIdOption })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] focus:border-[#3953BD] focus:outline-none dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB]"
                >
                  {elevenLabsVoices.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.label}
                    </option>
                  ))}
                </select>

                <select
                  value={voiceLanguage}
                  aria-label="Voiceover language"
                  onChange={(e) =>
                    patchConfig({ voiceLanguage: e.target.value as VoiceLanguage })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] focus:border-[#3953BD] focus:outline-none dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB]"
                >
                  <option value="en">English</option>
                  <option value="ar">Arabic</option>
                  <option value="bilingual">English + Arabic</option>
                </select>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={narrationText}
                  onChange={(e) => setNarrationText(e.target.value)}
                  maxLength={750}
                  placeholder="Enter voiceover narration text..."
                  aria-label="Voiceover script text"
                  className="min-h-[36px] flex-1 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs text-[#1A1B22] placeholder-[#444653]/70 focus:border-[#3953BD] focus:outline-none dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB] dark:placeholder-[#C5C5D5]/60"
                />
                <button
                  type="button"
                  onClick={handleSynthesizeVoiceover}
                  disabled={isSynthesizing}
                  className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3953BD] px-3.5 text-xs font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#B9C3FF] dark:text-[#11194A]"
                >
                  {isSynthesizing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" />
                  )}
                  <span className="whitespace-nowrap">
                    {isSynthesizing ? 'Generating...' : 'Generate AI Voice'}
                  </span>
                </button>
              </div>

              {synthError && (
                <p role="alert" className="text-xs font-medium text-[#BA1A1A] dark:text-[#FFB4AB]">
                  {synthError}
                </p>
              )}
            </div>

            {voiceoverTrack ? (
              <div className="mt-3 space-y-2.5 border-t border-[#C5C5D5] pt-3 dark:border-[#444653]">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-semibold">
                    {voiceoverTrack.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      stopSyncPreview();
                      onSetVoiceoverTrack(null);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 text-[#BA1A1A] hover:opacity-80 dark:text-[#FFB4AB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>

                {voiceoverTrack.objectUrl && (
                  <WaveformTrackPlayer
                    ref={voicePlayerRef}
                    url={voiceoverTrack.objectUrl}
                    volume={voiceoverTrack.volume}
                    accentTone="indigo"
                    label="voiceover narration"
                  />
                )}

                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    <span>Voiceover Volume</span>
                    <span className="font-code tabular-nums">
                      {Math.round(voiceoverTrack.volume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={voiceoverTrack.volume}
                    aria-label="Voiceover volume"
                    onChange={(e) =>
                      onSetVoiceoverTrack({
                        ...voiceoverTrack,
                        volume: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                  />
                </div>
              </div>
            ) : (
              <p className="mt-3 border-t border-[#C5C5D5] pt-2.5 text-xs text-[#444653] dark:border-[#444653] dark:text-[#C5C5D5]">
                Optional spoken narration synced to timeline start (AAC 128kbps on export).
              </p>
            )}
          </div>
        </div>

        {/* Sync Verification Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#C5C5D5] bg-[#F4F2FC] px-5 py-3 dark:border-[#444653] dark:bg-[#121319]">
          <div className="text-xs text-[#444653] tabular-nums dark:text-[#C5C5D5]">
            {hasAnyWaveform ? (
              <span>
                {voiceoverTrack ? `Voice ${Math.round(voiceoverTrack.volume * 100)}%` : 'No voiceover'}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {musicTrack
                  ? `Music ${Math.round(musicTrack.volume * 100)}% (+${musicTrack.startOffsetSec.toFixed(1)}s)`
                  : 'No background music'}
              </span>
            ) : (
              <span>Attach or generate a track to inspect waveforms</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleToggleSyncPreview}
            disabled={!hasAnyWaveform}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
              isSyncPlaying
                ? 'bg-[#BA1A1A] text-white dark:bg-[#FFB4AB] dark:text-[#690005]'
                : 'bg-[#006D37] text-white hover:opacity-90 dark:bg-[#61DE8A] dark:text-[#00391A]'
            }`}
          >
            {isSyncPlaying ? (
              <>
                <Square className="h-3.5 w-3.5" />
                <span>Stop Sync Mix</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Preview Sync Mix</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
