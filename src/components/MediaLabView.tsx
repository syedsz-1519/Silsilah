import type { User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  deleteResearchReport,
  listMediaGenerations,
  listResearchReports,
  saveMediaGeneration,
  saveResearchReport,
  type CloudMediaGeneration,
  type CloudResearchReport,
} from '../lib/firestoreStudio';

interface MediaLabViewProps {
  user: User | null;
  onSendImageToReel: (dataUrl: string) => void;
  onSendImageToGenie: (dataUrl: string) => void;
  onSendScriptToReel: (payload: {
    prompt: string;
    headline: string;
    subtitle: string;
  }) => void;
}

type MediaLabTab = 'image' | 'video' | 'research';

export function MediaLabView({
  user,
  onSendImageToReel,
  onSendImageToGenie,
  onSendScriptToReel,
}: MediaLabViewProps) {
  const [tab, setTab] = useState<MediaLabTab>('image');

  // --- Image Studio State ---
  const [imgPrompt, setImgPrompt] = useState(
    'Architectural 9:16 editorial visual of an astrolabe glowing with emerald circuit traces inside an Islamic geometric library, dramatic warm lighting',
  );
  const [imgModel, setImgModel] = useState<
    'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1'
  >('gemini-3.1-flash-lite-image');
  const [imgRatio, setImgRatio] = useState<'9:16' | '16:9' | '1:1' | '3:4'>('9:16');
  const [imgSize, setImgSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [imgUseSearch, setImgUseSearch] = useState(false);
  const [imgSourceUrl, setImgSourceUrl] = useState<string | null>(null);
  const [imgSourceMime, setImgSourceMime] = useState<string>('image/png');
  const [imgOutputUrl, setImgOutputUrl] = useState<string | null>(null);
  const [imgOutputText, setImgOutputText] = useState('');
  const [imgBusy, setImgBusy] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  // --- Video Lab State (Omni Flash) ---
  const [vidPrompt, setVidPrompt] = useState(
    'Slow vertical camera glide past glowing emerald Arabic calligraphy carvings on dark marble with subtle volumetric golden dust.',
  );
  const [vidRatio, setVidRatio] = useState<'9:16' | '16:9'>('9:16');
  const [vidDuration, setVidDuration] = useState(8);
  const [vidResolution, setVidResolution] = useState<'360p' | '720p' | '1080p'>('720p');
  const [vidRefImages, setVidRefImages] = useState<{ data: string; mimeType: string }[]>(
    [],
  );
  const [vidUploadBase64, setVidUploadBase64] = useState<string | null>(null);
  const [vidInteractionId, setVidInteractionId] = useState<string | null>(null);
  const [vidFollowUpInput, setVidFollowUpInput] = useState('');
  const [vidOutputUrl, setVidOutputUrl] = useState<string | null>(null);
  const [vidBusy, setVidBusy] = useState(false);
  const [vidError, setVidError] = useState<string | null>(null);

  // --- Deep Research State ---
  const [resTopic, setResTopic] = useState(
    'Compare privacy-preserving AI governance models with classical Islamic ethics of Amanah (digital trust) and Maslahah (public benefit), structured for a 5-part Instagram Reel series.',
  );
  const [resCollabPlan, setResCollabPlan] = useState(true);
  const [resToolFilter, setResToolFilter] = useState<
    'all' | 'google_search' | 'url_context' | 'code_execution'
  >('all');
  const [resInteractionId, setResInteractionId] = useState<string | null>(null);
  const [resCloudDocId, setResCloudDocId] = useState<string | null>(null);
  const [resStatus, setResStatus] = useState<
    'idle' | 'planning' | 'in_progress' | 'completed' | 'failed'
  >('idle');
  const [resLogs, setResLogs] = useState<{ type: string; text: string }[]>([]);
  const [resMarkdown, setResMarkdown] = useState('');
  const [resRefineInput, setResRefineInput] = useState('');
  const [resFollowUpInput, setResFollowUpInput] = useState('');
  const [resError, setResError] = useState<string | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Saved Cloud History
  const [savedReports, setSavedReports] = useState<CloudResearchReport[]>([]);
  const [savedMedia, setSavedMedia] = useState<CloudMediaGeneration[]>([]);

  useEffect(() => {
    if (!user) {
      setSavedReports([]);
      setSavedMedia([]);
      return;
    }
    void listResearchReports(user.uid).then(setSavedReports).catch(() => {});
    void listMediaGenerations(user.uid).then(setSavedMedia).catch(() => {});
  }, [user]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    };
  }, []);

  // --- Image Handlers ---
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgSourceMime(file.type || 'image/png');
    const reader = new FileReader();
    reader.onload = () => setImgSourceUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleGenerateImage = async () => {
    if (!imgPrompt.trim()) return;
    setImgBusy(true);
    setImgError(null);
    try {
      const resp = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imgPrompt,
          modelId: imgModel,
          aspectRatio: imgRatio,
          imageSize: imgSize,
          useGoogleSearch: imgUseSearch,
          ...(imgSourceUrl
            ? {
                inputImageBase64: imgSourceUrl,
                inputImageMimeType: imgSourceMime,
              }
            : {}),
        }),
      });
      const data = (await resp.json()) as {
        imageDataUrl?: string;
        text?: string;
        error?: string;
      };
      if (!resp.ok || !data.imageDataUrl) {
        throw new Error(data.error || 'Image generation failed.');
      }
      setImgOutputUrl(data.imageDataUrl);
      setImgOutputText(data.text || '');

      if (user) {
        void saveMediaGeneration(user, {
          modality: 'image',
          title: imgPrompt.slice(0, 72),
          prompt: imgPrompt,
          aspectRatio: imgRatio,
          modelId: imgModel,
          notes: data.text || 'Generated in Silsilah Image Studio',
        })
          .then((saved) => setSavedMedia((prev) => [saved, ...prev]))
          .catch(() => {});
      }
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Image generation failed.');
    } finally {
      setImgBusy(false);
    }
  };

  // --- Video Handlers ---
  const handleAddVidRef = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || vidRefImages.length >= 6) return;
    const reader = new FileReader();
    reader.onload = () => {
      setVidRefImages((prev) => [
        ...prev.slice(0, 5),
        { data: String(reader.result), mimeType: file.type || 'image/png' },
      ]);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadSourceVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setVidUploadBase64(String(reader.result));
    reader.readAsDataURL(file);
  };

  const runVideoCall = async (promptToSend: string, prevId?: string | null) => {
    setVidBusy(true);
    setVidError(null);
    try {
      const resp = await fetch('/api/ai/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptToSend,
          aspectRatio: vidRatio,
          durationSec: vidDuration,
          resolution: vidResolution,
          referenceImages: prevId ? [] : vidRefImages,
          videoBase64: prevId ? undefined : vidUploadBase64,
          previousInteractionId: prevId || undefined,
        }),
      });
      const data = (await resp.json()) as {
        interactionId?: string;
        videoDataUrl?: string;
        error?: string;
      };
      if (!resp.ok || !data.videoDataUrl) {
        throw new Error(data.error || 'Video generation failed.');
      }
      setVidOutputUrl(data.videoDataUrl);
      if (data.interactionId) setVidInteractionId(data.interactionId);

      if (user) {
        void saveMediaGeneration(user, {
          modality: 'video',
          title: promptToSend.slice(0, 72),
          prompt: promptToSend,
          aspectRatio: vidRatio,
          modelId: 'gemini-omni-1.2-flash',
          notes: `Duration ${vidDuration}s · ${vidResolution}`,
        })
          .then((saved) => setSavedMedia((prev) => [saved, ...prev]))
          .catch(() => {});
      }
    } catch (err) {
      setVidError(err instanceof Error ? err.message : 'Omni Flash failed.');
    } finally {
      setVidBusy(false);
    }
  };

  // --- Deep Research Polling ---
  const pollResearch = (
    interactionId: string,
    isPlanningPhase: boolean,
    topicForSave: string,
    existingCloudId: string | null,
  ) => {
    if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);

    const tick = async () => {
      try {
        const resp = await fetch(`/api/ai/research/${encodeURIComponent(interactionId)}`);
        const data = (await resp.json()) as {
          status?: string;
          error?: string;
          reportMarkdown?: string;
          stepLogs?: { type: string; text: string }[];
        };
        if (!resp.ok) {
          throw new Error(data.error || 'Failed to poll research status.');
        }

        if (Array.isArray(data.stepLogs)) {
          setResLogs(data.stepLogs);
        }
        if (data.reportMarkdown) {
          setResMarkdown(data.reportMarkdown);
        }

        if (data.status === 'completed') {
          const finalStatus = isPlanningPhase ? 'planning' : 'completed';
          setResStatus(finalStatus);
          if (!isPlanningPhase && user && data.reportMarkdown) {
            void saveResearchReport(user, {
              id: existingCloudId ?? undefined,
              topic: topicForSave,
              interactionId,
              status: 'completed',
              reportMarkdown: data.reportMarkdown,
              summaryText: data.reportMarkdown.slice(0, 260),
            })
              .then((saved) => {
                setResCloudDocId(saved.id);
                setSavedReports((prev) => [
                  saved,
                  ...prev.filter((r) => r.id !== saved.id),
                ]);
              })
              .catch(() => {});
          }
          return;
        }

        if (data.status === 'failed') {
          setResStatus('failed');
          setResError(data.error || 'Deep Research failed.');
          return;
        }

        pollTimerRef.current = window.setTimeout(tick, 4500);
      } catch (err) {
        setResStatus('failed');
        setResError(err instanceof Error ? err.message : 'Polling failed.');
      }
    };

    pollTimerRef.current = window.setTimeout(tick, 2500);
  };

  const handleStartResearch = async () => {
    const topic = resTopic.trim();
    if (!topic) return;
    setResError(null);
    setResMarkdown('');
    setResLogs([]);
    setResCloudDocId(null);
    setResStatus('in_progress');

    try {
      const resp = await fetch('/api/ai/research/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          collaborativePlanning: resCollabPlan,
          toolFilter: resToolFilter,
        }),
      });
      const data = (await resp.json()) as {
        interactionId?: string;
        error?: string;
      };
      if (!resp.ok || !data.interactionId) {
        throw new Error(data.error || 'Could not start Deep Research.');
      }
      setResInteractionId(data.interactionId);
      pollResearch(data.interactionId, resCollabPlan, topic, null);
    } catch (err) {
      setResStatus('failed');
      setResError(
        err instanceof Error ? err.message : 'Failed to start Deep Research.',
      );
    }
  };

  const handleContinueResearch = async (
    mode: 'refine_plan' | 'approve_plan' | 'follow_up',
    inputText: string,
  ) => {
    if (!resInteractionId || !inputText.trim()) return;
    setResError(null);
    setResStatus('in_progress');
    try {
      const resp = await fetch('/api/ai/research/continue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previousInteractionId: resInteractionId,
          input: inputText.trim(),
          mode,
        }),
      });
      const data = (await resp.json()) as {
        interactionId?: string;
        error?: string;
      };
      if (!resp.ok || !data.interactionId) {
        throw new Error(data.error || 'Failed to continue research.');
      }
      // Update active interaction ID immediately per Dynamic Thread Continuation rule
      setResInteractionId(data.interactionId);
      if (mode === 'refine_plan') setResRefineInput('');
      if (mode === 'follow_up') setResFollowUpInput('');
      pollResearch(
        data.interactionId,
        mode === 'refine_plan',
        resTopic,
        resCloudDocId,
      );
    } catch (err) {
      setResStatus('failed');
      setResError(err instanceof Error ? err.message : 'Continuation failed.');
    }
  };

  const sendResearchToReel = () => {
    const cleanLines = resMarkdown
      .replace(/[#*`>]/g, '')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 12);
    const headline = cleanLines[0]?.slice(0, 52) || resTopic.slice(0, 52);
    const subtitle = cleanLines[1]?.slice(0, 84) || 'Research-backed Islamic-Tech insight';
    onSendScriptToReel({
      prompt: resMarkdown.slice(0, 500) || resTopic,
      headline,
      subtitle,
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
        <div>
          <h1 className="font-headline text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            AI Media & Deep Research Lab
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Generate or edit studio artwork, produce vertical AI video clips, and run autonomous multi-step research directly into Reel Studio.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { id: 'image', label: 'Image Studio', icon: ImageIcon },
              { id: 'video', label: 'Video Lab', icon: Film },
              { id: 'research', label: 'Deep Research', icon: BookOpen },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-white text-emerald-700 shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: IMAGE STUDIO */}
      {tab === 'image' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                Image Prompt
              </label>
              <textarea
                rows={4}
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#121319] dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Model
                </label>
                <select
                  value={imgModel}
                  onChange={(e) =>
                    setImgModel(
                      e.target.value as
                        | 'gemini-3.1-flash-lite-image'
                        | 'gemini-nano-banana-2.1',
                    )
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs text-zinc-900 dark:border-slate-700 dark:bg-[#121319] dark:text-zinc-100"
                >
                  <option value="gemini-3.1-flash-lite-image">
                    Flash Lite Image (Standard)
                  </option>
                  <option value="gemini-nano-banana-2.1">
                    Nano Banana 2.1 (Paid · 4K + Search)
                  </option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Aspect Ratio
                </label>
                <select
                  value={imgRatio}
                  onChange={(e) =>
                    setImgRatio(e.target.value as '9:16' | '16:9' | '1:1' | '3:4')
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs text-zinc-900 dark:border-slate-700 dark:bg-[#121319] dark:text-zinc-100"
                >
                  <option value="9:16">9:16 Vertical Reel</option>
                  <option value="16:9">16:9 Widescreen World</option>
                  <option value="1:1">1:1 Square</option>
                  <option value="3:4">3:4 Portrait</option>
                </select>
              </div>
            </div>

            {imgModel === 'gemini-nano-banana-2.1' && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-slate-700 dark:bg-[#121319]">
                <select
                  value={imgSize}
                  onChange={(e) => setImgSize(e.target.value as '1K' | '2K' | '4K')}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="1K">1K</option>
                  <option value="2K">2K</option>
                  <option value="4K">4K</option>
                </select>
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={imgUseSearch}
                    onChange={(e) => setImgUseSearch(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  <span>Google Web & Image Search</span>
                </label>
              </div>
            )}

            {/* Optional Source Image for Editing */}
            <div className="rounded-xl border border-dashed border-zinc-300 p-3 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  Reference Image (Optional for Edit)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-200 dark:bg-slate-800 dark:text-zinc-100">
                  <ImagePlus className="h-3 w-3" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {imgSourceUrl && (
                <div className="relative mt-2 inline-block">
                  <img
                    src={imgSourceUrl}
                    alt="Edit source"
                    className="h-24 rounded-lg object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImgSourceUrl(null)}
                    className="absolute -top-1.5 -right-1.5 cursor-pointer rounded-full bg-zinc-900 p-1 text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            {imgError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                {imgError}
              </div>
            )}

            <button
              type="button"
              disabled={imgBusy || !imgPrompt.trim()}
              onClick={() => void handleGenerateImage()}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950"
            >
              {imgBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              <span>
                {imgBusy
                  ? 'Synthesizing Image...'
                  : imgSourceUrl
                    ? 'Edit Image'
                    : 'Generate Image'}
              </span>
            </button>
          </div>

          {/* Image Result Canvas */}
          <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#1A1B22]">
            {imgOutputUrl ? (
              <div className="space-y-4">
                <div className="flex justify-center overflow-hidden rounded-xl bg-zinc-950 p-3">
                  <img
                    src={imgOutputUrl}
                    alt="Generated studio output"
                    className="max-h-[440px] rounded-lg object-contain"
                  />
                </div>
                {imgOutputText && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {imgOutputText}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <a
                    href={imgOutputUrl}
                    download="silsilah-studio-art.png"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-900 dark:text-zinc-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download PNG</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onSendImageToReel(imgOutputUrl)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Use in Reel Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVidRefImages([
                        { data: imgOutputUrl, mimeType: 'image/png' },
                      ]);
                      setTab('video');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-900 dark:text-zinc-100"
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>Animate in Video Lab</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendImageToGenie(imgOutputUrl)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-900 dark:text-zinc-100"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>Seed Genie 4 World</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[380px] flex-col items-center justify-center text-center text-zinc-400">
                <ImageIcon className="mb-3 h-10 w-10 text-emerald-500/70" />
                <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                  Generated Image Stage
                </p>
                <p className="mt-1 max-w-sm text-xs">
                  Create 9:16 portrait visuals, character concepts, or edit uploaded assets and bridge directly into Reel Studio.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: VIDEO LAB (OMNI FLASH) */}
      {tab === 'video' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                Omni Flash Video Prompt (`gemini-omni-1.2-flash`)
              </label>
              <textarea
                rows={4}
                value={vidPrompt}
                onChange={(e) => setVidPrompt(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#121319] dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-zinc-500">
                  Aspect
                </label>
                <select
                  value={vidRatio}
                  onChange={(e) => setVidRatio(e.target.value as '9:16' | '16:9')}
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-[#121319]"
                >
                  <option value="9:16">9:16</option>
                  <option value="16:9">16:9</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-zinc-500">
                  Duration ({vidDuration}s)
                </label>
                <input
                  type="range"
                  min={3}
                  max={15}
                  value={vidDuration}
                  onChange={(e) => setVidDuration(Number(e.target.value))}
                  className="mt-2 w-full accent-emerald-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-zinc-500">
                  Quality
                </label>
                <select
                  value={vidResolution}
                  onChange={(e) =>
                    setVidResolution(e.target.value as '360p' | '720p' | '1080p')
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-[#121319]"
                >
                  <option value="360p">360p</option>
                  <option value="720p">720p</option>
                  <option value="1080p">1080p</option>
                </select>
              </div>
            </div>

            {/* Reference Images & Video Upload */}
            <div className="space-y-2 rounded-xl border border-dashed border-zinc-300 p-3 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  Storyboard Images ({vidRefImages.length}/6)
                </span>
                <div className="flex gap-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold hover:bg-zinc-200 dark:bg-slate-800">
                    <ImagePlus className="h-3 w-3" />
                    <span>+ Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAddVidRef}
                      className="hidden"
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold hover:bg-zinc-200 dark:bg-slate-800">
                    <Upload className="h-3 w-3" />
                    <span>{vidUploadBase64 ? 'MP4 Loaded' : '+ MP4 Edit'}</span>
                    <input
                      type="file"
                      accept="video/mp4"
                      onChange={handleUploadSourceVideo}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              {vidRefImages.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {vidRefImages.map((img, i) => (
                    <div key={i} className="relative">
                      <img
                        src={img.data}
                        alt={`Ref ${i + 1}`}
                        className="h-14 w-14 rounded-lg object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setVidRefImages((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="absolute -top-1 -right-1 cursor-pointer rounded-full bg-black p-0.5 text-white"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {vidError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                {vidError}
              </div>
            )}

            <button
              type="button"
              disabled={vidBusy || !vidPrompt.trim()}
              onClick={() => void runVideoCall(vidPrompt, null)}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950"
            >
              {vidBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Film className="h-4 w-4" />
              )}
              <span>{vidBusy ? 'Rendering AI Video...' : 'Generate Video Clip'}</span>
            </button>

            {vidInteractionId && (
              <div className="space-y-2 border-t border-zinc-200 pt-3 dark:border-slate-800">
                <label className="block text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Multi-Turn Video Edit / Extend
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={vidFollowUpInput}
                    onChange={(e) => setVidFollowUpInput(e.target.value)}
                    placeholder="E.g., Extend this video: camera rises toward golden dome..."
                    className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-[#121319]"
                  />
                  <button
                    type="button"
                    disabled={vidBusy || !vidFollowUpInput.trim()}
                    onClick={() => void runVideoCall(vidFollowUpInput, vidInteractionId)}
                    className="cursor-pointer rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-center rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#1A1B22]">
            {vidOutputUrl ? (
              <div className="space-y-3">
                <div className="flex justify-center overflow-hidden rounded-xl bg-black p-2">
                  <video
                    src={vidOutputUrl}
                    controls
                    playsInline
                    loop
                    className="max-h-[460px] rounded-lg"
                  />
                </div>
                <div className="flex justify-end">
                  <a
                    href={vidOutputUrl}
                    download="silsilah-omni-clip.mp4"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download MP4</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[380px] flex-col items-center justify-center text-center text-zinc-400">
                <Film className="mb-3 h-10 w-10 text-emerald-500/70" />
                <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                  Omni Flash Video Stage
                </p>
                <p className="mt-1 max-w-sm text-xs">
                  Generate 9:16 reels from text, animate reference frames, or chain multi-turn extensions via Interactions API.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DEEP RESEARCH */}
      {tab === 'research' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                Research Brief (`deep-research-preview-04-2026`)
              </label>
              <textarea
                rows={4}
                value={resTopic}
                onChange={(e) => setResTopic(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#121319] dark:text-zinc-100"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-slate-700 dark:bg-[#121319]">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={resCollabPlan}
                  onChange={(e) => setResCollabPlan(e.target.checked)}
                  className="accent-emerald-600"
                />
                <span>Review Plan Before Executing</span>
              </label>

              <select
                value={resToolFilter}
                onChange={(e) =>
                  setResToolFilter(
                    e.target.value as
                      | 'all'
                      | 'google_search'
                      | 'url_context'
                      | 'code_execution',
                  )
                }
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Research Tools</option>
                <option value="google_search">Google Search Only</option>
                <option value="url_context">URL Context Only</option>
                <option value="code_execution">Code Execution Only</option>
              </select>
            </div>

            {resError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                {resError}
              </div>
            )}

            <button
              type="button"
              disabled={resStatus === 'in_progress' || !resTopic.trim()}
              onClick={() => void handleStartResearch()}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950"
            >
              {resStatus === 'in_progress' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              <span>
                {resStatus === 'in_progress'
                  ? 'Agent Researching...'
                  : 'Launch Deep Research'}
              </span>
            </button>

            {resLogs.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-slate-700 dark:bg-[#121319]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Live Agent Reasoning Log
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto text-[11px] text-zinc-600 dark:text-zinc-300">
                  {resLogs.map((log, i) => (
                    <div key={i} className="leading-snug">
                      <span className="font-code text-emerald-600 dark:text-emerald-400">
                        [{log.type}]
                      </span>{' '}
                      {log.text}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Saved Cloud Research Reports */}
            {savedReports.length > 0 && (
              <div className="space-y-2 border-t border-zinc-200 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-bold text-zinc-600 dark:text-zinc-300">
                  <span>Saved Cloud Reports ({savedReports.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      user && void listResearchReports(user.uid).then(setSavedReports)
                    }
                    className="cursor-pointer text-emerald-600 hover:underline"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto">
                  {savedReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-[#121319]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setResTopic(rep.topic);
                          setResMarkdown(rep.reportMarkdown);
                          setResInteractionId(rep.interactionId);
                          setResStatus('completed');
                        }}
                        className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium hover:text-emerald-600"
                      >
                        {rep.topic}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          user &&
                          void deleteResearchReport(user.uid, rep.id).then(() =>
                            setSavedReports((prev) =>
                              prev.filter((r) => r.id !== rep.id),
                            ),
                          )
                        }
                        aria-label="Delete report"
                        className="cursor-pointer text-rose-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#1A1B22]">
            {resStatus === 'planning' && (
              <div className="space-y-3 rounded-xl border border-emerald-500/35 bg-emerald-500/8 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Proposed Research Plan Ready
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleContinueResearch(
                        'approve_plan',
                        'Plan looks great — execute the full report.',
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Approve & Execute</span>
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={resRefineInput}
                    onChange={(e) => setResRefineInput(e.target.value)}
                    placeholder="Optional refinement (e.g., Focus more on Quranic ethics and technical benchmarks)..."
                    className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#121319]"
                  />
                  <button
                    type="button"
                    disabled={!resRefineInput.trim()}
                    onClick={() =>
                      void handleContinueResearch('refine_plan', resRefineInput)
                    }
                    className="cursor-pointer rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 disabled:opacity-50 dark:border-slate-700"
                  >
                    Refine Plan
                  </button>
                </div>
              </div>
            )}

            {resMarkdown ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-slate-800">
                  <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                    {resStatus === 'planning'
                      ? 'Draft Research Plan'
                      : 'Synthesized Research Report'}
                  </span>
                  <button
                    type="button"
                    onClick={sendResearchToReel}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
                  >
                    <span>Send Script to Reel Studio</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <pre className="max-h-[420px] overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {resMarkdown}
                </pre>

                {resStatus === 'completed' && resInteractionId && (
                  <div className="flex gap-2 border-t border-zinc-200 pt-3 dark:border-slate-800">
                    <input
                      type="text"
                      value={resFollowUpInput}
                      onChange={(e) => setResFollowUpInput(e.target.value)}
                      placeholder="Ask follow-up question on this report..."
                      className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#121319]"
                    />
                    <button
                      type="button"
                      disabled={!resFollowUpInput.trim()}
                      onClick={() =>
                        void handleContinueResearch('follow_up', resFollowUpInput)
                      }
                      className="cursor-pointer rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
                    >
                      Ask
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex min-h-[380px] flex-col items-center justify-center text-center text-zinc-400">
                <BookOpen className="mb-3 h-10 w-10 text-emerald-500/70" />
                <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                  Autonomous Deep Research Output
                </p>
                <p className="mt-1 max-w-sm text-xs">
                  Launch a multi-step investigation with Google Search and URL synthesis, then convert key insights directly into a 9:16 Reel script.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quiet Recent Assets Strip if signed in */}
      {savedMedia.length > 0 && (
        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-slate-800 dark:bg-[#1A1B22]">
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500">
            Recent Cloud Media History ({savedMedia.length})
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {savedMedia.slice(0, 4).map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-slate-700 dark:bg-[#121319]"
              >
                <div className="font-semibold text-zinc-800 dark:text-zinc-100 truncate">
                  {m.title}
                </div>
                <div className="mt-1 text-[11px] text-zinc-500">
                  {m.modality} · {m.aspectRatio} · {m.modelId}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
