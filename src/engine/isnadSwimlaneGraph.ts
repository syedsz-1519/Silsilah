import {
  getParallelMatnByReference,
  resolveNarratorFromQuery,
  type NarratorDossierRecord,
  type NarratorReliabilityTier,
  type ParallelMatnRecord,
} from '../data/classicalNarrators';

export type IsnadLaneId = 0 | 1 | 2 | 3 | 4 | 5;

export interface IsnadLaneDefinition {
  id: IsnadLaneId;
  label: string;
  arabicLabel: string;
  x: number;
}

export interface IsnadSwimlaneNode {
  id: string;
  label: string;
  fullName: string;
  arabicName?: string;
  initials: string;
  lane: IsnadLaneId;
  tier: NarratorReliabilityTier;
  gradeLabel: string;
  tabaqahLabel: string;
  lifespanAH?: string;
  lifespanCE?: string;
  region?: string;
  provenance: 'source' | 'curated' | 'custom' | 'reel';
  narratorId?: string;
  narratorRecord?: NarratorDossierRecord;
  references: string[];
  x: number;
  y: number;
  hopIndex: number;
}

export interface IsnadSwimlaneEdge {
  id: string;
  sourceId: string;
  targetId: string;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  collectionLabel?: string;
  isVerifiedLink: boolean;
  tier: NarratorReliabilityTier;
}

export interface IsnadSwimlaneGraph {
  lanes: IsnadLaneDefinition[];
  nodes: IsnadSwimlaneNode[];
  edges: IsnadSwimlaneEdge[];
  width: number;
  height: number;
  isCuratedMatch: boolean;
  matchedParallelCount: number;
  uniqueNarratorCount: number;
  generationSpanCount: number;
  summaryGrade: string;
  defaultSelectedId: string;
}

export const ISNAD_LANE_GAP_X = 216;
export const ISNAD_START_X = 112;
export const ISNAD_NODE_GAP_Y = 126;
export const ISNAD_TOP_PADDING = 104;
export const ISNAD_BOTTOM_PADDING = 72;

export const ISNAD_LANES: IsnadLaneDefinition[] = [
  { id: 0, label: 'Primary Source', arabicLabel: 'المصدر الأصلي', x: ISNAD_START_X },
  {
    id: 1,
    label: 'Sahabah',
    arabicLabel: 'الصحابة',
    x: ISNAD_START_X + ISNAD_LANE_GAP_X,
  },
  {
    id: 2,
    label: 'Tabi‘un',
    arabicLabel: 'التابعون',
    x: ISNAD_START_X + ISNAD_LANE_GAP_X * 2,
  },
  {
    id: 3,
    label: 'Tabi‘ al-Tabi‘in',
    arabicLabel: 'تابع التابعين',
    x: ISNAD_START_X + ISNAD_LANE_GAP_X * 3,
  },
  {
    id: 4,
    label: 'Compilers',
    arabicLabel: 'المصنفون',
    x: ISNAD_START_X + ISNAD_LANE_GAP_X * 4,
  },
  {
    id: 5,
    label: 'Published Reel',
    arabicLabel: 'الإصدار المنشور',
    x: ISNAD_START_X + ISNAD_LANE_GAP_X * 5,
  },
];

function makeInitials(name: string): string {
  const cleaned = name
    .replace(/^(imam|al-|ash-|at-|ibn|abu|umm)\s+/i, '')
    .replace(/[‘’'ﷺ()]/g, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'I';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function makeShortLabel(name: string): string {
  const clean = name.trim();
  if (clean.length <= 22) return clean;
  if (/prophet muhammad/i.test(clean)) return 'Prophet ﷺ';
  return clean
    .replace(/^Muhammad ibn Isma[‘']il\s+/i, 'Imam ')
    .replace(/^Muhammad ibn Muslim ibn Shihab\s+/i, 'Ibn Shihab ')
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

function normalizeNodeKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[‘’'`ʿʾﷺ]/g, '')
    .replace(/\b(via|lineage|from)\b/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function inferLaneFromNarrator(
  narrator: NarratorDossierRecord | null,
  rawName: string,
  stepIndex: number,
  totalSteps: number,
): IsnadLaneId {
  if (/prophet|quran|revelation|al-quran/i.test(rawName)) return 0;
  if (narrator) {
    const tab = narrator.tabaqah.toLowerCase();
    if (/sahab/.test(tab)) return 1;
    if (/tabi.*tabi/.test(tab)) return 3;
    if (/tabi|seven readers/.test(tab)) return 2;
    if (/compiler|musnad|qira’at transmitter|muhaddith/.test(tab)) {
      if (narrator.id === 'hafs-ibn-sulayman') return 4;
      if (narrator.id === 'asim-ibn-abi-al-najud') return 2;
      if (narrator.id === 'ahmad-ibn-hanbal') return 3;
      return 4;
    }
  }
  if (/bukhari|muslim|tirmidhi|dawud|nasa|majah|hafs/i.test(rawName)) return 4;
  if (/malik|sufyan|yahya|shu‘bah|shu'bah|ibn mahdi|qattan/i.test(rawName)) return 3;
  if (/‘alqamah|alqamah|salim|abu salih|sulami|zirr|urwah|taymi|nafi|zuhri|asim/i.test(rawName)) {
    return 2;
  }
  if (/umar|hurairah|aisha|abbas|anas|uthman|ali|mas.?ud|darda/i.test(rawName)) {
    return 1;
  }
  // Positional fallback inside 1..4
  if (totalSteps <= 1) return 2;
  const ratio = stepIndex / Math.max(1, totalSteps - 1);
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.55) return 2;
  if (ratio <= 0.8) return 3;
  return 4;
}

function splitIsnadChain(isnadSummary: string): string[] {
  // isnadSummary flows Compiler <- ... <- Companion <- Prophet (optional)
  const rawParts = isnadSummary
    .split('←')
    .map((p) => p.replace(/\s*\(.*?\)\s*/g, '').replace(/^via\s+/i, '').trim())
    .filter(Boolean);

  // Split slash-joined Sahabah entries cleanly (take concise first primary anchor)
  const expanded = rawParts.map((part) => {
    if (part.includes('/') && /mas.?ud|uthman|ali/i.test(part)) {
      return 'Companions (Uthman, Ali, Ibn Mas‘ud)';
    }
    return part;
  });

  // Reverse so it reads chronologically left-to-right: Earliest -> Compiler
  return expanded.reverse();
}

function tierRank(tier: NarratorReliabilityTier): number {
  switch (tier) {
    case 'mutawatir':
      return 5;
    case 'sahabi':
      return 4;
    case 'thiqah-thabt':
      return 3;
    case 'thiqah':
      return 2;
    case 'saduq':
      return 1;
    case 'review':
    default:
      return 0;
  }
}

export interface BuildIsnadSwimlaneParams {
  reelTitle: string;
  headline: string;
  citationRef: string;
  citationStatus: 'unverified' | 'verified' | 'warning';
  arabicText: string;
  attributionChain: string[];
}

export function buildIsnadSwimlaneGraph(
  params: BuildIsnadSwimlaneParams,
): IsnadSwimlaneGraph {
  const { reelTitle, headline, citationRef, citationStatus, arabicText, attributionChain } =
    params;

  const matchedMatn: ParallelMatnRecord[] = [
    ...getParallelMatnByReference(citationRef),
  ];

  // Secondary fallback: match via famous Arabic snippet keywords if reference is brief
  if (matchedMatn.length === 0 && arabicText.trim()) {
    if (arabicText.includes('النِّيَّات') || arabicText.includes('النيات')) {
      matchedMatn.push(...getParallelMatnByReference('Sahih al-Bukhari 1'));
    } else if (arabicText.includes('زِدْنِي عِلْمًا') || arabicText.includes('زدني علما')) {
      matchedMatn.push(...getParallelMatnByReference('20:114'));
    } else if (arabicText.includes('الْعُسْرِ يُسْرًا') || arabicText.includes('العسر يسرا')) {
      matchedMatn.push(...getParallelMatnByReference('94:5'));
    } else if (arabicText.includes('يَلْتَمِسُ فِيهِ عِلْمًا') || arabicText.includes('علما')) {
      matchedMatn.push(...getParallelMatnByReference('Sahih Muslim 2699'));
    } else if (arabicText.includes('كَأَنَّكَ تَرَاهُ')) {
      matchedMatn.push(...getParallelMatnByReference('Sahih al-Bukhari 50'));
    }
  }

  const nodeMap = new Map<string, IsnadSwimlaneNode>();
  const edgeMap = new Map<string, IsnadSwimlaneEdge>();

  const reelNodeId = 'isnad-published-reel';
  const reelDisplayName = headline.trim() || reelTitle.trim() || 'Published Reel';
  const addEdge = (
    sourceNode: IsnadSwimlaneNode,
    targetNode: IsnadSwimlaneNode,
    collectionLabel: string | undefined,
    isVerifiedLink: boolean,
  ) => {
    if (sourceNode.id === targetNode.id) return;
    const edgeId = `${sourceNode.id}->${targetNode.id}`;
    if (edgeMap.has(edgeId)) return;
    const weakerTier =
      tierRank(sourceNode.tier) <= tierRank(targetNode.tier)
        ? sourceNode.tier
        : targetNode.tier;
    edgeMap.set(edgeId, {
      id: edgeId,
      sourceId: sourceNode.id,
      targetId: targetNode.id,
      sourceX: sourceNode.x,
      sourceY: sourceNode.y,
      targetX: targetNode.x,
      targetY: targetNode.y,
      collectionLabel,
      isVerifiedLink,
      tier: weakerTier,
    });
  };

  let isCuratedMatch = false;
  let summaryGrade =
    citationStatus === 'verified' ? 'Verified Reference' : 'Custom / Unverified';

  if (matchedMatn.length > 0) {
    isCuratedMatch = true;
    const isQuran = matchedMatn.some((m) => m.sourceType === 'quran');
    summaryGrade = isQuran
      ? 'Mutawatir · Uthmani Preservation'
      : matchedMatn[0].grading;

    const sourceNodeId = isQuran ? 'src-quran-revelation' : 'src-prophetic-sunnah';
    nodeMap.set(sourceNodeId, {
      id: sourceNodeId,
      label: isQuran ? 'Al-Quran' : 'Prophet ﷺ',
      fullName: isQuran
        ? 'Al-Quran al-Kareem (Divine Revelation)'
        : 'Prophet Muhammad ﷺ (Primary Source)',
      arabicName: isQuran ? 'الْقُرْآنُ الْكَرِيمُ' : 'مُحَمَّدٌ ﷺ',
      initials: isQuran ? 'Q' : 'ﷺ',
      lane: 0,
      tier: 'mutawatir',
      gradeLabel: isQuran ? 'Mutawatir Revelation' : 'Primary Prophetic Source',
      tabaqahLabel: isQuran ? 'Primary Revelation' : 'Prophetic Origin',
      provenance: 'source',
      references: matchedMatn.map((m) => m.reference),
      x: ISNAD_LANES[0].x,
      y: 0,
      hopIndex: 0,
    });

    const sourceNode = nodeMap.get(sourceNodeId)!;

    for (const matn of matchedMatn.slice(0, 4)) {
      const hops = splitIsnadChain(matn.isnadSummary).filter(
        (h) => !/^prophet muhammad/i.test(h),
      );
      let prevNode = sourceNode;

      hops.forEach((rawHop, idx) => {
        const resolved = resolveNarratorFromQuery(rawHop);
        const lane = inferLaneFromNarrator(resolved, rawHop, idx, hops.length);
        const nodeKey = resolved ? `cur-${resolved.id}` : `hop-${normalizeNodeKey(rawHop)}`;
        if (!nodeKey || nodeKey === 'hop-') return;

        let currNode = nodeMap.get(nodeKey);
        if (!currNode) {
          currNode = {
            id: nodeKey,
            label: resolved ? makeShortLabel(resolved.name) : makeShortLabel(rawHop),
            fullName: resolved ? resolved.name : rawHop,
            arabicName: resolved?.arabicName,
            initials: makeInitials(resolved?.name || rawHop),
            lane,
            tier: resolved?.reliabilityTier ?? 'review',
            gradeLabel: resolved?.reliabilityLabel ?? 'Classical transmitter · verify bio',
            tabaqahLabel: resolved?.tabaqah ?? ISNAD_LANES[lane].label,
            lifespanAH: resolved?.lifespanAH,
            lifespanCE: resolved?.lifespanCE,
            region: resolved?.region,
            provenance: resolved ? 'curated' : 'custom',
            narratorId: resolved?.id,
            narratorRecord: resolved ?? undefined,
            references: [matn.reference],
            x: ISNAD_LANES[lane].x,
            y: 0,
            hopIndex: idx + 1,
          };
          nodeMap.set(nodeKey, currNode);
        } else if (!currNode.references.includes(matn.reference)) {
          currNode.references.push(matn.reference);
        }

        // Keep strict left-to-right flow when two narrators land on same lane
        if (currNode.lane <= prevNode.lane && currNode.lane < 4 && prevNode.lane < 4) {
          const bumped = Math.min(4, prevNode.lane + 1) as IsnadLaneId;
          currNode.lane = bumped;
          currNode.x = ISNAD_LANES[bumped].x;
        }

        addEdge(prevNode, currNode, matn.collection, Boolean(resolved || prevNode.provenance === 'source'));
        prevNode = currNode;
      });

      // Connect compiler hop into the Published Reel node (added below)
      const reelPlaceholder: IsnadSwimlaneNode = nodeMap.get(reelNodeId) ?? {
        id: reelNodeId,
        label: makeShortLabel(reelDisplayName),
        fullName: reelDisplayName,
        initials: 'RL',
        lane: 5,
        tier: matchedMatn[0].reliability === 'review' ? 'review' : 'thiqah',
        gradeLabel: summaryGrade,
        tabaqahLabel: 'Published Reel Snapshot',
        provenance: 'reel',
        references: matchedMatn.map((m) => m.reference),
        x: ISNAD_LANES[5].x,
        y: 0,
        hopIndex: hops.length + 1,
      };
      nodeMap.set(reelNodeId, reelPlaceholder);
      addEdge(prevNode, reelPlaceholder, matn.collection, true);
    }
  } else {
    // Graceful custom-chain fallback using creator's recorded attributionChain
    const steps =
      attributionChain.length > 0
        ? attributionChain
        : [citationRef || 'Unlisted Source', reelDisplayName];

    const sourceLabel = citationRef.trim() || steps[0] || 'Recorded Source';
    const sourceNode: IsnadSwimlaneNode = {
      id: 'src-custom-origin',
      label: makeShortLabel(sourceLabel),
      fullName: sourceLabel,
      initials: makeInitials(sourceLabel),
      lane: 0,
      tier: citationStatus === 'verified' ? 'thiqah' : 'review',
      gradeLabel:
        citationStatus === 'verified'
          ? 'Verified citation'
          : 'Custom chain · verify source',
      tabaqahLabel: 'Recorded Origin',
      provenance: 'source',
      references: citationRef.trim() ? [citationRef.trim()] : [],
      x: ISNAD_LANES[0].x,
      y: 0,
      hopIndex: 0,
    };
    nodeMap.set(sourceNode.id, sourceNode);

    let prev = sourceNode;
    const midSteps = steps.slice(0, 4);
    midSteps.forEach((step, idx) => {
      const resolved = resolveNarratorFromQuery(step);
      if (resolved) isCuratedMatch = true;
      const fallbackLane = Math.min(4, Math.max(1, idx + 1)) as IsnadLaneId;
      const lane = resolved
        ? inferLaneFromNarrator(resolved, step, idx, midSteps.length)
        : fallbackLane;
      const nodeId = resolved
        ? `cur-${resolved.id}`
        : `custom-step-${idx}-${normalizeNodeKey(step)}`;
      const node: IsnadSwimlaneNode = {
        id: nodeId,
        label: resolved ? makeShortLabel(resolved.name) : makeShortLabel(step),
        fullName: resolved ? resolved.name : step,
        arabicName: resolved?.arabicName,
        initials: makeInitials(resolved?.name || step),
        lane: lane <= prev.lane ? (Math.min(4, prev.lane + 1) as IsnadLaneId) : lane,
        tier: resolved?.reliabilityTier ?? 'review',
        gradeLabel: resolved?.reliabilityLabel ?? 'Custom / unverified hop',
        tabaqahLabel: resolved?.tabaqah ?? 'Recorded Attribution Step',
        lifespanAH: resolved?.lifespanAH,
        lifespanCE: resolved?.lifespanCE,
        region: resolved?.region,
        provenance: resolved ? 'curated' : 'custom',
        narratorId: resolved?.id,
        narratorRecord: resolved ?? undefined,
        references: citationRef.trim() ? [citationRef.trim()] : [],
        x: ISNAD_LANES[lane <= prev.lane ? Math.min(4, prev.lane + 1) : lane].x,
        y: 0,
        hopIndex: idx + 1,
      };
      nodeMap.set(nodeId, node);
      addEdge(prev, node, undefined, Boolean(resolved));
      prev = node;
    });

    const reelNode: IsnadSwimlaneNode = {
      id: reelNodeId,
      label: makeShortLabel(reelDisplayName),
      fullName: reelDisplayName,
      initials: 'RL',
      lane: 5,
      tier: citationStatus === 'verified' ? 'thiqah' : 'review',
      gradeLabel: summaryGrade,
      tabaqahLabel: 'Published Reel Snapshot',
      provenance: 'reel',
      references: citationRef.trim() ? [citationRef.trim()] : [],
      x: ISNAD_LANES[5].x,
      y: 0,
      hopIndex: midSteps.length + 1,
    };
    nodeMap.set(reelNodeId, reelNode);
    addEdge(prev, reelNode, undefined, citationStatus === 'verified');
  }

  // Group nodes into swimlane columns and compute balanced vertical positions
  const laneBuckets = new Map<IsnadLaneId, IsnadSwimlaneNode[]>();
  for (const lane of ISNAD_LANES) {
    laneBuckets.set(lane.id, []);
  }
  for (const node of nodeMap.values()) {
    laneBuckets.get(node.lane)?.push(node);
  }

  let maxRows = 1;
  for (const list of laneBuckets.values()) {
    if (list.length > maxRows) maxRows = list.length;
  }

  const totalHeight = Math.max(
    360,
    ISNAD_TOP_PADDING + ISNAD_BOTTOM_PADDING + Math.max(1, maxRows - 1) * ISNAD_NODE_GAP_Y + 90,
  );
  const centerY = (totalHeight + 36) / 2;

  for (const list of laneBuckets.values()) {
    const count = list.length;
    if (count === 0) continue;
    const span = (count - 1) * ISNAD_NODE_GAP_Y;
    const startY = centerY - span / 2;
    list.forEach((node, idx) => {
      node.y = startY + idx * ISNAD_NODE_GAP_Y;
      node.x = ISNAD_LANES[node.lane].x;
    });
  }

  // Sync edge endpoints to finalized node positions
  const finalizedEdges: IsnadSwimlaneEdge[] = [];
  for (const edge of edgeMap.values()) {
    const s = nodeMap.get(edge.sourceId);
    const t = nodeMap.get(edge.targetId);
    if (!s || !t) continue;
    finalizedEdges.push({
      ...edge,
      sourceX: s.x,
      sourceY: s.y,
      targetX: t.x,
      targetY: t.y,
    });
  }

  const nodes = Array.from(nodeMap.values());
  const occupiedLanes = new Set(nodes.map((n) => n.lane));
  const uniqueNarratorCount = nodes.filter(
    (n) => n.provenance === 'curated' || n.provenance === 'custom',
  ).length;
  const firstCurated = nodes.find((n) => n.provenance === 'curated');

  return {
    lanes: ISNAD_LANES,
    nodes,
    edges: finalizedEdges,
    width: ISNAD_START_X * 2 + ISNAD_LANE_GAP_X * (ISNAD_LANES.length - 1),
    height: totalHeight,
    isCuratedMatch,
    matchedParallelCount: matchedMatn.length,
    uniqueNarratorCount,
    generationSpanCount: occupiedLanes.size,
    summaryGrade,
    defaultSelectedId: firstCurated?.id ?? nodes[0]?.id ?? reelNodeId,
  };
}

export function computeConnectedIsnadIds(
  graph: IsnadSwimlaneGraph,
  focusNodeId: string | null,
): { nodeIds: Set<string>; edgeIds: Set<string> } {
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  if (!focusNodeId) return { nodeIds, edgeIds };

  nodeIds.add(focusNodeId);

  // Walk upstream (sources -> target === curr)
  const upQueue = [focusNodeId];
  const seenUp = new Set<string>([focusNodeId]);
  while (upQueue.length > 0) {
    const curr = upQueue.shift()!;
    for (const e of graph.edges) {
      if (e.targetId === curr) {
        edgeIds.add(e.id);
        nodeIds.add(e.sourceId);
        if (!seenUp.has(e.sourceId)) {
          seenUp.add(e.sourceId);
          upQueue.push(e.sourceId);
        }
      }
    }
  }

  // Walk downstream (source === curr -> targets)
  const downQueue = [focusNodeId];
  const seenDown = new Set<string>([focusNodeId]);
  while (downQueue.length > 0) {
    const curr = downQueue.shift()!;
    for (const e of graph.edges) {
      if (e.sourceId === curr) {
        edgeIds.add(e.id);
        nodeIds.add(e.targetId);
        if (!seenDown.has(e.targetId)) {
          seenDown.add(e.targetId);
          downQueue.push(e.targetId);
        }
      }
    }
  }

  return { nodeIds, edgeIds };
}
