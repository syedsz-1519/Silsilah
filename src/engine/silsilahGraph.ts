import { GSAP_PRESET_TEMPLATES, type GSAPPresetTemplate } from '../data/gsapTemplates';
import type { CloudReelRecord, SharedChainRecord } from '../lib/firestoreReels';
import type {
  CitationConfig,
  CitationSourceType,
  CitationStatus,
  SavedReelHistoryItem,
  SilsilahLineage,
} from '../store/useReelStore';

export type LineageNodeType =
  | 'root'
  | 'source'
  | 'narrator'
  | 'template'
  | 'reel'
  | 'remix'
  | 'shared';

export type LineageFilterId = 'all' | 'sources' | 'templates' | 'remixes';

export interface LineageNodeDatum {
  id: string;
  title: string;
  subtitle: string;
  nodeType: LineageNodeType;
  verificationStatus: CitationStatus;
  sourceType?: CitationSourceType;
  arabicText?: string;
  reference?: string;
  sourceUrl?: string;
  gradingLabel?: string;
  translationSnippet?: string;
  templateId?: string;
  engineId?: string;
  themeId?: string;
  durationSec?: number;
  headline?: string;
  codeSnippet?: string;
  ctaLabel?: string;
  chainId?: string;
  chainPath: string[];
  remixDepth: number;
  createdAtLabel?: string;
  isCurrentReel?: boolean;
  children?: LineageNodeDatum[];
}

export interface BuildSilsilahTreeParams {
  activeReelTitle: string;
  headline: string;
  subtitle: string;
  arabicText: string;
  codeSnippet: string;
  ctaLabel: string;
  durationSec: number;
  themeId: string;
  selectedTemplateId: string;
  lineage: SilsilahLineage;
  citation: CitationConfig;
  projectHistory: SavedReelHistoryItem[];
  cloudReels: CloudReelRecord[];
  sharedChains: SharedChainRecord[];
}

function getSourceCategoryNodes(
  citation: CitationConfig,
  arabicText: string,
  basePath: string[],
): LineageNodeDatum[] {
  const ref = citation.reference.trim();
  const status = citation.status;
  const sourceType = citation.sourceType;

  if (sourceType === 'none' && !arabicText.trim()) {
    return [];
  }

  const resolvedArabic = citation.arabicVerifiedText || arabicText;
  const sourceAnchorId = 'src-anchor-primary';

  if (sourceType === 'quran') {
    const surahPart = ref.includes(':') ? ref.split(':')[0] : '';
    const rootRefTitle = surahPart
      ? `Al-Quran · Surah ${surahPart}`
      : 'Al-Quran al-Kareem';
    const rootRefPath = [...basePath, rootRefTitle];
    const ayahLabel = ref ? `Ayah ${ref}` : 'Quranic Anchor';
    const ayahPath = [...rootRefPath, ayahLabel];

    const transmissionNode: LineageNodeDatum = {
      id: 'narrator-hafs-uthmani',
      title: 'Hafs \'an \'Asim · Uthmani Script',
      subtitle: 'Canonical recitation & orthographic lock',
      nodeType: 'narrator',
      verificationStatus: status === 'verified' ? 'verified' : 'unverified',
      sourceType: 'quran',
      arabicText: resolvedArabic,
      reference: ref || 'Quran Reference',
      sourceUrl:
        citation.sourceUrl ||
        (ref && /^\d+:\d+/.test(ref)
          ? `https://quran.com/${ref.replace(':', '/')}`
          : 'https://quran.com'),
      gradingLabel: 'Mutawatir transmission · Uthmani preservation',
      chainPath: [...rootRefPath, 'Hafs \'an \'Asim · Uthmani Script'],
      remixDepth: 1,
      children: [
        {
          id: sourceAnchorId,
          title: ayahLabel,
          subtitle:
            status === 'verified'
              ? 'Verified sacred citation'
              : status === 'warning'
                ? 'Needs manual review'
                : 'Awaiting citation check',
          nodeType: 'source',
          verificationStatus: status,
          sourceType: 'quran',
          arabicText: resolvedArabic,
          reference: ref,
          sourceUrl:
            citation.sourceUrl ||
            (ref && /^\d+:\d+/.test(ref)
              ? `https://quran.com/${ref.replace(':', '/')}`
              : 'https://quran.com'),
          gradingLabel: citation.gradingLabel || `Quran ${ref || ''}`.trim(),
          translationSnippet: citation.translationSnippet,
          chainPath: ayahPath,
          remixDepth: 2,
          createdAtLabel: citation.checkedAt
            ? `Checked ${new Date(citation.checkedAt).toLocaleDateString()}`
            : undefined,
        },
      ],
    };

    return [
      {
        id: 'src-root-quran',
        title: rootRefTitle,
        subtitle: 'Primary revelation source',
        nodeType: 'source',
        verificationStatus: status,
        sourceType: 'quran',
        reference: ref,
        sourceUrl: 'https://quran.com',
        gradingLabel: 'Primary Sacred Source',
        chainPath: rootRefPath,
        remixDepth: 1,
        children: [transmissionNode],
      },
    ];
  }

  if (sourceType === 'hadith') {
    const collectionName =
      ref.replace(/\s+\d+.*$/, '').trim() || 'Hadith Collection';
    const rootRefPath = [...basePath, collectionName];
    const entryTitle = ref || 'Hadith Narration';

    return [
      {
        id: 'src-root-hadith',
        title: collectionName,
        subtitle: 'Prophetic tradition archive',
        nodeType: 'narrator',
        verificationStatus: status,
        sourceType: 'hadith',
        reference: ref,
        sourceUrl: citation.sourceUrl || 'https://sunnah.com',
        gradingLabel: 'Compiled Hadith Collection',
        chainPath: rootRefPath,
        remixDepth: 1,
        children: [
          {
            id: sourceAnchorId,
            title: entryTitle,
            subtitle: citation.gradingLabel || 'Verify Isnad & grading',
            nodeType: 'source',
            verificationStatus: status,
            sourceType: 'hadith',
            arabicText: resolvedArabic,
            reference: ref,
            sourceUrl:
              citation.sourceUrl ||
              `https://sunnah.com/search?q=${encodeURIComponent(ref)}`,
            gradingLabel: citation.gradingLabel || 'Hadith Isnad Reference',
            translationSnippet: citation.translationSnippet,
            chainPath: [...rootRefPath, entryTitle],
            remixDepth: 2,
            createdAtLabel: citation.checkedAt
              ? `Checked ${new Date(citation.checkedAt).toLocaleDateString()}`
              : undefined,
          },
        ],
      },
    ];
  }

  const scholarLabel = ref || 'Scholarly Commentary';
  return [
    {
      id: 'src-root-scholar',
      title: 'Classical & Modern Scholarship',
      subtitle: 'Attribution & commentary lineage',
      nodeType: 'narrator',
      verificationStatus: status,
      sourceType: 'scholar',
      reference: ref,
      sourceUrl: citation.sourceUrl || '',
      gradingLabel: citation.gradingLabel || 'Attributed commentary',
      chainPath: [...basePath, 'Classical & Modern Scholarship'],
      remixDepth: 1,
      children: [
        {
          id: sourceAnchorId,
          title: scholarLabel,
          subtitle:
            status === 'verified'
              ? 'Confirmed scholarly attribution'
              : 'Review primary reference',
          nodeType: 'source',
          verificationStatus: status,
          sourceType: 'scholar',
          arabicText: resolvedArabic,
          reference: ref,
          sourceUrl: citation.sourceUrl || '',
          gradingLabel: citation.gradingLabel || 'Scholarly Citation',
          translationSnippet: citation.translationSnippet,
          chainPath: [...basePath, 'Classical & Modern Scholarship', scholarLabel],
          remixDepth: 2,
        },
      ],
    },
  ];
}

function buildTemplateFamilyNode(
  activePreset: GSAPPresetTemplate,
  basePath: string[],
  activeReelNode: LineageNodeDatum,
  derivativeNodes: LineageNodeDatum[],
): LineageNodeDatum {
  const siblings = GSAP_PRESET_TEMPLATES.filter(
    (tpl) => tpl.category === activePreset.category && tpl.id !== activePreset.id,
  ).slice(0, 3);

  const familyPath = [...basePath, activePreset.category];
  const originPath = [...familyPath, activePreset.name];

  const siblingNodes: LineageNodeDatum[] = siblings.map((tpl) => ({
    id: `tpl-${tpl.id}`,
    title: tpl.name,
    subtitle: `${tpl.durationSec}s · ${tpl.engineId}`,
    nodeType: 'template',
    verificationStatus: 'verified',
    templateId: tpl.id,
    engineId: tpl.engineId,
    themeId: tpl.themeId,
    durationSec: tpl.durationSec,
    headline: tpl.data.headline,
    arabicText: tpl.data.arabicText,
    codeSnippet: tpl.data.codeSnippet,
    ctaLabel: tpl.data.ctaLabel,
    gradingLabel: `${tpl.category} template ancestor`,
    chainPath: [...familyPath, tpl.name],
    remixDepth: 1,
  }));

  const originTemplateChildren: LineageNodeDatum[] = [
    activeReelNode,
    ...derivativeNodes,
  ];

  const originTemplateNode: LineageNodeDatum = {
    id: `tpl-origin-${activePreset.id}`,
    title: activePreset.name,
    subtitle: `Active origin · ${activePreset.durationSec}s`,
    nodeType: 'template',
    verificationStatus: 'verified',
    templateId: activePreset.id,
    engineId: activePreset.engineId,
    themeId: activePreset.themeId,
    durationSec: activePreset.durationSec,
    headline: activePreset.data.headline,
    arabicText: activePreset.data.arabicText,
    codeSnippet: activePreset.data.codeSnippet,
    ctaLabel: activePreset.data.ctaLabel,
    gradingLabel: `${activePreset.category} · Base motion blueprint`,
    chainPath: originPath,
    remixDepth: 1,
    children: originTemplateChildren,
  };

  return {
    id: `family-${activePreset.category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    title: activePreset.category,
    subtitle: `${GSAP_PRESET_TEMPLATES.filter((t) => t.category === activePreset.category).length} templates in family`,
    nodeType: 'template',
    verificationStatus: 'verified',
    templateId: activePreset.id,
    engineId: activePreset.engineId,
    chainPath: familyPath,
    remixDepth: 1,
    children: [originTemplateNode, ...siblingNodes],
  };
}

export function buildSilsilahTree(
  params: BuildSilsilahTreeParams,
): LineageNodeDatum {
  const {
    activeReelTitle,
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
  } = params;

  const activePreset =
    GSAP_PRESET_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
    GSAP_PRESET_TEMPLATES.find((t) => t.id === lineage.originTemplateId) ??
    GSAP_PRESET_TEMPLATES[0];

  const rootTitle = lineage.attributionChain[0] || 'Silsilah Root Library';
  const rootPath = [rootTitle];

  // Build active reel node enriched with attribution chain steps
  const activeChain =
    lineage.attributionChain.length > 0
      ? lineage.attributionChain
      : [rootTitle, activePreset.name];

  const currentReelNode: LineageNodeDatum = {
    id: 'active-current-reel',
    title: headline.trim() || activeReelTitle || 'Active Reel Draft',
    subtitle: `Active reel · ${durationSec}s · Depth #${lineage.remixDepth}`,
    nodeType: 'reel',
    verificationStatus: citation.status,
    sourceType: citation.sourceType,
    arabicText: arabicText || citation.arabicVerifiedText,
    reference: citation.reference,
    sourceUrl: citation.sourceUrl,
    gradingLabel: citation.gradingLabel || 'Current studio draft',
    translationSnippet: citation.translationSnippet,
    templateId: activePreset.id,
    engineId: activePreset.engineId,
    themeId,
    durationSec,
    headline,
    codeSnippet,
    ctaLabel,
    chainPath: [...activeChain, headline.trim() || activeReelTitle || 'Current Reel'],
    remixDepth: lineage.remixDepth,
    isCurrentReel: true,
    createdAtLabel: 'Live in Studio',
  };

  // Deduplicate local history + cloud reels into derivative remix nodes
  const seenIds = new Set<string>();
  const matchingDerivatives: LineageNodeDatum[] = [];
  const otherRemixes: LineageNodeDatum[] = [];

  for (const cloud of cloudReels) {
    if (seenIds.has(cloud.id)) continue;
    seenIds.add(cloud.id);
    const node: LineageNodeDatum = {
      id: `cloud-${cloud.id}`,
      title: cloud.headline || cloud.title,
      subtitle: `Cloud reel · ${cloud.durationSec}s`,
      nodeType: 'remix',
      verificationStatus: cloud.citationStatus,
      sourceType: cloud.citationRef ? 'quran' : 'none',
      arabicText: cloud.arabicText,
      reference: cloud.citationRef,
      gradingLabel:
        cloud.citationStatus === 'verified'
          ? 'Verified cloud reel'
          : cloud.citationStatus === 'warning'
            ? 'Citation needs review'
            : 'Saved in Firestore',
      templateId: cloud.templateId,
      engineId: cloud.engineId,
      themeId: cloud.themeId,
      durationSec: cloud.durationSec,
      headline: cloud.headline,
      codeSnippet: cloud.codeSnippet,
      ctaLabel: cloud.ctaLabel,
      chainPath:
        cloud.lineageChain.length > 0
          ? cloud.lineageChain
          : [rootTitle, cloud.title],
      remixDepth: Math.max(1, cloud.lineageChain.length),
      createdAtLabel: new Date(cloud.updatedAtMs).toLocaleDateString(),
    };
    if (
      cloud.originTemplateId === activePreset.id ||
      cloud.templateId === activePreset.id
    ) {
      matchingDerivatives.push(node);
    } else {
      otherRemixes.push(node);
    }
  }

  for (const hist of projectHistory.slice(0, 8)) {
    if (seenIds.has(hist.id)) continue;
    seenIds.add(hist.id);
    const node: LineageNodeDatum = {
      id: `local-${hist.id}`,
      title: hist.headline || hist.title,
      subtitle: `Local history · ${hist.durationSec}s`,
      nodeType: 'remix',
      verificationStatus: hist.citationRef ? 'unverified' : 'verified',
      arabicText: hist.arabicText,
      reference: hist.citationRef,
      gradingLabel: 'Saved locally in browser',
      templateId: hist.templateId,
      themeId: hist.themeId,
      durationSec: hist.durationSec,
      headline: hist.headline,
      codeSnippet: hist.codeSnippet,
      ctaLabel: hist.ctaLabel,
      chainPath:
        hist.lineageChain && hist.lineageChain.length > 0
          ? hist.lineageChain
          : [rootTitle, hist.title],
      remixDepth: Math.max(1, hist.lineageChain?.length ?? 2),
      createdAtLabel: hist.createdAt
        ? new Date(hist.createdAt).toLocaleDateString()
        : undefined,
    };
    if (
      hist.originTemplateId === activePreset.id ||
      hist.templateId === activePreset.id
    ) {
      matchingDerivatives.push(node);
    } else {
      otherRemixes.push(node);
    }
  }

  // Attach any user-fetched shared chains as inspectable public lineage branches
  const sharedNodes: LineageNodeDatum[] = sharedChains.map((sc) => ({
    id: `shared-${sc.chainId}`,
    title: sc.headline || sc.title,
    subtitle: `Shared chain · ${sc.durationSec}s`,
    nodeType: 'shared',
    verificationStatus: sc.citationStatus,
    arabicText: sc.arabicText,
    reference: sc.citationRef,
    gradingLabel: `Public chain ID: ${sc.chainId}`,
    templateId: sc.templateId,
    engineId: sc.engineId,
    themeId: sc.themeId,
    durationSec: sc.durationSec,
    headline: sc.headline,
    codeSnippet: sc.codeSnippet,
    ctaLabel: sc.ctaLabel,
    chainId: sc.chainId,
    chainPath:
      sc.attributionChain.length > 0 ? sc.attributionChain : [rootTitle, sc.title],
    remixDepth: Math.max(1, sc.attributionChain.length),
    createdAtLabel: new Date(sc.createdAtMs).toLocaleDateString(),
  }));

  const rootChildren: LineageNodeDatum[] = [
    ...getSourceCategoryNodes(citation, arabicText, rootPath),
    buildTemplateFamilyNode(
      activePreset,
      rootPath,
      currentReelNode,
      matchingDerivatives.slice(0, 6),
    ),
  ];

  if (otherRemixes.length > 0) {
    rootChildren.push({
      id: 'branch-saved-remixes',
      title: 'Other Saved Remixes',
      subtitle: `${otherRemixes.length} cross-template reels`,
      nodeType: 'remix',
      verificationStatus: 'unverified',
      chainPath: [...rootPath, 'Other Saved Remixes'],
      remixDepth: 1,
      children: otherRemixes.slice(0, 6),
    });
  }

  if (sharedNodes.length > 0) {
    rootChildren.push({
      id: 'branch-shared-chains',
      title: 'Looked-Up Shared Chains',
      subtitle: `${sharedNodes.length} verified link${sharedNodes.length === 1 ? '' : 's'}`,
      nodeType: 'shared',
      verificationStatus: 'verified',
      chainPath: [...rootPath, 'Looked-Up Shared Chains'],
      remixDepth: 1,
      children: sharedNodes,
    });
  }

  return {
    id: 'silsilah-root',
    title: rootTitle,
    subtitle: `Isnad archive · ${lineage.chainSlug || activePreset.engineId}`,
    nodeType: 'root',
    verificationStatus: 'verified',
    templateId: activePreset.id,
    engineId: activePreset.engineId,
    gradingLabel: 'Root attribution archive',
    chainPath: rootPath,
    remixDepth: 0,
    children: rootChildren,
  };
}

function nodeMatchesFilter(
  node: LineageNodeDatum,
  filter: LineageFilterId,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'sources') {
    return node.nodeType === 'source' || node.nodeType === 'narrator';
  }
  if (filter === 'templates') {
    return node.nodeType === 'template';
  }
  if (filter === 'remixes') {
    return (
      node.nodeType === 'reel' ||
      node.nodeType === 'remix' ||
      node.nodeType === 'shared'
    );
  }
  return true;
}

function nodeMatchesQuery(node: LineageNodeDatum, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const haystack = [
    node.title,
    node.subtitle,
    node.reference,
    node.arabicText,
    node.gradingLabel,
    node.chainId,
    node.nodeType,
    node.engineId,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(normalizedQuery);
}

export function filterSilsilahTree(
  node: LineageNodeDatum,
  filter: LineageFilterId,
  searchQuery: string,
): LineageNodeDatum | null {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredChildren = (node.children ?? [])
    .map((child) => filterSilsilahTree(child, filter, normalizedQuery))
    .filter((child): child is LineageNodeDatum => child !== null);

  const selfMatches =
    nodeMatchesFilter(node, filter) && nodeMatchesQuery(node, normalizedQuery);

  if (node.nodeType === 'root') {
    if (filter === 'all' && !normalizedQuery) return node;
    return {
      ...node,
      children: filteredChildren,
    };
  }

  if (selfMatches || filteredChildren.length > 0) {
    return {
      ...node,
      children: filteredChildren.length > 0 ? filteredChildren : undefined,
    };
  }

  return null;
}

export function collectCollapsibleIds(node: LineageNodeDatum): string[] {
  const ids: string[] = [];
  if (node.children && node.children.length > 0) {
    if (node.nodeType !== 'root') ids.push(node.id);
    for (const child of node.children) {
      ids.push(...collectCollapsibleIds(child));
    }
  }
  return ids;
}

export function findNodeById(
  node: LineageNodeDatum,
  targetId: string,
): LineageNodeDatum | null {
  if (node.id === targetId) return node;
  for (const child of node.children ?? []) {
    const found = findNodeById(child, targetId);
    if (found) return found;
  }
  return null;
}

export function computeAncestorPathIds(
  root: LineageNodeDatum,
  targetId: string | null,
): Set<string> {
  const result = new Set<string>();
  if (!targetId) return result;

  const walk = (curr: LineageNodeDatum, path: string[]): boolean => {
    const nextPath = [...path, curr.id];
    if (curr.id === targetId) {
      for (const id of nextPath) result.add(id);
      return true;
    }
    for (const child of curr.children ?? []) {
      if (walk(child, nextPath)) return true;
    }
    return false;
  };

  walk(root, []);
  return result;
}
