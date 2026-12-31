import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpenCheck,
  Captions,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Film,
  GitBranch,
  History,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Music2,
  Palette,
  Pencil,
  Play,
  ShieldCheck,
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
import {
  CURATED_PARALLEL_MATN,
  resolveNarratorFromQuery,
  type ParallelMatnRecord,
} from '../data/classicalNarrators';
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
  serializeCaptionsToSrt,
  type CaptionCue,
  type CaptionSourceMode,
  type KaraokeStyleId,
} from '../engine/autoCaptions';
import { auth } from '../lib/firebase';
import { publishSharedChain } from '../lib/firestoreReels';
import {
  useReelStore,
  type CitationSourceType,
  type ConfiguratorTab,
  type VoiceLanguage,
} from '../store/useReelStore';
import type { ThemePalette } from '../types/animator';
import { IsnadVerificationBadge } from './IsnadVerificationBadge';
import { TemplateThumbnailCard } from './TemplateThumbnailCard';

interface ReelConfiguratorSidebarProps {
  onGenerateReel: () => void;
  onCancelRender: () => void;
  ffmpegAvailable: boolean;
  captions?: CaptionCue[];
  currentTimeSec?: number;
  onSeekTime?: (sec: number) => void;
  onOpenLineage?: () => void;
  onOpenDossier?: (initialQuery?: string) => void;
}

const STARTER_SOURCE_IDS = [
  'matn-quran-20-114',
  'matn-quran-94-5',
  'matn-niyyat-bukhari-1',
  'matn-knowledge-muslim-2699',
  'matn-ihsan-bukhari-50',
];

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
  captions = [],
  currentTimeSec = 0,
  onSeekTime,
  onOpenLineage,
  onOpenDossier,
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
    captionStyle,
    captionSourceMode,
    customCaptionText,
    chapters,
    citation,
    showCitationBadge,
    uthmaniLock,
    lineage,
    themeId,
    fontPairingId,
    arabicFont,
    watermarkEnabled,
    watermarkText,
    watermarkPosition,
    voiceId,
    voiceLanguage,
    voiceSpeed,
    voicePitch,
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
    updateChapter,
    applyDurationPreset,
    patchCitation,
    setLineage,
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
  const [isVerifyingCitation, setIsVerifyingCitation] = useState(false);
  const [copiedChainLink, setCopiedChainLink] = useState(false);
  const [publishingChain, setPublishingChain] = useState(false);
  const [openSections, setOpenSections] = useState<{
    chapters: boolean;
    templates: boolean;
    character: boolean;
  }>({
    chapters: false,
    templates: false,
    character: false,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const starterSources = useMemo(
    () =>
      STARTER_SOURCE_IDS.map((id) =>
        CURATED_PARALLEL_MATN.find((item) => item.id === id),
      ).filter((item): item is ParallelMatnRecord => Boolean(item)),
    [],
  );

  const matchedNarrator = useMemo(
    () =>
      citation.reference.trim()
        ? resolveNarratorFromQuery(citation.reference)
        : null,
    [citation.reference],
  );

  const activeTemplateName = useMemo(
    () =>
      GSAP_PRESET_TEMPLATES.find((t) => t.id === selectedTemplateId)?.name ??
      'Selected Template',
    [selectedTemplateId],
  );

  const handleApplyStarterSource = (item: ParallelMatnRecord) => {
    patchCitation({
      sourceType: item.sourceType,
      reference: item.reference,
      status: 'verified',
      arabicVerifiedText: item.arabicText,
      translationSnippet: item.translation,
      gradingLabel: item.grading,
      sourceUrl: item.sourceUrl,
      checkedAt: new Date().toISOString(),
    });
    patchConfig({
      arabicText: item.arabicText,
      uthmaniLock: true,
      ...(subtitle.trim() ? {} : { subtitle: item.translation }),
    });
    addToast({
      kind: 'success',
      title: 'Verified Source Loaded',
      message: `${item.reference} applied with RTL lock enabled.`,
    });
  };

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

  const handleVerifyCitation = async () => {
    if (citation.sourceType === 'none') {
      patchCitation({
        status: 'unverified',
        gradingLabel: 'Citation badge disabled',
        checkedAt: null,
      });
      return;
    }

    const refQuery = citation.reference.trim();
    if (!refQuery && !arabicText.trim()) {
      addToast({
        kind: 'warning',
        title: 'Enter a Reference',
        message: 'Provide a Surah:Ayah (e.g. 20:114) or Hadith book & number.',
      });
      return;
    }

    setIsVerifyingCitation(true);
    try {
      const resp = await fetch('/api/islamic/verify-citation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceType: citation.sourceType,
          reference: refQuery,
          arabicText,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: 'verified' | 'warning';
        sourceType?: CitationSourceType;
        reference?: string;
        arabicVerifiedText?: string;
        translationSnippet?: string;
        gradingLabel?: string;
        sourceUrl?: string;
        checkedAt?: string;
        error?: string;
      };

      if (!resp.ok || !data.ok) {
        patchCitation({
          status: 'warning',
          gradingLabel: data.error || 'Could not confirm source — check reference.',
          checkedAt: new Date().toISOString(),
        });
        addToast({
          kind: 'warning',
          title: 'Verification Needs Review',
          message: data.error || 'Verify Surah:Ayah or Hadith grading manually.',
        });
        return;
      }

      patchCitation({
        status: data.status ?? 'verified',
        sourceType: data.sourceType ?? citation.sourceType,
        reference: data.reference || refQuery,
        arabicVerifiedText: data.arabicVerifiedText || '',
        translationSnippet: data.translationSnippet || '',
        gradingLabel: data.gradingLabel || 'Verified reference',
        sourceUrl: data.sourceUrl || '',
        checkedAt: data.checkedAt || new Date().toISOString(),
      });

      addToast({
        kind: data.status === 'verified' ? 'success' : 'warning',
        title:
          data.status === 'verified'
            ? 'Source Verified'
            : 'Source Flagged for Review',
        message: `${data.reference || refQuery} · ${data.gradingLabel || ''}`,
      });
    } catch {
      addToast({
        kind: 'error',
        title: 'Citation Check Failed',
        message: 'Could not connect to /api/islamic/verify-citation.',
      });
    } finally {
      setIsVerifyingCitation(false);
    }
  };

  const handleCopySilsilahLink = async () => {
    const params = new URLSearchParams({
      silsilah: selectedTemplateId,
      dur: String(durationSec),
      origin: lineage.originTitle,
    });
    if (citation.sourceType !== 'none' && citation.reference.trim()) {
      params.set('cit', citation.reference.trim());
      params.set('src', citation.sourceType);
    }
    const shareUrl = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedChainLink(true);
      window.setTimeout(() => setCopiedChainLink(false), 2400);
      addToast({
        kind: 'success',
        title: 'Silsilah Attribution Link Copied',
        message: 'Share this URL to let creators remix with Isnad attribution.',
      });
    } catch {
      addToast({
        kind: 'info',
        title: 'Share URL Ready',
        message: shareUrl,
      });
    }
  };

  const handlePublishPublicChain = async () => {
    const user = auth.currentUser;
    if (!user) {
      addToast({
        kind: 'warning',
        title: 'Sign In Required',
        message: 'Sign in via Cloud Reels to publish a permanent public Silsilah chain ID.',
      });
      return;
    }
    setPublishingChain(true);
    try {
      const tpl = GSAP_PRESET_TEMPLATES.find((t) => t.id === selectedTemplateId);
      const published = await publishSharedChain(user, {
        title: projectName || headline || 'Silsilah Reel Chain',
        templateId: selectedTemplateId,
        engineId: tpl?.engineId ?? 'digital-scholar',
        themeId,
        durationSec,
        headline,
        subtitle,
        arabicText,
        codeSnippet: useReelStore.getState().codeSnippet,
        ctaLabel,
        citationRef: citation.reference,
        citationStatus: citation.status,
        attributionChain: lineage.attributionChain,
      });
      const chainUrl = `${window.location.origin}${window.location.pathname}?chainId=${encodeURIComponent(published.chainId)}`;
      await navigator.clipboard.writeText(chainUrl).catch(() => {});
      addToast({
        kind: 'success',
        title: 'Published Silsilah Chain',
        message: `Chain link copied (?chainId=${published.chainId}).`,
      });
    } catch (err) {
      addToast({
        kind: 'error',
        title: 'Chain Publish Failed',
        message: err instanceof Error ? err.message : 'Unable to publish shared chain.',
      });
    } finally {
      setPublishingChain(false);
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
            voicePitch,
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

  const handleDownloadSrt = () => {
    if (captions.length === 0) {
      addToast({
        kind: 'warning',
        title: 'No Captions to Export',
        message: 'Enable Burn-in Auto-Captions or enter narration lines first.',
      });
      return;
    }
    const srtContent = serializeCaptionsToSrt(captions);
    const slug =
      (projectName || headline || 'deentech-reel')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'deentech-reel';
    const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug}-captions.srt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    addToast({
      kind: 'success',
      title: 'Exported .srt Subtitles',
      message: `${captions.length} synced karaoke cues saved as ${slug}-captions.srt.`,
    });
  };

  const isRendering = renderStatus === 'rendering';

  const sourceReady =
    citation.sourceType === 'none' || citation.status === 'verified';
  const audioReady = voiceId !== 'none' || musicMood !== 'none';
  const contentReady = Boolean(headline.trim()) && sourceReady;
  const readinessChecks = [
    {
      id: 'source',
      label:
        citation.sourceType === 'none'
          ? 'Source citation optional'
          : citation.status === 'verified'
            ? `Source verified (${citation.reference || 'linked'})`
            : 'Verify citation source',
      ok: sourceReady,
      tab: 'content' as ConfiguratorTab,
    },
    {
      id: 'rtl',
      label: uthmaniLock
        ? 'Arabic Uthmani RTL locked'
        : 'Enable Arabic RTL lock',
      ok: uthmaniLock || !arabicText.trim(),
      tab: 'content' as ConfiguratorTab,
    },
    {
      id: 'captions',
      label: autoCaptionsEnabled
        ? `Auto-captions active (${captions.length} cues)`
        : 'Auto-captions disabled',
      ok: autoCaptionsEnabled,
      tab: 'content' as ConfiguratorTab,
    },
    {
      id: 'audio',
      label: audioReady
        ? `Audio set (${voiceId !== 'none' ? voiceId : musicMood})`
        : 'No voice or ambient bed selected',
      ok: audioReady,
      tab: 'audio' as ConfiguratorTab,
    },
  ];
  const passedReadinessCount = readinessChecks.filter((c) => c.ok).length;

  const TABS: {
    id: ConfiguratorTab;
    step: number;
    label: string;
    icon: typeof Wand2;
    ready: boolean;
  }[] = [
    { id: 'content', step: 1, label: 'Content', icon: Sparkles, ready: contentReady },
    { id: 'visuals', step: 2, label: 'Visuals', icon: Palette, ready: Boolean(themeId) },
    { id: 'audio', step: 3, label: 'Audio', icon: AudioLines, ready: audioReady },
    {
      id: 'export',
      step: 4,
      label: 'Export',
      icon: Film,
      ready: passedReadinessCount === readinessChecks.length,
    },
  ];

  const activeTabIndex = Math.max(
    0,
    TABS.findIndex((t) => t.id === configuratorTab),
  );
  const prevTab = activeTabIndex > 0 ? TABS[activeTabIndex - 1] : null;
  const nextTab = activeTabIndex < TABS.length - 1 ? TABS[activeTabIndex + 1] : null;

  return (
    <aside className="flex h-full flex-col border-b border-[#E5E3DC] bg-[#F3F1EC] text-[#18181B] lg:border-r lg:border-b-0 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE]">
      {/* Sidebar Header + Inline Project Name + Step Readiness Tabs */}
      <div className="border-b border-[#E5E3DC] px-4 pt-3.5 pb-3 dark:border-[#2F2F2C]">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-code text-[10px] font-semibold tabular-nums text-[#0F766E] dark:text-[#34D399]">
              Step {activeTabIndex + 1} of {TABS.length} · {passedReadinessCount}/{readinessChecks.length} checks ready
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
                className="w-full border-b border-[#0F766E] bg-transparent text-sm font-semibold text-[#18181B] focus:outline-none dark:border-[#34D399] dark:text-[#F4F3EE]"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingName(true)}
                className="group flex max-w-full cursor-pointer items-center gap-1.5 text-left"
                title="Click to rename project"
              >
                <span className="truncate text-sm font-semibold text-[#18181B] group-hover:text-[#0F766E] dark:text-[#F4F3EE] dark:group-hover:text-[#34D399]">
                  {projectName || 'Untitled Reel'}
                </span>
                <Pencil className="h-3 w-3 shrink-0 text-[#8D8B84] group-hover:text-[#0F766E] dark:group-hover:text-[#34D399]" />
              </button>
            )}
          </div>
          <span className="shrink-0 font-code text-[10px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
            {durationSec}s · {resolution}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Reel creation workflow steps"
          className="grid grid-cols-4 gap-1 rounded-xl border border-[#E5E3DC] bg-[#EAE7DF]/70 p-1 dark:border-[#2F2F2C] dark:bg-[#141413]"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = configuratorTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setConfiguratorTab(t.id)}
                className={`relative flex min-h-[34px] cursor-pointer items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#0F766E] shadow-2xs dark:bg-[#262623] dark:text-[#34D399]'
                    : 'text-[#6B6A65] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]'
                }`}
              >
                {t.ready && !active ? (
                  <Check className="h-3 w-3 shrink-0 text-[#0F766E] dark:text-[#34D399]" />
                ) : (
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                )}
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
            <section className="rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="saas-prompt-input"
                  className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]"
                >
                  AI Prompt &amp; Concept
                </label>
                <button
                  type="button"
                  onClick={() => void handleMagicEnhance()}
                  disabled={isEnhancing}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#0D655E] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#10B981] dark:text-[#042F2E]"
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
                className="w-full resize-none rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-2 text-xs leading-relaxed text-[#18181B] placeholder:text-[#8D8B84] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE] dark:placeholder:text-[#7C7B75]"
              />

              {/* Headline, Subtitle, Arabic */}
              <div className="mt-3 space-y-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                    Hook Headline
                  </label>
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => patchConfig({ headline: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#18181B] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                    Supporting Insight
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => patchConfig({ subtitle: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#18181B] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                      Arabic Verse / Calligraphy
                    </label>
                    <button
                      type="button"
                      onClick={() => patchConfig({ uthmaniLock: !uthmaniLock })}
                      className={`inline-flex cursor-pointer items-center gap-1 font-code text-[10px] font-semibold transition ${
                        uthmaniLock
                          ? 'text-[#0F766E] dark:text-[#34D399]'
                          : 'text-[#8D8B84] hover:text-[#18181B]'
                      }`}
                      title="Enforce RTL Unicode isolation and Uthmani script rendering"
                    >
                      <Lock className="h-3 w-3" />
                      <span>{uthmaniLock ? 'Uthmani RTL Locked' : 'RTL Lock Off'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    dir="rtl"
                    value={arabicText}
                    onChange={(e) => patchConfig({ arabicText: e.target.value })}
                    style={{
                      fontFamily: `'${arabicFont}', 'Amiri Quran', 'Amiri', serif`,
                      unicodeBidi: uthmaniLock ? 'isolate' : undefined,
                    }}
                    className="font-arabic w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-1.5 text-sm leading-relaxed text-[#8A6A00] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-amber-300"
                  />
                </div>
              </div>
            </section>

            {/* Sacred Source & Citation Verifier (with inline Isnad badge + Dossier link) */}
            <section className="space-y-3 rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  <BookOpenCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                  <span>Source &amp; Citation</span>
                </span>
                {citation.sourceType !== 'none' ? (
                  <IsnadVerificationBadge
                    tier={
                      citation.status === 'verified'
                        ? matchedNarrator?.reliabilityTier ??
                          (citation.sourceType === 'quran' ? 'mutawatir' : 'thiqah')
                        : 'review'
                    }
                    reliabilityLabel={
                      citation.gradingLabel ||
                      (citation.status === 'verified'
                        ? 'Verified reference'
                        : 'Awaiting citation check')
                    }
                    provenance="curated"
                    isPending={citation.status === 'unverified'}
                    verdictCount={matchedNarrator?.verdicts.length ?? 0}
                    teacherCount={matchedNarrator?.teachers.length ?? 0}
                    studentCount={matchedNarrator?.students.length ?? 0}
                    checkedAt={citation.checkedAt ?? undefined}
                  />
                ) : (
                  <span className="font-code text-[10px] text-[#8D8B84]">Optional</span>
                )}
              </div>

              {/* Quick 1-Click Verified Starter Sources */}
              <div className="space-y-1">
                <p className="text-[10px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                  Quick load verified source
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {starterSources.map((src) => {
                    const selected =
                      citation.reference.toLowerCase() === src.reference.toLowerCase();
                    const shortLabel = src.reference
                      .replace('Surah Ta-Ha (20:114)', 'Quran 20:114')
                      .replace('Surah Ash-Sharh (94:5–6)', 'Quran 94:5–6')
                      .replace('Sahih al-Bukhari ', 'Bukhari ')
                      .replace('Sahih Muslim ', 'Muslim ');
                    return (
                      <button
                        key={src.id}
                        type="button"
                        onClick={() => handleApplyStarterSource(src)}
                        className={`cursor-pointer rounded-md border px-2 py-0.5 font-code text-[10px] font-semibold transition whitespace-nowrap ${
                          selected
                            ? 'border-[#0F766E] bg-[#0F766E]/12 text-[#0F766E] dark:border-[#34D399] dark:bg-[#10B981]/15 dark:text-[#34D399]'
                            : 'border-[#E5E3DC] bg-[#FAF9F5] text-[#52524E] hover:border-[#0F766E]/50 hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#C5C3BC]'
                        }`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'quran', label: 'Quran' },
                    { id: 'hadith', label: 'Hadith' },
                    { id: 'scholar', label: 'Scholar' },
                    { id: 'none', label: 'None' },
                  ] as const
                ).map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() =>
                      patchCitation({
                        sourceType: src.id,
                        status: 'unverified',
                      })
                    }
                    className={`cursor-pointer rounded-lg border py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                      citation.sourceType === src.id
                        ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#34D399] dark:bg-[#10B981]/15 dark:text-[#34D399]'
                        : 'border-[#E5E3DC] bg-[#FAF9F5] text-[#6B6A65] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#A1A09A]'
                    }`}
                  >
                    {src.label}
                  </button>
                ))}
              </div>

              {citation.sourceType !== 'none' && (
                <>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={citation.reference}
                      onChange={(e) =>
                        patchCitation({
                          reference: e.target.value,
                          status: 'unverified',
                        })
                      }
                      placeholder={
                        citation.sourceType === 'quran'
                          ? 'Surah:Ayah (e.g. 20:114)'
                          : 'e.g. Sahih al-Bukhari 1'
                      }
                      className="min-w-0 flex-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#18181B] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleVerifyCitation()}
                      disabled={isVerifyingCitation}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#0D655E] disabled:opacity-50 whitespace-nowrap dark:bg-[#10B981] dark:text-[#042F2E]"
                    >
                      {isVerifyingCitation ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3 w-3" />
                      )}
                      <span>{isVerifyingCitation ? 'Checking...' : 'Verify Source'}</span>
                    </button>
                  </div>

                  {citation.gradingLabel && (
                    <div className="space-y-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] p-2.5 text-[11px] dark:border-[#2F2F2C] dark:bg-[#141413]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                          {citation.gradingLabel}
                        </span>
                        {citation.sourceUrl && (
                          <a
                            href={citation.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-code text-[10px] font-semibold text-[#0F766E] hover:underline dark:text-[#34D399]"
                          >
                            <span>Source</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>
                      {citation.translationSnippet && (
                        <p className="text-[11px] leading-relaxed text-[#52524E] dark:text-[#A1A09A]">
                          “{citation.translationSnippet}”
                        </p>
                      )}
                      {citation.arabicVerifiedText && (
                        <div className="flex items-center justify-between gap-2 border-t border-[#E5E3DC] pt-1.5 dark:border-[#2F2F2C]">
                          <span
                            dir="rtl"
                            style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                            className="truncate text-xs text-[#8A6A00] dark:text-amber-300"
                          >
                            {citation.arabicVerifiedText}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              patchConfig({
                                arabicText: citation.arabicVerifiedText,
                                uthmaniLock: true,
                              });
                              addToast({
                                kind: 'success',
                                title: 'Applied Uthmani Script',
                                message: 'Arabic verse & RTL lock updated on 9:16 stage.',
                              });
                            }}
                            className="shrink-0 cursor-pointer rounded-md border border-[#0F766E]/35 bg-[#0F766E]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0F766E] hover:bg-[#0F766E]/15 whitespace-nowrap dark:border-[#34D399]/35 dark:text-[#34D399]"
                          >
                            Apply Uthmani
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {onOpenDossier && (
                    <button
                      type="button"
                      onClick={() => onOpenDossier(citation.reference || headline)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#3953BD]/35 bg-[#3953BD]/8 px-3 py-2 text-left text-[11px] font-semibold text-[#3953BD] transition hover:bg-[#3953BD]/14 dark:border-[#B9C3FF]/35 dark:bg-[#3953BD]/18 dark:text-[#B9C3FF]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpenCheck className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {matchedNarrator
                            ? `Inspect ${matchedNarrator.name.replace(/^Imam\s+/, '').split(' ibn ')[0]} & Parallels`
                            : 'Open Narrator Bio & Parallels'}
                        </span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  )}
                </>
              )}
            </section>

            {/* Collapsible: Chapter Arc & Duration Presets */}
            <section className="rounded-xl border border-[#E5E3DC] bg-white dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <button
                type="button"
                onClick={() => toggleSection('chapters')}
                aria-expanded={openSections.chapters}
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  <Layers className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                  <span>Chapter Arc</span>
                </span>
                <span className="inline-flex items-center gap-2 font-code text-[11px] text-[#6B6A65] tabular-nums dark:text-[#A1A09A]">
                  <span>{durationSec}s · {chapters.length} scenes</span>
                  {openSections.chapters ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>

              {openSections.chapters && (
                <div className="space-y-2.5 border-t border-[#E5E3DC] px-3.5 pt-3 pb-3.5 dark:border-[#2F2F2C]">
              <div className="grid grid-cols-4 gap-1.5">
                {([15, 30, 45, 60] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => applyDurationPreset(sec)}
                    className={`cursor-pointer rounded-lg border py-1 font-code text-[11px] font-semibold transition tabular-nums ${
                      durationSec === sec
                        ? 'border-[#0F766E] bg-[#0F766E] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#042F2E]'
                        : 'border-[#E5E3DC] bg-[#FAF9F5] text-[#52524E] hover:border-[#0F766E]/50 dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#A1A09A]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {chapters.map((ch) => (
                  <div
                    key={ch.id}
                    className="space-y-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] p-2 dark:border-[#2F2F2C] dark:bg-[#141413]"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={ch.title}
                        onChange={(e) =>
                          updateChapter(ch.id, { title: e.target.value })
                        }
                        aria-label="Chapter title"
                        className="min-w-0 flex-1 bg-transparent text-[11px] font-semibold text-[#18181B] focus:outline-none dark:text-[#F4F3EE]"
                      />
                      <div className="flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-1.5 py-0.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
                        <input
                          type="number"
                          min={2}
                          max={45}
                          value={ch.durationSec}
                          onChange={(e) =>
                            updateChapter(ch.id, {
                              durationSec: Math.max(
                                2,
                                Math.min(45, Number(e.target.value) || 2),
                              ),
                            })
                          }
                          aria-label={`${ch.title} duration seconds`}
                          className="w-9 bg-transparent text-right font-code text-[11px] font-semibold text-[#0F766E] tabular-nums focus:outline-none dark:text-[#34D399]"
                        />
                        <span className="font-code text-[10px] text-[#8D8B84]">s</span>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={ch.summary}
                      onChange={(e) =>
                        updateChapter(ch.id, { summary: e.target.value })
                      }
                      placeholder="Scene beat summary..."
                      className="w-full bg-transparent text-[10px] text-[#6B6A65] focus:outline-none dark:text-[#A1A09A]"
                    />
                  </div>
                ))}
              </div>
                </div>
              )}
            </section>

            {/* Collapsible: Visual Template Selector */}
            <section className="rounded-xl border border-[#E5E3DC] bg-white dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <button
                type="button"
                onClick={() => toggleSection('templates')}
                aria-expanded={openSections.templates}
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  <Sparkles className="h-3.5 w-3.5 text-[#8A6A00] dark:text-[#E5C457]" />
                  <span>Visual Template</span>
                </span>
                <span className="inline-flex max-w-[55%] items-center gap-2 text-[11px] text-[#6B6A65] dark:text-[#A1A09A]">
                  <span className="truncate">{activeTemplateName}</span>
                  {openSections.templates ? (
                    <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                  )}
                </span>
              </button>

              {openSections.templates && (
              <div className="border-t border-[#E5E3DC] px-3.5 pt-3 pb-2.5 dark:border-[#2F2F2C]">
              <div className="flex gap-2.5 overflow-x-auto pb-1">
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
                        durationSec: Math.min(60, Math.max(15, tpl.durationSec)),
                      });
                      setLineage({
                        originTemplateId: tpl.id,
                        originTitle: tpl.name,
                        chainSlug: `silsilah-${tpl.engineId}`,
                        attributionChain: ['Silsilah Root Library', tpl.name],
                        remixDepth: 1,
                      });
                    }}
                  />
                ))}
              </div>
              </div>
              )}
            </section>

            {/* Collapsible: Consistent Character & Auto-Captions */}
            <section className="rounded-xl border border-[#E5E3DC] bg-white dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <button
                type="button"
                onClick={() => toggleSection('character')}
                aria-expanded={openSections.character}
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  <UserCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                  <span>Character &amp; Captions</span>
                </span>
                <span className="inline-flex items-center gap-2 font-code text-[11px] text-[#6B6A65] dark:text-[#A1A09A]">
                  <span>{autoCaptionsEnabled ? `Captions ON · ${captions.length}` : 'Captions OFF'}</span>
                  {openSections.character ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>

              {openSections.character && (
              <div className="space-y-3 border-t border-[#E5E3DC] p-3.5 dark:border-[#2F2F2C]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                  Consistent presenter avatar
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E5E3DC] bg-[#FAF9F5] px-2 py-1 text-[11px] font-medium text-[#18181B] transition hover:border-[#0F766E] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
                >
                  <ImagePlus className="h-3 w-3 text-[#8A6A00] dark:text-amber-300" />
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
                className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-2 text-xs text-[#18181B] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
              >
                {CONSISTENT_AVATARS.map((av) => (
                  <option key={av.id} value={av.id}>
                    {av.name} · {av.role} (Seed #{av.seed})
                  </option>
                ))}
              </select>

              {customAvatarDataUrl && (
                <div className="flex items-center justify-between rounded-lg border border-[#0F766E]/30 bg-[#0F766E]/5 px-2.5 py-1.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <div className="flex items-center gap-2">
                    <img
                      src={customAvatarDataUrl}
                      alt="Custom character reference"
                      className="h-7 w-7 rounded-full border border-[#0F766E] object-cover dark:border-amber-400"
                    />
                    <span className="text-[11px] font-medium text-[#0F766E] dark:text-emerald-300">
                      Custom portrait overlay active
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => patchConfig({ customAvatarDataUrl: null })}
                    className="cursor-pointer text-[11px] text-[#6B6A65] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:text-white"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* Auto-Captions Toggle */}
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-2 dark:border-[#2F2F2C] dark:bg-[#141413]">
                <span className="flex items-center gap-2 text-xs font-medium text-[#18181B] dark:text-[#F4F3EE]">
                  <Captions className="h-3.5 w-3.5 text-[#8A6A00] dark:text-amber-300" />
                  <span>Burn-in Auto-Captions</span>
                </span>
                <input
                  type="checkbox"
                  checked={autoCaptionsEnabled}
                  onChange={(e) =>
                    patchConfig({ autoCaptionsEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#0F766E] dark:accent-emerald-500"
                />
              </label>

              {/* Word-Level Kinetic Karaoke Inspector + .srt Export */}
              {autoCaptionsEnabled && (
                <div className="space-y-2.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] p-2.5 dark:border-[#2F2F2C] dark:bg-[#141413]">
                  <div className="space-y-1">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#6B6A65] dark:text-[#A1A09A]">
                      Karaoke Style
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'karaoke-gold', label: 'Gold Glow' },
                          { id: 'emerald-spot', label: 'Emerald Spot' },
                          { id: 'editorial-bar', label: 'Editorial Bar' },
                        ] as { id: KaraokeStyleId; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchConfig({ captionStyle: opt.id })}
                          className={`cursor-pointer rounded-md border px-1.5 py-1 text-[10px] font-semibold whitespace-nowrap shrink-0 transition ${
                            captionStyle === opt.id
                              ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#34D399] dark:bg-[#10B981]/15 dark:text-[#34D399]'
                              : 'border-[#E5E3DC] bg-white text-[#52524E] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#6B6A65] dark:text-[#A1A09A]">
                      Caption Source
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'script', label: 'Narration' },
                          { id: 'bilingual', label: 'Bilingual' },
                          { id: 'custom', label: 'Custom' },
                        ] as { id: CaptionSourceMode; label: string }[]
                      ).map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => patchConfig({ captionSourceMode: src.id })}
                          className={`cursor-pointer rounded-md border px-1.5 py-1 text-[10px] font-semibold whitespace-nowrap shrink-0 transition ${
                            captionSourceMode === src.id
                              ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#34D399] dark:bg-[#10B981]/15 dark:text-[#34D399]'
                              : 'border-[#E5E3DC] bg-white text-[#52524E] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A]'
                          }`}
                        >
                          {src.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {captionSourceMode === 'custom' && (
                    <textarea
                      value={customCaptionText}
                      onChange={(e) =>
                        patchConfig({ customCaptionText: e.target.value })
                      }
                      rows={3}
                      placeholder="Enter custom lines (one line per phrase; supports English & Arabic)..."
                      className="w-full resize-none rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-[11px] leading-relaxed text-[#18181B] placeholder:text-[#8D8B84] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#F4F3EE]"
                    />
                  )}

                  <div className="flex items-center justify-between pt-0.5">
                    <span className="font-code text-[10px] font-medium text-[#6B6A65] tabular-nums dark:text-[#A1A09A]">
                      {captions.length} synced cues · click to seek
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadSrt}
                      disabled={captions.length === 0}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#E5E3DC] bg-white px-2 py-1 text-[10px] font-semibold text-[#0F766E] transition hover:border-[#0F766E] disabled:opacity-50 whitespace-nowrap dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#34D399]"
                    >
                      <Download className="h-3 w-3" />
                      <span>Export .srt</span>
                    </button>
                  </div>

                  {captions.length > 0 && (
                    <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                      {captions.map((cue) => {
                        const isActiveCue =
                          currentTimeSec >= cue.startSec &&
                          currentTimeSec < cue.endSec;
                        return (
                          <button
                            key={cue.id}
                            type="button"
                            onClick={() => onSeekTime?.(cue.startSec)}
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2 py-1 text-left transition ${
                              isActiveCue
                                ? 'border-[#0F766E]/60 bg-[#0F766E]/10 dark:border-emerald-400/50 dark:bg-emerald-500/15'
                                : 'border-[#E5E3DC] bg-white hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#21211F]'
                            }`}
                          >
                            <span className="shrink-0 font-code text-[10px] text-[#6B6A65] tabular-nums dark:text-[#A1A09A]">
                              {cue.startSec.toFixed(1)}s–{cue.endSec.toFixed(1)}s
                            </span>
                            <span
                              dir={cue.isRtl ? 'rtl' : 'ltr'}
                              className={`min-w-0 flex-1 truncate text-[11px] font-medium ${
                                isActiveCue
                                  ? 'text-[#0F766E] dark:text-[#34D399]'
                                  : 'text-[#18181B] dark:text-[#F4F3EE]'
                              } ${cue.isRtl ? 'font-arabic text-right' : ''}`}
                            >
                              {cue.text}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              </div>
              )}
            </section>
          </>
        )}

        {configuratorTab === 'visuals' && (
          <>
            {/* 5 Curated Themes */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  Curated Theme Palette
                </span>
                <span className="text-[11px] font-medium text-[#0F766E] dark:text-[#34D399]">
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
                          ? 'border-[#0F766E] bg-[#0F766E]/8 dark:border-emerald-400 dark:bg-emerald-500/15'
                          : 'border-[#E5E3DC] bg-white hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:hover:border-[#444440]'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                          {pal.name}
                        </p>
                        <p className="text-[11px] text-[#6B6A65] dark:text-[#A1A09A]">
                          {pal.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {pal.swatchColors.map((hex, i) => (
                          <span
                            key={`${pal.id}-sw-${i}`}
                            className="h-5 w-5 rounded-md border border-black/10 dark:border-white/20"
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
            <section className="space-y-2 rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                <TypeIcon className="h-3.5 w-3.5 text-[#8A6A00] dark:text-amber-300" />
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
                          ? 'border-[#0F766E] bg-[#0F766E]/8 dark:border-amber-400/70 dark:bg-amber-400/10'
                          : 'border-[#E5E3DC] bg-[#FAF9F5] hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#141413]'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                          {pair.label}
                        </p>
                        <p className="text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                          {pair.sampleEn}
                        </p>
                      </div>
                      <span
                        className="text-sm font-bold text-[#8A6A00] dark:text-amber-300"
                        style={{ fontFamily: pair.arabicFont }}
                      >
                        {pair.sampleAr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Authenticity & RTL Script Lock */}
            <section className="space-y-2.5 rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                <span>Script &amp; Citation Guardrails</span>
              </span>
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-2 dark:border-[#2F2F2C] dark:bg-[#141413]">
                <div>
                  <p className="text-xs font-medium text-[#18181B] dark:text-[#F4F3EE]">
                    Uthmani Script &amp; RTL Isolate Lock
                  </p>
                  <p className="text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                    Prevents detached letters &amp; bidi reversal on export
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={uthmaniLock}
                  onChange={(e) =>
                    patchConfig({ uthmaniLock: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#0F766E] dark:accent-emerald-500"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-2 dark:border-[#2F2F2C] dark:bg-[#141413]">
                <div>
                  <p className="text-xs font-medium text-[#18181B] dark:text-[#F4F3EE]">
                    Show Citation Badge on 9:16 Stage
                  </p>
                  <p className="text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                    Renders verified Surah/Hadith seal inside safe zone
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={showCitationBadge}
                  onChange={(e) =>
                    patchConfig({ showCitationBadge: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#0F766E] dark:accent-emerald-500"
                />
              </label>
            </section>

            {/* Logo / Watermark Placement */}
            <section className="space-y-3 rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <label className="flex cursor-pointer items-center justify-between">
                <span className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  Show Brand Watermark
                </span>
                <input
                  type="checkbox"
                  checked={watermarkEnabled}
                  onChange={(e) =>
                    patchConfig({ watermarkEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#0F766E] dark:accent-emerald-500"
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
                    className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-1.5 font-code text-xs text-[#18181B] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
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
                            ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'border-[#E5E3DC] bg-[#FAF9F5] text-[#6B6A65] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#A1A09A]'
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
            <section className="space-y-3 rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  <Volume2 className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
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
                className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-2 text-xs text-[#18181B] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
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
                        ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'border-[#E5E3DC] bg-[#FAF9F5] text-[#6B6A65] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#A1A09A]'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>

              {/* Voice Speed Slider (0.8x - 1.2x) */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-[#6B6A65] dark:text-[#A1A09A]">Voice Speed</span>
                  <span className="font-code font-semibold text-[#0F766E] tabular-nums dark:text-amber-300">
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
                  className="w-full accent-[#0F766E] dark:accent-emerald-500"
                />
              </div>

              {/* Voice Pitch Slider (0.5x - 2.0x) */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-[#6B6A65] dark:text-[#A1A09A]">Voice Pitch (Emotional Depth)</span>
                  <span className="font-code font-semibold text-[#0F766E] tabular-nums dark:text-amber-300">
                    {Math.max(0.5, Math.min(2.0, voicePitch)).toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={Math.max(0.5, Math.min(2.0, voicePitch))}
                  aria-label="Voice Pitch"
                  onChange={(e) =>
                    patchConfig({ voicePitch: Number(e.target.value) })
                  }
                  className="w-full accent-[#0F766E] dark:accent-emerald-500"
                />
              </div>

              {/* Auto-Pacing & Smart Trimming */}
              <div className="space-y-1.5">
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-2 text-[11px] text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]">
                  <span>Auto-Pace Speech (Fit {Math.max(2, durationSec - 2)}s budget)</span>
                  <input
                    type="checkbox"
                    checked={autoPaceVoice}
                    onChange={(e) =>
                      patchConfig({ autoPaceVoice: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#0F766E] dark:accent-emerald-500"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-2 text-[11px] text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]">
                  <span>Smart Trim Reel to Voice (+1s outro)</span>
                  <input
                    type="checkbox"
                    checked={smartTrimToVoice}
                    onChange={(e) =>
                      patchConfig({ smartTrimToVoice: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#0F766E] dark:accent-emerald-500"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() => void handlePreviewVoiceover()}
                disabled={isSynthPreviewing || voiceId === 'none'}
                className="inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#0F766E]/35 bg-[#0F766E]/10 px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300"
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
            <section className="space-y-2.5 rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  <Music2 className="h-3.5 w-3.5 text-[#8A6A00] dark:text-amber-300" />
                  <span>Layer B · Music Mood</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleBgmPreview()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E5E3DC] bg-[#FAF9F5] px-2 py-1 text-[10px] font-semibold text-[#18181B] hover:border-[#0F766E] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
                >
                  {isBgmPlaying ? (
                    <>
                      <Square className="h-2.5 w-2.5 text-rose-500" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-2.5 w-2.5 text-[#0F766E] dark:text-amber-300" />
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
                          ? 'border-[#0F766E] bg-[#0F766E]/8 dark:border-emerald-400 dark:bg-emerald-500/15'
                          : 'border-[#E5E3DC] bg-[#FAF9F5] hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#141413]'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                          {m.label}
                        </p>
                        <p className="truncate text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                          {m.description}
                        </p>
                      </div>
                      <span className="shrink-0 font-code text-[10px] font-medium text-[#8A6A00] dark:text-amber-300">
                        {m.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                Auto-Ducking lowers background music by 60% via FFmpeg sidechain compression whenever voice speaks.
              </p>
            </section>

            {/* Layer C: Sound Effects & Broadcast Loudness */}
            <section className="rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <label className="flex cursor-pointer items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                    Layer C · Synced Animation SFX (-15dB)
                  </p>
                  <p className="text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                    Subtle transition whoosh + headline chime · 48kHz stereo · -14 LUFS
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={sfxEnabled}
                  onChange={(e) =>
                    patchConfig({ sfxEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#0F766E] dark:accent-emerald-500"
                />
              </label>
            </section>
          </>
        )}

        {configuratorTab === 'export' && (
          <>
            {/* Pre-Export Readiness Checklist */}
            <section className="space-y-2.5 rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                  <span>Pre-Export Readiness</span>
                </span>
                <span className="font-code text-[11px] font-semibold tabular-nums text-[#0F766E] dark:text-[#34D399]">
                  {passedReadinessCount}/{readinessChecks.length} ready
                </span>
              </div>
              <ul className="divide-y divide-[#E5E3DC] text-xs dark:divide-[#2F2F2C]">
                {readinessChecks.map((check) => (
                  <li
                    key={check.id}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      {check.ok ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#0F766E] dark:text-[#34D399]" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                      )}
                      <span
                        className={`truncate text-[11px] ${
                          check.ok
                            ? 'text-[#18181B] dark:text-[#F4F3EE]'
                            : 'font-medium text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        {check.label}
                      </span>
                    </span>
                    {!check.ok && (
                      <button
                        type="button"
                        onClick={() => setConfiguratorTab(check.tab)}
                        className="shrink-0 cursor-pointer text-[11px] font-semibold text-[#0F766E] hover:underline dark:text-[#34D399]"
                      >
                        Fix
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-4 rounded-xl border border-[#E5E3DC] bg-white p-4 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#0F766E] dark:text-[#34D399]" />
                <span className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  Broadcast Output Settings
                </span>
              </div>

              {/* Broadcast Export Profile */}
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                  Broadcast Export Profile (9:16 Vertical)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({
                        resolution: '1080p',
                        exportFormat: exportFormat === 'gif' ? 'gif' : 'mp4',
                      })
                    }
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      resolution === '1080p' && exportFormat !== 'mov'
                        ? 'border-[#0F766E] bg-[#0F766E]/8 dark:border-emerald-400 dark:bg-emerald-500/15'
                        : 'border-[#E5E3DC] bg-[#FAF9F5] hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#141413]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">1080p Reels</p>
                    <p className="font-code text-[10px] text-[#6B6A65] tabular-nums dark:text-[#A1A09A]">
                      1080 × 1920 · H.264
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({
                        resolution: '4k',
                        exportFormat: exportFormat === 'gif' ? 'gif' : 'mp4',
                      })
                    }
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      resolution === '4k' && exportFormat !== 'mov'
                        ? 'border-[#0F766E] bg-[#0F766E]/8 dark:border-amber-400 dark:bg-amber-400/15'
                        : 'border-[#E5E3DC] bg-[#FAF9F5] hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#141413]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">4K Shorts</p>
                    <p className="font-code text-[10px] text-[#8A6A00] tabular-nums dark:text-amber-300">
                      2160 × 3840 · H.264
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({
                        resolution: '4k',
                        fps: 60,
                        exportFormat: 'mov',
                      })
                    }
                    className={`col-span-2 cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      exportFormat === 'mov'
                        ? 'border-[#0F766E] bg-[#0F766E]/10 dark:border-emerald-400 dark:bg-emerald-500/15'
                        : 'border-[#E5E3DC] bg-[#FAF9F5] hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#141413]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                        4K 60fps ProRes 422 HQ Master
                      </p>
                      <span className="font-code text-[10px] font-semibold text-[#0F766E] whitespace-nowrap dark:text-[#34D399]">
                        10-bit 4:2:2 · .MOV
                      </span>
                    </div>
                    <p className="mt-0.5 font-code text-[10px] text-[#6B6A65] tabular-nums dark:text-[#A1A09A]">
                      2160 × 3840 · 60fps · prores_ks · PCM 48kHz
                    </p>
                  </button>
                </div>
              </div>

              {/* Format */}
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                  Container Format
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => patchConfig({ exportFormat: 'mp4' })}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      exportFormat === 'mp4'
                        ? 'border-[#0F766E] bg-[#0F766E]/8 dark:border-emerald-400 dark:bg-emerald-500/15'
                        : 'border-[#E5E3DC] bg-[#FAF9F5] hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#141413]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">MP4</p>
                    <p className="font-code text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                      H.264 CRF 18
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => patchConfig({ exportFormat: 'mov' })}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      exportFormat === 'mov'
                        ? 'border-[#0F766E] bg-[#0F766E]/8 dark:border-emerald-400 dark:bg-emerald-500/15'
                        : 'border-[#E5E3DC] bg-[#FAF9F5] hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#141413]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">MOV</p>
                    <p className="font-code text-[10px] text-[#0F766E] dark:text-emerald-300">
                      ProRes 422 HQ
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => patchConfig({ exportFormat: 'gif' })}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      exportFormat === 'gif'
                        ? 'border-[#0F766E] bg-[#0F766E]/8 dark:border-amber-400 dark:bg-amber-400/15'
                        : 'border-[#E5E3DC] bg-[#FAF9F5] hover:border-[#C8C5BC] dark:border-[#2F2F2C] dark:bg-[#141413]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">GIF</p>
                    <p className="font-code text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                      Palette Loop
                    </p>
                  </button>
                </div>
              </div>

              {/* Duration & FPS */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-[#6B6A65] dark:text-[#A1A09A]">Reel Duration (9:16)</span>
                  <span className="font-code font-semibold text-[#0F766E] tabular-nums dark:text-emerald-300">
                    {durationSec}s · {(durationSec * fps).toLocaleString()} frames
                  </span>
                </div>
                <div className="mb-2 grid grid-cols-4 gap-1.5">
                  {([15, 30, 45, 60] as const).map((sec) => (
                    <button
                      key={`exp-dur-${sec}`}
                      type="button"
                      onClick={() => applyDurationPreset(sec)}
                      className={`cursor-pointer rounded-lg border py-1 font-code text-[11px] font-semibold transition tabular-nums ${
                        durationSec === sec
                          ? 'border-[#0F766E] bg-[#0F766E] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#042F2E]'
                          : 'border-[#E5E3DC] bg-[#FAF9F5] text-[#52524E] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#A1A09A]'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={1}
                  value={durationSec}
                  onChange={(e) =>
                    patchConfig({ durationSec: Number(e.target.value) })
                  }
                  className="w-full accent-[#0F766E] dark:accent-emerald-500"
                />
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {([60, 30] as const).map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => patchConfig({ fps: rate })}
                      className={`cursor-pointer rounded-lg border py-1.5 font-code text-[11px] font-semibold transition ${
                        fps === rate
                          ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'border-[#E5E3DC] bg-[#FAF9F5] text-[#6B6A65] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#A1A09A]'
                      }`}
                    >
                      {rate} FPS {rate === 60 ? '(Broadcast)' : '(Fast)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-2 font-code text-[10px] text-[#6B6A65] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#A1A09A]">
                {exportFormat === 'mov'
                  ? ffmpegAvailable
                    ? 'Engine: FFmpeg Apple ProRes 422 HQ (yuv422p10le) + PCM 48kHz (-14 LUFS)'
                    : 'ProRes 422 HQ (.mov) requires server FFmpeg (currently offline).'
                  : `Engine: ${ffmpegAvailable ? 'FFmpeg H.264 + 3-Layer Audio Mixer' : 'Browser MediaRecorder'}`}
              </div>
            </section>

            {/* Silsilah Lineage (Isnad) & Shareable Attribution */}
            <section className="space-y-2.5 rounded-xl border border-[#E5E3DC] bg-white p-3.5 dark:border-[#2F2F2C] dark:bg-[#21211F]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  <GitBranch className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                  <span>Silsilah Chain (Isnad)</span>
                </span>
                <span className="font-code text-[10px] text-[#6B6A65] tabular-nums dark:text-[#A1A09A]">
                  Depth #{lineage.remixDepth}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#52524E] dark:text-[#A1A09A]">
                {lineage.attributionChain.join(' → ')}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopySilsilahLink()}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-1.5 text-[11px] font-semibold text-[#18181B] transition hover:border-[#0F766E] whitespace-nowrap dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
                >
                  {copiedChainLink ? (
                    <Check className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                  )}
                  <span>{copiedChainLink ? 'Link Copied' : 'Copy Silsilah Link'}</span>
                </button>
                <button
                  type="button"
                  disabled={publishingChain}
                  onClick={() => void handlePublishPublicChain()}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#0F766E]/35 bg-[#0F766E]/10 px-3 py-1.5 text-[11px] font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 disabled:opacity-50 whitespace-nowrap dark:border-[#34D399]/35 dark:text-[#34D399]"
                >
                  {publishingChain ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <GitBranch className="h-3 w-3" />
                  )}
                  <span>Publish Chain</span>
                </button>
              </div>
              {onOpenLineage && (
                <button
                  type="button"
                  onClick={onOpenLineage}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#3953BD]/35 bg-[#3953BD]/10 px-3 py-1.5 text-[11px] font-semibold text-[#3953BD] transition hover:bg-[#3953BD]/15 whitespace-nowrap dark:border-[#B9C3FF]/35 dark:bg-[#B9C3FF]/10 dark:text-[#B9C3FF] dark:hover:bg-[#B9C3FF]/15"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>Explore Lineage Tree</span>
                </button>
              )}
            </section>

            {/* Primary Generate / Download CTA */}
            <div className="flex flex-col gap-2.5">
              {isRendering ? (
                <button
                  type="button"
                  onClick={onCancelRender}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500/45 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-200"
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Rendering {renderProgress}% · Cancel</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={exportFormat === 'mov' && !ffmpegAvailable}
                  onClick={onGenerateReel}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0D655E] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
                >
                  <Wand2 className="h-4 w-4" />
                  <span>
                    {exportFormat === 'mov'
                      ? 'Generate 4K ProRes MOV'
                      : 'Generate Broadcast Reel'}
                  </span>
                </button>
              )}

              {renderedOutput && !isRendering && (
                <a
                  href={renderedOutput.downloadUrl}
                  download={renderedOutput.filename}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#0F766E]/35 bg-[#0F766E]/10 px-4 py-2.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Latest ({renderedOutput.filename})</span>
                </a>
              )}
            </div>
          </>
        )}
      </div>

      {/* Guided Step Navigation Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[#E5E3DC] bg-white/90 px-4 py-2.5 dark:border-[#2F2F2C] dark:bg-[#1B1B19]">
        {prevTab ? (
          <button
            type="button"
            onClick={() => setConfiguratorTab(prevTab.id)}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-1.5 text-xs font-semibold text-[#18181B] transition hover:border-[#0F766E] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{prevTab.label}</span>
          </button>
        ) : (
          <span className="font-code text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
            Start here
          </span>
        )}

        {nextTab ? (
          <button
            type="button"
            onClick={() => setConfiguratorTab(nextTab.id)}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E]"
          >
            <span>Next: {nextTab.label}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={isRendering ? onCancelRender : onGenerateReel}
            disabled={!isRendering && exportFormat === 'mov' && !ffmpegAvailable}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0D655E] disabled:opacity-50 dark:bg-[#10B981] dark:text-[#042F2E]"
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>{isRendering ? `${renderProgress}%` : 'Generate Reel'}</span>
          </button>
        )}
      </div>

      {/* Collapsible My Reels History Drawer */}
      <div className="border-t border-[#E5E3DC] bg-[#EAE7DF]/45 px-4 py-2.5 dark:border-[#2F2F2C] dark:bg-[#141413]/75">
        <button
          type="button"
          onClick={() => setHistoryOpen((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold text-[#52524E] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]"
        >
          <span className="inline-flex items-center gap-2">
            <History className="h-3.5 w-3.5 text-[#0F766E] dark:text-amber-300" />
            <span>My Reels ({projectHistory.length})</span>
          </span>
          {historyOpen ? (
            <ChevronDown className="h-4 w-4 text-[#8D8B84]" />
          ) : (
            <ChevronUp className="h-4 w-4 text-[#8D8B84]" />
          )}
        </button>

        {historyOpen && (
          <div className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {projectHistory.length === 0 ? (
              <p className="py-2 text-center text-[11px] text-[#6B6A65] dark:text-[#8E8D87]">
                Generated reels will appear here for one-click reload.
              </p>
            ) : (
              projectHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-2 dark:border-[#2F2F2C] dark:bg-[#21211F]"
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
                    <p className="truncate text-[11px] font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                      {item.headline || item.title}
                    </p>
                    <p className="font-code text-[9px] text-[#6B6A65] tabular-nums dark:text-[#A1A09A]">
                      {item.resolution} · {item.format.toUpperCase()} · {item.durationSec}s
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeHistoryEntry(item.id)}
                    aria-label="Delete reel history item"
                    className="cursor-pointer rounded p-1 text-[#8D8B84] hover:bg-[#F3F1EC] hover:text-rose-600 dark:hover:bg-[#2B2B28] dark:hover:text-rose-400"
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
