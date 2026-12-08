import {
  AudioLines,
  Captions,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  History,
  ImagePlus,
  Loader2,
  Music2,
  Palette,
  Pencil,
  Play,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Type as TypeIcon,
  UserCheck,
  Volume2,
  Wand2,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { GSAP_PRESET_TEMPLATES } from '../data/gsapTemplates';
import {
  CONSISTENT_AVATARS,
  STUDIO_CURATED_THEMES,
  STUDIO_FONT_PAIRINGS,
  STUDIO_MUSIC_MOODS,
  STUDIO_VOICE_OPTIONS,
} from '../data/studioPresets';
import { buildAmbientPadWavDataUrl } from '../engine/audioSynthClient';
import {
  useReelStore,
  type ConfiguratorTab,
  type VoiceLanguage,
} from '../store/useReelStore';
import type { ThemePalette } from '../types/animator';
import { TemplateThumbnailCard } from './TemplateThumbnailCard';

interface ReelConfiguratorSidebarProps {
  onGenerateReel: () => void;
  onCancelRender: () => void;
  ffmpegAvailable: boolean;
}

const FEATURED_TEMPLATE_IDS = [
  'gsap-fusion-digital-scholar',
  'gsap-fusion-ayah-algorithm',
  'gsap-fusion-halal-tech-stack',
  'gsap-fusion-masjid-future',
  'gsap-fusion-prompt-to-reel',
  'gsap-islamic-1',
  'gsap-tech-1',
  'gsap-quote-1',
  'gsap-app-1',
  'gsap-particle-1',
];

export function ReelConfiguratorSidebar({
  onGenerateReel,
  onCancelRender,
  ffmpegAvailable,
}: ReelConfiguratorSidebarProps) {
  const {
    configuratorTab,
    setConfiguratorTab,
    projectName,
    prompt,
    headline,
    subtitle,
    arabicText,
    ctaLabel,
    selectedTemplateId,
    avatarId,
    customAvatarDataUrl,
    autoCaptionsEnabled,
    themeId,
    fontPairingId,
    watermarkEnabled,
    watermarkText,
    watermarkPosition,
    voiceId,
    voiceLanguage,
    voiceSpeed,
    autoPaceVoice,
    smartTrimToVoice,
    musicMood,
    sfxEnabled,
    durationSec,
    fps,
    resolution,
    exportFormat,
    voiceoverDataUrl,
    renderStatus,
    renderProgress,
    renderedOutput,
    projectHistory,
    patchConfig,
    setVoiceoverDataUrl,
    loadHistoryEntry,
    removeHistoryEntry,
    addToast,
  } = useReelStore();

  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [isSynthPreviewing, setIsSynthPreviewing] = useState(false);
  const [isBgmPlaying, setIsBgmPlaying] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);

  const activeTheme: ThemePalette = useMemo(
    () =>
      STUDIO_CURATED_THEMES.find((t) => t.id === themeId) ??
      STUDIO_CURATED_THEMES[0],
    [themeId],
  );

  const orderedTemplates = useMemo(() => {
    const featured = FEATURED_TEMPLATE_IDS.map((id) =>
      GSAP_PRESET_TEMPLATES.find((t) => t.id === id),
    ).filter((t): t is NonNullable<typeof t> => Boolean(t));
    const rest = GSAP_PRESET_TEMPLATES.filter(
      (t) => !FEATURED_TEMPLATE_IDS.includes(t.id),
    );
    return [...featured, ...rest];
  }, []);

  const handleMagicEnhance = async () => {
    const cleaned = prompt.trim();
    if (!cleaned) {
      addToast({
        kind: 'warning',
        title: 'Enter a prompt first',
        message: 'Describe your Islamic-tech idea so Magic Enhance can refine it.',
      });
      return;
    }

    setIsEnhancing(true);
    try {
      const resp = await fetch('/api/ai/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: cleaned }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        enhanced?: {
          enhancedPrompt?: string;
          headline?: string;
          subtitle?: string;
          arabicText?: string;
          codeSnippet?: string;
          recommendedTemplateId?: string;
        };
      };

      if (!resp.ok || !payload.enhanced) {
        addToast({
          kind: 'error',
          title: 'Magic Enhance Unavailable',
          message: payload.error || 'Could not enhance prompt right now.',
        });
        return;
      }

      const enh = payload.enhanced;
      const matchedTpl = GSAP_PRESET_TEMPLATES.find(
        (t) => t.engineId === enh.recommendedTemplateId,
      );

      patchConfig({
        prompt: enh.enhancedPrompt || cleaned,
        headline: enh.headline || headline,
        subtitle: enh.subtitle || subtitle,
        arabicText: enh.arabicText || arabicText,
        ...(enh.codeSnippet ? { codeSnippet: enh.codeSnippet } : {}),
        ...(matchedTpl ? { selectedTemplateId: matchedTpl.id } : {}),
      });

      addToast({
        kind: 'success',
        title: 'Prompt Magically Enhanced',
        message: matchedTpl
          ? `Matched "${matchedTpl.name}" template & Arabic calligraphy.`
          : 'Updated hook, subtitle, and Arabic calligraphy.',
      });
    } catch {
      addToast({
        kind: 'error',
        title: 'Network Error',
        message: 'Unable to reach /api/ai/enhance-prompt.',
      });
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      addToast({
        kind: 'warning',
        title: 'Image too large',
        message: 'Choose a character reference image under 5 MB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      patchConfig({ customAvatarDataUrl: String(reader.result) });
      addToast({
        kind: 'success',
        title: 'Reference Avatar Attached',
        message: 'Consistent portrait badge applied to 9:16 stage.',
      });
    };
    reader.readAsDataURL(file);
  };

  const handlePreviewVoiceover = async () => {
    if (voiceAudioRef.current) {
      voiceAudioRef.current.pause();
      voiceAudioRef.current = null;
    }

    if (voiceId === 'none') {
      addToast({
        kind: 'info',
        title: 'Voiceover Disabled',
        message: 'Select an ElevenLabs voice or Ambient Pad to preview.',
      });
      return;
    }

    setIsSynthPreviewing(true);
    try {
      let audioSrc = voiceoverDataUrl;

      if (voiceId === 'ambient-synth') {
        audioSrc = buildAmbientPadWavDataUrl(Math.min(8, durationSec));
        setVoiceoverDataUrl(audioSrc);
      } else {
        const speechText =
          voiceLanguage === 'ar'
            ? `${arabicText}. ${headline}`
            : voiceLanguage === 'bilingual'
              ? `${headline}. ${subtitle}. ${arabicText}`
              : `${headline}. ${subtitle}. ${prompt.slice(0, 180)}`;

        const resp = await fetch('/api/tts/synthesize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: speechText.slice(0, 750),
            voiceKey: voiceId,
            voiceSpeed,
            language: voiceLanguage,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          base64Audio?: string;
          error?: string;
        };

        if (!resp.ok || !data.base64Audio) {
          addToast({
            kind: 'error',
            title: 'Voiceover Preview Unavailable',
            message:
              data.error ||
              'ElevenLabs synthesis failed. Switch to Built-in Ambient Pad or check ELEVENLABS_API_KEY.',
          });
          return;
        }
        audioSrc = data.base64Audio;
        setVoiceoverDataUrl(audioSrc);
      }

      if (audioSrc) {
        const audio = new Audio(audioSrc);
        audio.playbackRate = voiceId === 'ambient-synth' ? 1 : voiceSpeed;
        voiceAudioRef.current = audio;
        await audio.play();
        addToast({
          kind: 'success',
          title: 'Playing Voiceover Preview',
          message:
            voiceId === 'ambient-synth'
              ? 'Offline 48kHz stereo ambient chord synth active.'
              : `ElevenLabs Multilingual v2 (${voiceId} · ${voiceSpeed.toFixed(2)}x).`,
        });
      }
    } catch (err) {
      addToast({
        kind: 'error',
        title: 'Audio Playback Error',
        message:
          err instanceof Error
            ? err.message
            : 'Browser blocked audio playback.',
      });
    } finally {
      setIsSynthPreviewing(false);
    }
  };

  const handleToggleBgmPreview = async () => {
    if (bgmAudioRef.current) {
      bgmAudioRef.current.pause();
      bgmAudioRef.current = null;
      setIsBgmPlaying(false);
      return;
    }
    if (musicMood === 'none') {
      addToast({
        kind: 'info',
        title: 'Select a Music Mood',
        message: 'Choose Nature, Spiritual Lo-fi, Tech Minimal, or Energetic to audition.',
      });
      return;
    }

    try {
      const audio = new Audio(
        `/api/audio/bgm-preview?mood=${encodeURIComponent(musicMood)}&duration=6`,
      );
      audio.onended = () => {
        setIsBgmPlaying(false);
        bgmAudioRef.current = null;
      };
      bgmAudioRef.current = audio;
      setIsBgmPlaying(true);
      await audio.play();
    } catch {
      setIsBgmPlaying(false);
      addToast({
        kind: 'error',
        title: 'BGM Preview Failed',
        message: 'Could not stream 48kHz procedural audio bed.',
      });
    }
  };

  const isRendering = renderStatus === 'rendering';

  const TABS: { id: ConfiguratorTab; label: string; icon: typeof Wand2 }[] = [
    { id: 'content', label: 'Content', icon: Sparkles },
    { id: 'visuals', label: 'Visuals', icon: Palette },
    { id: 'audio', label: 'Audio', icon: AudioLines },
    { id: 'export', label: 'Export', icon: Film },
  ];

  return (
    <aside className="flex h-full flex-col border-b border-slate-800/80 bg-slate-900/90 backdrop-blur-xl lg:border-r lg:border-b-0">
      {/* Sidebar Brand Header + Inline Project Name + Tabs */}
      <div className="border-b border-slate-800/80 px-4 pt-4 pb-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-wider text-emerald-400 uppercase">
              Reel Configurator
            </p>
            {isEditingName ? (
              <input
                type="text"
                value={projectName}
                onChange={(e) => patchConfig({ projectName: e.target.value })}
                onBlur={() => setIsEditingName(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setIsEditingName(false);
                }}
                autoFocus
                className="w-full border-b border-emerald-400 bg-transparent text-sm font-bold text-white focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingName(true)}
                className="group flex max-w-full cursor-pointer items-center gap-1.5 text-left"
                title="Click to rename project"
              >
                <span className="truncate text-sm font-bold text-white group-hover:text-emerald-300">
                  {projectName || 'Untitled Reel'}
                </span>
                <Pencil className="h-3 w-3 shrink-0 text-slate-500 group-hover:text-emerald-300" />
              </button>
            )}
          </div>
          <span className="shrink-0 rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-code text-[10px] font-semibold text-amber-300">
            @deen.and.tech
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = configuratorTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setConfiguratorTab(t.id)}
                className={`flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {configuratorTab === 'content' && (
          <>
            {/* AI Prompt Box + Magic Enhance */}
            <section className="rounded-xl border border-slate-800 bg-slate-950/55 p-3.5 backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="saas-prompt-input"
                  className="text-xs font-semibold text-slate-200"
                >
                  AI Prompt & Concept
                </label>
                <button
                  type="button"
                  onClick={() => void handleMagicEnhance()}
                  disabled={isEnhancing}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isEnhancing ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Wand2 className="h-3 w-3" />
                  )}
                  <span>{isEnhancing ? 'Enhancing...' : 'Magic Enhance'}</span>
                </button>
              </div>
              <textarea
                id="saas-prompt-input"
                value={prompt}
                onChange={(e) => patchConfig({ prompt: e.target.value })}
                rows={3}
                placeholder="Describe your Islamic-tech reel idea (e.g. Build AI tools with sincere Niyyah & Barakah)..."
                className="w-full resize-none rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-2 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />

              {/* Headline, Subtitle, Arabic */}
              <div className="mt-3 space-y-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">
                    Hook Headline
                  </label>
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => patchConfig({ headline: e.target.value })}
                    className="w-full rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">
                    Supporting Insight
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => patchConfig({ subtitle: e.target.value })}
                    className="w-full rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">
                    Arabic Verse / Calligraphy
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={arabicText}
                    onChange={(e) => patchConfig({ arabicText: e.target.value })}
                    className="font-arabic w-full rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-sm text-amber-300 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Horizontal Live Template Selector */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Visual Template
                </span>
                <span className="text-[11px] text-slate-400">
                  Scroll · Live 9:16 thumbnails
                </span>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-2">
                {orderedTemplates.map((tpl) => (
                  <TemplateThumbnailCard
                    key={tpl.id}
                    preset={tpl}
                    theme={activeTheme}
                    isSelected={selectedTemplateId === tpl.id}
                    onSelect={() => {
                      patchConfig({
                        selectedTemplateId: tpl.id,
                        headline: tpl.data.headline,
                        subtitle: tpl.data.subtitle,
                        arabicText: tpl.data.arabicText,
                        codeSnippet: tpl.data.codeSnippet || '',
                        ctaLabel: tpl.data.ctaLabel || ctaLabel,
                        badge: tpl.data.badge,
                        durationSec: Math.min(30, tpl.durationSec),
                      });
                    }}
                  />
                ))}
              </div>
            </section>

            {/* Consistent Character & Auto-Captions */}
            <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/55 p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Character Consistency</span>
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400"
                >
                  <ImagePlus className="h-3 w-3 text-amber-300" />
                  <span>Upload Face</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>

              <select
                value={avatarId}
                onChange={(e) => patchConfig({ avatarId: e.target.value })}
                aria-label="Select character avatar ID"
                className="w-full rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 focus:border-emerald-400 focus:outline-none"
              >
                {CONSISTENT_AVATARS.map((av) => (
                  <option key={av.id} value={av.id}>
                    {av.name} · {av.role} (Seed #{av.seed})
                  </option>
                ))}
              </select>

              {customAvatarDataUrl && (
                <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5">
                  <div className="flex items-center gap-2">
                    <img
                      src={customAvatarDataUrl}
                      alt="Custom character reference"
                      className="h-7 w-7 rounded-full border border-amber-400 object-cover"
                    />
                    <span className="text-[11px] font-medium text-emerald-300">
                      Custom portrait overlay active
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => patchConfig({ customAvatarDataUrl: null })}
                    className="cursor-pointer text-[11px] text-slate-400 hover:text-white"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* Auto-Captions Toggle */}
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
                <span className="flex items-center gap-2 text-xs font-medium text-slate-200">
                  <Captions className="h-3.5 w-3.5 text-amber-300" />
                  <span>Burn-in Auto-Captions</span>
                </span>
                <input
                  type="checkbox"
                  checked={autoCaptionsEnabled}
                  onChange={(e) =>
                    patchConfig({ autoCaptionsEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>
            </section>
          </>
        )}

        {configuratorTab === 'visuals' && (
          <>
            {/* 5 Curated Themes */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Curated Theme Palette
                </span>
                <span className="text-[11px] text-emerald-400">
                  {activeTheme.name}
                </span>
              </div>
              <div className="space-y-2">
                {STUDIO_CURATED_THEMES.map((pal) => {
                  const selected = themeId === pal.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => patchConfig({ themeId: pal.id })}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                        selected
                          ? 'border-emerald-400 bg-emerald-500/15'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-white">
                          {pal.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {pal.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {pal.swatchColors.map((hex, i) => (
                          <span
                            key={`${pal.id}-sw-${i}`}
                            className="h-5 w-5 rounded-md border border-white/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Font Pairing */}
            <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/55 p-3.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <TypeIcon className="h-3.5 w-3.5 text-amber-300" />
                <span>English + Arabic Font Pairing</span>
              </span>
              <div className="space-y-2">
                {STUDIO_FONT_PAIRINGS.map((pair) => {
                  const active = fontPairingId === pair.id;
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      onClick={() =>
                        patchConfig({
                          fontPairingId: pair.id,
                          arabicFont: pair.arabicFont,
                        })
                      }
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                        active
                          ? 'border-amber-400/70 bg-amber-400/10'
                          : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-100">
                          {pair.label}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {pair.sampleEn}
                        </p>
                      </div>
                      <span
                        className="text-sm font-bold text-amber-300"
                        style={{ fontFamily: pair.arabicFont }}
                      >
                        {pair.sampleAr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Logo / Watermark Placement */}
            <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/55 p-3.5">
              <label className="flex cursor-pointer items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Show Brand Watermark
                </span>
                <input
                  type="checkbox"
                  checked={watermarkEnabled}
                  onChange={(e) =>
                    patchConfig({ watermarkEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>

              {watermarkEnabled && (
                <>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) =>
                      patchConfig({ watermarkText: e.target.value })
                    }
                    placeholder="@deen.and.tech"
                    className="w-full rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 font-code text-xs text-slate-100 focus:border-emerald-400 focus:outline-none"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'top-right', label: 'Top Right' },
                        { id: 'bottom-right', label: 'Bottom Right' },
                        { id: 'bottom-center', label: 'Bottom Center' },
                      ] as const
                    ).map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => patchConfig({ watermarkPosition: pos.id })}
                        className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                          watermarkPosition === pos.id
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {configuratorTab === 'audio' && (
          <>
            {/* Layer A: Voiceover */}
            <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/55 p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Layer A · Voiceover (Multilingual v2)</span>
                </span>
              </div>

              <select
                value={voiceId}
                onChange={(e) =>
                  patchConfig({
                    voiceId: e.target.value as typeof voiceId,
                  })
                }
                aria-label="Select AI voiceover profile"
                className="w-full rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 focus:border-emerald-400 focus:outline-none"
              >
                {STUDIO_VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>

              {/* Language Support: English / Arabic / Bilingual */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'ar', label: 'Arabic' },
                    { id: 'bilingual', label: 'En + Ar Mix' },
                  ] as { id: VoiceLanguage; label: string }[]
                ).map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => patchConfig({ voiceLanguage: lang.id })}
                    className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                      voiceLanguage === lang.id
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>

              {/* Voice Speed Slider (0.8x - 1.2x) */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Voice Speed</span>
                  <span className="font-code font-semibold text-amber-300">
                    {voiceSpeed.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.2}
                  step={0.05}
                  value={voiceSpeed}
                  onChange={(e) =>
                    patchConfig({ voiceSpeed: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>

              {/* Auto-Pacing & Smart Trimming */}
              <div className="space-y-1.5">
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-2 text-[11px] text-slate-200">
                  <span>Auto-Pace Speech (Fit {Math.max(2, durationSec - 2)}s budget)</span>
                  <input
                    type="checkbox"
                    checked={autoPaceVoice}
                    onChange={(e) =>
                      patchConfig({ autoPaceVoice: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-emerald-500"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-2 text-[11px] text-slate-200">
                  <span>Smart Trim Reel to Voice (+1s outro)</span>
                  <input
                    type="checkbox"
                    checked={smartTrimToVoice}
                    onChange={(e) =>
                      patchConfig({ smartTrimToVoice: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-emerald-500"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() => void handlePreviewVoiceover()}
                disabled={isSynthPreviewing || voiceId === 'none'}
                className="inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSynthPreviewing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>
                  {isSynthPreviewing ? 'Synthesizing...' : 'Preview Audio'}
                </span>
              </button>
            </section>

            {/* Layer B: Background Music / Ambience + Auto-Ducking */}
            <section className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/55 p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Music2 className="h-3.5 w-3.5 text-amber-300" />
                  <span>Layer B · Music Mood</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleBgmPreview()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-amber-400"
                >
                  {isBgmPlaying ? (
                    <>
                      <Square className="h-2.5 w-2.5 text-rose-400" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-2.5 w-2.5 text-amber-300" />
                      <span>Listen Bed</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-1.5">
                {STUDIO_MUSIC_MOODS.map((m) => {
                  const active = musicMood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => patchConfig({ musicMood: m.id })}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-left transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/15'
                          : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-semibold text-white">
                          {m.label}
                        </p>
                        <p className="truncate text-[10px] text-slate-400">
                          {m.description}
                        </p>
                      </div>
                      <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-code text-[9px] font-semibold text-amber-300">
                        {m.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-slate-400">
                Auto-Ducking lowers background music by 60% via FFmpeg sidechain compression whenever voice speaks.
              </p>
            </section>

            {/* Layer C: Sound Effects & Broadcast Loudness */}
            <section className="rounded-xl border border-slate-800 bg-slate-950/55 p-3.5">
              <label className="flex cursor-pointer items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    Layer C · Synced Animation SFX (-15dB)
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Subtle transition whoosh + headline chime · 48kHz stereo · -14 LUFS
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={sfxEnabled}
                  onChange={(e) =>
                    patchConfig({ sfxEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>
            </section>
          </>
        )}

        {configuratorTab === 'export' && (
          <>
            <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/55 p-4">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-bold text-white">
                  Broadcast Output Settings
                </span>
              </div>

              {/* Resolution */}
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-slate-400">
                  Resolution (9:16 Vertical)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => patchConfig({ resolution: '1080p' })}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      resolution === '1080p'
                        ? 'border-emerald-400 bg-emerald-500/15'
                        : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                    }`}
                  >
                    <p className="text-xs font-bold text-white">1080p Reels</p>
                    <p className="font-code text-[10px] text-slate-400">
                      1080 × 1920
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => patchConfig({ resolution: '4k' })}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      resolution === '4k'
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                    }`}
                  >
                    <p className="text-xs font-bold text-white">4K Shorts</p>
                    <p className="font-code text-[10px] text-amber-300">
                      2160 × 3840
                    </p>
                  </button>
                </div>
              </div>

              {/* Format */}
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-slate-400">
                  Container Format
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => patchConfig({ exportFormat: 'mp4' })}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      exportFormat === 'mp4'
                        ? 'border-emerald-400 bg-emerald-500/15'
                        : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                    }`}
                  >
                    <p className="text-xs font-bold text-white">MP4 (Default)</p>
                    <p className="font-code text-[10px] text-slate-400">
                      H.264 CRF 18 · -14 LUFS
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => patchConfig({ exportFormat: 'gif' })}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      exportFormat === 'gif'
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                    }`}
                  >
                    <p className="text-xs font-bold text-white">Animated GIF</p>
                    <p className="font-code text-[10px] text-slate-400">
                      Palette Dither Loop
                    </p>
                  </button>
                </div>
              </div>

              {/* Duration & FPS */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Reel Duration</span>
                  <span className="font-code font-semibold text-emerald-300">
                    {durationSec}s · {fps}fps
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={30}
                  step={1}
                  value={durationSec}
                  onChange={(e) =>
                    patchConfig({ durationSec: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500"
                />
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {([60, 30] as const).map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => patchConfig({ fps: rate })}
                      className={`cursor-pointer rounded-lg border py-1.5 font-code text-[11px] font-semibold transition ${
                        fps === rate
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400'
                      }`}
                    >
                      {rate} FPS {rate === 60 ? '(Broadcast)' : '(Fast)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 font-code text-[10px] text-slate-300">
                Engine: {ffmpegAvailable ? 'FFmpeg H.264 + 3-Layer Audio Mixer' : 'Browser MediaRecorder'}
              </div>
            </section>

            {/* Primary Generate / Download CTA */}
            <div className="flex flex-col gap-2.5">
              {isRendering ? (
                <button
                  type="button"
                  onClick={onCancelRender}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/20 px-4 py-3 text-sm font-bold text-rose-200 transition hover:bg-rose-500/30"
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Rendering {renderProgress}% · Cancel</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGenerateReel}
                  className="flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-105"
                >
                  <Wand2 className="h-4 w-4" />
                  <span>Generate Broadcast Reel</span>
                </button>
              )}

              {renderedOutput && !isRendering && (
                <a
                  href={renderedOutput.downloadUrl}
                  download={renderedOutput.filename}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Latest ({renderedOutput.filename})</span>
                </a>
              )}
            </div>
          </>
        )}
      </div>

      {/* Collapsible My Reels History Drawer */}
      <div className="border-t border-slate-800/80 bg-slate-950/75 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setHistoryOpen((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold text-slate-300 hover:text-white"
        >
          <span className="inline-flex items-center gap-2">
            <History className="h-3.5 w-3.5 text-amber-300" />
            <span>My Reels ({projectHistory.length})</span>
          </span>
          {historyOpen ? (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {historyOpen && (
          <div className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {projectHistory.length === 0 ? (
              <p className="py-2 text-center text-[11px] text-slate-500">
                Generated reels will appear here for one-click reload.
              </p>
            ) : (
              projectHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      loadHistoryEntry(item);
                      addToast({
                        kind: 'info',
                        title: 'Loaded Reel Preset',
                        message: item.headline,
                      });
                    }}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <p className="truncate text-[11px] font-semibold text-slate-100">
                      {item.headline || item.title}
                    </p>
                    <p className="font-code text-[9px] text-slate-400">
                      {item.resolution} · {item.format.toUpperCase()} · {item.durationSec}s
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeHistoryEntry(item.id)}
                    aria-label="Delete reel history item"
                    className="cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
