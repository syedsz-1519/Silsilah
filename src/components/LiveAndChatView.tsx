import type { User } from 'firebase/auth';
import {
  ArrowRight,
  ExternalLink,
  FileAudio,
  Globe,
  Languages,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  appendChatMessage,
  deleteChatThread,
  listChatMessages,
  listChatThreads,
  upsertChatThread,
  type CloudChatThread,
} from '../lib/firestoreStudio';

interface LiveAndChatViewProps {
  user: User | null;
  onSendScriptToReel: (payload: {
    prompt: string;
    headline: string;
    subtitle: string;
  }) => void;
}

type HubSubTab = 'voice' | 'translate' | 'transcribe' | 'chat';

interface VoiceItem {
  id: string;
  displayName: string;
  gender: string;
  languageCode: string;
}

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  modelId: string;
  sources?: { title: string; uri: string }[];
}

const TARGET_LANGUAGES = [
  { code: 'ar', label: 'Arabic (العربية)' },
  { code: 'ur', label: 'Urdu (اردو)' },
  { code: 'id', label: 'Indonesian (Bahasa)' },
  { code: 'tr', label: 'Turkish (Türkçe)' },
  { code: 'ms', label: 'Malay (Bahasa Melayu)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'en', label: 'English' },
  { code: 'de', label: 'German (Deutsch)' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
];

function float32ToPcm16Base64(input: Float32Array): string {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i += 1) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function pcm24kBase64ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = Math.floor(binary.length / 2);
  const ab = new ArrayBuffer(len * 4);
  const out = new Float32Array(ab);
  for (let i = 0; i < len; i += 1) {
    const lo = binary.charCodeAt(i * 2);
    const hi = binary.charCodeAt(i * 2 + 1);
    let val = (hi << 8) | lo;
    if (val >= 0x8000) val -= 0x10000;
    out[i] = val / 32768;
  }
  return out;
}

export function LiveAndChatView({
  user,
  onSendScriptToReel,
}: LiveAndChatViewProps) {
  const [subTab, setSubTab] = useState<HubSubTab>('chat');

  // --- Shared Live Audio Refs ---
  const wsRef = useRef<WebSocket | null>(null);
  const inAudioCtxRef = useRef<AudioContext | null>(null);
  const outAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const scheduledSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const [voices, setVoices] = useState<VoiceItem[]>([
    { id: 'Zephyr', displayName: 'Zephyr', gender: 'neutral', languageCode: 'en-US' },
    { id: 'Puck', displayName: 'Puck', gender: 'male', languageCode: 'en-US' },
    { id: 'Charon', displayName: 'Charon', gender: 'male', languageCode: 'en-US' },
    { id: 'Kore', displayName: 'Kore', gender: 'female', languageCode: 'en-US' },
    { id: 'Fenrir', displayName: 'Fenrir', gender: 'male', languageCode: 'en-US' },
  ]);

  // Live Voice State
  const [selectedVoice, setSelectedVoice] = useState('Zephyr');
  const [thinkingLevel, setThinkingLevel] = useState<
    'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH'
  >('MINIMAL');
  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [liveModeActive, setLiveModeActive] = useState<'chat' | 'translate' | 'transcribe' | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveInputTranscripts, setLiveInputTranscripts] = useState<string[]>([]);
  const [liveOutputTranscripts, setLiveOutputTranscripts] = useState<string[]>([]);
  const [liveToolLog, setLiveToolLog] = useState<string[]>([]);
  const [interactionBusy, setInteractionBusy] = useState(false);
  const [liveTextInput, setLiveTextInput] = useState('');

  // Live Translate State
  const [targetLang, setTargetLang] = useState('ar');
  const [mirrorVoice, setMirrorVoice] = useState(true);

  // Live / File Transcription State
  const [interimText, setInterimText] = useState('');
  const [committedTranscript, setCommittedTranscript] = useState('');
  const [uploadTranscribing, setUploadTranscribing] = useState(false);

  // Grounded Chat State
  const [chatModel, setChatModel] = useState<
    'gemini-4-hydrogen' | 'gemini-3.1-flash-lite' | 'gemini-4-neon' | 'gemini-4-carbon'
  >('gemini-4-hydrogen');
  const [chatUseSearch, setChatUseSearch] = useState(true);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [threads, setThreads] = useState<CloudChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  // Discover preset voices via server
  useEffect(() => {
    fetch('/api/ai/voices')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { voices?: VoiceItem[] } | null) => {
        if (data?.voices && data.voices.length > 0) {
          setVoices(data.voices);
        }
      })
      .catch(() => {});
  }, []);

  // Load Firestore threads if authenticated
  useEffect(() => {
    if (!user) {
      setThreads([]);
      setActiveThreadId(null);
      return;
    }
    void listChatThreads(user.uid).then(setThreads).catch(() => {});
  }, [user]);

  const stopAudioQueue = useCallback(() => {
    scheduledSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Ignore
      }
    });
    scheduledSourcesRef.current = [];
    if (outAudioCtxRef.current) {
      nextStartTimeRef.current = outAudioCtxRef.current.currentTime;
    }
  }, []);

  const stopLiveSession = useCallback(() => {
    stopAudioQueue();
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inAudioCtxRef.current) {
      void inAudioCtxRef.current.close().catch(() => {});
      inAudioCtxRef.current = null;
    }
    if (outAudioCtxRef.current) {
      void outAudioCtxRef.current.close().catch(() => {});
      outAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'stop' }));
        }
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
    setLiveStatus('idle');
    setLiveModeActive(null);
    setInteractionBusy(false);
  }, [stopAudioQueue]);

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, [stopLiveSession]);

  const schedule24kPcmPlayback = useCallback((base64Pcm: string) => {
    const ctx = outAudioCtxRef.current;
    if (!ctx) return;
    const floats = pcm24kBase64ToFloat32(base64Pcm);
    const buffer = ctx.createBuffer(1, floats.length, 24000);
    buffer.copyToChannel(floats, 0);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
    src.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    scheduledSourcesRef.current.push(src);
    src.onended = () => {
      scheduledSourcesRef.current = scheduledSourcesRef.current.filter(
        (s) => s !== src,
      );
    };
  }, []);

  const startLiveSession = async (mode: 'chat' | 'translate' | 'transcribe') => {
    stopLiveSession();
    setLiveError(null);
    setLiveStatus('connecting');
    setLiveModeActive(mode);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const inCtx = new AudioContext({ sampleRate: 16000 });
      inAudioCtxRef.current = inCtx;
      if (mode !== 'transcribe') {
        const outCtx = new AudioContext({ sampleRate: 24000 });
        outAudioCtxRef.current = outCtx;
        nextStartTimeRef.current = outCtx.currentTime;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            mode,
            voiceName:
              mode === 'translate' && mirrorVoice ? undefined : selectedVoice,
            targetLanguageCode: targetLang,
            thinkingLevel: mode === 'chat' ? thinkingLevel : undefined,
          }),
        );
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(String(event.data)) as {
          type?: string;
          audio?: string;
          text?: string;
          status?: string;
          name?: string;
          error?: string;
        };

        if (msg.type === 'ready') {
          setLiveStatus('connected');
          const source = inCtx.createMediaStreamSource(stream);
          const processor = inCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;
          source.connect(processor);
          processor.connect(inCtx.destination);
          processor.onaudioprocess = (e) => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const b64 = float32ToPcm16Base64(e.inputBuffer.getChannelData(0));
            ws.send(JSON.stringify({ type: 'audio', audio: b64 }));
          };
        } else if (msg.type === 'audio' && msg.audio) {
          schedule24kPcmPlayback(msg.audio);
        } else if (msg.type === 'interrupted') {
          stopAudioQueue();
        } else if (msg.type === 'inputTranscript' && msg.text) {
          setLiveInputTranscripts((prev) => [...prev.slice(-14), msg.text!]);
        } else if (msg.type === 'outputTranscript' && msg.text) {
          setLiveOutputTranscripts((prev) => [...prev.slice(-14), msg.text!]);
        } else if (msg.type === 'interimTranscript') {
          setInterimText(msg.text || '');
        } else if (msg.type === 'transcript' && msg.text) {
          setInterimText('');
          setCommittedTranscript((prev) => `${prev} ${msg.text}`.trim());
        } else if (msg.type === 'interactionStatus') {
          setInteractionBusy(msg.status === 'IN_PROGRESS');
        } else if (msg.type === 'toolActivity' && msg.name) {
          setLiveToolLog((prev) => [...prev.slice(-4), `Executed ${msg.name}`]);
        } else if (msg.type === 'error' && msg.error) {
          setLiveError(msg.error);
          stopLiveSession();
        }
      };

      ws.onerror = () => {
        setLiveError('WebSocket connection error.');
        stopLiveSession();
      };

      ws.onclose = () => {
        setLiveStatus('idle');
      };
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : 'Microphone access or Live session failed.',
      );
      stopLiveSession();
    }
  };

  const handleSendLiveText = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = liveTextInput.trim();
    if (!cleaned || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'text', text: cleaned }));
    setLiveInputTranscripts((prev) => [...prev.slice(-14), cleaned]);
    setLiveTextInput('');
  };

  // Uploaded audio transcription (`gemini-3.5-transcribe`)
  const handleAudioFileTranscribe = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadTranscribing(true);
    setLiveError(null);
    try {
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed reading audio file.'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Audio,
          mimeType: file.type || 'audio/mpeg',
        }),
      });
      const data = (await resp.json()) as { transcript?: string; error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Transcription failed.');
      }
      setCommittedTranscript((prev) =>
        `${prev}\n${data.transcript || ''}`.trim(),
      );
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Transcription error.');
    } finally {
      setUploadTranscribing(false);
    }
  };

  // --- Grounded Chat Handlers ---
  const handleLoadThread = async (thread: CloudChatThread) => {
    setActiveThreadId(thread.id);
    setChatModel(
      (thread.modelId as typeof chatModel) || 'gemini-4-hydrogen',
    );
    setChatUseSearch(thread.useSearchGrounding);
    if (!user) return;
    const msgs = await listChatMessages(user.uid, thread.id).catch(() => []);
    setChatMessages(
      msgs.map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        modelId: m.modelId,
      })),
    );
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = chatInput.trim();
    if (!cleaned || chatBusy) return;

    const userMsg: ChatMessageItem = {
      id: `local-${Date.now()}`,
      role: 'user',
      text: cleaned,
      modelId: chatModel,
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatBusy(true);
    setChatError(null);

    try {
      let threadId = activeThreadId;
      if (user) {
        const savedThread = await upsertChatThread(user, {
          id: threadId ?? undefined,
          title: threadId
            ? threads.find((t) => t.id === threadId)?.title || cleaned.slice(0, 60)
            : cleaned.slice(0, 60),
          modelId: chatModel,
          useSearchGrounding: chatUseSearch,
          lastMessagePreview: cleaned.slice(0, 120),
        });
        threadId = savedThread.id;
        setActiveThreadId(savedThread.id);
        setThreads((prev) => [
          savedThread,
          ...prev.filter((t) => t.id !== savedThread.id),
        ]);
        void appendChatMessage(user, savedThread.id, {
          role: 'user',
          text: cleaned,
          modelId: chatModel,
        }).catch(() => {});
      }

      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId: chatModel,
          useSearch: chatUseSearch,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await resp.json()) as {
        text?: string;
        sources?: { title: string; uri: string }[];
        modelId?: string;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'Chat request failed.');
      }

      const assistantText = data.text || '';
      const assistantMsg: ChatMessageItem = {
        id: `local-ai-${Date.now()}`,
        role: 'assistant',
        text: assistantText,
        modelId: data.modelId || chatModel,
        sources: data.sources,
      };
      setChatMessages((prev) => [...prev, assistantMsg]);

      if (user && threadId) {
        void appendChatMessage(user, threadId, {
          role: 'assistant',
          text: assistantText,
          modelId: data.modelId || chatModel,
        }).catch(() => {});
        void upsertChatThread(user, {
          id: threadId,
          title:
            threads.find((t) => t.id === threadId)?.title || cleaned.slice(0, 60),
          modelId: chatModel,
          useSearchGrounding: chatUseSearch,
          lastMessagePreview: assistantText.slice(0, 120),
        }).catch(() => {});
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Chat failed.');
    } finally {
      setChatBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
        <div>
          <h1 className="font-headline text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Live Voice, Translation & Grounded Chat
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Real-time bidirectional voice coaching, 70+ language speech interpretation, audio transcription, and Search-grounded chat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { id: 'chat', label: 'Grounded Chat', icon: MessageSquare },
              { id: 'voice', label: 'Live Voice', icon: Volume2 },
              { id: 'translate', label: 'Translator', icon: Languages },
              { id: 'transcribe', label: 'Transcribe', icon: FileAudio },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  subTab === t.id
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

      {/* SUB-TAB 1: GROUNDED GEMINI CHAT */}
      {subTab === 'chat' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Sidebar Threads */}
          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 lg:col-span-3 dark:border-slate-800 dark:bg-[#1A1B22]">
            <button
              type="button"
              onClick={() => {
                setActiveThreadId(null);
                setChatMessages([]);
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Thread</span>
            </button>

            <div className="space-y-2 border-t border-zinc-200 pt-3 dark:border-slate-800">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                Model Tier
              </label>
              <select
                value={chatModel}
                onChange={(e) => setChatModel(e.target.value as typeof chatModel)}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-[#121319]"
              >
                <option value="gemini-4-hydrogen">
                  Gemini 4 Hydrogen (Default)
                </option>
                <option value="gemini-3.1-flash-lite">
                  Gemini 3.1 Flash-Lite (Instant)
                </option>
                <option value="gemini-4-neon">Gemini 4 Neon (Reasoning)</option>
                <option value="gemini-4-carbon">Gemini 4 Carbon (Frontier)</option>
              </select>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#121319]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Globe className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Google Search</span>
                </span>
                <input
                  type="checkbox"
                  checked={chatUseSearch}
                  onChange={(e) => setChatUseSearch(e.target.checked)}
                  className="accent-emerald-600"
                />
              </label>
            </div>

            {user && threads.length > 0 && (
              <div className="space-y-1.5 border-t border-zinc-200 pt-3 dark:border-slate-800">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Saved Threads
                </div>
                <div className="max-h-56 space-y-1 overflow-y-auto">
                  {threads.map((th) => (
                    <div
                      key={th.id}
                      className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-1.5 text-xs ${
                        activeThreadId === th.id
                          ? 'bg-emerald-500/15 font-semibold text-emerald-700 dark:text-emerald-300'
                          : 'hover:bg-zinc-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleLoadThread(th)}
                        className="min-w-0 flex-1 cursor-pointer truncate text-left"
                      >
                        {th.title}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void deleteChatThread(user.uid, th.id).then(() =>
                            setThreads((prev) =>
                              prev.filter((t) => t.id !== th.id),
                            ),
                          )
                        }
                        className="cursor-pointer text-rose-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Chat Workspace */}
          <div className="flex min-h-[500px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 lg:col-span-9 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div className="flex-1 space-y-4 overflow-y-auto pr-1">
              {chatMessages.length === 0 ? (
                <div className="flex h-full min-h-[340px] flex-col items-center justify-center text-center text-zinc-400">
                  <Sparkles className="mb-3 h-9 w-9 text-emerald-500/75" />
                  <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                    Silsilah Grounded Creative Assistant
                  </p>
                  <p className="mt-1 max-w-md text-xs">
                    Ask for verified Islamic-tech research, Reel hooks, TypeScript GSAP animations, or current web facts with live Google Search citations.
                  </p>
                </div>
              ) : (
                chatMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-4 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'ml-auto max-w-[82%] bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                        : 'mr-auto max-w-[92%] border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-slate-700 dark:bg-[#121319] dark:text-zinc-100'
                    }`}
                  >
                    <pre className="whitespace-pre-wrap font-sans">{m.text}</pre>

                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-zinc-200 pt-2 dark:border-slate-700">
                        {m.sources.map((s, idx) => (
                          <a
                            key={idx}
                            href={s.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-700 hover:underline dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300"
                          >
                            <ExternalLink className="h-2.5 w-2.5" />
                            <span className="max-w-[180px] truncate">{s.title}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {m.role === 'assistant' && (
                      <div className="mt-2.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            onSendScriptToReel({
                              prompt: m.text.slice(0, 500),
                              headline:
                                m.text.split('\n')[0]?.replace(/[#*]/g, '').slice(0, 48) ||
                                'Silsilah Reel Concept',
                              subtitle: 'Crafted with Silsilah Assistant',
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                        >
                          <span>Use in Reel Studio</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {chatError && (
              <div className="my-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {chatError}
              </div>
            )}

            <form
              onSubmit={handleSendChat}
              className="mt-3 flex items-center gap-2 border-t border-zinc-200 pt-3 dark:border-slate-800"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask anything about Islamic-tech reels, Quranic themes, or code..."
                className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#121319] dark:text-zinc-100"
              />
              <button
                type="submit"
                disabled={chatBusy || !chatInput.trim()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950"
              >
                {chatBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: LIVE VOICE CHAT */}
      {subTab === 'voice' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div>
              <h3 className="font-headline text-sm font-bold">
                Live Voice Creative Coach (`gemini-4-live`)
              </h3>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                16kHz PCM mic stream & 24kHz gapless voice synthesis with studio tools.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Preset Studio Voice ({voices.length} loaded)
              </label>
              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                disabled={liveStatus !== 'idle'}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#121319]"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.displayName} {v.languageCode ? `(${v.languageCode})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Reasoning & Studio Tool Depth
              </label>
              <select
                value={thinkingLevel}
                onChange={(e) =>
                  setThinkingLevel(e.target.value as typeof thinkingLevel)
                }
                disabled={liveStatus !== 'idle'}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#121319]"
              >
                <option value="MINIMAL">MINIMAL (Fast Conversational)</option>
                <option value="LOW">LOW (With Non-Blocking Tools)</option>
                <option value="MEDIUM">MEDIUM (Balanced Reasoning)</option>
                <option value="HIGH">HIGH (Deep Studio Coach)</option>
              </select>
            </div>

            {liveError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                {liveError}
              </div>
            )}

            {liveStatus !== 'idle' && liveModeActive === 'chat' ? (
              <button
                type="button"
                onClick={stopLiveSession}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
              >
                <MicOff className="h-4 w-4" />
                <span>End Live Voice Session</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startLiveSession('chat')}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
              >
                <Mic className="h-4 w-4" />
                <span>Start Microphone Voice Chat</span>
              </button>
            )}

            {liveToolLog.length > 0 && (
              <div className="space-y-1 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-[11px] dark:border-slate-700 dark:bg-[#121319]">
                <div className="font-bold text-emerald-600">Tool Actions</div>
                {liveToolLog.map((item, i) => (
                  <div key={i}>{item}</div>
                ))}
              </div>
            )}
          </div>

          <div className="flex min-h-[420px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div className="space-y-3 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2 text-xs dark:border-slate-800">
                <span className="font-semibold">
                  {liveStatus === 'connected' && liveModeActive === 'chat'
                    ? 'Microphone Active · Streaming 16kHz PCM'
                    : 'Live Transcript Stream'}
                </span>
                {interactionBusy && (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Reasoning / Tool Running...
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-slate-700 dark:bg-[#121319]">
                  <div className="text-[11px] font-bold uppercase text-zinc-500">
                    Your Speech
                  </div>
                  {liveInputTranscripts.map((t, i) => (
                    <p key={i} className="text-xs leading-relaxed">
                      {t}
                    </p>
                  ))}
                </div>
                <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-slate-700 dark:bg-[#121319]">
                  <div className="text-[11px] font-bold uppercase text-emerald-600">
                    Silsilah Voice Output
                  </div>
                  {liveOutputTranscripts.map((t, i) => (
                    <p key={i} className="text-xs leading-relaxed">
                      {t}
                    </p>
                  ))}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSendLiveText}
              className="mt-4 flex gap-2 border-t border-zinc-200 pt-3 dark:border-slate-800"
            >
              <input
                type="text"
                value={liveTextInput}
                onChange={(e) => setLiveTextInput(e.target.value)}
                disabled={liveStatus !== 'connected' || liveModeActive !== 'chat'}
                placeholder="Send a text cue into the live voice session..."
                className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-[#121319]"
              />
              <button
                type="submit"
                disabled={liveStatus !== 'connected' || !liveTextInput.trim()}
                className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: LIVE SPEECH TRANSLATOR */}
      {subTab === 'translate' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div>
              <h3 className="font-headline text-sm font-bold">
                Speech-to-Speech Interpreter (`gemini-4-live-translate`)
              </h3>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Real-time spoken translation across 70+ languages preserving tone and cadence.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Target Language
              </label>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                disabled={liveStatus !== 'idle'}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#121319]"
              >
                {TARGET_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs dark:border-slate-700 dark:bg-[#121319]">
              <span>Mirror Speaker Voice Automatically</span>
              <input
                type="checkbox"
                checked={mirrorVoice}
                onChange={(e) => setMirrorVoice(e.target.checked)}
                disabled={liveStatus !== 'idle'}
                className="accent-emerald-600"
              />
            </label>

            {liveError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                {liveError}
              </div>
            )}

            {liveStatus !== 'idle' && liveModeActive === 'translate' ? (
              <button
                type="button"
                onClick={stopLiveSession}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white"
              >
                <MicOff className="h-4 w-4" />
                <span>Stop Interpreter</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startLiveSession('translate')}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white dark:bg-emerald-500 dark:text-slate-950"
              >
                <Languages className="h-4 w-4" />
                <span>Start Live Speech Translation</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-5 md:grid-cols-2 lg:col-span-8 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-slate-700 dark:bg-[#121319]">
              <div className="mb-2 text-[11px] font-bold uppercase text-zinc-500">
                Source Transcript
              </div>
              <div className="space-y-2 text-xs leading-relaxed">
                {liveInputTranscripts.map((t, i) => (
                  <p key={i}>{t}</p>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-slate-700 dark:bg-[#121319]">
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase text-emerald-600">
                <span>Translated Audio & Text ({targetLang.toUpperCase()})</span>
                {liveOutputTranscripts.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendScriptToReel({
                        prompt: liveOutputTranscripts.join(' '),
                        headline: 'Multilingual Reel Edition',
                        subtitle: liveOutputTranscripts.join(' ').slice(0, 84),
                      })
                    }
                    className="cursor-pointer font-semibold normal-case hover:underline"
                  >
                    Send to Reel
                  </button>
                )}
              </div>
              <div className="space-y-2 text-xs leading-relaxed">
                {liveOutputTranscripts.map((t, i) => (
                  <p key={i}>{t}</p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: AUDIO TRANSCRIPTION */}
      {subTab === 'transcribe' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div>
              <h3 className="font-headline text-sm font-bold">
                Live & File Audio Transcription
              </h3>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Real-time speech capture (`gemini-3.5-transcribe-live`) or pre-recorded audio upload (`gemini-3.5-transcribe`).
              </p>
            </div>

            {liveStatus !== 'idle' && liveModeActive === 'transcribe' ? (
              <button
                type="button"
                onClick={stopLiveSession}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white"
              >
                <MicOff className="h-4 w-4" />
                <span>Stop Live Mic Capture</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startLiveSession('transcribe')}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white dark:bg-emerald-500 dark:text-slate-950"
              >
                <Mic className="h-4 w-4" />
                <span>Start Live Mic Transcription</span>
              </button>
            )}

            <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-slate-700 dark:bg-[#121319] dark:text-zinc-100">
              {uploadTranscribing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileAudio className="h-4 w-4 text-emerald-500" />
              )}
              <span>
                {uploadTranscribing ? 'Transcribing File...' : 'Upload Audio (MP3 / WAV / M4A)'}
              </span>
              <input
                type="file"
                accept="audio/*"
                onChange={handleAudioFileTranscribe}
                className="hidden"
              />
            </label>

            {liveError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                {liveError}
              </div>
            )}
          </div>

          <div className="flex min-h-[380px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-[#1A1B22]">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Transcript Buffer
                </span>
                {committedTranscript && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendScriptToReel({
                        prompt: committedTranscript.slice(0, 500),
                        headline:
                          committedTranscript.split('.')[0]?.slice(0, 48) ||
                          'Voice Note Reel',
                        subtitle: committedTranscript.slice(0, 84),
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    <span>Send Transcript to Reel Studio</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <textarea
                rows={11}
                value={
                  interimText
                    ? `${committedTranscript} ${interimText}`.trim()
                    : committedTranscript
                }
                onChange={(e) => setCommittedTranscript(e.target.value)}
                placeholder="Start microphone transcription or upload an audio clip to extract text..."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs leading-relaxed text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#121319] dark:text-zinc-100"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
