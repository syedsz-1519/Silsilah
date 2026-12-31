import * as d3 from 'd3';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  ExternalLink,
  FileDown,
  Film,
  GitBranch,
  GitFork,
  Layers,
  Loader2,
  Maximize2,
  Moon,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GSAP_PRESET_TEMPLATES } from '../data/gsapTemplates';
import { STUDIO_CURATED_THEMES } from '../data/studioPresets';
import {
  buildIsnadSwimlaneGraph,
  type IsnadSwimlaneNode,
} from '../engine/isnadSwimlaneGraph';
import { exportIsnadPdfReport } from '../engine/isnadPdfExporter';
import {
  buildSilsilahTree,
  computeAncestorPathIds,
  type LineageNodeDatum,
  type LineageNodeType,
} from '../engine/silsilahGraph';
import type { GSAPEngineId, GSAPTemplateData } from '../gsap/TemplateContext';
import { getSharedChain, type SharedChainRecord } from '../lib/firestoreReels';
import { REDUCED_FADE_TRANSITION } from '../lib/motionPresets';
import { formatShortDate } from '../lib/shareLinks';
import {
  useReelStore,
  type CitationConfig,
  type CitationSourceType,
  type SilsilahLineage,
} from '../store/useReelStore';
import type { CameraFX, ThemePalette } from '../types/animator';
import {
  BroadcastGSAPViewport,
  type BroadcastGSAPViewportHandle,
} from './BroadcastGSAPViewport';
import { IsnadSwimlaneGraph } from './IsnadSwimlaneGraph';
import { IsnadVerificationBadge } from './IsnadVerificationBadge';
import { NarratorBiographyModal } from './NarratorBiographyModal';
import { PublishShareModal } from './PublishShareModal';

interface PublicChainPageProps {
  chainId: string;
  embedMode: boolean;
  uiTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onRemixInStudio: (chain: SharedChainRecord) => void;
  onExitToHome: () => void;
  onBrowseTemplates: () => void;
}

const DEFAULT_PUBLIC_FX: CameraFX = {
  zoomMotion: true,
  panMotion: false,
  filmGrain: true,
  lightLeak: true,
  vignette: true,
  depthBlur: 0,
  motionBlur: false,
  particlesEnabled: true,
  particleDensity: 28,
  bgPattern: 'islamic-star',
  colorGrade: 'crisp-studio',
};

const NODE_W = 212;
const NODE_H = 74;
const TREE_V_GAP = 104;
const TREE_H_GAP = 266;

const SUBTREE_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 28,
  mass: 0.9,
};

function makePointLinkPath(x: number, y: number): string {
  return `M${x},${y}C${x},${y},${x},${y},${x},${y}`;
}

function getRoleLabel(nodeType: LineageNodeType): string {
  switch (nodeType) {
    case 'root':
      return 'Root Archive';
    case 'source':
      return 'Sacred Source';
    case 'narrator':
      return 'Transmission';
    case 'template':
      return 'Template Ancestor';
    case 'reel':
      return 'Published Reel';
    case 'shared':
      return 'Shared Chain';
    case 'remix':
    default:
      return 'Lineage Step';
  }
}

function getRoleAccent(nodeType: LineageNodeType) {
  if (nodeType === 'template') {
    return {
      text: 'text-[#3953BD] dark:text-[#B9C3FF]',
      border: 'border-[#3953BD] dark:border-[#B9C3FF]',
      edge: 'stroke-[#3953BD] dark:stroke-[#B9C3FF]',
    };
  }
  if (nodeType === 'reel') {
    return {
      text: 'text-[#8A6A00] dark:text-[#E5C457]',
      border: 'border-[#8A6A00] dark:border-[#E5C457]',
      edge: 'stroke-[#8A6A00] dark:stroke-[#E5C457]',
    };
  }
  return {
    text: 'text-[#0F766E] dark:text-[#34D399]',
    border: 'border-[#0F766E] dark:border-[#34D399]',
    edge: 'stroke-[#0F766E] dark:stroke-[#34D399]',
  };
}

function NodeGlyph({ nodeType }: { nodeType: LineageNodeType }) {
  switch (nodeType) {
    case 'root':
      return <GitBranch className="h-3.5 w-3.5 shrink-0" />;
    case 'source':
      return <BookOpenCheck className="h-3.5 w-3.5 shrink-0" />;
    case 'narrator':
      return <Users className="h-3.5 w-3.5 shrink-0" />;
    case 'template':
      return <Layers className="h-3.5 w-3.5 shrink-0" />;
    case 'reel':
      return <Sparkles className="h-3.5 w-3.5 shrink-0" />;
    default:
      return <Film className="h-3.5 w-3.5 shrink-0" />;
  }
}

function clonePrune(
  node: LineageNodeDatum,
  collapsed: Set<string>,
  hiddenCounts: Map<string, number>,
): LineageNodeDatum {
  const children = node.children ?? [];
  if (children.length > 0 && collapsed.has(node.id)) {
    hiddenCounts.set(node.id, children.length);
    return { ...node, children: undefined };
  }
  return {
    ...node,
    children:
      children.length > 0
        ? children.map((c) => clonePrune(c, collapsed, hiddenCounts))
        : undefined,
  };
}

function inferSourceType(reference: string): CitationSourceType {
  if (/^\d+:\d+/.test(reference.trim())) return 'quran';
  if (/bukhari|muslim|tirmidhi|dawud|nasai|majah|hadith/i.test(reference)) {
    return 'hadith';
  }
  return reference.trim() ? 'scholar' : 'none';
}

export function PublicChainPage({
  chainId,
  embedMode,
  uiTheme,
  onToggleTheme,
  onRemixInStudio,
  onExitToHome,
  onBrowseTemplates,
}: PublicChainPageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const addToast = useReelStore((s) => s.addToast);

  const [chain, setChain] = useState<SharedChainRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedInfo, setVerifiedInfo] = useState<{
    status: 'verified' | 'warning';
    gradingLabel?: string;
    arabicText?: string;
    translationSnippet?: string;
    sourceUrl?: string;
  } | null>(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);
  const [dossierQuery, setDossierQuery] = useState('');
  const [activeGraphTab, setActiveGraphTab] = useState<'isnad' | 'attribution'>('attribution');
  const [selectedIsnadNodeId, setSelectedIsnadNodeId] = useState<string>('');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [selectedNodeId, setSelectedNodeId] = useState<string>('active-current-reel');
  const [zoomTransform, setZoomTransform] = useState({ x: 80, y: 180, k: 0.85 });

  const stageRef = useRef<BroadcastGSAPViewportHandle | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const prevNodePosRef = useRef<Map<string, { left: number; top: number }>>(new Map());
  const didFitRef = useRef(false);
  const didInitTabForChainRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setVerifiedInfo(null);
    didFitRef.current = false;
    didInitTabForChainRef.current = null;

    void getSharedChain(chainId)
      .then((result) => {
        if (!active) return;
        if (!result) {
          setChain(null);
          setNotFound(true);
        } else {
          setChain(result);
        }
      })
      .catch(() => {
        if (!active) return;
        setChain(null);
        setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [chainId]);

  const matchedTemplate = useMemo(() => {
    if (!chain) return GSAP_PRESET_TEMPLATES[0];
    return (
      GSAP_PRESET_TEMPLATES.find((t) => t.id === chain.templateId) ??
      GSAP_PRESET_TEMPLATES.find((t) => t.engineId === chain.engineId) ??
      GSAP_PRESET_TEMPLATES[0]
    );
  }, [chain]);

  const activeTheme: ThemePalette = useMemo(() => {
    if (!chain) return STUDIO_CURATED_THEMES[0];
    return (
      STUDIO_CURATED_THEMES.find((t) => t.id === chain.themeId) ??
      STUDIO_CURATED_THEMES.find((t) => t.id === matchedTemplate.themeId) ??
      STUDIO_CURATED_THEMES[0]
    );
  }, [chain, matchedTemplate.themeId]);

  const stageData: GSAPTemplateData = useMemo(() => {
    if (!chain) return matchedTemplate.data;
    return {
      ...matchedTemplate.data,
      headline: chain.headline || matchedTemplate.data.headline,
      subtitle: chain.subtitle || matchedTemplate.data.subtitle,
      arabicText: chain.arabicText || matchedTemplate.data.arabicText,
      codeSnippet: chain.codeSnippet || matchedTemplate.data.codeSnippet,
      ctaLabel: chain.ctaLabel || matchedTemplate.data.ctaLabel,
    };
  }, [chain, matchedTemplate.data]);

  const effectiveStatus: 'unverified' | 'verified' | 'warning' =
    verifiedInfo?.status ?? chain?.citationStatus ?? 'unverified';
  const effectiveArabic = verifiedInfo?.arabicText || chain?.arabicText || '';

  const citationObject: CitationConfig = useMemo(() => {
    const refStr = chain?.citationRef ?? '';
    return {
      sourceType: inferSourceType(refStr),
      reference: refStr,
      status: effectiveStatus,
      arabicVerifiedText: verifiedInfo?.arabicText ?? chain?.arabicText ?? '',
      translationSnippet: verifiedInfo?.translationSnippet ?? '',
      gradingLabel: verifiedInfo?.gradingLabel ?? '',
      sourceUrl: verifiedInfo?.sourceUrl ?? '',
      checkedAt: verifiedInfo ? new Date().toISOString() : null,
    };
  }, [chain, effectiveStatus, verifiedInfo]);

  const lineageObject: SilsilahLineage = useMemo(
    () => ({
      originTemplateId: chain?.templateId ?? matchedTemplate.id,
      originTitle: chain?.title ?? 'Shared Reel',
      chainSlug: chain?.chainId ?? chainId,
      attributionChain: chain?.attributionChain ?? ['Silsilah Root Library'],
      remixDepth: chain?.attributionChain.length ?? 1,
    }),
    [chain, chainId, matchedTemplate.id],
  );

  const fullTree = useMemo(
    () =>
      buildSilsilahTree({
        activeReelTitle: chain?.title ?? 'Published Reel',
        headline: chain?.headline ?? '',
        subtitle: chain?.subtitle ?? '',
        arabicText: effectiveArabic,
        codeSnippet: chain?.codeSnippet ?? '',
        ctaLabel: chain?.ctaLabel ?? '',
        durationSec: chain?.durationSec ?? 30,
        themeId: chain?.themeId ?? activeTheme.id,
        selectedTemplateId: chain?.templateId ?? matchedTemplate.id,
        lineage: lineageObject,
        citation: citationObject,
        projectHistory: [],
        cloudReels: [],
        sharedChains: [],
      }),
    [
      activeTheme.id,
      chain,
      citationObject,
      effectiveArabic,
      lineageObject,
      matchedTemplate.id,
    ],
  );

  const { layoutNodes, layoutLinks, hiddenChildCounts } = useMemo(() => {
    const hiddenCounts = new Map<string, number>();
    const pruned = clonePrune(fullTree, collapsedIds, hiddenCounts);
    const hierarchy = d3.hierarchy<LineageNodeDatum>(pruned);
    const gen = d3
      .tree<LineageNodeDatum>()
      .nodeSize([TREE_V_GAP, TREE_H_GAP])
      .separation((a, b) => (a.parent === b.parent ? 1.0 : 1.15));
    const rootPt = gen(hierarchy);
    return {
      layoutNodes: rootPt.descendants(),
      layoutLinks: rootPt.links(),
      hiddenChildCounts: hiddenCounts,
    };
  }, [collapsedIds, fullTree]);

  useEffect(() => {
    const next = new Map<string, { left: number; top: number }>();
    for (const pt of layoutNodes) {
      next.set(pt.data.id, { left: pt.y - NODE_W / 2, top: pt.x - NODE_H / 2 });
    }
    prevNodePosRef.current = next;
  }, [layoutNodes]);

  const linkGen = useMemo(
    () =>
      d3
        .linkHorizontal<
          d3.HierarchyPointLink<LineageNodeDatum>,
          d3.HierarchyPointNode<LineageNodeDatum>
        >()
        .x((d) => d.y)
        .y((d) => d.x),
    [],
  );

  const activePath = useMemo(
    () => computeAncestorPathIds(fullTree, selectedNodeId),
    [fullTree, selectedNodeId],
  );

  const selectedNode = useMemo(() => {
    const match = layoutNodes.find((n) => n.data.id === selectedNodeId);
    return match?.data ?? fullTree;
  }, [fullTree, layoutNodes, selectedNodeId]);

  const isnadGraph = useMemo(
    () =>
      buildIsnadSwimlaneGraph({
        reelTitle: chain?.title ?? 'Published Reel',
        headline: chain?.headline ?? '',
        citationRef: chain?.citationRef ?? '',
        citationStatus: effectiveStatus,
        arabicText: effectiveArabic,
        attributionChain: chain?.attributionChain ?? ['Silsilah Root Library'],
      }),
    [chain, effectiveArabic, effectiveStatus],
  );

  // Default to the Tabaqat narrator graph once per loaded chain when curated data matches
  useEffect(() => {
    if (!chain) return;
    if (didInitTabForChainRef.current === chain.chainId) return;
    didInitTabForChainRef.current = chain.chainId;
    setSelectedIsnadNodeId(isnadGraph.defaultSelectedId);
    setActiveGraphTab(isnadGraph.isCuratedMatch ? 'isnad' : 'attribution');
  }, [chain, isnadGraph.defaultSelectedId, isnadGraph.isCuratedMatch]);

  const selectedIsnadNode = useMemo<IsnadSwimlaneNode | null>(() => {
    if (isnadGraph.nodes.length === 0) return null;
    return (
      isnadGraph.nodes.find((n) => n.id === selectedIsnadNodeId) ??
      isnadGraph.nodes.find((n) => n.id === isnadGraph.defaultSelectedId) ??
      isnadGraph.nodes[0]
    );
  }, [isnadGraph.defaultSelectedId, isnadGraph.nodes, selectedIsnadNodeId]);

  const isnadNeighbors = useMemo(() => {
    if (!selectedIsnadNode) return { upstream: [] as IsnadSwimlaneNode[], downstream: [] as IsnadSwimlaneNode[] };
    const nodeById = new Map(isnadGraph.nodes.map((n) => [n.id, n]));
    const upstream: IsnadSwimlaneNode[] = [];
    const downstream: IsnadSwimlaneNode[] = [];
    for (const edge of isnadGraph.edges) {
      if (edge.targetId === selectedIsnadNode.id) {
        const src = nodeById.get(edge.sourceId);
        if (src) upstream.push(src);
      } else if (edge.sourceId === selectedIsnadNode.id) {
        const tgt = nodeById.get(edge.targetId);
        if (tgt) downstream.push(tgt);
      }
    }
    return { upstream, downstream };
  }, [isnadGraph.edges, isnadGraph.nodes, selectedIsnadNode]);

  const handleOpenIsnadBiography = useCallback(
    (node: IsnadSwimlaneNode) => {
      const targetQuery =
        node.provenance === 'reel'
          ? chain?.citationRef || chain?.headline || node.fullName
          : node.narratorRecord?.name || node.fullName;
      setDossierQuery(targetQuery);
      setDossierOpen(true);
    },
    [chain?.citationRef, chain?.headline],
  );

  const handleSelectGraphTab = useCallback((nextTab: 'isnad' | 'attribution') => {
    if (nextTab === 'attribution') {
      didFitRef.current = false;
    }
    setActiveGraphTab(nextTab);
  }, []);

  // Attach D3 zoom/pan when Attribution Tree SVG is mounted
  useEffect(() => {
    if (embedMode || !chain || activeGraphTab !== 'attribution' || !svgRef.current) {
      return undefined;
    }
    const svgEl = svgRef.current;
    const behavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.4, 1.9])
      .filter((event: Event) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest('[data-node-interactive="true"]')) {
          return event.type === 'wheel';
        }
        return true;
      })
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        setZoomTransform({
          x: event.transform.x,
          y: event.transform.y,
          k: event.transform.k,
        });
      });

    zoomBehaviorRef.current = behavior;
    const sel = d3.select(svgEl);
    sel.call(behavior);
    return () => {
      sel.on('.zoom', null);
    };
  }, [activeGraphTab, chain, embedMode]);

  const handleFitTree = useCallback(() => {
    const svgEl = svgRef.current;
    const wrapEl = wrapRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !wrapEl || !zoom || layoutNodes.length === 0) return;

    const rect = wrapEl.getBoundingClientRect();
    const viewW = Math.max(300, rect.width);
    const viewH = Math.max(260, rect.height);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of layoutNodes) {
      minX = Math.min(minX, n.y - NODE_W / 2);
      maxX = Math.max(maxX, n.y + NODE_W / 2);
      minY = Math.min(minY, n.x - NODE_H / 2);
      maxY = Math.max(maxY, n.x + NODE_H / 2);
    }
    const padX = 56;
    const padY = 48;
    const scale = Math.max(
      0.45,
      Math.min(
        1.0,
        Math.min(
          viewW / Math.max(160, maxX - minX + padX * 2),
          viewH / Math.max(140, maxY - minY + padY * 2),
        ),
      ),
    );
    const tx = viewW / 2 - ((minX + maxX) / 2) * scale;
    const ty = viewH / 2 - ((minY + maxY) / 2) * scale;
    d3.select(svgEl)
      .transition()
      .duration(prefersReducedMotion ? 0 : 240)
      .call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
  }, [layoutNodes, prefersReducedMotion]);

  useEffect(() => {
    if (
      embedMode ||
      !chain ||
      activeGraphTab !== 'attribution' ||
      didFitRef.current ||
      layoutNodes.length === 0
    ) {
      return;
    }
    didFitRef.current = true;
    const timer = window.setTimeout(() => handleFitTree(), 60);
    return () => window.clearTimeout(timer);
  }, [activeGraphTab, chain, embedMode, handleFitTree, layoutNodes.length]);

  const handleZoomBy = (factor: number) => {
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;
    d3.select(svgEl)
      .transition()
      .duration(prefersReducedMotion ? 0 : 180)
      .call(zoom.scaleBy, factor);
  };

  const handleResetView = () => {
    const svgEl = svgRef.current;
    const wrapEl = wrapRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;
    const rect = wrapEl?.getBoundingClientRect();
    const tx = rect ? Math.max(110, Math.min(180, rect.width * 0.16)) : 140;
    const ty = rect ? rect.height / 2 : 190;
    d3.select(svgEl)
      .transition()
      .duration(prefersReducedMotion ? 0 : 220)
      .call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(0.85));
  };

  const handleTogglePlay = () => {
    const ctrl = stageRef.current;
    if (!ctrl) return;
    if (isPlaying) {
      ctrl.pause();
      setIsPlaying(false);
    } else {
      ctrl.play();
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    stageRef.current?.restart();
    setIsPlaying(true);
  };

  const handleVerifyCitation = async () => {
    if (!chain || isVerifying) return;
    const refStr = chain.citationRef.trim();
    if (!refStr && !chain.arabicText.trim()) return;
    setIsVerifying(true);
    try {
      const resp = await fetch('/api/islamic/verify-citation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceType: inferSourceType(refStr),
          reference: refStr,
          arabicText: chain.arabicText,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: 'verified' | 'warning';
        arabicVerifiedText?: string;
        translationSnippet?: string;
        gradingLabel?: string;
        sourceUrl?: string;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        setVerifiedInfo({
          status: 'warning',
          gradingLabel: data.error || 'Could not confirm source automatically.',
        });
        addToast({
          kind: 'warning',
          title: 'Citation Needs Review',
          message: data.error || 'Verify the reference manually.',
        });
        return;
      }
      const nextStatus = data.status === 'verified' ? 'verified' : 'warning';
      setVerifiedInfo({
        status: nextStatus,
        gradingLabel: data.gradingLabel,
        arabicText: data.arabicVerifiedText,
        translationSnippet: data.translationSnippet,
        sourceUrl: data.sourceUrl,
      });
      addToast({
        kind: nextStatus === 'verified' ? 'success' : 'warning',
        title: nextStatus === 'verified' ? 'Source Verified' : 'Review Recommended',
        message: data.gradingLabel || refStr,
      });
    } catch {
      addToast({
        kind: 'error',
        title: 'Verification Unavailable',
        message: 'Could not reach the citation verifier right now.',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleExportPdf = async () => {
    if (!chain || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const res = await exportIsnadPdfReport({
        reportTitle: chain.title,
        headline: chain.headline,
        lineage: lineageObject,
        citation: citationObject,
        treeRoot: fullTree,
        activeNode: selectedNode,
      });
      addToast({
        kind: 'success',
        title: 'PDF Isnad Report Exported',
        message: `${res.pageCount} page${res.pageCount === 1 ? '' : 's'} · ${res.nodeCount} nodes saved as ${res.filename}`,
      });
    } catch {
      addToast({
        kind: 'error',
        title: 'PDF Export Failed',
        message: 'Could not generate the formatted Isnad report PDF.',
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F5] p-6 text-center text-[#18181B] dark:bg-[#141413] dark:text-[#F4F3EE]">
        <Loader2 className="h-6 w-6 animate-spin text-[#0F766E] dark:text-[#34D399]" />
        <p className="mt-3 text-sm font-medium">Loading shared Silsilah chain...</p>
      </div>
    );
  }

  if (notFound || !chain) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F5] px-6 py-12 text-center text-[#18181B] dark:bg-[#141413] dark:text-[#F4F3EE]">
        <div className="max-w-md space-y-4">
          <p className="font-code text-xs text-[#6B6A65] dark:text-[#A1A09A]">
            Chain not available
          </p>
          <h1 className="font-headline text-2xl font-semibold tracking-tight text-balance">
            This Silsilah link could not be found
          </h1>
          <p className="text-sm leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
            The creator may have unpublished this reel page, or the link ID may be
            incomplete. You can return to the studio or browse verified templates.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onExitToHome}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Silsilah</span>
            </button>
            <button
              type="button"
              onClick={onBrowseTemplates}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#E5E3DC] bg-white px-5 py-2 text-xs font-semibold text-[#18181B] transition hover:border-[#0F766E] dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE]"
            >
              <span>Browse Templates</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Compact Embed Mode for course sites, blogs & presentation iframes
  if (embedMode) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-between bg-[#FAF9F5] p-3 text-[#18181B] dark:bg-[#141413] dark:text-[#F4F3EE]">
        <div className="flex w-full max-w-[340px] flex-1 flex-col items-center justify-center">
          <div className="relative aspect-[9/16] w-full max-w-[320px] overflow-hidden rounded-2xl border border-[#E5E3DC] bg-slate-950 shadow-lg dark:border-[#2F2F2C]">
            <BroadcastGSAPViewport
              ref={stageRef}
              engineId={matchedTemplate.engineId as GSAPEngineId}
              data={stageData}
              theme={activeTheme}
              cameraFX={DEFAULT_PUBLIC_FX}
              durationSec={chain.durationSec}
              safeZoneVisible={false}
              initialAutoPlay={true}
              initialSeekSec={0}
            />
          </div>
        </div>

        <div className="mt-2.5 flex w-full max-w-[320px] items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause reel preview' : 'Play reel preview'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE]"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <span className="truncate font-medium max-w-[145px]">
              {chain.title}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRemixInStudio(chain)}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 text-[11px] font-semibold text-white whitespace-nowrap shrink-0 dark:bg-[#10B981] dark:text-[#042F2E]"
          >
            <GitFork className="h-3 w-3" />
            <span>Open</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#18181B] dark:bg-[#141413] dark:text-[#F4F3EE]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E3DC] bg-[#FAF9F5]/95 backdrop-blur-md dark:border-[#2F2F2C] dark:bg-[#141413]/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={onExitToHome}
            className="cursor-pointer font-headline text-base font-semibold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none dark:text-[#F4F3EE]"
          >
            Silsilah
          </button>

          <nav
            aria-label="Shared page sections"
            className="hidden items-center gap-6 text-sm font-medium text-[#52524E] md:flex dark:text-[#A1A09A]"
          >
            <a
              href="#preview"
              className="transition-colors hover:text-[#18181B] hover:underline whitespace-nowrap shrink-0 dark:hover:text-[#F4F3EE]"
            >
              Preview
            </a>
            <a
              href="#sources"
              className="transition-colors hover:text-[#18181B] hover:underline whitespace-nowrap shrink-0 dark:hover:text-[#F4F3EE]"
            >
              Sources
            </a>
            <a
              href="#lineage"
              className="transition-colors hover:text-[#18181B] hover:underline whitespace-nowrap shrink-0 dark:hover:text-[#F4F3EE]"
            >
              Lineage
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onRemixInStudio(chain)}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D655E] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none whitespace-nowrap shrink-0 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
          >
            <GitFork className="h-3.5 w-3.5" />
            <span>Remix in Studio</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-4 py-10 sm:px-6 lg:py-14">
        {/* Asymmetric Museum-Editorial Hero: 9:16 Stage + Accession Citation Column */}
        <section
          id="preview"
          className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(300px,380px)_1fr] lg:gap-14"
        >
          {/* Animated 9:16 Focal Stage */}
          <div className="mx-auto flex w-full max-w-[360px] flex-col items-center gap-3">
            <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[24px] border border-[#E5E3DC] bg-slate-950 shadow-[0_24px_60px_rgba(24,24,27,0.14)] dark:border-[#2F2F2C] dark:shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <BroadcastGSAPViewport
                ref={stageRef}
                engineId={matchedTemplate.engineId as GSAPEngineId}
                data={stageData}
                theme={activeTheme}
                cameraFX={DEFAULT_PUBLIC_FX}
                durationSec={chain.durationSec}
                safeZoneVisible={false}
                initialAutoPlay={true}
                initialSeekSec={0}
              />
            </div>

            <div className="flex w-full items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? 'Pause reel preview' : 'Play reel preview'}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition hover:border-[#0F766E] whitespace-nowrap shrink-0 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE]"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5 text-[#8A6A00] dark:text-[#E5C457]" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  aria-label="Restart reel preview"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#52524E] transition hover:border-[#0F766E] hover:text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="font-code text-[11px] tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
                {chain.durationSec}s · 9:16
              </span>
            </div>
          </div>

          {/* Right Accession Monograph Column */}
          <div id="sources" className="flex flex-col space-y-7 pt-1">
            <div className="space-y-3 border-b border-[#E5E3DC] pb-6 dark:border-[#2F2F2C]">
              <p className="flex flex-wrap items-center gap-2 font-code text-xs tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
                <span>Public Isnad Monograph</span>
                <span aria-hidden="true">·</span>
                <span>{formatShortDate(chain.createdAtMs)}</span>
                <span aria-hidden="true">·</span>
                <span>Depth #{chain.attributionChain.length}</span>
              </p>

              <h1 className="font-headline text-3xl font-semibold tracking-tight text-balance text-[#18181B] sm:text-4xl dark:text-[#F4F3EE]">
                {chain.headline || chain.title}
              </h1>

              {chain.subtitle && (
                <p className="max-w-2xl text-base leading-relaxed text-[#52524E] dark:text-[#C5C3BC]">
                  {chain.subtitle}
                </p>
              )}
            </div>

            {/* Sacred Arabic Calligraphy Block */}
            {effectiveArabic && (
              <div className="space-y-3 border-b border-[#E5E3DC] pb-6 dark:border-[#2F2F2C]">
                <p
                  dir="rtl"
                  style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                  className="text-right text-2xl leading-[2.2] text-[#8A6A00] sm:text-3xl dark:text-[#E5C457]"
                >
                  {effectiveArabic}
                </p>
                {verifiedInfo?.translationSnippet && (
                  <p className="max-w-2xl text-sm leading-relaxed text-[#52524E] italic dark:text-[#C5C3BC]">
                    “{verifiedInfo.translationSnippet}”
                  </p>
                )}
              </div>
            )}

            {/* Accession Metadata Grid */}
            <dl className="divide-y divide-[#E5E3DC] border-b border-[#E5E3DC] text-sm dark:divide-[#2F2F2C] dark:border-[#2F2F2C]">
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-xs font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                  Citation Reference
                </dt>
                <dd className="flex items-center gap-2 font-code text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  <span>{chain.citationRef || 'No citation listed'}</span>
                  {verifiedInfo?.sourceUrl && (
                    <a
                      href={verifiedInfo.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#0F766E] hover:underline dark:text-[#34D399]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open</span>
                    </a>
                  )}
                </dd>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-xs font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                  Verification Status
                </dt>
                <dd className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  {effectiveStatus === 'verified' ? (
                    <>
                      <ShieldCheck className="h-4 w-4 text-[#0F766E] dark:text-[#34D399]" />
                      <span className="text-[#0F766E] dark:text-[#34D399]">
                        Verified Source
                      </span>
                    </>
                  ) : effectiveStatus === 'warning' ? (
                    <>
                      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                      <span className="text-amber-700 dark:text-amber-300">
                        Review Recommended
                      </span>
                    </>
                  ) : (
                    <span className="text-[#6B6A65] dark:text-[#A1A09A]">
                      Unchecked — verify live below
                    </span>
                  )}
                </dd>
              </div>

              {verifiedInfo?.gradingLabel && (
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="text-xs font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                    Verification Note
                  </dt>
                  <dd className="max-w-md text-right text-xs text-[#52524E] dark:text-[#C5C3BC]">
                    {verifiedInfo.gradingLabel}
                  </dd>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-xs font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                  Template &amp; Format
                </dt>
                <dd className="font-code text-xs tabular-nums text-[#52524E] dark:text-[#C5C3BC]">
                  {matchedTemplate.name} · {chain.durationSec}s
                </dd>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-xs font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                  Chain Identifier
                </dt>
                <dd className="font-code text-xs text-[#6B6A65] dark:text-[#A1A09A]">
                  {chain.chainId}
                </dd>
              </div>
            </dl>

            {/* Primary Scholarly Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              {(chain.citationRef || chain.arabicText) && (
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => void handleVerifyCitation()}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#0F766E]/40 bg-[#0F766E]/10 px-4 py-2 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 whitespace-nowrap shrink-0 disabled:opacity-50 dark:border-[#34D399]/40 dark:bg-[#10B981]/15 dark:text-[#34D399]"
                >
                  {isVerifying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  <span>{isVerifying ? 'Verifying...' : 'Verify Source Live'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={isExportingPdf}
                onClick={() => void handleExportPdf()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#E5E3DC] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] transition hover:border-[#0F766E] hover:text-[#0F766E] whitespace-nowrap shrink-0 disabled:opacity-50 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
              >
                {isExportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" />
                )}
                <span>{isExportingPdf ? 'Generating PDF...' : 'Download PDF Report'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDossierQuery(chain.citationRef || chain.headline || chain.title);
                  setDossierOpen(true);
                }}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#3953BD]/40 bg-[#3953BD]/8 px-4 py-2 text-xs font-semibold text-[#3953BD] transition hover:bg-[#3953BD]/15 whitespace-nowrap shrink-0 dark:border-[#B9C3FF]/40 dark:bg-[#3953BD]/20 dark:text-[#B9C3FF]"
              >
                <BookOpenCheck className="h-3.5 w-3.5" />
                <span>Scholar Dossier</span>
              </button>

              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#E5E3DC] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] transition hover:border-[#3953BD] hover:text-[#3953BD] whitespace-nowrap shrink-0 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:border-[#B9C3FF] dark:hover:text-[#B9C3FF]"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Share &amp; QR</span>
              </button>
            </div>
          </div>
        </section>

        {/* Interactive Read-Only Silsilah Isnad Lineage & Tabaqat Graph */}
        <section id="lineage" className="space-y-4">
          <div className="flex flex-col gap-3 border-b border-[#E5E3DC] pb-4 lg:flex-row lg:items-end lg:justify-between dark:border-[#2F2F2C]">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-headline text-xl font-semibold tracking-tight text-[#18181B] dark:text-[#F4F3EE]">
                  Interactive Attribution Chain (Isnad)
                </h2>
                <div
                  role="tablist"
                  aria-label="Chain visualization mode"
                  className="inline-flex rounded-xl border border-[#E5E3DC] bg-[#F3F1EC] p-0.5 dark:border-[#2F2F2C] dark:bg-[#1E1E1B]"
                >
                  <button
                    type="button"
                    role="tab"
                    id="tab-isnad-tabaqat"
                    aria-selected={activeGraphTab === 'isnad'}
                    aria-controls="panel-isnad-graph"
                    onClick={() => handleSelectGraphTab('isnad')}
                    className={`min-h-[30px] cursor-pointer rounded-[10px] px-3 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none whitespace-nowrap ${
                      activeGraphTab === 'isnad'
                        ? 'bg-white text-[#18181B] shadow-xs dark:bg-[#2A2A26] dark:text-[#F4F3EE]'
                        : 'text-[#6B6A65] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]'
                    }`}
                  >
                    Narrator Isnad (Tabaqat)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-attribution-tree"
                    aria-selected={activeGraphTab === 'attribution'}
                    aria-controls="panel-isnad-graph"
                    onClick={() => handleSelectGraphTab('attribution')}
                    className={`min-h-[30px] cursor-pointer rounded-[10px] px-3 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none whitespace-nowrap ${
                      activeGraphTab === 'attribution'
                        ? 'bg-white text-[#18181B] shadow-xs dark:bg-[#2A2A26] dark:text-[#F4F3EE]'
                        : 'text-[#6B6A65] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]'
                    }`}
                  >
                    Reel Attribution Tree
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#6B6A65] dark:text-[#A1A09A]">
                {activeGraphTab === 'isnad'
                  ? 'Hover to preview generational grade · Click a narrator to focus, click again for full biography'
                  : 'Click any node to inspect its role · Drag to pan · Scroll to zoom'}
              </p>
            </div>
            <p className="font-code text-xs tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
              {activeGraphTab === 'isnad'
                ? `${isnadGraph.uniqueNarratorCount} ${isnadGraph.uniqueNarratorCount === 1 ? 'narrator' : 'narrators'} · ${isnadGraph.generationSpanCount} ${isnadGraph.generationSpanCount === 1 ? 'generation' : 'generations'}`
                : `${layoutNodes.length} visible nodes · ${chain.attributionChain.length} recorded links`}
            </p>
          </div>

          <div
            id="panel-isnad-graph"
            role="tabpanel"
            aria-labelledby={
              activeGraphTab === 'isnad' ? 'tab-isnad-tabaqat' : 'tab-attribution-tree'
            }
            className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#E5E3DC] bg-white lg:grid-cols-[1fr_300px] dark:border-[#2F2F2C] dark:bg-[#1B1B19]"
          >
            {activeGraphTab === 'isnad' ? (
              <div className="relative h-[460px] overflow-hidden border-b border-[#E5E3DC] lg:border-r lg:border-b-0 dark:border-[#2F2F2C]">
                <IsnadSwimlaneGraph
                  graph={isnadGraph}
                  selectedNodeId={selectedIsnadNode?.id ?? ''}
                  onSelectNode={(node) => setSelectedIsnadNodeId(node.id)}
                  onOpenBiography={handleOpenIsnadBiography}
                />
              </div>
            ) : (
              <div
                ref={wrapRef}
                className="relative h-[400px] overflow-hidden border-b border-[#E5E3DC] bg-[#FAF9F5] bg-[radial-gradient(#D5D1C8_1px,transparent_1px)] [background-size:24px_24px] lg:border-r lg:border-b-0 dark:border-[#2F2F2C] dark:bg-[#141413] dark:bg-[radial-gradient(#2A2A27_1px,transparent_1px)]"
              >
                <svg
                  ref={svgRef}
                  role="img"
                  aria-label="Read-only interactive Silsilah Isnad lineage tree"
                  className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
                >
                  <g
                    transform={`translate(${zoomTransform.x}, ${zoomTransform.y}) scale(${zoomTransform.k})`}
                  >
                    <g aria-hidden="true">
                      <AnimatePresence initial={false}>
                        {layoutLinks.map((link) => {
                          const sId = link.source.data.id;
                          const tId = link.target.data.id;
                          const highlighted = activePath.has(sId) && activePath.has(tId);
                          const dPath = linkGen(link) ?? '';
                          const accent = getRoleAccent(link.target.data.nodeType);
                          return (
                            <motion.path
                              key={`${sId}->${tId}`}
                              fill="none"
                              strokeLinecap="round"
                              initial={
                                prefersReducedMotion
                                  ? { opacity: 0, d: dPath, pathLength: 1 }
                                  : {
                                      opacity: 0,
                                      d: makePointLinkPath(link.source.y, link.source.x),
                                      pathLength: 0,
                                    }
                              }
                              animate={{
                                d: dPath,
                                opacity: highlighted ? 1 : 0.68,
                                pathLength: 1,
                                strokeWidth: highlighted ? 2.2 : 1.4,
                              }}
                              exit={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : {
                                      opacity: 0,
                                      d: makePointLinkPath(link.source.y, link.source.x),
                                      pathLength: 0,
                                    }
                              }
                              transition={
                                prefersReducedMotion
                                  ? REDUCED_FADE_TRANSITION
                                  : SUBTREE_SPRING
                              }
                              className={
                                highlighted
                                  ? accent.edge
                                  : 'stroke-[#C9C5BC] dark:stroke-[#3A3A35]'
                              }
                            />
                          );
                        })}
                      </AnimatePresence>
                    </g>

                    <g>
                      <AnimatePresence initial={true}>
                        {layoutNodes.map((pt) => {
                          const d = pt.data;
                          const accent = getRoleAccent(d.nodeType);
                          const selected = selectedNodeId === d.id;
                          const hasChildren =
                            (d.children && d.children.length > 0) ||
                            hiddenChildCounts.has(d.id);
                          const collapsed = hiddenChildCounts.has(d.id);
                          const hiddenCount = hiddenChildCounts.get(d.id) ?? 0;

                          const left = pt.y - NODE_W / 2;
                          const top = pt.x - NODE_H / 2;
                          const parentPrev = pt.parent
                            ? prevNodePosRef.current.get(pt.parent.data.id)
                            : undefined;
                          const originLeft = pt.parent
                            ? (parentPrev?.left ?? pt.parent.y - NODE_W / 2)
                            : left - 20;
                          const originTop = pt.parent
                            ? (parentPrev?.top ?? pt.parent.x - NODE_H / 2)
                            : top;

                          return (
                            <motion.g
                              key={d.id}
                              data-node-interactive="true"
                              initial={
                                prefersReducedMotion
                                  ? { opacity: 0, x: left, y: top }
                                  : {
                                      opacity: 0,
                                      x: originLeft,
                                      y: originTop,
                                      scale: 0.72,
                                    }
                              }
                              animate={{ opacity: 1, x: left, y: top, scale: 1 }}
                              exit={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : {
                                      opacity: 0,
                                      x: pt.parent ? pt.parent.y - NODE_W / 2 : left,
                                      y: pt.parent ? pt.parent.x - NODE_H / 2 : top,
                                      scale: 0.72,
                                    }
                              }
                              transition={
                                prefersReducedMotion
                                  ? REDUCED_FADE_TRANSITION
                                  : SUBTREE_SPRING
                              }
                              style={{ transformOrigin: `${NODE_W / 2}px ${NODE_H / 2}px` }}
                            >
                              <foreignObject
                                width={NODE_W}
                                height={NODE_H}
                                className="overflow-visible"
                              >
                                <div className="relative h-full w-full">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNodeId(d.id)}
                                    className={`flex h-full w-full cursor-pointer flex-col justify-between rounded-xl border px-3 py-2 text-left transition-shadow focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none ${
                                      selected
                                        ? `${accent.border} bg-white shadow-md dark:bg-[#232320]`
                                        : 'border-[#E5E3DC] bg-white/95 hover:shadow-xs dark:border-[#2F2F2C] dark:bg-[#1B1B19]/95'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span
                                        className={`inline-flex items-center gap-1 text-[10px] font-semibold ${accent.text}`}
                                      >
                                        <NodeGlyph nodeType={d.nodeType} />
                                        <span className="truncate">
                                          {getRoleLabel(d.nodeType)}
                                        </span>
                                      </span>
                                      <span className="font-code text-[10px] tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
                                        D{pt.depth}
                                      </span>
                                    </div>
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                                        {d.title}
                                      </p>
                                      <p className="truncate text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                                        {d.subtitle}
                                      </p>
                                    </div>
                                  </button>

                                  {hasChildren && (
                                    <motion.button
                                      type="button"
                                      whileHover={prefersReducedMotion ? undefined : { scale: 1.12 }}
                                      whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setCollapsedIds((prev) => {
                                          const next = new Set(prev);
                                          if (next.has(d.id)) next.delete(d.id);
                                          else next.add(d.id);
                                          return next;
                                        });
                                      }}
                                      aria-label={
                                        collapsed
                                          ? `Expand ${d.title}`
                                          : `Collapse ${d.title}`
                                      }
                                      className="absolute top-1/2 -right-3 flex h-6 min-w-[24px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#D5D1C8] bg-[#FAF9F5] px-1 font-code text-[10px] font-semibold tabular-nums text-[#52524E] dark:border-[#3E3E38] dark:bg-[#232320] dark:text-[#D1CFC7]"
                                    >
                                      {collapsed ? `+${hiddenCount}` : '−'}
                                    </motion.button>
                                  )}
                                </div>
                              </foreignObject>
                            </motion.g>
                          );
                        })}
                      </AnimatePresence>
                    </g>
                  </g>
                </svg>

                {/* Floating Accessible Zoom Controls */}
                <div
                  role="toolbar"
                  aria-label="Tree zoom controls"
                  data-node-interactive="true"
                  className="absolute right-3 bottom-3 z-10 flex flex-col items-center gap-1 rounded-xl border border-[#E5E3DC] bg-white/92 p-1 shadow-md backdrop-blur-md dark:border-[#2F2F2C] dark:bg-[#1B1B19]/92"
                >
                  <button
                    type="button"
                    onClick={() => handleZoomBy(1.22)}
                    disabled={zoomTransform.k >= 1.88}
                    aria-label="Zoom in"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#18181B] hover:bg-[#F3F1EC] disabled:opacity-40 dark:text-[#F4F3EE] dark:hover:bg-[#2A2A26]"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                  <span className="font-code text-[10px] font-semibold tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
                    {Math.round(zoomTransform.k * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => handleZoomBy(0.82)}
                    disabled={zoomTransform.k <= 0.42}
                    aria-label="Zoom out"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#18181B] hover:bg-[#F3F1EC] disabled:opacity-40 dark:text-[#F4F3EE] dark:hover:bg-[#2A2A26]"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleFitTree}
                    aria-label="Fit tree to view"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#52524E] hover:bg-[#F3F1EC] dark:text-[#A1A09A] dark:hover:bg-[#2A2A26]"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleResetView}
                    aria-label="Reset pan and zoom"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#52524E] hover:bg-[#F3F1EC] dark:text-[#A1A09A] dark:hover:bg-[#2A2A26]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Compact Node Detail Rail */}
            {activeGraphTab === 'isnad' && selectedIsnadNode ? (
              <div className="flex flex-col justify-between gap-4 p-5">
                <div className="space-y-2.5">
                  <IsnadVerificationBadge
                    tier={selectedIsnadNode.tier}
                    reliabilityLabel={selectedIsnadNode.gradeLabel}
                    provenance="curated"
                    isPending={selectedIsnadNode.provenance === 'custom'}
                    verdictCount={selectedIsnadNode.narratorRecord?.verdicts.length ?? 0}
                    teacherCount={isnadNeighbors.upstream.length}
                    studentCount={isnadNeighbors.downstream.length}
                    checkedAt={citationObject.checkedAt ?? undefined}
                  />

                  <div className="space-y-1 pt-0.5">
                    {selectedIsnadNode.arabicName && (
                      <p
                        dir="rtl"
                        className="font-arabic text-lg leading-relaxed text-[#18181B] dark:text-[#F4F3EE]"
                      >
                        {selectedIsnadNode.arabicName}
                      </p>
                    )}
                    <h3 className="font-headline text-base font-semibold leading-snug text-[#18181B] dark:text-[#F4F3EE]">
                      {selectedIsnadNode.fullName}
                    </h3>
                    <p className="text-xs font-medium text-[#52524E] dark:text-[#C5C3BC]">
                      {selectedIsnadNode.tabaqahLabel}
                    </p>
                  </div>

                  {(selectedIsnadNode.lifespanAH ||
                    selectedIsnadNode.lifespanCE ||
                    selectedIsnadNode.region) && (
                    <dl className="grid grid-cols-1 gap-1.5 border-t border-[#E5E3DC] pt-2.5 text-[11px] dark:border-[#2F2F2C]">
                      {(selectedIsnadNode.lifespanAH || selectedIsnadNode.lifespanCE) && (
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Era</dt>
                          <dd className="font-code tabular-nums text-[#18181B] dark:text-[#F4F3EE]">
                            {[selectedIsnadNode.lifespanAH, selectedIsnadNode.lifespanCE]
                              .filter(Boolean)
                              .join(' · ')}
                          </dd>
                        </div>
                      )}
                      {selectedIsnadNode.region && (
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[#6B6A65] dark:text-[#A1A09A]">Region</dt>
                          <dd className="text-[#18181B] dark:text-[#F4F3EE]">
                            {selectedIsnadNode.region}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}

                  {selectedIsnadNode.provenance === 'custom' && (
                    <p className="rounded-lg border border-amber-500/35 bg-amber-500/8 p-2.5 text-[11px] leading-relaxed text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
                      This entry came from the reel’s custom attribution chain and is not yet
                      matched in the curated classical catalog. No classical dates or grades
                      have been inferred.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenIsnadBiography(selectedIsnadNode)}
                    className="mt-2 inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#3953BD]/40 bg-[#3953BD]/8 px-3 py-1.5 text-xs font-semibold text-[#3953BD] transition hover:bg-[#3953BD]/15 focus-visible:ring-2 focus-visible:ring-[#3953BD] focus-visible:outline-none dark:border-[#B9C3FF]/40 dark:bg-[#3953BD]/20 dark:text-[#B9C3FF]"
                  >
                    <BookOpenCheck className="h-3.5 w-3.5" />
                    <span>Open Full Biography &amp; Parallels</span>
                  </button>
                </div>

                <div className="space-y-3 border-t border-[#E5E3DC] pt-3.5 dark:border-[#2F2F2C]">
                  {isnadNeighbors.upstream.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                        Transmitted from (upstream)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {isnadNeighbors.upstream.map((up) => (
                          <button
                            key={up.id}
                            type="button"
                            onClick={() => setSelectedIsnadNodeId(up.id)}
                            className="cursor-pointer rounded-md border border-[#E5E3DC] bg-[#FAF9F5] px-2 py-1 text-[11px] font-medium text-[#18181B] transition hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                          >
                            {up.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {isnadNeighbors.downstream.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                        Transmitted to (downstream)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {isnadNeighbors.downstream.map((down) => (
                          <button
                            key={down.id}
                            type="button"
                            onClick={() => setSelectedIsnadNodeId(down.id)}
                            className="cursor-pointer rounded-md border border-[#E5E3DC] bg-[#FAF9F5] px-2 py-1 text-[11px] font-medium text-[#18181B] transition hover:border-[#0F766E] hover:text-[#0F766E] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                          >
                            {down.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B6A65] dark:text-[#A1A09A]">
                    <span>Chain grade</span>
                    <span className="truncate font-medium text-[#18181B] dark:text-[#F4F3EE]">
                      {isnadGraph.summaryGrade}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col justify-between gap-4 p-5">
                <div className="space-y-2.5">
                  <p
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      getRoleAccent(selectedNode.nodeType).text
                    }`}
                  >
                    <NodeGlyph nodeType={selectedNode.nodeType} />
                    <span>{getRoleLabel(selectedNode.nodeType)}</span>
                  </p>
                  <h3 className="font-headline text-base font-semibold leading-snug text-[#18181B] dark:text-[#F4F3EE]">
                    {selectedNode.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                    {selectedNode.subtitle}
                  </p>
                  {selectedNode.reference && (
                    <p className="pt-1 font-code text-[11px] font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                      {selectedNode.reference}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDossierQuery(
                        selectedNode.nodeType === 'narrator' ||
                          selectedNode.nodeType === 'source'
                          ? selectedNode.reference || selectedNode.title
                          : chain.citationRef || selectedNode.title,
                      );
                      setDossierOpen(true);
                    }}
                    className="mt-2 inline-flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#3953BD]/40 bg-[#3953BD]/8 px-3 py-1.5 text-xs font-semibold text-[#3953BD] transition hover:bg-[#3953BD]/15 dark:border-[#B9C3FF]/40 dark:bg-[#3953BD]/20 dark:text-[#B9C3FF]"
                  >
                    <BookOpenCheck className="h-3.5 w-3.5" />
                    <span>Inspect Bio &amp; Parallels</span>
                  </button>
                </div>

                <div className="border-t border-[#E5E3DC] pt-4 dark:border-[#2F2F2C]">
                  <p className="mb-2 text-[11px] font-medium text-[#6B6A65] dark:text-[#A1A09A]">
                    Full recorded chain
                  </p>
                  <ol className="space-y-1.5 text-xs text-[#52524E] dark:text-[#C5C3BC]">
                    {chain.attributionChain.map((entry, idx) => (
                      <li key={`${entry}-${idx}`} className="flex items-start gap-2">
                        <span className="font-code text-[10px] tabular-nums text-[#8D8B84]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="leading-snug">{entry}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="mt-8 border-t border-[#E5E3DC] bg-white dark:border-[#2F2F2C] dark:bg-[#1B1B19]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-[#6B6A65] sm:px-6 dark:text-[#A1A09A]">
          <p className="flex flex-wrap items-center gap-2">
            <span>Published with Silsilah</span>
            <span aria-hidden="true">·</span>
            <span>Immutable attribution snapshot</span>
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onExitToHome}
              className="cursor-pointer font-medium hover:text-[#18181B] hover:underline dark:hover:text-[#F4F3EE]"
            >
              Create your own reel
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${uiTheme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-1 text-xs font-medium text-[#18181B] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
            >
              {uiTheme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>

      <PublishShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        user={null}
        onRequestSignIn={() => {}}
        existingChainId={chain.chainId}
        existingTitle={chain.title}
      />

      <NarratorBiographyModal
        isOpen={dossierOpen}
        onClose={() => setDossierOpen(false)}
        mode="public"
        initialQuery={dossierQuery}
        chainContext={selectedNode.chainPath.length > 0 ? selectedNode.chainPath : chain.attributionChain}
        activeCitation={{
          sourceType: citationObject.sourceType,
          reference: chain.citationRef,
          arabicText: effectiveArabic,
          translationSnippet: verifiedInfo?.translationSnippet,
          gradingLabel: verifiedInfo?.gradingLabel,
          sourceUrl: verifiedInfo?.sourceUrl,
        }}
      />
    </div>
  );
}
