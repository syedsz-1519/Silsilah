import { onAuthStateChanged, type User } from 'firebase/auth';
import { Cloud, Moon, Sun, Wand2 } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AIReelStudioModal,
  type AIVideoSpec,
} from './components/AIReelStudioModal';
import { AudioStudioModal } from './components/AudioStudioModal';
import { BlueprintsDrawer } from './components/BlueprintsDrawer';
import { BottomTimelineDock } from './components/BottomTimelineDock';
import { BroadcastStudioWorkspace } from './components/BroadcastStudioWorkspace';
import { CanvasPreviewStage } from './components/CanvasPreviewStage';
import { CloudReelsDrawer } from './components/CloudReelsDrawer';
import { ExportStudioModal } from './components/ExportStudioModal';
import { HomeView } from './components/HomeView';
import { LeftAssetPanel } from './components/LeftAssetPanel';
import { LiveAndChatView } from './components/LiveAndChatView';
import { MediaLabView } from './components/MediaLabView';
import { PublicChainPage } from './components/PublicChainPage';
import { PublishShareModal } from './components/PublishShareModal';
import { QAChecklistModal } from './components/QAChecklistModal';
import { RightInspector } from './components/RightInspector';
import { SilsilahLineageExplorer } from './components/SilsilahLineageExplorer';
import { SplitScreenStudio } from './components/SplitScreenStudio';
import { StudioHeader } from './components/StudioHeader';
import { StudioSidebar, type AppNavTab } from './components/StudioSidebar';
import { TemplateGalleryModal } from './components/TemplateGalleryModal';
import { TemplateLibraryView } from './components/TemplateLibraryView';
import { ToastContainer } from './components/ToastContainer';
import { Worlds3DView } from './components/Worlds3DView';
import {
  buildProjectFromGSAPPreset,
  GSAP_PRESET_TEMPLATES,
  type GSAPPresetTemplate,
} from './data/gsapTemplates';
import { useReelStore } from './store/useReelStore';
import { STUDIO_TEMPLATES, type StudioTemplate } from './data/templates';
import { THEME_PRESETS } from './data/themesAndAssets';
import {
  getActivePalette,
  getSceneAtTime,
  getTotalDuration,
} from './engine/canvasRenderer';
import { GSAPStageShell } from './gsap/GSAPStageShell';
import type { GSAPEngineId, GSAPTemplateData } from './gsap/TemplateContext';
import { auth } from './lib/firebase';
import {
  listCloudBrandThemes,
  saveCloudBrandTheme,
  syncUserProfile,
  type CloudReelRecord,
  type SharedChainRecord,
} from './lib/firestoreReels';
import type {
  AudioTrackConfig,
  CameraFX,
  LayerNode,
  ProjectDocument,
  SceneNode,
  ThemePalette,
} from './types/animator';

const PROJECT_STORAGE_KEY = 'deentech_animator_project_v2';
const BRAND_STORAGE_KEY = 'deentech_animator_brands_v2';
const THEME_MODE_STORAGE_KEY = 'silsilah_ui_theme_v2';
const SIDEBAR_COLLAPSED_KEY = 'silsilah_sidebar_collapsed_v1';

type StudioWorkspaceMode = 'broadcast' | 'storyboard' | 'gsap';
type MobilePane = 'stage' | 'layers' | 'inspector' | 'timeline';

export default function App() {
  const [activeNav, setActiveNav] = useState<AppNavTab>('home');
  const [publicChainId, setPublicChainId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('chainId');
    return raw && raw.trim().length > 0 ? raw.trim() : null;
  });
  const [publicEmbedMode, setPublicEmbedMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('embed') === '1';
  });
  const [publishModalOpen, setPublishModalOpen] = useState<boolean>(false);
  const [inspectPublishedMeta, setInspectPublishedMeta] = useState<{
    chainId: string;
    title: string;
  } | null>(null);
  const [genieSeedImageUrl, setGenieSeedImageUrl] = useState<string | null>(null);
  const patchReelConfig = useReelStore((s) => s.patchConfig);
  const addToast = useReelStore((s) => s.addToast);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [uiTheme, setUiTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_MODE_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', uiTheme === 'dark');
    try {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, uiTheme);
    } catch {
      // ignore
    }
  }, [uiTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed));
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  const [project, setProject] = useState<ProjectDocument>(() => {
    try {
      const saved = localStorage.getItem(PROJECT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ProjectDocument;
        if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fall back to default template
    }
    return STUDIO_TEMPLATES[0].buildProject();
  });

  const [savedBrandThemes, setSavedBrandThemes] = useState<ThemePalette[]>(() => {
    try {
      const saved = localStorage.getItem(BRAND_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ThemePalette[]) : [];
    } catch {
      return [];
    }
  });

  const [studioMode, setStudioMode] = useState<StudioWorkspaceMode>('broadcast');
  const [gsapPreset, setGsapPreset] = useState<GSAPPresetTemplate>(
    GSAP_PRESET_TEMPLATES[1] ?? GSAP_PRESET_TEMPLATES[0],
  );
  const [gsapEngineId, setGsapEngineId] = useState<GSAPEngineId>(
    (GSAP_PRESET_TEMPLATES[1] ?? GSAP_PRESET_TEMPLATES[0]).engineId,
  );
  const [gsapData, setGsapData] = useState<GSAPTemplateData>(
    (GSAP_PRESET_TEMPLATES[1] ?? GSAP_PRESET_TEMPLATES[0]).data,
  );
  const [gsapDuration, setGsapDuration] = useState<number>(30);
  const [broadcastCrf, setBroadcastCrf] = useState<number>(18);
  const [showIPhoneBezel, setShowIPhoneBezel] = useState<boolean>(false);
  const [showBroadcastSafeZone, setShowBroadcastSafeZone] = useState<boolean>(true);
  const [renderSignal, setRenderSignal] = useState<number>(0);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    () => project.scenes[0]?.layers[1]?.id ?? project.scenes[0]?.layers[0]?.id ?? null,
  );
  const [showCodeDrawer, setShowCodeDrawer] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>('stage');

  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [qaOpen, setQaOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [blueprintsOpen, setBlueprintsOpen] = useState(false);
  const [cloudReelsOpen, setCloudReelsOpen] = useState(false);
  const [aiDirectorOpen, setAiDirectorOpen] = useState(false);
  const [ffmpegAvailable, setFfmpegAvailable] = useState(false);
  const [aiDirectorAvailable, setAiDirectorAvailable] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const currentTimeRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(performance.now());

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  // Check server FFmpeg & AI Director availability
  useEffect(() => {
    fetch('/api/render/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            ffmpegAvailable?: boolean;
            aiDirectorAvailable?: boolean;
          } | null,
        ) => {
          if (data?.ffmpegAvailable) {
            setFfmpegAvailable(true);
          }
          if (data?.aiDirectorAvailable) {
            setAiDirectorAvailable(true);
          }
        },
      )
      .catch(() => {
        setFfmpegAvailable(false);
        setAiDirectorAvailable(false);
      });
  }, []);

  // Sync public chain view with browser history Back/Forward
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const cid = params.get('chainId');
      setPublicChainId(cid && cid.trim().length > 0 ? cid.trim() : null);
      setPublicEmbedMode(params.get('embed') === '1');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Hydrate direct template lineage URLs (?silsilah=...) when not viewing a public chain
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('chainId')) return;
    const silsilahTplId = params.get('silsilah');

    if (silsilahTplId) {
      const matched =
        GSAP_PRESET_TEMPLATES.find((t) => t.id === silsilahTplId) ??
        GSAP_PRESET_TEMPLATES[0];
      const rawDur = Number(params.get('dur'));
      const validDur =
        Number.isFinite(rawDur) && rawDur >= 5 && rawDur <= 60
          ? Math.round(rawDur)
          : Math.min(60, Math.max(15, matched.durationSec));
      const citRef = params.get('cit') || '';
      const citSrc = params.get('src');
      const originLabel = params.get('origin') || matched.name;
      const store = useReelStore.getState();

      store.patchConfig({
        selectedTemplateId: matched.id,
        headline: matched.data.headline,
        subtitle: matched.data.subtitle,
        arabicText: matched.data.arabicText,
        codeSnippet: matched.data.codeSnippet || '',
        ctaLabel: matched.data.ctaLabel,
        badge: matched.data.badge,
        durationSec: validDur,
      });
      if (citRef) {
        store.patchCitation({
          sourceType:
            citSrc === 'hadith' || citSrc === 'scholar' || citSrc === 'quran'
              ? citSrc
              : 'quran',
          reference: citRef,
          status: 'unverified',
        });
      }
      store.setLineage({
        originTemplateId: matched.id,
        originTitle: originLabel,
        chainSlug: `silsilah-${matched.engineId}`,
        attributionChain: ['Silsilah Root Library', originLabel, 'Your Remix'],
        remixDepth: 2,
      });
      setActiveNav('editor');
      addToast({
        kind: 'info',
        title: 'Silsilah Link Loaded',
        message: `Opened "${originLabel}" (${validDur}s 9:16).`,
      });
    }
  }, [addToast]);

  // Track Firebase Auth state & sync creator profile + cloud brand themes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let active = true;
    void (async () => {
      try {
        await syncUserProfile(firebaseUser);
        const cloudBrands = await listCloudBrandThemes(firebaseUser.uid);
        if (!active || cloudBrands.length === 0) return;
        setSavedBrandThemes((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          const merged = [...prev];
          for (const b of cloudBrands) {
            if (!seen.has(b.id)) {
              seen.add(b.id);
              merged.push(b);
            }
          }
          try {
            localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // Ignore
          }
          return merged;
        });
      } catch (err) {
        console.error('Cloud profile sync warning:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser]);

  // Persist project to localStorage (excluding transient objectUrls)
  useEffect(() => {
    try {
      const serializable: ProjectDocument = {
        ...project,
        musicTrack: project.musicTrack
          ? { ...project.musicTrack, objectUrl: undefined }
          : null,
        voiceoverTrack: project.voiceoverTrack
          ? { ...project.voiceoverTrack, objectUrl: undefined }
          : null,
      };
      localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors
    }
  }, [project]);

  // Preload any image layers into cache
  useEffect(() => {
    for (const s of project.scenes) {
      for (const l of s.layers) {
        if (l.type === 'image' && l.imageUrl && !imageCacheRef.current.has(l.imageUrl)) {
          const img = new Image();
          img.src = l.imageUrl;
          imageCacheRef.current.set(l.imageUrl, img);
        }
      }
    }
  }, [project]);

  // 60fps storyboard playback loop
  useEffect(() => {
    if (studioMode !== 'storyboard') return undefined;
    lastFrameRef.current = performance.now();
    let rafId = 0;

    const totalDur = Math.max(1, getTotalDuration(project));
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      if (isPlaying) {
        let next = currentTimeRef.current + dt;
        if (next >= totalDur) {
          next = 0;
        }
        currentTimeRef.current = next;
        setCurrentTime(next);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, project, studioMode]);

  const timing = useMemo(
    () => getSceneAtTime(project, currentTime),
    [project, currentTime],
  );
  const activeSceneIdx = timing.sceneIndex;
  const activeScene = timing.scene;
  const activePalette = useMemo(() => getActivePalette(project), [project]);

  const selectedLayer = useMemo(
    () => activeScene?.layers.find((l) => l.id === selectedLayerId) ?? null,
    [activeScene, selectedLayerId],
  );

  const exportReadyProject = useMemo<ProjectDocument>(() => {
    if (studioMode === 'storyboard') return project;
    const base = buildProjectFromGSAPPreset({
      ...gsapPreset,
      engineId: gsapEngineId,
      durationSec: gsapDuration,
      themeId: project.themeId,
      data: gsapData,
    });
    return {
      ...base,
      customPalette: project.customPalette,
      cameraFX: project.cameraFX,
      watermark: project.watermark,
      musicTrack: project.musicTrack,
      voiceoverTrack: project.voiceoverTrack,
    };
  }, [
    studioMode,
    project,
    gsapPreset,
    gsapEngineId,
    gsapDuration,
    gsapData,
  ]);

  const mutateActiveScene = useCallback(
    (updater: (scene: SceneNode) => SceneNode) => {
      setProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        scenes: prev.scenes.map((s, idx) =>
          idx === activeSceneIdx ? updater(s) : s,
        ),
      }));
    },
    [activeSceneIdx],
  );

  const handleAddLayer = useCallback(
    (layer: LayerNode) => {
      mutateActiveScene((s) => ({ ...s, layers: [...s.layers, layer] }));
      setSelectedLayerId(layer.id);
    },
    [mutateActiveScene],
  );

  const handleUpdateLayer = useCallback(
    (patch: Partial<LayerNode>) => {
      if (!selectedLayerId) return;
      mutateActiveScene((s) => ({
        ...s,
        layers: s.layers.map((l) =>
          l.id === selectedLayerId ? { ...l, ...patch } : l,
        ),
      }));
    },
    [mutateActiveScene, selectedLayerId],
  );

  const handleMoveSelectedLayer = useCallback(
    (x: number, y: number) => {
      handleUpdateLayer({ x, y });
    },
    [handleUpdateLayer],
  );

  const handleToggleVisibility = useCallback(
    (id: string) => {
      mutateActiveScene((s) => ({
        ...s,
        layers: s.layers.map((l) =>
          l.id === id ? { ...l, visible: !l.visible } : l,
        ),
      }));
    },
    [mutateActiveScene],
  );

  const handleToggleLock = useCallback(
    (id: string) => {
      mutateActiveScene((s) => ({
        ...s,
        layers: s.layers.map((l) =>
          l.id === id ? { ...l, locked: !l.locked } : l,
        ),
      }));
    },
    [mutateActiveScene],
  );

  const handleMoveLayerOrder = useCallback(
    (id: string, dir: 'up' | 'down') => {
      mutateActiveScene((s) => {
        const idx = s.layers.findIndex((l) => l.id === id);
        if (idx === -1) return s;
        const target = dir === 'up' ? idx + 1 : idx - 1;
        if (target < 0 || target >= s.layers.length) return s;
        const next = [...s.layers];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        return { ...s, layers: next };
      });
    },
    [mutateActiveScene],
  );

  const handleDuplicateLayer = useCallback(
    (id: string) => {
      mutateActiveScene((s) => {
        const src = s.layers.find((l) => l.id === id);
        if (!src) return s;
        const copy: LayerNode = {
          ...src,
          id: `layer-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          name: `${src.name} Copy`,
          y: Math.min(88, src.y + 6),
        };
        setSelectedLayerId(copy.id);
        return { ...s, layers: [...s.layers, copy] };
      });
    },
    [mutateActiveScene],
  );

  const handleDeleteLayer = useCallback(
    (id: string) => {
      mutateActiveScene((s) => ({
        ...s,
        layers: s.layers.filter((l) => l.id !== id),
      }));
      setSelectedLayerId((curr) => (curr === id ? null : curr));
    },
    [mutateActiveScene],
  );

  const jumpToScene = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(project.scenes.length - 1, idx));
      let acc = 0;
      for (let i = 0; i < clamped; i += 1) {
        acc += project.scenes[i].durationSec;
      }
      currentTimeRef.current = acc;
      setCurrentTime(acc);
      setSelectedLayerId(project.scenes[clamped]?.layers[0]?.id ?? null);
    },
    [project.scenes],
  );

  const handleSelectStoryboardTemplate = useCallback((tpl: StudioTemplate) => {
    const next = tpl.buildProject();
    setProject(next);
    setStudioMode('storyboard');
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(true);
    setSelectedLayerId(next.scenes[0]?.layers[0]?.id ?? null);
  }, []);

  const handleSelectGSAPTemplate = useCallback(
    (preset: GSAPPresetTemplate) => {
      setGsapPreset(preset);
      setGsapEngineId(preset.engineId);
      setGsapData(preset.data);
      setGsapDuration(preset.durationSec);
      setProject((prev) => ({
        ...prev,
        name: preset.name,
        themeId: preset.themeId,
      }));
      if (studioMode === 'storyboard') {
        setStudioMode('broadcast');
      }
    },
    [studioMode],
  );

  const handleSaveBrandTheme = useCallback(
    (palette: ThemePalette) => {
      setSavedBrandThemes((prev) => {
        const next = [...prev, palette];
        try {
          localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
      if (firebaseUser) {
        void saveCloudBrandTheme(firebaseUser, palette).catch((err) => {
          console.error('Failed to sync brand theme to cloud:', err);
        });
      }
    },
    [firebaseUser],
  );

  const handleLoadCloudReel = useCallback(
    (record: CloudReelRecord) => {
      const matched =
        GSAP_PRESET_TEMPLATES.find((t) => t.id === record.templateId) ??
        GSAP_PRESET_TEMPLATES.find((t) => t.engineId === record.engineId) ??
        GSAP_PRESET_TEMPLATES[0];

      setGsapPreset(matched);
      setGsapEngineId(matched.engineId);
      setGsapDuration(Math.max(5, Math.min(60, record.durationSec)));
      setGsapData({
        ...matched.data,
        headline: record.headline || matched.data.headline,
        subtitle: record.subtitle || matched.data.subtitle,
        arabicText: record.arabicText || matched.data.arabicText,
        codeSnippet: record.codeSnippet || matched.data.codeSnippet,
        ctaLabel: record.ctaLabel || matched.data.ctaLabel,
        promptText: record.promptText || matched.data.promptText,
      });
      setProject((prev) => ({
        ...prev,
        name: record.title || matched.name,
        themeId: record.themeId || matched.themeId,
      }));
      const store = useReelStore.getState();
      store.patchConfig({
        projectName: record.title || matched.name,
        selectedTemplateId: matched.id,
        themeId: record.themeId || matched.themeId,
        headline: record.headline || matched.data.headline,
        subtitle: record.subtitle || matched.data.subtitle,
        arabicText: record.arabicText || matched.data.arabicText,
        codeSnippet: record.codeSnippet || matched.data.codeSnippet || '',
        ctaLabel: record.ctaLabel || matched.data.ctaLabel,
        prompt: record.promptText || matched.data.promptText || '',
        durationSec: Math.max(5, Math.min(60, record.durationSec)),
      });
      if (record.citationRef) {
        store.patchCitation({
          reference: record.citationRef,
          status: record.citationStatus || 'unverified',
        });
      }
      if (record.lineageChain && record.lineageChain.length > 0) {
        store.setLineage({
          originTemplateId: record.originTemplateId || matched.id,
          originTitle: record.title || matched.name,
          chainSlug: `silsilah-${matched.engineId}`,
          attributionChain: record.lineageChain,
          remixDepth: record.lineageChain.length,
        });
      }
      setActiveNav('editor');
      setStudioMode('broadcast');
    },
    [],
  );

  const handleAddScene = useCallback(() => {
    const newScene: SceneNode = {
      id: `scene-${Date.now()}`,
      title: `Scene ${project.scenes.length + 1}`,
      category: 'Custom',
      durationSec: 4,
      transition: 'slide-fade',
      layers: [
        {
          id: `layer-${Date.now()}`,
          name: 'Scene Title',
          type: 'text',
          visible: true,
          locked: false,
          x: 50,
          y: 48,
          width: 84,
          scale: 1,
          opacity: 1,
          content: 'New Scene Message',
          fontSize: 64,
          fontWeight: 800,
          color: '#ffffff',
          animationPreset: 'slide-up',
          easing: 'material-standard',
          delaySec: 0.15,
          animDurationSec: 0.55,
        },
      ],
    };
    setProject((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
    }));
    setTimeout(() => jumpToScene(project.scenes.length), 0);
  }, [jumpToScene, project.scenes.length]);

  const handleDeleteScene = useCallback(
    (idx: number) => {
      if (project.scenes.length <= 1) return;
      setProject((prev) => ({
        ...prev,
        scenes: prev.scenes.filter((_, i) => i !== idx),
      }));
      jumpToScene(Math.max(0, idx - 1));
    },
    [jumpToScene, project.scenes.length],
  );

  const handleApplyBlueprintAction = useCallback((blueprintId: string) => {
    if (blueprintId === 'ffmpeg-worker') {
      setBroadcastCrf(18);
      setProject((prev) => ({
        ...prev,
        fps: 60,
        cameraFX: { ...prev.cameraFX, filmGrain: true },
      }));
      setStudioMode('broadcast');
    } else if (blueprintId === 'mobile-preview') {
      setShowIPhoneBezel(true);
      setShowBroadcastSafeZone(true);
      setStudioMode('broadcast');
    } else if (blueprintId === 'gsap-engine') {
      setStudioMode('gsap');
    }
  }, []);

  const handleApplyAISpec = useCallback(
    (spec: AIVideoSpec, options?: { autoRender?: boolean }) => {
      const matched =
        GSAP_PRESET_TEMPLATES.find((t) => t.engineId === spec.templateId) ??
        GSAP_PRESET_TEMPLATES[0];

      const validDur = Math.max(
        5,
        Math.min(60, Math.round(Number(spec.duration) || matched.durationSec)),
      );

      setGsapPreset(matched);
      setGsapEngineId(matched.engineId);
      setGsapDuration(validDur);
      setGsapData({
        ...matched.data,
        headline: spec.headline || matched.data.headline,
        subtitle: spec.subtitle || matched.data.subtitle,
        arabicText: spec.arabicText || matched.data.arabicText,
        codeSnippet: spec.codeSnippet || matched.data.codeSnippet,
        ctaLabel: spec.ctaLabel || matched.data.ctaLabel,
        promptText: spec.promptText || spec.headline || matched.data.promptText,
      });

      const paletteHexes = Array.isArray(spec.colorPalette)
        ? spec.colorPalette.filter((c) => /^#[0-9a-fA-F]{6}$/.test(c))
        : [];

      setProject((prev) => ({
        ...prev,
        name: spec.headline || matched.name,
        themeId: paletteHexes.length >= 2 ? `ai-seed-${spec.characterSeed}` : matched.themeId,
        customPalette:
          paletteHexes.length >= 2
            ? {
                id: `ai-seed-${spec.characterSeed}`,
                name: `AI Seed #${spec.characterSeed}`,
                subtitle: 'Gemini Directed Palette',
                bgStart: paletteHexes[0],
                bgEnd: paletteHexes[1],
                accentPrimary: paletteHexes[2] ?? '#f6d365',
                accentSecondary: paletteHexes[3] ?? '#27ae60',
                cardBg: 'rgba(255, 255, 255, 0.94)',
                cardText: '#1A1B22',
                textPrimary: '#ffffff',
              }
            : undefined,
      }));

      setStudioMode('broadcast');
      if (options?.autoRender) {
        window.setTimeout(() => {
          setRenderSignal((s) => s + 1);
        }, 120);
      }
    },
    [],
  );

  // Global keyboard shortcuts for editor efficiency
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' && studioMode === 'storyboard') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowRight' && studioMode === 'storyboard') {
        e.preventDefault();
        jumpToScene(activeSceneIdx + 1);
      } else if (e.code === 'ArrowLeft' && studioMode === 'storyboard') {
        e.preventDefault();
        jumpToScene(activeSceneIdx - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSceneIdx, jumpToScene, studioMode]);

  const activeAudioTrack = project.voiceoverTrack?.objectUrl
    ? project.voiceoverTrack
    : project.musicTrack?.objectUrl
      ? project.musicTrack
      : null;

  const handleBridgeImageToReel = useCallback(
    (dataUrl: string) => {
      patchReelConfig({ customAvatarDataUrl: dataUrl });
      addToast({
        kind: 'success',
        title: 'Applied image to Reel Studio',
        message: 'Visual loaded into Reel Studio character & stage overlay.',
      });
      setActiveNav('editor');
    },
    [addToast, patchReelConfig],
  );

  const handleBridgeScriptToReel = useCallback(
    (payload: { prompt: string; headline: string; subtitle: string }) => {
      patchReelConfig({
        prompt: payload.prompt,
        headline: payload.headline,
        subtitle: payload.subtitle,
      });
      addToast({
        kind: 'success',
        title: 'Script loaded in Reel Studio',
        message: 'Headline, subtitle, and prompt updated.',
      });
      setActiveNav('editor');
    },
    [addToast, patchReelConfig],
  );

  const handleBridgeImageToGenie = useCallback((dataUrl: string) => {
    setGenieSeedImageUrl(dataUrl);
    setActiveNav('worlds');
  }, []);

  const handleNewReel = useCallback(() => {
    patchReelConfig({
      projectName: 'Untitled Islamic-Tech Reel',
      prompt: '',
    });
    setActiveNav('home');
  }, [patchReelConfig]);

  const handleOpenPublicChain = useCallback((chainId: string) => {
    const cleaned = chainId.trim();
    if (!cleaned) return;
    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.search = '';
      nextUrl.hash = '';
      nextUrl.searchParams.set('chainId', cleaned);
      window.history.pushState({}, '', nextUrl.toString());
    }
    setPublicEmbedMode(false);
    setPublicChainId(cleaned);
  }, []);

  const handleExitPublicChain = useCallback(
    (targetNav: AppNavTab = 'home') => {
      if (typeof window !== 'undefined') {
        const nextUrl = new URL(window.location.href);
        nextUrl.search = '';
        nextUrl.hash = '';
        window.history.pushState({}, '', nextUrl.toString());
      }
      setPublicChainId(null);
      setPublicEmbedMode(false);
      setActiveNav(targetNav);
    },
    [],
  );

  const handleRemixFromPublicChain = useCallback(
    (chain: SharedChainRecord) => {
      const matched =
        GSAP_PRESET_TEMPLATES.find((t) => t.id === chain.templateId) ??
        GSAP_PRESET_TEMPLATES.find((t) => t.engineId === chain.engineId) ??
        GSAP_PRESET_TEMPLATES[0];

      const store = useReelStore.getState();
      store.patchConfig({
        projectName: chain.title,
        selectedTemplateId: matched.id,
        themeId: chain.themeId || matched.themeId,
        durationSec: Math.max(5, Math.min(60, chain.durationSec)),
        headline: chain.headline || matched.data.headline,
        subtitle: chain.subtitle || matched.data.subtitle,
        arabicText: chain.arabicText || matched.data.arabicText,
        codeSnippet: chain.codeSnippet || matched.data.codeSnippet || '',
        ctaLabel: chain.ctaLabel || matched.data.ctaLabel,
      });
      store.patchCitation({
        reference: chain.citationRef,
        status: chain.citationStatus,
      });
      store.setLineage({
        originTemplateId: matched.id,
        originTitle: chain.title,
        chainSlug: chain.chainId,
        attributionChain: [...chain.attributionChain, 'Your Remix'].slice(-10),
        remixDepth: Math.min(10, chain.attributionChain.length + 1),
      });

      setGsapPreset(matched);
      setGsapEngineId(matched.engineId);
      setGsapDuration(Math.max(5, Math.min(60, chain.durationSec)));
      setGsapData({
        ...matched.data,
        headline: chain.headline || matched.data.headline,
        subtitle: chain.subtitle || matched.data.subtitle,
        arabicText: chain.arabicText || matched.data.arabicText,
        codeSnippet: chain.codeSnippet || matched.data.codeSnippet,
        ctaLabel: chain.ctaLabel || matched.data.ctaLabel,
      });

      if (typeof window !== 'undefined') {
        const nextUrl = new URL(window.location.href);
        nextUrl.search = '';
        nextUrl.hash = '';
        window.history.pushState({}, '', nextUrl.toString());
      }
      setPublicChainId(null);
      setPublicEmbedMode(false);
      setActiveNav('editor');
      addToast({
        kind: 'success',
        title: 'Forked Reel to Studio',
        message: `Remixing "${chain.title}" with Isnad attribution preserved.`,
      });
    },
    [addToast],
  );

  const handleOpenPublishNew = useCallback(() => {
    setInspectPublishedMeta(null);
    setPublishModalOpen(true);
  }, []);

  if (publicChainId) {
    return (
      <MotionConfig reducedMotion="user">
        <PublicChainPage
          chainId={publicChainId}
          embedMode={publicEmbedMode}
          uiTheme={uiTheme}
          onToggleTheme={() =>
            setUiTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
          }
          onRemixInStudio={handleRemixFromPublicChain}
          onExitToHome={() => handleExitPublicChain('home')}
          onBrowseTemplates={() => handleExitPublicChain('templates')}
        />
        <ToastContainer />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex h-screen flex-col overflow-hidden bg-[#FAF9F5] text-[#18181B] lg:flex-row dark:bg-[#141413] dark:text-[#F4F3EE]">
      <StudioSidebar
        activeNav={activeNav}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        uiTheme={uiTheme}
        firebaseUser={firebaseUser}
        onSelectNav={setActiveNav}
        onNewReel={handleNewReel}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onOpenMobile={() => setMobileSidebarOpen(true)}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleTheme={() =>
          setUiTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onOpenCloudReels={() => setCloudReelsOpen(true)}
        onOpenAudioStudio={() => setAudioOpen(true)}
        onOpenQA={() => setQaOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
      {activeNav === 'home' && (
        <main className="flex-1">
          <HomeView
            onOpenEditor={() => setActiveNav('editor')}
            onBrowseTemplates={() => setActiveNav('templates')}
            onOpenMediaLab={() => setActiveNav('medialab')}
            onOpenWorlds={() => setActiveNav('worlds')}
            onOpenLiveChat={() => setActiveNav('livechat')}
          />
        </main>
      )}

      {activeNav === 'templates' && (
        <main className="flex-1">
          <TemplateLibraryView
            onSelectAndOpenEditor={() => setActiveNav('editor')}
          />
        </main>
      )}

      {activeNav === 'editor' && (
        <SplitScreenStudio
          ffmpegAvailable={ffmpegAvailable}
          onOpenCloudReels={() => setCloudReelsOpen(true)}
          onOpenAudit={() => setQaOpen(true)}
          onOpenLineage={() => setActiveNav('lineage')}
          onOpenPublishShare={handleOpenPublishNew}
        />
      )}

      {activeNav === 'lineage' && (
        <main className="flex-1 min-h-0">
          <SilsilahLineageExplorer
            firebaseUser={firebaseUser}
            onForkToEditor={() => setActiveNav('editor')}
            onOpenCloudReels={() => setCloudReelsOpen(true)}
            onOpenPublishShare={handleOpenPublishNew}
          />
        </main>
      )}

      {activeNav === 'medialab' && (
        <main className="flex-1">
          <MediaLabView
            user={firebaseUser}
            onSendImageToReel={handleBridgeImageToReel}
            onSendImageToGenie={handleBridgeImageToGenie}
            onSendScriptToReel={handleBridgeScriptToReel}
          />
        </main>
      )}

      {activeNav === 'worlds' && (
        <main className="flex-1">
          <Worlds3DView
            externalSeedDataUrl={genieSeedImageUrl}
            onClearExternalSeed={() => setGenieSeedImageUrl(null)}
            onSendImageToReel={handleBridgeImageToReel}
          />
        </main>
      )}

      {activeNav === 'livechat' && (
        <main className="flex-1">
          <LiveAndChatView
            user={firebaseUser}
            onSendScriptToReel={handleBridgeScriptToReel}
          />
        </main>
      )}

      {activeNav === 'advanced' && (
        <>
          <StudioHeader
            primaryActionLabel={
              studioMode === 'broadcast' ? 'Start CRF 18 Render' : 'Export Video'
            }
            onOpenTemplates={() => setTemplatesOpen(true)}
            onOpenAudio={() => setAudioOpen(true)}
            onOpenQA={() => setQaOpen(true)}
            onOpenBlueprints={() => setBlueprintsOpen(true)}
            onOpenCloudReels={() => setCloudReelsOpen(true)}
            onPrimaryAction={() => {
              if (studioMode === 'broadcast') {
                setRenderSignal((s) => s + 1);
              } else {
                setExportOpen(true);
              }
            }}
          />

          {/* Workspace Mode, Spec Readout & Light/Dark Controls Strip */}
          <div className="border-b border-[#C5C5D5] bg-[#EEEDF6] px-4 py-2 sm:px-6 dark:border-[#444653] dark:bg-[#1E1F26]">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          {/* Studio Mode Switcher */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-1 dark:border-[#444653] dark:bg-[#121319]">
            {(
              [
                { id: 'broadcast', label: 'Broadcast Render Studio' },
                { id: 'storyboard', label: 'Scene Studio' },
                { id: 'gsap', label: 'React GSAP Engine' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setStudioMode(m.id)}
                className={`min-h-[32px] cursor-pointer rounded-md px-3 py-1 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  studioMode === m.id
                    ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                    : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Quiet Unboxed Broadcast Spec Telemetry */}
          <div className="hidden items-center gap-2 font-code text-[11px] text-[#444653] xl:flex dark:text-[#C5C5D5]">
            <span className="text-[#006D37] dark:text-[#61DE8A]">
              HTML/CSS/GSAP → 1080×1920 60fps MP4
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">CRF {broadcastCrf}</span>
            <span aria-hidden="true">·</span>
            <span>10 Mbps VBR</span>
            <span aria-hidden="true">·</span>
            <span>sRGB/bt.709</span>
          </div>

          {/* Theme Toggle, AI Reel Studio & Mobile Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAiDirectorOpen(true)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#3953BD]/40 bg-[#3953BD]/10 px-3 py-1 text-xs font-semibold text-[#3953BD] transition hover:bg-[#3953BD]/20 whitespace-nowrap shrink-0 dark:border-[#B9C3FF]/40 dark:bg-[#B9C3FF]/10 dark:text-[#B9C3FF] dark:hover:bg-[#B9C3FF]/20"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>AI Reel Studio</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setUiTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
              }
              aria-label={`Switch to ${uiTheme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-1 text-xs font-semibold text-[#1A1B22] transition hover:bg-[#E3E1EB] whitespace-nowrap shrink-0 dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB] dark:hover:bg-[#292931]"
            >
              {uiTheme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#E5C457]" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#3953BD]" />
                  <span>Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCloudReelsOpen(true)}
              aria-label="Open Cloud Reels"
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-1 text-xs font-semibold text-[#3953BD] md:hidden dark:border-[#444653] dark:bg-[#121319] dark:text-[#B9C3FF]"
            >
              <Cloud className="h-3.5 w-3.5" />
              <span>Cloud</span>
            </button>

            <button
              type="button"
              onClick={() => setBlueprintsOpen(true)}
              className="inline-flex min-h-[34px] cursor-pointer items-center rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-1 text-xs font-semibold text-[#3953BD] md:hidden dark:border-[#444653] dark:bg-[#121319] dark:text-[#B9C3FF]"
            >
              Blueprints
            </button>
          </div>

          {/* Mobile Pane Switcher */}
          <div className="grid w-full grid-cols-4 gap-1 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-1 lg:hidden dark:border-[#444653] dark:bg-[#121319]">
            {(
              [
                { id: 'stage', label: 'Stage' },
                {
                  id: 'layers',
                  label: studioMode === 'broadcast' ? 'Source' : 'Layers',
                },
                {
                  id: 'inspector',
                  label: studioMode === 'broadcast' ? 'Pipeline' : 'Inspect',
                },
                { id: 'timeline', label: 'Timeline' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMobilePane(m.id)}
                className={`min-h-[36px] cursor-pointer rounded-md text-xs font-semibold transition ${
                  mobilePane === m.id
                    ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                    : 'text-[#444653] dark:text-[#C5C5D5]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* WORKSPACE CONTENT */}
      {studioMode === 'broadcast' ? (
        <BroadcastStudioWorkspace
          preset={gsapPreset}
          data={gsapData}
          theme={activePalette}
          cameraFX={project.cameraFX}
          durationSec={gsapDuration}
          fps={project.fps}
          crf={broadcastCrf}
          ffmpegAvailable={ffmpegAvailable}
          audioTrack={activeAudioTrack}
          watermarkEnabled={project.watermark.enabled}
          watermarkText={project.watermark.text || project.handleText}
          showIPhoneBezel={showIPhoneBezel}
          showSafeZone={showBroadcastSafeZone}
          triggerRenderSignal={renderSignal}
          mobilePane={mobilePane}
          onSelectPreset={handleSelectGSAPTemplate}
          onChangeData={(patch) =>
            setGsapData((prev) => ({ ...prev, ...patch }))
          }
          onChangeDuration={setGsapDuration}
          onChangeCrf={setBroadcastCrf}
          onToggleIPhoneBezel={() => setShowIPhoneBezel((v) => !v)}
          onToggleSafeZone={() => setShowBroadcastSafeZone((v) => !v)}
          onOpenFullTemplateModal={() => setTemplatesOpen(true)}
          onOpenAIDirector={() => setAiDirectorOpen(true)}
        />
      ) : (
        <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 px-4 py-4 sm:px-6">
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
            {/* Left Panel: Layers & Components OR 24 GSAP Templates */}
            <div
              className={`lg:col-span-3 ${
                mobilePane === 'layers' ? 'block' : 'hidden lg:block'
              }`}
            >
              {studioMode === 'storyboard' ? (
                <LeftAssetPanel
                  layers={activeScene?.layers ?? []}
                  selectedLayerId={selectedLayerId}
                  onSelectLayer={setSelectedLayerId}
                  onAddLayer={handleAddLayer}
                  onToggleVisibility={handleToggleVisibility}
                  onToggleLock={handleToggleLock}
                  onMoveLayer={handleMoveLayerOrder}
                  onDuplicateLayer={handleDuplicateLayer}
                  onDeleteLayer={handleDeleteLayer}
                />
              ) : (
                <aside className="flex max-h-[580px] flex-col rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] dark:border-[#444653] dark:bg-[#1A1B22]">
                  <div className="border-b border-[#C5C5D5] px-4 py-3 dark:border-[#444653]">
                    <h2 className="text-xs font-bold text-[#1A1B22] dark:text-[#E3E1EB]">
                      {GSAP_PRESET_TEMPLATES.length} GSAP Motion Templates
                    </h2>
                    <p className="mt-0.5 text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                      Click any preset to preview in GSAP Engine
                    </p>
                  </div>
                  <div className="space-y-1.5 overflow-y-auto p-2.5">
                    {GSAP_PRESET_TEMPLATES.map((preset) => {
                      const isActive = gsapPreset.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSelectGSAPTemplate(preset)}
                          className={`flex min-h-[46px] w-full cursor-pointer flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition ${
                            isActive
                              ? 'border-[#3953BD] bg-[#E9E7F1] dark:border-[#B9C3FF] dark:bg-[#292931]'
                              : 'border-[#C5C5D5] bg-[#EEEDF6] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:bg-[#292931]'
                          }`}
                        >
                          <span className="text-xs font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                            {preset.name}
                          </span>
                          <span className="mt-0.5 text-[10px] text-[#444653] dark:text-[#C5C5D5]">
                            {preset.category} · {preset.durationSec}s
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </aside>
              )}
            </div>

            {/* Center Focal Anchor: 9:16 Stage */}
            <div
              className={`lg:col-span-5 ${
                mobilePane === 'stage' ? 'block' : 'hidden lg:block'
              }`}
            >
              {studioMode === 'storyboard' ? (
                <CanvasPreviewStage
                  project={project}
                  currentTime={currentTime}
                  isPlaying={isPlaying}
                  selectedLayerId={selectedLayerId}
                  imageCache={imageCacheRef.current}
                  onSelectLayer={setSelectedLayerId}
                  onMoveSelectedLayer={handleMoveSelectedLayer}
                  onTogglePlay={() => setIsPlaying((p) => !p)}
                  onPrevScene={() => jumpToScene(activeSceneIdx - 1)}
                  onNextScene={() => jumpToScene(activeSceneIdx + 1)}
                  onRestart={() => {
                    currentTimeRef.current = 0;
                    setCurrentTime(0);
                    setIsPlaying(true);
                  }}
                />
              ) : (
                <GSAPStageShell
                  engineId={gsapEngineId}
                  data={gsapData}
                  theme={activePalette}
                  cameraFX={project.cameraFX}
                  durationSec={gsapDuration}
                />
              )}
            </div>

            {/* Right Panel: Property Inspector & Video FX */}
            <div
              className={`lg:col-span-4 ${
                mobilePane === 'inspector' ? 'block' : 'hidden lg:block'
              }`}
            >
              <RightInspector
                mode={studioMode === 'gsap' ? 'gsap' : 'storyboard'}
                project={project}
                selectedLayer={selectedLayer}
                gsapEngineId={gsapEngineId}
                gsapData={gsapData}
                gsapDuration={gsapDuration}
                savedBrandThemes={savedBrandThemes}
                onChangeGSAPData={(patch) =>
                  setGsapData((prev) => ({ ...prev, ...patch }))
                }
                onChangeGSAPEngine={setGsapEngineId}
                onChangeGSAPDuration={setGsapDuration}
                onUpdateLayer={handleUpdateLayer}
                onSelectTheme={(themeId, customPalette) => {
                  const isPreset = THEME_PRESETS.some((t) => t.id === themeId);
                  setProject((prev) => ({
                    ...prev,
                    themeId,
                    customPalette: isPreset ? undefined : customPalette,
                  }));
                }}
                onSaveBrandTheme={handleSaveBrandTheme}
                onUpdateCameraFX={(patch: Partial<CameraFX>) =>
                  setProject((prev) => ({
                    ...prev,
                    cameraFX: { ...prev.cameraFX, ...patch },
                  }))
                }
                onUpdateWatermark={(patch) =>
                  setProject((prev) => ({
                    ...prev,
                    watermark: { ...prev.watermark, ...patch },
                  }))
                }
              />
            </div>
          </div>

          {/* Bottom Dock: Timeline Editor & HTML/CSS/JSON Code IDE */}
          <div
            className={`${
              mobilePane === 'timeline' || showCodeDrawer ? 'block' : 'hidden lg:block'
            }`}
          >
            <BottomTimelineDock
              project={exportReadyProject}
              currentTime={currentTime}
              activeSceneIdx={activeSceneIdx}
              selectedLayerId={selectedLayerId}
              showCodeDrawer={showCodeDrawer}
              onToggleCodeDrawer={() => setShowCodeDrawer((v) => !v)}
              onSeek={(sec) => {
                currentTimeRef.current = sec;
                setCurrentTime(sec);
              }}
              onSelectScene={jumpToScene}
              onSelectLayer={setSelectedLayerId}
              onAddScene={handleAddScene}
              onDeleteScene={handleDeleteScene}
              onChangeSceneDuration={(idx, dur) => {
                setProject((prev) => ({
                  ...prev,
                  scenes: prev.scenes.map((s, i) =>
                    i === idx ? { ...s, durationSec: dur } : s,
                  ),
                }));
              }}
              onApplyProjectJSON={(nextProject) => {
                setProject(nextProject);
                setStudioMode('storyboard');
                currentTimeRef.current = 0;
                setCurrentTime(0);
              }}
            />
          </div>
        </main>
      )}
        </>
      )}
      </div>

      {/* Studio Modals & Drawers */}
      <TemplateGalleryModal
        isOpen={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        onSelectStoryboardTemplate={handleSelectStoryboardTemplate}
        onSelectGSAPTemplate={handleSelectGSAPTemplate}
      />

      <AudioStudioModal
        isOpen={audioOpen}
        onClose={() => setAudioOpen(false)}
        musicTrack={project.musicTrack}
        voiceoverTrack={project.voiceoverTrack}
        onSetMusicTrack={(track: AudioTrackConfig | null) =>
          setProject((prev) => ({ ...prev, musicTrack: track }))
        }
        onSetVoiceoverTrack={(track: AudioTrackConfig | null) =>
          setProject((prev) => ({ ...prev, voiceoverTrack: track }))
        }
      />

      <QAChecklistModal
        isOpen={qaOpen}
        onClose={() => setQaOpen(false)}
        project={exportReadyProject}
        ffmpegAvailable={ffmpegAvailable}
        mode={activeNav === 'editor' ? 'reel-studio' : 'pro-ide'}
        onJumpToContentTab={() => {
          setActiveNav('editor');
          useReelStore.getState().setConfiguratorTab('content');
        }}
        onProceedToExport={() => {
          if (activeNav === 'editor') {
            useReelStore.getState().setConfiguratorTab('export');
          } else if (studioMode === 'broadcast') {
            setRenderSignal((s) => s + 1);
          } else {
            setExportOpen(true);
          }
        }}
      />

      <ExportStudioModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        project={exportReadyProject}
        imageCache={imageCacheRef.current}
        ffmpegAvailable={ffmpegAvailable}
        firebaseUser={firebaseUser}
      />

      <BlueprintsDrawer
        isOpen={blueprintsOpen}
        onClose={() => setBlueprintsOpen(false)}
        onApplyPresetAction={handleApplyBlueprintAction}
      />

      <AIReelStudioModal
        isOpen={aiDirectorOpen}
        onClose={() => setAiDirectorOpen(false)}
        aiDirectorAvailable={aiDirectorAvailable}
        onApplySpec={handleApplyAISpec}
      />

      <CloudReelsDrawer
        isOpen={cloudReelsOpen}
        onClose={() => setCloudReelsOpen(false)}
        user={firebaseUser}
        authReady={authReady}
        currentPresetId={gsapPreset.id}
        currentPresetName={gsapPreset.name}
        currentEngineId={gsapEngineId}
        currentThemeId={project.themeId}
        currentDurationSec={gsapDuration}
        currentData={gsapData}
        onLoadCloudReel={handleLoadCloudReel}
        onOpenPublicChain={handleOpenPublicChain}
        onShowChainQr={(cid, title) => {
          setInspectPublishedMeta({ chainId: cid, title });
          setPublishModalOpen(true);
        }}
        onPublishNew={handleOpenPublishNew}
      />

      <PublishShareModal
        isOpen={publishModalOpen}
        onClose={() => {
          setPublishModalOpen(false);
          setInspectPublishedMeta(null);
        }}
        user={firebaseUser}
        onRequestSignIn={() => {
          setPublishModalOpen(false);
          setCloudReelsOpen(true);
        }}
        onOpenPublicChain={handleOpenPublicChain}
        existingChainId={inspectPublishedMeta?.chainId ?? null}
        existingTitle={inspectPublishedMeta?.title ?? null}
      />

      <ToastContainer />
    </div>
    </MotionConfig>
  );
}
