import * as d3 from 'd3';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Cloud,
  Copy,
  ExternalLink,
  FileDown,
  Film,
  GitBranch,
  GitFork,
  Globe2,
  Layers,
  Link2,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { GSAP_PRESET_TEMPLATES } from '../data/gsapTemplates';
import { exportIsnadPdfReport } from '../engine/isnadPdfExporter';
import {
  buildSilsilahTree,
  collectCollapsibleIds,
  computeAncestorPathIds,
  filterSilsilahTree,
  findNodeById,
  type LineageFilterId,
  type LineageNodeDatum,
  type LineageNodeType,
} from '../engine/silsilahGraph';
import {
  getSharedChain,
  listCloudReels,
  type CloudReelRecord,
  type SharedChainRecord,
} from '../lib/firestoreReels';
import { REDUCED_FADE_TRANSITION } from '../lib/motionPresets';
import { useReelStore, type CitationSourceType } from '../store/useReelStore';
import { NarratorBiographyModal } from './NarratorBiographyModal';

interface SilsilahLineageExplorerProps {
  firebaseUser: User | null;
  onForkToEditor: () => void;
  onOpenCloudReels: () => void;
  onOpenPublishShare?: () => void;
}

const NODE_WIDTH = 224;
const NODE_HEIGHT = 82;
const TREE_VERTICAL_GAP = 114;
const TREE_HORIZONTAL_GAP = 286;

const SUBTREE_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 28,
  mass: 0.9,
};

const SUBTREE_LINK_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 30,
  mass: 0.85,
};

const HANDLE_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 26,
};

function makePointLinkPath(x: number, y: number): string {
  return `M${x},${y}C${x},${y},${x},${y},${x},${y}`;
}

function applyVerifiedOverridesToTree(
  node: LineageNodeDatum,
  overrides: Record<
    string,
    {
      status: 'verified' | 'warning';
      gradingLabel?: string;
      arabicText?: string;
      translationSnippet?: string;
      sourceUrl?: string;
    }
  >,
): LineageNodeDatum {
  const override = overrides[node.id];
  const children = node.children?.map((child) =>
    applyVerifiedOverridesToTree(child, overrides),
  );
  if (!override) {
    return children ? { ...node, children } : node;
  }
  return {
    ...node,
    verificationStatus: override.status,
    gradingLabel: override.gradingLabel ?? node.gradingLabel,
    arabicText: override.arabicText ?? node.arabicText,
    translationSnippet: override.translationSnippet ?? node.translationSnippet,
    sourceUrl: override.sourceUrl ?? node.sourceUrl,
    ...(children ? { children } : {}),
  };
}

const FILTER_TABS: readonly { id: LineageFilterId; label: string }[] = [
  { id: 'all', label: 'All Nodes' },
  { id: 'sources', label: 'Sources' },
  { id: 'templates', label: 'Templates' },
  { id: 'remixes', label: 'Remixes' },
];

function getNodeRoleLabel(nodeType: LineageNodeType): string {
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
      return 'Active Reel';
    case 'shared':
      return 'Shared Chain';
    case 'remix':
    default:
      return 'Saved Remix';
  }
}

function getNodeAccentClasses(nodeType: LineageNodeType) {
  switch (nodeType) {
    case 'source':
    case 'narrator':
      return {
        borderActive: 'border-[#0F766E] dark:border-[#34D399]',
        iconText: 'text-[#0F766E] dark:text-[#34D399]',
        edgeHex: '#0F766E',
        edgeDarkHex: '#34D399',
        roleText: 'text-[#0F766E] dark:text-[#34D399]',
      };
    case 'template':
      return {
        borderActive: 'border-[#3953BD] dark:border-[#B9C3FF]',
        iconText: 'text-[#3953BD] dark:text-[#B9C3FF]',
        edgeHex: '#3953BD',
        edgeDarkHex: '#B9C3FF',
        roleText: 'text-[#3953BD] dark:text-[#B9C3FF]',
      };
    case 'reel':
      return {
        borderActive: 'border-[#8A6A00] dark:border-[#E5C457]',
        iconText: 'text-[#8A6A00] dark:text-[#E5C457]',
        edgeHex: '#8A6A00',
        edgeDarkHex: '#E5C457',
        roleText: 'text-[#8A6A00] dark:text-[#E5C457]',
      };
    case 'shared':
      return {
        borderActive: 'border-[#0F766E] dark:border-[#34D399]',
        iconText: 'text-[#0F766E] dark:text-[#34D399]',
        edgeHex: '#0F766E',
        edgeDarkHex: '#34D399',
        roleText: 'text-[#0F766E] dark:text-[#34D399]',
      };
    case 'root':
    case 'remix':
    default:
      return {
        borderActive: 'border-[#52524E] dark:border-[#A1A09A]',
        iconText: 'text-[#52524E] dark:text-[#A1A09A]',
        edgeHex: '#0F766E',
        edgeDarkHex: '#34D399',
        roleText: 'text-[#52524E] dark:text-[#A1A09A]',
      };
  }
}

function NodeIcon({ nodeType }: { nodeType: LineageNodeType }) {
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
    case 'shared':
      return <Link2 className="h-3.5 w-3.5 shrink-0" />;
    case 'remix':
    default:
      return <Film className="h-3.5 w-3.5 shrink-0" />;
  }
}

function clonePruningCollapsed(
  node: LineageNodeDatum,
  collapsedIds: Set<string>,
  hiddenCounts: Map<string, number>,
): LineageNodeDatum {
  const childList = node.children ?? [];
  if (childList.length > 0 && collapsedIds.has(node.id)) {
    hiddenCounts.set(node.id, childList.length);
    return { ...node, children: undefined };
  }
  return {
    ...node,
    children:
      childList.length > 0
        ? childList.map((c) => clonePruningCollapsed(c, collapsedIds, hiddenCounts))
        : undefined,
  };
}

export function SilsilahLineageExplorer({
  firebaseUser,
  onForkToEditor,
  onOpenCloudReels,
  onOpenPublishShare,
}: SilsilahLineageExplorerProps) {
  const {
    projectName,
    headline,
    subtitle,
    arabicText,
    codeSnippet,
    ctaLabel,
    durationSec,
    themeId,
    selectedTemplateId,
    lineage,
    citation,
    projectHistory,
    patchConfig,
    patchCitation,
    setLineage,
    addToast,
  } = useReelStore();

  const prefersReducedMotion = Boolean(useReducedMotion());

  const [filter, setFilter] = useState<LineageFilterId>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [selectedNodeId, setSelectedNodeId] = useState<string>('active-current-reel');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const [cloudReels, setCloudReels] = useState<CloudReelRecord[]>([]);
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(false);
  const [sharedChains, setSharedChains] = useState<SharedChainRecord[]>([]);
  const [chainIdInput, setChainIdInput] = useState<string>('');
  const [isLookingUpChain, setIsLookingUpChain] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [isVerifyingNode, setIsVerifyingNode] = useState<boolean>(false);
  const [dossierOpen, setDossierOpen] = useState<boolean>(false);
  const [dossierInitialQuery, setDossierInitialQuery] = useState<string>('');
  const [localVerifiedOverrides, setLocalVerifiedOverrides] = useState<
    Record<
      string,
      {
        status: 'verified' | 'warning';
        gradingLabel?: string;
        arabicText?: string;
        translationSnippet?: string;
        sourceUrl?: string;
      }
    >
  >({});
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const prevNodePosRef = useRef<Map<string, { left: number; top: number }>>(new Map());
  const lastAnchorPosRef = useRef<{ left: number; top: number } | null>(null);
  const hasMountedTreeRef = useRef<boolean>(false);
  const [zoomTransform, setZoomTransform] = useState<{ x: number; y: number; k: number }>({
    x: 68,
    y: 260,
    k: 0.92,
  });

  // Sync creator's own cloud reels when signed in
  const loadCreatorCloudReels = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    setIsLoadingCloud(true);
    try {
      const rows = await listCloudReels(firebaseUser.uid);
      setCloudReels(rows);
    } catch {
      addToast({
        kind: 'warning',
        title: 'Cloud Reels Sync Skipped',
        message: 'Showing local lineage and template ancestry.',
      });
    } finally {
      setIsLoadingCloud(false);
    }
  }, [addToast, firebaseUser?.uid]);

  useEffect(() => {
    if (!firebaseUser?.uid) {
      setCloudReels([]);
      return;
    }
    void loadCreatorCloudReels();
  }, [firebaseUser?.uid, loadCreatorCloudReels]);

  const fullTree = useMemo(
    () =>
      buildSilsilahTree({
        activeReelTitle: projectName,
        headline,
        subtitle,
        arabicText,
        codeSnippet,
        ctaLabel,
        durationSec,
        themeId,
        selectedTemplateId,
        lineage,
        citation,
        projectHistory,
        cloudReels,
        sharedChains,
      }),
    [
      arabicText,
      citation,
      cloudReels,
      codeSnippet,
      ctaLabel,
      durationSec,
      headline,
      lineage,
      projectHistory,
      projectName,
      selectedTemplateId,
      sharedChains,
      subtitle,
      themeId,
    ],
  );

  const filteredTree = useMemo(
    () => filterSilsilahTree(fullTree, filter, searchQuery),
    [filter, fullTree, searchQuery],
  );

  const { layoutNodes, layoutLinks, hiddenChildCounts, totalVisibleNodes, hasResults } =
    useMemo(() => {
      const hiddenCounts = new Map<string, number>();
      if (!filteredTree) {
        return {
          layoutNodes: [] as d3.HierarchyPointNode<LineageNodeDatum>[],
          layoutLinks: [] as d3.HierarchyPointLink<LineageNodeDatum>[],
          hiddenChildCounts: hiddenCounts,
          totalVisibleNodes: 0,
          hasResults: false,
        };
      }

      const pruned = clonePruningCollapsed(filteredTree, collapsedIds, hiddenCounts);
      const hierarchy = d3.hierarchy<LineageNodeDatum>(pruned);
      const treeGenerator = d3
        .tree<LineageNodeDatum>()
        .nodeSize([TREE_VERTICAL_GAP, TREE_HORIZONTAL_GAP])
        .separation((a, b) => (a.parent === b.parent ? 1.0 : 1.18));

      const rootPoint = treeGenerator(hierarchy);
      const nodes = rootPoint.descendants();
      const links = rootPoint.links();
      const resultsExist =
        filter === 'all' && !searchQuery.trim()
          ? nodes.length > 0
          : nodes.length > 1;

      return {
        layoutNodes: nodes,
        layoutLinks: links,
        hiddenChildCounts: hiddenCounts,
        totalVisibleNodes: nodes.length,
        hasResults: resultsExist,
      };
    }, [collapsedIds, filter, filteredTree, searchQuery]);

  // Snapshot committed node coordinates so subsequent subtree expansions bloom from their parent
  useEffect(() => {
    const nextMap = new Map<string, { left: number; top: number }>();
    for (const pt of layoutNodes) {
      nextMap.set(pt.data.id, {
        left: pt.y - NODE_WIDTH / 2,
        top: pt.x - NODE_HEIGHT / 2,
      });
    }
    prevNodePosRef.current = nextMap;
    if (layoutNodes.length > 0) {
      hasMountedTreeRef.current = true;
    }
  }, [layoutNodes]);

  // Precompute horizontal cubic Bezier path generator via d3.linkHorizontal
  const linkPathGenerator = useMemo(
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

  // Determine hovered/selected ancestor path for edge highlighting
  const activeHighlightPath = useMemo(() => {
    const focusId = hoveredNodeId || selectedNodeId;
    return computeAncestorPathIds(fullTree, focusId);
  }, [fullTree, hoveredNodeId, selectedNodeId]);

  const rawSelectedNode = useMemo(
    () =>
      findNodeById(fullTree, selectedNodeId) ??
      findNodeById(fullTree, 'active-current-reel') ??
      fullTree,
    [fullTree, selectedNodeId],
  );

  const selectedNode = useMemo<LineageNodeDatum>(() => {
    const override = localVerifiedOverrides[rawSelectedNode.id];
    if (!override) return rawSelectedNode;
    return {
      ...rawSelectedNode,
      verificationStatus: override.status,
      gradingLabel: override.gradingLabel ?? rawSelectedNode.gradingLabel,
      arabicText: override.arabicText ?? rawSelectedNode.arabicText,
      translationSnippet:
        override.translationSnippet ?? rawSelectedNode.translationSnippet,
      sourceUrl: override.sourceUrl ?? rawSelectedNode.sourceUrl,
    };
  }, [localVerifiedOverrides, rawSelectedNode]);

  // Setup D3 Zoom + Pan behavior on SVG canvas
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return undefined;

    const zoomBehavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.38, 2.1])
      .filter((event: Event) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest('[data-node-interactive="true"]')) {
          return event.type === 'wheel';
        }
        return true;
      })
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        const t = event.transform;
        setZoomTransform({ x: t.x, y: t.y, k: t.k });
      });

    zoomBehaviorRef.current = zoomBehavior;
    const selection = d3.select(svgEl);
    selection.call(zoomBehavior);

    return () => {
      selection.on('.zoom', null);
    };
  }, []);

  const handleFitToView = useCallback(() => {
    const svgEl = svgRef.current;
    const wrapEl = canvasWrapRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !wrapEl || !zoom || layoutNodes.length === 0) return;

    const rect = wrapEl.getBoundingClientRect();
    const viewW = Math.max(320, rect.width);
    const viewH = Math.max(320, rect.height);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const n of layoutNodes) {
      minX = Math.min(minX, n.y - NODE_WIDTH / 2);
      maxX = Math.max(maxX, n.y + NODE_WIDTH / 2);
      minY = Math.min(minY, n.x - NODE_HEIGHT / 2);
      maxY = Math.max(maxY, n.x + NODE_HEIGHT / 2);
    }

    const padX = 72;
    const padY = 64;
    const treeW = Math.max(180, maxX - minX + padX * 2);
    const treeH = Math.max(140, maxY - minY + padY * 2);
    const scale = Math.max(0.45, Math.min(1.08, Math.min(viewW / treeW, viewH / treeH)));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const tx = viewW / 2 - centerX * scale;
    const ty = viewH / 2 - centerY * scale;

    const transform = d3.zoomIdentity.translate(tx, ty).scale(scale);
    d3.select(svgEl)
      .transition()
      .duration(prefersReducedMotion ? 0 : 260)
      .call(zoom.transform, transform);
  }, [layoutNodes, prefersReducedMotion]);

  // Fit tree smoothly on initial mount and whenever layout switches significantly
  const didInitialFitRef = useRef(false);
  useEffect(() => {
    if (didInitialFitRef.current || layoutNodes.length === 0) return;
    didInitialFitRef.current = true;
    const timer = window.setTimeout(() => handleFitToView(), 40);
    return () => window.clearTimeout(timer);
  }, [handleFitToView, layoutNodes.length]);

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
    const wrapEl = canvasWrapRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;
    const rect = wrapEl?.getBoundingClientRect();
    const viewW = rect ? Math.max(320, rect.width) : 900;
    const viewH = rect ? Math.max(320, rect.height) : 600;
    const tx = Math.max(120, Math.min(200, viewW * 0.18));
    const ty = viewH / 2;
    const t = d3.zoomIdentity.translate(tx, ty).scale(0.88);
    d3.select(svgEl)
      .transition()
      .duration(prefersReducedMotion ? 0 : 220)
      .call(zoom.transform, t);
  };

  const handleToggleCollapse = (nodeId: string) => {
    const anchorPos = prevNodePosRef.current.get(nodeId);
    if (anchorPos) {
      lastAnchorPosRef.current = anchorPos;
    }
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const handleExpandAll = () => {
    const rootPos = prevNodePosRef.current.get(fullTree.id);
    if (rootPos) {
      lastAnchorPosRef.current = rootPos;
    }
    setCollapsedIds(new Set());
  };

  const handleCollapseBranches = () => {
    const rootPos = prevNodePosRef.current.get(fullTree.id);
    if (rootPos) {
      lastAnchorPosRef.current = rootPos;
    }
    const ids = collectCollapsibleIds(fullTree);
    setCollapsedIds(new Set(ids));
  };

  const handleLookupSharedChain = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = chainIdInput.trim();
    if (!cleaned) {
      setLookupError('Enter a shared chain ID to inspect.');
      return;
    }
    setLookupError(null);
    setIsLookingUpChain(true);
    try {
      const found = await getSharedChain(cleaned);
      if (!found) {
        setLookupError(`No shared chain found for "${cleaned}".`);
        return;
      }
      setSharedChains((prev) => {
        if (prev.some((c) => c.chainId === found.chainId)) return prev;
        return [found, ...prev].slice(0, 8);
      });
      setSelectedNodeId(`shared-${found.chainId}`);
      setChainIdInput('');
      setFilter('all');
      addToast({
        kind: 'success',
        title: 'Shared Chain Attached',
        message: `Loaded "${found.title}" into the Silsilah tree.`,
      });
    } catch {
      setLookupError('Could not retrieve chain ID right now.');
    } finally {
      setIsLookingUpChain(false);
    }
  };

  const handleVerifyNodeSource = async (node: LineageNodeDatum) => {
    const sourceType: CitationSourceType =
      node.sourceType && node.sourceType !== 'none'
        ? node.sourceType
        : node.reference && /^\d+:\d+/.test(node.reference)
          ? 'quran'
          : citation.sourceType !== 'none'
            ? citation.sourceType
            : 'quran';

    const refQuery = (node.reference || citation.reference || '').trim();
    if (!refQuery && !(node.arabicText || arabicText).trim()) {
      addToast({
        kind: 'warning',
        title: 'No Reference Found',
        message: 'Add a Quran Surah:Ayah or Hadith citation before verifying.',
      });
      return;
    }

    setIsVerifyingNode(true);
    try {
      const resp = await fetch('/api/islamic/verify-citation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceType,
          reference: refQuery,
          arabicText: node.arabicText || arabicText,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: 'verified' | 'warning';
        arabicVerifiedText?: string;
        translationSnippet?: string;
        gradingLabel?: string;
        sourceUrl?: string;
        checkedAt?: string;
        error?: string;
      };

      if (!resp.ok || !data.ok) {
        setLocalVerifiedOverrides((prev) => ({
          ...prev,
          [node.id]: {
            status: 'warning',
            gradingLabel: data.error || 'Could not confirm source automatically.',
          },
        }));
        addToast({
          kind: 'warning',
          title: 'Citation Needs Review',
          message: data.error || 'Double-check the reference format.',
        });
        return;
      }

      const nextStatus = data.status === 'verified' ? 'verified' : 'warning';
      setLocalVerifiedOverrides((prev) => ({
        ...prev,
        [node.id]: {
          status: nextStatus,
          gradingLabel: data.gradingLabel,
          arabicText: data.arabicVerifiedText,
          translationSnippet: data.translationSnippet,
          sourceUrl: data.sourceUrl,
        },
      }));

      // Sync back to active store citation when inspecting current reel or primary source
      if (
        node.isCurrentReel ||
        node.id === 'src-anchor-primary' ||
        node.reference === citation.reference
      ) {
        patchCitation({
          sourceType,
          reference: refQuery,
          status: nextStatus,
          arabicVerifiedText: data.arabicVerifiedText || citation.arabicVerifiedText,
          translationSnippet: data.translationSnippet || citation.translationSnippet,
          gradingLabel: data.gradingLabel || citation.gradingLabel,
          sourceUrl: data.sourceUrl || citation.sourceUrl,
          checkedAt: data.checkedAt || new Date().toISOString(),
        });
      }

      addToast({
        kind: nextStatus === 'verified' ? 'success' : 'warning',
        title: nextStatus === 'verified' ? 'Source Verified' : 'Review Recommended',
        message: data.gradingLabel || `Checked ${refQuery}`,
      });
    } catch {
      addToast({
        kind: 'error',
        title: 'Verification Unavailable',
        message: 'Could not reach /api/islamic/verify-citation.',
      });
    } finally {
      setIsVerifyingNode(false);
    }
  };

  const handleForkAncestor = (node: LineageNodeDatum) => {
    const matchedTemplate =
      GSAP_PRESET_TEMPLATES.find((t) => t.id === node.templateId) ??
      GSAP_PRESET_TEMPLATES.find((t) => t.engineId === node.engineId) ??
      GSAP_PRESET_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
      GSAP_PRESET_TEMPLATES[0];

    const nextHeadline = node.headline || node.title || matchedTemplate.data.headline;
    const nextArabic =
      node.arabicText || matchedTemplate.data.arabicText || arabicText;
    const nextDuration = Math.min(
      60,
      Math.max(5, Math.round(node.durationSec || matchedTemplate.durationSec)),
    );

    patchConfig({
      selectedTemplateId: matchedTemplate.id,
      headline: nextHeadline,
      subtitle: node.subtitle.startsWith('Active reel')
        ? subtitle
        : matchedTemplate.data.subtitle,
      arabicText: nextArabic,
      codeSnippet: node.codeSnippet ?? matchedTemplate.data.codeSnippet ?? '',
      ctaLabel: node.ctaLabel || matchedTemplate.data.ctaLabel,
      durationSec: nextDuration,
      ...(node.themeId ? { themeId: node.themeId } : {}),
    });

    if (node.reference) {
      patchCitation({
        sourceType: node.sourceType || citation.sourceType || 'quran',
        reference: node.reference,
        status: node.verificationStatus,
        arabicVerifiedText: node.arabicText || citation.arabicVerifiedText,
        translationSnippet: node.translationSnippet || citation.translationSnippet,
        gradingLabel: node.gradingLabel || citation.gradingLabel,
        sourceUrl: node.sourceUrl || citation.sourceUrl,
      });
    }

    const baseChain =
      node.chainPath.length > 0
        ? node.chainPath
        : ['Silsilah Root Library', node.title];
    const extendedChain = [...baseChain, `Fork of ${node.title}`].slice(-10);

    setLineage({
      originTemplateId: matchedTemplate.id,
      originTitle: node.title,
      chainSlug: `silsilah-${matchedTemplate.engineId}`,
      attributionChain: extendedChain,
      remixDepth: Math.min(10, extendedChain.length),
    });

    addToast({
      kind: 'success',
      title: 'Ancestor Forked to Studio',
      message: `Extended Isnad chain from "${node.title}" (Depth #${Math.min(10, extendedChain.length)}).`,
    });
    onForkToEditor();
  };

  const handleCopyNodeLink = async (node: LineageNodeDatum) => {
    const url = new URL(window.location.href);
    url.search = '';
    if (node.chainId) {
      url.searchParams.set('chainId', node.chainId);
    } else {
      url.searchParams.set('silsilah', node.templateId || selectedTemplateId);
      if (node.reference) url.searchParams.set('cit', node.reference);
      if (node.sourceType && node.sourceType !== 'none') {
        url.searchParams.set('src', node.sourceType);
      }
      url.searchParams.set('origin', node.title.slice(0, 60));
      url.searchParams.set('dur', String(node.durationSec || durationSec));
    }

    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLinkId(node.id);
      window.setTimeout(() => setCopiedLinkId(null), 1800);
      addToast({
        kind: 'success',
        title: 'Silsilah Link Copied',
        message: 'Share this URL to preserve the attribution chain.',
      });
    } catch {
      addToast({
        kind: 'warning',
        title: 'Copy Failed',
        message: 'Clipboard permission was denied in this browser.',
      });
    }
  };

  const handleExportPdfReport = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const result = await exportIsnadPdfReport({
        reportTitle: headline || lineage.originTitle || 'Silsilah Isnad Report',
        headline: headline || lineage.originTitle || 'Silsilah Reel',
        lineage,
        citation,
        treeRoot: fullTree,
        activeNode: selectedNode,
      });
      addToast({
        kind: 'success',
        title: 'PDF Isnad Report Exported',
        message: `${result.pageCount} page${result.pageCount === 1 ? '' : 's'} · ${result.nodeCount} nodes saved as ${result.filename}`,
      });
    } catch (err) {
      addToast({
        kind: 'error',
        title: 'PDF Export Failed',
        message:
          err instanceof Error
            ? err.message
            : 'Could not generate the formatted Isnad PDF report.',
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const allCollapsibleIds = useMemo(() => collectCollapsibleIds(fullTree), [fullTree]);
  const allCollapsed =
    allCollapsibleIds.length > 0 &&
    allCollapsibleIds.every((id) => collapsedIds.has(id));

  return (
    <div className="flex h-full min-h-[calc(100vh-3.5rem)] flex-col bg-[#FAF9F5] text-[#18181B] dark:bg-[#141413] dark:text-[#F4F3EE]">
      {/* Header & Single-Row Control Bar */}
      <header className="shrink-0 border-b border-[#E5E3DC] bg-white px-4 py-3 sm:px-6 dark:border-[#2F2F2C] dark:bg-[#1B1B19]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-headline text-lg font-semibold tracking-tight text-[#18181B] dark:text-[#F4F3EE]">
              Silsilah Lineage &amp; Source Explorer
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#6B6A65] dark:text-[#A1A09A]">
              <span>Interactive D3.js Isnad tree</span>
              <span aria-hidden="true">·</span>
              <span className="font-code tabular-nums">
                {totalVisibleNodes} visible nodes
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-code tabular-nums">
                Depth #{lineage.remixDepth}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Shared Chain ID Lookup */}
            <form onSubmit={(e) => void handleLookupSharedChain(e)} className="flex items-center gap-1.5">
              <input
                type="text"
                value={chainIdInput}
                onChange={(e) => {
                  setChainIdInput(e.target.value);
                  if (lookupError) setLookupError(null);
                }}
                placeholder="Shared chain ID..."
                aria-label="Lookup shared Silsilah chain ID"
                className="min-h-[34px] w-36 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 text-xs text-[#18181B] placeholder:text-[#8D8B84] focus:border-[#0F766E] focus:outline-none sm:w-44 dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
              />
              <button
                type="submit"
                disabled={isLookingUpChain}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-1.5 text-xs font-semibold text-[#18181B] transition hover:border-[#0F766E] hover:text-[#0F766E] whitespace-nowrap shrink-0 disabled:opacity-50 dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
              >
                {isLookingUpChain ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
                <span>Load Chain</span>
              </button>
            </form>

            {firebaseUser ? (
              <button
                type="button"
                disabled={isLoadingCloud}
                onClick={() => void loadCreatorCloudReels()}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-1.5 text-xs font-semibold text-[#18181B] transition hover:border-[#0F766E] whitespace-nowrap shrink-0 disabled:opacity-50 dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399] ${
                    isLoadingCloud ? 'animate-spin' : ''
                  }`}
                />
                <span>Sync Cloud ({cloudReels.length})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCloudReels}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#0F766E]/35 bg-[#0F766E]/10 px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 whitespace-nowrap shrink-0 dark:border-[#34D399]/35 dark:text-[#34D399]"
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>Sign In to Sync</span>
              </button>
            )}

            {onOpenPublishShare && (
              <button
                type="button"
                onClick={onOpenPublishShare}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#0F766E]/40 bg-[#0F766E]/10 px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none whitespace-nowrap shrink-0 dark:border-[#34D399]/40 dark:bg-[#10B981]/15 dark:text-[#34D399]"
              >
                <Globe2 className="h-3.5 w-3.5" />
                <span>Publish &amp; Share</span>
              </button>
            )}

            <button
              type="button"
              disabled={isExportingPdf}
              onClick={() => void handleExportPdfReport()}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0D655E] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none whitespace-nowrap shrink-0 disabled:cursor-wait disabled:opacity-60 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
            >
              {isExportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              <span>{isExportingPdf ? 'Generating PDF...' : 'Export PDF Report'}</span>
            </button>
          </div>
        </div>

        {lookupError && (
          <p className="mt-2 text-xs text-rose-700 dark:text-rose-300">
            {lookupError}
          </p>
        )}

        {/* Secondary Toolbar: Search · Filters · Expand/Collapse · Zoom Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E3DC]/80 pt-3 dark:border-[#2F2F2C]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8D8B84]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter sources, templates..."
                aria-label="Filter lineage tree nodes"
                className="min-h-[32px] w-48 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] pr-7 pl-8 text-xs text-[#18181B] placeholder:text-[#8D8B84] focus:border-[#0F766E] focus:outline-none sm:w-56 dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear filter search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[#8D8B84] hover:text-[#18181B] dark:hover:text-[#F4F3EE]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filter node categories"
              className="flex items-center gap-0.5 rounded-lg border border-[#E5E3DC] bg-[#F3F1EC] p-0.5 dark:border-[#2F2F2C] dark:bg-[#141413]"
            >
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[28px] cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white font-semibold text-[#18181B] shadow-2xs dark:bg-[#262623] dark:text-[#F4F3EE]'
                        : 'text-[#52524E] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={allCollapsed ? handleExpandAll : handleCollapseBranches}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-2.5 py-1 text-xs font-medium text-[#52524E] transition hover:text-[#18181B] whitespace-nowrap shrink-0 dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#A1A09A] dark:hover:text-[#F4F3EE]"
            >
              {allCollapsed ? (
                <>
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                  <span>Expand All</span>
                </>
              ) : (
                <>
                  <ChevronsDownUp className="h-3.5 w-3.5" />
                  <span>Collapse Branches</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-0.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] p-0.5 dark:border-[#2F2F2C] dark:bg-[#141413]">
              <button
                type="button"
                onClick={() => handleZoomBy(0.82)}
                aria-label="Zoom out"
                title="Zoom out"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#52524E] hover:bg-white hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#262623] dark:hover:text-[#F4F3EE]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[44px] text-center font-code text-[11px] font-medium tabular-nums text-[#52524E] dark:text-[#A1A09A]">
                {Math.round(zoomTransform.k * 100)}%
              </span>
              <button
                type="button"
                onClick={() => handleZoomBy(1.22)}
                aria-label="Zoom in"
                title="Zoom in"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#52524E] hover:bg-white hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#262623] dark:hover:text-[#F4F3EE]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFitToView}
                aria-label="Fit tree to view"
                title="Fit to view"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#52524E] hover:bg-white hover:text-[#18181B] whitespace-nowrap shrink-0 dark:text-[#A1A09A] dark:hover:bg-[#262623] dark:hover:text-[#F4F3EE]"
              >
                <Maximize2 className="h-3 w-3" />
                <span>Fit</span>
              </button>
              <button
                type="button"
                onClick={handleResetView}
                aria-label="Reset pan and zoom"
                title="Reset view"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#52524E] hover:bg-white hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#262623] dark:hover:text-[#F4F3EE]"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Split Workspace: Interactive D3 Tree Canvas + Inspector Rail */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_360px]">
        {/* D3 Interactive Zoom/Pan Tree Stage */}
        <div
          ref={canvasWrapRef}
          className="relative min-h-[460px] flex-1 overflow-hidden border-b border-[#E5E3DC] bg-[radial-gradient(#D5D1C8_1px,transparent_1px)] [background-size:24px_24px] lg:min-h-0 lg:border-r lg:border-b-0 dark:border-[#2F2F2C] dark:bg-[radial-gradient(#2A2A27_1px,transparent_1px)]"
        >
          {/* Quiet Unboxed Legend */}
          <div className="pointer-events-none absolute top-3 left-4 z-10 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#6B6A65] dark:text-[#A1A09A]">
            <span className="font-medium text-[#0F766E] dark:text-[#34D399]">
              Sources &amp; Isnad
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#3953BD] dark:text-[#B9C3FF]">
              Templates
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#8A6A00] dark:text-[#E5C457]">
              Active Reel
            </span>
            <span aria-hidden="true">·</span>
            <span>Drag to pan · Scroll to zoom</span>
          </div>

          {!hasResults ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center p-8 text-center">
              <p className="text-sm font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                No lineage nodes match your filter
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#6B6A65] dark:text-[#A1A09A]">
                Clear your search query or switch back to All Nodes to inspect the full chain of narration and template ancestry.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
                className="mt-4 cursor-pointer rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E]"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <svg
              ref={svgRef}
              role="img"
              aria-label="Interactive Silsilah lineage and template ancestor tree"
              className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
            >
              <g
                transform={`translate(${zoomTransform.x}, ${zoomTransform.y}) scale(${zoomTransform.k})`}
              >
                {/* D3 Cubic Bezier Links with Spring Expand/Collapse */}
                <g aria-hidden="true">
                  <AnimatePresence initial={false}>
                    {layoutLinks.map((link) => {
                      const sourceId = link.source.data.id;
                      const targetId = link.target.data.id;
                      const isHighlighted =
                        activeHighlightPath.has(sourceId) &&
                        activeHighlightPath.has(targetId);
                      const isTemplateEdge = link.target.data.nodeType === 'template';
                      const isActiveReelEdge = link.target.data.nodeType === 'reel';
                      const pathD = linkPathGenerator(link) ?? '';
                      const prevSource = prevNodePosRef.current.get(sourceId);
                      const originPortX = prevSource
                        ? prevSource.left + NODE_WIDTH / 2
                        : link.source.y;
                      const originPortY = prevSource
                        ? prevSource.top + NODE_HEIGHT / 2
                        : link.source.x;
                      const collapsedOriginD = makePointLinkPath(originPortX, originPortY);

                      const strokeClass = isHighlighted
                        ? isTemplateEdge
                          ? 'stroke-[#3953BD] dark:stroke-[#B9C3FF]'
                          : isActiveReelEdge
                            ? 'stroke-[#8A6A00] dark:stroke-[#E5C457]'
                            : 'stroke-[#0F766E] dark:stroke-[#34D399]'
                        : 'stroke-[#C9C5BC] dark:stroke-[#3A3A35]';

                      return (
                        <motion.path
                          key={`${sourceId}->${targetId}`}
                          fill="none"
                          strokeLinecap="round"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0, d: pathD, pathLength: 1 }
                              : { opacity: 0, d: collapsedOriginD, pathLength: 0 }
                          }
                          animate={{
                            d: pathD,
                            opacity: isHighlighted ? 1 : 0.72,
                            pathLength: 1,
                            strokeWidth: isHighlighted ? 2.4 : 1.5,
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
                              : SUBTREE_LINK_SPRING
                          }
                          className={`transition-colors duration-200 ${strokeClass}`}
                        />
                      );
                    })}
                  </AnimatePresence>
                </g>

                {/* Framer Motion Spring-Physics Interactive Tree Nodes */}
                <g>
                  <AnimatePresence initial={true}>
                    {layoutNodes.map((pt) => {
                      const d = pt.data;
                      const override = localVerifiedOverrides[d.id];
                      const effectiveStatus = override?.status ?? d.verificationStatus;
                      const isSelected = selectedNode.id === d.id;
                      const isHovered = hoveredNodeId === d.id;
                      const onActivePath = activeHighlightPath.has(d.id);
                      const accent = getNodeAccentClasses(d.nodeType);

                      const hasRawChildren =
                        (d.children && d.children.length > 0) ||
                        hiddenChildCounts.has(d.id);
                      const isCollapsed = hiddenChildCounts.has(d.id);
                      const hiddenCount = hiddenChildCounts.get(d.id) ?? 0;
                      const visibleChildCount = d.children?.length ?? 0;

                      const nodeLeft = pt.y - NODE_WIDTH / 2;
                      const nodeTop = pt.x - NODE_HEIGHT / 2;
                      const parentPrevPos = pt.parent
                        ? prevNodePosRef.current.get(pt.parent.data.id)
                        : undefined;
                      const originLeft = pt.parent
                        ? (parentPrevPos?.left ?? pt.parent.y - NODE_WIDTH / 2)
                        : (lastAnchorPosRef.current?.left ?? nodeLeft - 22);
                      const originTop = pt.parent
                        ? (parentPrevPos?.top ?? pt.parent.x - NODE_HEIGHT / 2)
                        : (lastAnchorPosRef.current?.top ?? nodeTop);
                      const exitLeft = pt.parent
                        ? pt.parent.y - NODE_WIDTH / 2
                        : originLeft;
                      const exitTop = pt.parent
                        ? pt.parent.x - NODE_HEIGHT / 2
                        : originTop;
                      const entranceDelay = hasMountedTreeRef.current
                        ? 0
                        : Math.min(0.22, pt.depth * 0.04);

                      return (
                        <motion.g
                          key={d.id}
                          data-node-interactive="true"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0, x: nodeLeft, y: nodeTop }
                              : {
                                  opacity: 0,
                                  x: originLeft,
                                  y: originTop,
                                  scale: 0.65,
                                }
                          }
                          animate={{
                            opacity: 1,
                            x: nodeLeft,
                            y: nodeTop,
                            scale: isHovered ? 1.035 : 1,
                          }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : {
                                  opacity: 0,
                                  x: exitLeft,
                                  y: exitTop,
                                  scale: 0.7,
                                }
                          }
                          transition={
                            prefersReducedMotion
                              ? REDUCED_FADE_TRANSITION
                              : {
                                  ...SUBTREE_SPRING,
                                  delay: entranceDelay,
                                  opacity: { duration: 0.22, delay: entranceDelay },
                                }
                          }
                          style={{ transformOrigin: `${NODE_WIDTH / 2}px ${NODE_HEIGHT / 2}px` }}
                          onMouseEnter={() => setHoveredNodeId(d.id)}
                          onMouseLeave={() =>
                            setHoveredNodeId((curr) => (curr === d.id ? null : curr))
                          }
                        >
                          <foreignObject
                            width={NODE_WIDTH}
                            height={NODE_HEIGHT}
                            className="overflow-visible"
                          >
                            <div className="relative h-full w-full">
                              <button
                                type="button"
                                onClick={() => setSelectedNodeId(d.id)}
                                aria-pressed={isSelected}
                                className={`flex h-full w-full cursor-pointer flex-col justify-between rounded-xl border px-3 py-2.5 text-left transition-shadow duration-150 focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none ${
                                  isSelected
                                    ? `${accent.borderActive} bg-white shadow-md dark:bg-[#232320]`
                                    : onActivePath
                                      ? 'border-[#C9C5BC] bg-white shadow-sm dark:border-[#494943] dark:bg-[#1F1F1C]'
                                      : 'border-[#E5E3DC] bg-white/95 hover:shadow-sm dark:border-[#2F2F2C] dark:bg-[#1B1B19]/95'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-semibold ${accent.roleText}`}
                                  >
                                    <NodeIcon nodeType={d.nodeType} />
                                    <span className="truncate">
                                      {getNodeRoleLabel(d.nodeType)}
                                    </span>
                                  </span>

                                  <span className="inline-flex shrink-0 items-center gap-1 font-code text-[10px] tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
                                    {effectiveStatus === 'verified' ? (
                                      <ShieldCheck className="h-3 w-3 text-[#0F766E] dark:text-[#34D399]" />
                                    ) : effectiveStatus === 'warning' ? (
                                      <AlertTriangle className="h-3 w-3 text-amber-600 dark:text-amber-300" />
                                    ) : null}
                                    <span>D{pt.depth}</span>
                                  </span>
                                </div>

                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                                    {d.title}
                                  </p>
                                  <p className="mt-0.5 truncate text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                                    {d.subtitle}
                                  </p>
                                </div>
                              </button>

                              {/* Branch Collapse / Expand Handle */}
                              {hasRawChildren && (
                                <motion.button
                                  type="button"
                                  whileHover={prefersReducedMotion ? undefined : { scale: 1.12 }}
                                  whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                                  transition={prefersReducedMotion ? REDUCED_FADE_TRANSITION : HANDLE_SPRING}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleCollapse(d.id);
                                  }}
                                  aria-label={
                                    isCollapsed
                                      ? `Expand ${d.title} branch (${hiddenCount} items)`
                                      : `Collapse ${d.title} branch`
                                  }
                                  title={
                                    isCollapsed
                                      ? `Expand ${hiddenCount} nested nodes`
                                      : `Collapse ${visibleChildCount} nested nodes`
                                  }
                                  className="absolute top-1/2 -right-3 flex h-6 min-w-[24px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#D5D1C8] bg-[#FAF9F5] px-1 font-code text-[10px] font-semibold tabular-nums text-[#52524E] shadow-2xs transition-colors hover:border-[#0F766E] hover:text-[#0F766E] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none dark:border-[#3E3E38] dark:bg-[#232320] dark:text-[#D1CFC7] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                                >
                                  {isCollapsed ? `+${hiddenCount}` : '−'}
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
          )}

          {/* Floating Canvas Zoom & Reset-Pan Controls (Touch & Desktop Accessible) */}
          {hasResults && (
            <motion.div
              role="toolbar"
              aria-label="Canvas zoom and pan controls"
              data-node-interactive="true"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? REDUCED_FADE_TRANSITION
                  : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
              }
              className="absolute right-3 bottom-3 z-20 flex flex-col items-center gap-1 rounded-xl border border-[#E5E3DC] bg-white/92 p-1.5 shadow-md backdrop-blur-md sm:right-4 sm:bottom-4 dark:border-[#2F2F2C] dark:bg-[#1B1B19]/92"
            >
              <button
                type="button"
                onClick={() => handleZoomBy(1.22)}
                disabled={zoomTransform.k >= 2.09}
                aria-label="Zoom in on lineage tree"
                title="Zoom in"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-[#18181B] transition hover:bg-[#F3F1EC] hover:text-[#0F766E] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-10 dark:text-[#F4F3EE] dark:hover:bg-[#2A2A26] dark:hover:text-[#34D399] dark:focus-visible:ring-[#34D399]"
              >
                <ZoomIn className="h-4.5 w-4.5" />
              </button>

              <span
                aria-live="polite"
                aria-label={`Current zoom ${Math.round(zoomTransform.k * 100)} percent`}
                className="select-none font-code text-[10px] font-semibold tabular-nums text-[#6B6A65] dark:text-[#A1A09A]"
              >
                {Math.round(zoomTransform.k * 100)}%
              </span>

              <button
                type="button"
                onClick={() => handleZoomBy(0.82)}
                disabled={zoomTransform.k <= 0.39}
                aria-label="Zoom out on lineage tree"
                title="Zoom out"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-[#18181B] transition hover:bg-[#F3F1EC] hover:text-[#0F766E] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-10 dark:text-[#F4F3EE] dark:hover:bg-[#2A2A26] dark:hover:text-[#34D399] dark:focus-visible:ring-[#34D399]"
              >
                <ZoomOut className="h-4.5 w-4.5" />
              </button>

              <div
                aria-hidden="true"
                className="my-0.5 h-px w-6 bg-[#E5E3DC] dark:bg-[#2F2F2C]"
              />

              <button
                type="button"
                onClick={handleFitToView}
                aria-label="Fit lineage tree to viewport"
                title="Fit to view"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-[#52524E] transition hover:bg-[#F3F1EC] hover:text-[#0F766E] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none sm:h-10 sm:w-10 dark:text-[#A1A09A] dark:hover:bg-[#2A2A26] dark:hover:text-[#34D399] dark:focus-visible:ring-[#34D399]"
              >
                <Maximize2 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleResetView}
                aria-label="Reset pan and zoom"
                title="Reset pan & zoom"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-[#52524E] transition hover:bg-[#F3F1EC] hover:text-[#0F766E] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none sm:h-10 sm:w-10 dark:text-[#A1A09A] dark:hover:bg-[#2A2A26] dark:hover:text-[#34D399] dark:focus-visible:ring-[#34D399]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </div>

        {/* Right-Hand Contextual Node Inspector Rail */}
        <aside
          aria-label="Selected lineage node details"
          className="flex flex-col overflow-y-auto bg-white p-5 dark:bg-[#1B1B19]"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selectedNode.id}
              initial={
                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={
                prefersReducedMotion
                  ? REDUCED_FADE_TRANSITION
                  : { duration: 0.18, ease: [0.16, 1, 0.3, 1] }
              }
              className="flex flex-1 flex-col gap-5"
            >
              {/* Node Header */}
              <div className="space-y-1.5 border-b border-[#E5E3DC] pb-4 dark:border-[#2F2F2C]">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      getNodeAccentClasses(selectedNode.nodeType).roleText
                    }`}
                  >
                    <NodeIcon nodeType={selectedNode.nodeType} />
                    <span>{getNodeRoleLabel(selectedNode.nodeType)}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-code text-[11px] font-medium tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
                    {selectedNode.verificationStatus === 'verified' ? (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                        <span className="text-[#0F766E] dark:text-[#34D399]">
                          Verified
                        </span>
                      </>
                    ) : selectedNode.verificationStatus === 'warning' ? (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                        <span className="text-amber-700 dark:text-amber-300">
                          Needs Review
                        </span>
                      </>
                    ) : (
                      <span>Unchecked</span>
                    )}
                  </span>
                </div>

                <h2 className="font-headline text-base font-semibold leading-snug text-[#18181B] dark:text-[#F4F3EE]">
                  {selectedNode.title}
                </h2>
                <p className="text-xs leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                  {selectedNode.subtitle}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1 font-code text-[11px] tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
                  <span>Depth #{selectedNode.remixDepth}</span>
                  {selectedNode.durationSec && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedNode.durationSec}s</span>
                    </>
                  )}
                  {selectedNode.createdAtLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedNode.createdAtLabel}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Attribution Chain Breadcrumb */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                  Attribution Chain (Isnad)
                </h3>
                <div className="flex flex-wrap items-center gap-1 text-xs text-[#52524E] dark:text-[#A1A09A]">
                  {selectedNode.chainPath.map((step, idx) => (
                    <span key={`${step}-${idx}`} className="inline-flex items-center gap-1">
                      <span className={idx === selectedNode.chainPath.length - 1 ? 'font-semibold text-[#18181B] dark:text-[#F4F3EE]' : ''}>
                        {step}
                      </span>
                      {idx < selectedNode.chainPath.length - 1 && (
                        <ChevronRight className="h-3 w-3 shrink-0 text-[#8D8B84]" />
                      )}
                    </span>
                  ))}
                </div>
              </div>

              {/* Sacred Text & Citation Details */}
              {(selectedNode.arabicText ||
                selectedNode.reference ||
                selectedNode.translationSnippet ||
                selectedNode.gradingLabel) && (
                <div className="space-y-2.5 border-t border-[#E5E3DC] pt-4 dark:border-[#2F2F2C]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                      Source &amp; Citation Details
                    </h3>
                    {selectedNode.sourceUrl && (
                      <a
                        href={selectedNode.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-code text-[11px] font-semibold text-[#0F766E] hover:underline whitespace-nowrap dark:text-[#34D399]"
                      >
                        <span>Open Source</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  {selectedNode.arabicText && (
                    <p
                      dir="rtl"
                      style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                      className="rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 py-2.5 text-right text-lg leading-loose text-[#8A6A00] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#E5C457]"
                    >
                      {selectedNode.arabicText}
                    </p>
                  )}

                  {selectedNode.translationSnippet && (
                    <p className="text-xs leading-relaxed text-[#52524E] italic dark:text-[#C5C3BC]">
                      “{selectedNode.translationSnippet}”
                    </p>
                  )}

                  <dl className="space-y-1.5 text-xs">
                    {selectedNode.reference && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-[#6B6A65] dark:text-[#A1A09A]">
                          Reference
                        </dt>
                        <dd className="text-right font-code text-[11px] font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                          {selectedNode.reference}
                        </dd>
                      </div>
                    )}
                    {selectedNode.gradingLabel && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-[#6B6A65] dark:text-[#A1A09A]">
                          Notes
                        </dt>
                        <dd className="text-right text-[11px] text-[#52524E] dark:text-[#C5C3BC]">
                          {selectedNode.gradingLabel}
                        </dd>
                      </div>
                    )}
                    {selectedNode.chainId && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-[#6B6A65] dark:text-[#A1A09A]">
                          Chain ID
                        </dt>
                        <dd className="text-right font-code text-[11px] text-[#0F766E] dark:text-[#34D399]">
                          {selectedNode.chainId}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}

              {/* Primary Actions: Verify Source, Fork Ancestor, Copy Share Link */}
              <div className="mt-auto space-y-2 border-t border-[#E5E3DC] pt-4 dark:border-[#2F2F2C]">
                {(selectedNode.reference || selectedNode.arabicText) && (
                  <button
                    type="button"
                    disabled={isVerifyingNode}
                    onClick={() => void handleVerifyNodeSource(selectedNode)}
                    className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#0F766E]/40 bg-[#0F766E]/10 px-4 py-2 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 disabled:opacity-50 dark:border-[#34D399]/40 dark:bg-[#10B981]/15 dark:text-[#34D399]"
                  >
                    {isVerifyingNode ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isVerifyingNode ? 'Verifying Source...' : 'Verify Source & Links'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleForkAncestor(selectedNode)}
                  className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
                >
                  <GitFork className="h-3.5 w-3.5" />
                  <span>
                    {selectedNode.isCurrentReel
                      ? 'Open Active Reel in Studio'
                      : 'Fork Ancestor to Studio'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyNodeLink(selectedNode)}
                  className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-4 py-2 text-xs font-medium text-[#18181B] transition hover:border-[#3953BD] hover:text-[#3953BD] dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE] dark:hover:border-[#B9C3FF] dark:hover:text-[#B9C3FF]"
                >
                  {copiedLinkId === selectedNode.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                      <span>Chain Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Shareable Chain Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const seed =
                      selectedNode.nodeType === 'narrator' ||
                      selectedNode.nodeType === 'source'
                        ? selectedNode.reference || selectedNode.title
                        : citation.reference || selectedNode.title;
                    setDossierInitialQuery(seed);
                    setDossierOpen(true);
                  }}
                  className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#3953BD]/40 bg-[#3953BD]/8 px-4 py-2 text-xs font-semibold text-[#3953BD] transition hover:bg-[#3953BD]/15 dark:border-[#B9C3FF]/40 dark:bg-[#3953BD]/20 dark:text-[#B9C3FF]"
                >
                  <BookOpenCheck className="h-3.5 w-3.5" />
                  <span>Inspect Biography &amp; Parallels</span>
                </button>

                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={() => void handleExportPdfReport()}
                  className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-4 py-2 text-xs font-medium text-[#18181B] transition hover:border-[#0F766E] hover:text-[#0F766E] disabled:cursor-wait disabled:opacity-60 dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                >
                  {isExportingPdf ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Generating Official PDF...</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="h-3.5 w-3.5" />
                      <span>Export Official PDF Report</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </aside>
      </div>

      <NarratorBiographyModal
        isOpen={dossierOpen}
        onClose={() => setDossierOpen(false)}
        mode="studio"
        initialQuery={dossierInitialQuery}
        chainContext={selectedNode.chainPath}
        activeCitation={{
          sourceType: selectedNode.sourceType || citation.sourceType,
          reference: selectedNode.reference || citation.reference,
          arabicText: selectedNode.arabicText || arabicText,
          translationSnippet:
            selectedNode.translationSnippet || citation.translationSnippet,
          gradingLabel: selectedNode.gradingLabel || citation.gradingLabel,
          sourceUrl: selectedNode.sourceUrl || citation.sourceUrl,
        }}
        onApplyCrossReference={(payload) => {
          patchCitation({
            sourceType: payload.sourceType,
            reference: payload.reference,
            status: 'verified',
            arabicVerifiedText: payload.arabicText,
            translationSnippet: payload.translationSnippet,
            gradingLabel: payload.gradingLabel,
            sourceUrl: payload.sourceUrl,
            checkedAt: new Date().toISOString(),
          });
          if (payload.arabicText) {
            patchConfig({ arabicText: payload.arabicText });
          }
          addToast({
            kind: 'success',
            title: 'Cross-Reference Applied',
            message: `Loaded ${payload.reference} into the active reel citation.`,
          });
        }}
      />
    </div>
  );
}
