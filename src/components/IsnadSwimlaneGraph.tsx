import * as d3 from 'd3';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NarratorReliabilityTier } from '../data/classicalNarrators';
import {
  ISNAD_LANE_GAP_X,
  computeConnectedIsnadIds,
  type IsnadSwimlaneGraph as IsnadSwimlaneGraphData,
  type IsnadSwimlaneNode,
} from '../engine/isnadSwimlaneGraph';
import { REDUCED_FADE_TRANSITION } from '../lib/motionPresets';

interface IsnadSwimlaneGraphProps {
  graph: IsnadSwimlaneGraphData;
  selectedNodeId: string;
  onSelectNode: (node: IsnadSwimlaneNode) => void;
  onOpenBiography: (node: IsnadSwimlaneNode) => void;
}

const RING_RADIUS = 24;

function getGradePalette(tier: NarratorReliabilityTier) {
  switch (tier) {
    case 'mutawatir':
      return {
        label: 'Mutawatir',
        ringStroke: 'stroke-[#0F766E] dark:stroke-[#34D399]',
        edgeStroke: 'stroke-[#0F766E] dark:stroke-[#34D399]',
        textClass: 'text-[#0F766E] dark:text-[#34D399]',
        dotClass: 'border-[#0F766E] bg-[#0F766E]/20 dark:border-[#34D399] dark:bg-[#34D399]/20',
        ringBg: 'fill-[#0F766E]/8 dark:fill-[#10B981]/14',
        isDashed: false,
        isDouble: true,
      };
    case 'sahabi':
      return {
        label: 'Sahabi ‘Adl',
        ringStroke: 'stroke-[#8A6A00] dark:stroke-[#E5C457]',
        edgeStroke: 'stroke-[#8A6A00] dark:stroke-[#E5C457]',
        textClass: 'text-[#8A6A00] dark:text-[#E5C457]',
        dotClass: 'border-[#8A6A00] bg-[#8A6A00]/20 dark:border-[#E5C457] dark:bg-[#E5C457]/20',
        ringBg: 'fill-[#8A6A00]/8 dark:fill-[#E5C457]/12',
        isDashed: false,
        isDouble: false,
      };
    case 'thiqah-thabt':
    case 'thiqah':
      return {
        label: tier === 'thiqah-thabt' ? 'Thiqah Thabt' : 'Thiqah',
        ringStroke: 'stroke-[#0F766E] dark:stroke-[#34D399]',
        edgeStroke: 'stroke-[#0F766E] dark:stroke-[#34D399]',
        textClass: 'text-[#0F766E] dark:text-[#34D399]',
        dotClass: 'border-[#0F766E] bg-[#0F766E]/12 dark:border-[#34D399] dark:bg-[#34D399]/15',
        ringBg: 'fill-white dark:fill-[#232320]',
        isDashed: false,
        isDouble: false,
      };
    case 'saduq':
      return {
        label: 'Saduq',
        ringStroke: 'stroke-[#3953BD] dark:stroke-[#B9C3FF]',
        edgeStroke: 'stroke-[#3953BD] dark:stroke-[#B9C3FF]',
        textClass: 'text-[#3953BD] dark:text-[#B9C3FF]',
        dotClass: 'border-[#3953BD] bg-[#3953BD]/15 dark:border-[#B9C3FF] dark:bg-[#B9C3FF]/15',
        ringBg: 'fill-white dark:fill-[#232320]',
        isDashed: false,
        isDouble: false,
      };
    case 'review':
    default:
      return {
        label: 'Review / Custom',
        ringStroke: 'stroke-amber-600 dark:stroke-amber-300',
        edgeStroke: 'stroke-amber-600 dark:stroke-amber-300',
        textClass: 'text-amber-700 dark:text-amber-300',
        dotClass: 'border-dashed border-amber-600 bg-amber-500/15 dark:border-amber-300',
        ringBg: 'fill-amber-50 dark:fill-[#2A261B]',
        isDashed: true,
        isDouble: false,
      };
  }
}

export function IsnadSwimlaneGraph({
  graph,
  selectedNodeId,
  onSelectNode,
  onOpenBiography,
}: IsnadSwimlaneGraphProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const didFitRef = useRef(false);

  const [zoomTransform, setZoomTransform] = useState({ x: 24, y: 20, k: 0.78 });
  const [hoveredNode, setHoveredNode] = useState<IsnadSwimlaneNode | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ left: number; top: number }>({
    left: 24,
    top: 24,
  });

  const focusNodeId = hoveredNode?.id ?? selectedNodeId;
  const { nodeIds: activeNodeIds, edgeIds: activeEdgeIds } = useMemo(
    () => computeConnectedIsnadIds(graph, focusNodeId),
    [focusNodeId, graph],
  );

  const linkGen = useMemo(
    () =>
      d3
        .linkHorizontal<
          { source: { x: number; y: number }; target: { x: number; y: number } },
          { x: number; y: number }
        >()
        .x((d) => d.x)
        .y((d) => d.y),
    [],
  );

  const handleFitView = useCallback(() => {
    const svgEl = svgRef.current;
    const wrapEl = wrapRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !wrapEl || !zoom) return;

    const rect = wrapEl.getBoundingClientRect();
    const viewW = Math.max(300, rect.width);
    const viewH = Math.max(260, rect.height);
    const padX = 28;
    const padY = 24;
    const scale = Math.max(
      0.42,
      Math.min(
        1.05,
        Math.min(
          viewW / Math.max(320, graph.width + padX * 2),
          viewH / Math.max(220, graph.height + padY * 2),
        ),
      ),
    );
    const tx = viewW / 2 - (graph.width / 2) * scale;
    const ty = viewH / 2 - (graph.height / 2) * scale;

    d3.select(svgEl)
      .transition()
      .duration(prefersReducedMotion ? 0 : 240)
      .call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
  }, [graph.height, graph.width, prefersReducedMotion]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return undefined;

    const behavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.4, 1.9])
      .filter((event: Event) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest('[data-isnad-interactive="true"]')) {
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
  }, []);

  useEffect(() => {
    didFitRef.current = false;
  }, [graph.width, graph.height, graph.nodes.length]);

  useEffect(() => {
    if (didFitRef.current) return undefined;
    didFitRef.current = true;
    const timer = window.setTimeout(() => handleFitView(), 50);
    return () => window.clearTimeout(timer);
  }, [handleFitView]);

  const handleZoomBy = (factor: number) => {
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;
    d3.select(svgEl)
      .transition()
      .duration(prefersReducedMotion ? 0 : 180)
      .call(zoom.scaleBy, factor);
  };

  const updateTooltipForNode = (node: IsnadSwimlaneNode) => {
    const wrapEl = wrapRef.current;
    const wrapW = wrapEl?.clientWidth ?? 700;
    const wrapH = wrapEl?.clientHeight ?? 420;
    const rawLeft = node.x * zoomTransform.k + zoomTransform.x + 28;
    const rawTop = node.y * zoomTransform.k + zoomTransform.y - 46;
    const clampedLeft = Math.max(12, Math.min(wrapW - 252, rawLeft));
    const clampedTop = Math.max(12, Math.min(wrapH - 160, rawTop));
    setTooltipPos({ left: clampedLeft, top: clampedTop });
  };

  return (
    <div
      ref={wrapRef}
      className="relative h-[430px] overflow-hidden border-b border-[#E5E3DC] bg-[#FAF9F5] lg:border-r lg:border-b-0 dark:border-[#2F2F2C] dark:bg-[#141413]"
    >
      <svg
        ref={svgRef}
        role="img"
        aria-label="Interactive generational Isnad swimlane graph showing narrator hops and authenticity grades"
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
      >
        <g
          transform={`translate(${zoomTransform.x}, ${zoomTransform.y}) scale(${zoomTransform.k})`}
        >
          {/* Generational Tabaqat Swimlane Columns */}
          <g aria-hidden="true">
            {graph.lanes.map((lane, idx) => {
              const laneLeft = lane.x - ISNAD_LANE_GAP_X / 2;
              const hasNodes = graph.nodes.some((n) => n.lane === lane.id);
              return (
                <g key={lane.id}>
                  <rect
                    x={laneLeft}
                    y={12}
                    width={ISNAD_LANE_GAP_X}
                    height={graph.height - 24}
                    className={
                      idx % 2 === 0
                        ? 'fill-[#F4F2EC]/65 dark:fill-[#1A1A18]/75'
                        : 'fill-white/55 dark:fill-[#141413]/40'
                    }
                  />
                  <line
                    x1={laneLeft + ISNAD_LANE_GAP_X}
                    y1={12}
                    x2={laneLeft + ISNAD_LANE_GAP_X}
                    y2={graph.height - 12}
                    className="stroke-[#E5E3DC] dark:stroke-[#262623]"
                    strokeWidth={1}
                  />
                  <text
                    x={lane.x}
                    y={38}
                    textAnchor="middle"
                    className={`font-headline text-[11px] font-semibold ${
                      hasNodes
                        ? 'fill-[#18181B] dark:fill-[#F4F3EE]'
                        : 'fill-[#9A9891] dark:fill-[#5E5D57]'
                    }`}
                  >
                    {lane.label}
                  </text>
                  <text
                    x={lane.x}
                    y={58}
                    textAnchor="middle"
                    style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                    className={`text-[13px] ${
                      hasNodes
                        ? 'fill-[#8A6A00] dark:fill-[#E5C457]'
                        : 'fill-[#B5B2A9] dark:fill-[#4D4C47]'
                    }`}
                  >
                    {lane.arabicLabel}
                  </text>
                  <line
                    x1={laneLeft + 18}
                    y1={69}
                    x2={laneLeft + ISNAD_LANE_GAP_X - 18}
                    y2={69}
                    className="stroke-[#E5E3DC] dark:stroke-[#2A2A26]"
                    strokeWidth={1}
                  />
                </g>
              );
            })}
          </g>

          {/* Curved Transmission Edges */}
          <g aria-hidden="true">
            {graph.edges.map((edge) => {
              const highlighted = activeEdgeIds.has(edge.id);
              const palette = getGradePalette(edge.tier);
              const pathD =
                linkGen({
                  source: { x: edge.sourceX + RING_RADIUS + 2, y: edge.sourceY },
                  target: { x: edge.targetX - RING_RADIUS - 2, y: edge.targetY },
                }) ?? '';
              return (
                <path
                  key={edge.id}
                  d={pathD}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={!edge.isVerifiedLink || palette.isDashed ? '5 4' : undefined}
                  strokeWidth={highlighted ? 2.4 : 1.35}
                  className={`transition-opacity duration-150 ${
                    highlighted
                      ? `${palette.edgeStroke} opacity-100`
                      : 'stroke-[#C9C5BC] opacity-45 dark:stroke-[#3A3A35]'
                  }`}
                />
              );
            })}
          </g>

          {/* Grade-Ringed Narrator Nodes */}
          <g>
            {graph.nodes.map((node) => {
              const palette = getGradePalette(node.tier);
              const isSelected = selectedNodeId === node.id;
              const isConnected = activeNodeIds.has(node.id);
              const isDimmed = Boolean(focusNodeId) && !isConnected;

              return (
                <motion.g
                  key={node.id}
                  data-isnad-interactive="true"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0, x: node.x, y: node.y }
                      : { opacity: 0, x: node.x - 10, y: node.y, scale: 0.9 }
                  }
                  animate={{
                    opacity: isDimmed ? 0.36 : 1,
                    x: node.x,
                    y: node.y,
                    scale: isSelected ? 1.06 : 1,
                  }}
                  transition={
                    prefersReducedMotion
                      ? REDUCED_FADE_TRANSITION
                      : { type: 'spring', stiffness: 320, damping: 28 }
                  }
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.fullName} — ${node.tabaqahLabel} — ${node.gradeLabel}`}
                  onMouseEnter={() => {
                    setHoveredNode(node);
                    updateTooltipForNode(node);
                  }}
                  onMouseMove={() => updateTooltipForNode(node)}
                  onMouseLeave={() => setHoveredNode(null)}
                  onFocus={() => {
                    setHoveredNode(node);
                    updateTooltipForNode(node);
                  }}
                  onBlur={() => setHoveredNode(null)}
                  onClick={() => {
                    if (isSelected && (node.provenance === 'curated' || node.provenance === 'custom')) {
                      onOpenBiography(node);
                    } else {
                      onSelectNode(node);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNode(node);
                      if (node.provenance === 'curated' || node.provenance === 'custom') {
                        onOpenBiography(node);
                      }
                    }
                  }}
                  className="cursor-pointer outline-none"
                >
                  {/* Selection Halo */}
                  {isSelected && (
                    <circle
                      r={RING_RADIUS + 8}
                      className="fill-none stroke-[#0F766E]/35 dark:stroke-[#34D399]/40"
                      strokeWidth={2}
                    />
                  )}

                  {/* Double outer ring for Mutawatir */}
                  {palette.isDouble && (
                    <circle
                      r={RING_RADIUS + 4}
                      className={`fill-none ${palette.ringStroke} opacity-45`}
                      strokeWidth={1.25}
                    />
                  )}

                  {/* Primary Grade Ring */}
                  <circle
                    r={RING_RADIUS}
                    strokeWidth={isSelected ? 2.8 : 2.1}
                    strokeDasharray={palette.isDashed ? '4 3' : undefined}
                    className={`${palette.ringBg} ${palette.ringStroke}`}
                  />

                  {/* Monogram / Symbol */}
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    className={`select-none font-headline text-[12px] font-bold ${palette.textClass}`}
                  >
                    {node.initials}
                  </text>

                  {/* Node Label & Era */}
                  <text
                    y={RING_RADIUS + 18}
                    textAnchor="middle"
                    className="select-none font-headline text-[11px] font-semibold fill-[#18181B] dark:fill-[#F4F3EE]"
                  >
                    {node.label}
                  </text>
                  <text
                    y={RING_RADIUS + 33}
                    textAnchor="middle"
                    className="select-none font-code text-[9.5px] tabular-nums fill-[#6B6A65] dark:fill-[#A1A09A]"
                  >
                    {node.lifespanAH ||
                      (node.provenance === 'source'
                        ? 'Origin'
                        : node.provenance === 'reel'
                          ? 'Active Link'
                          : 'Custom Hop')}
                  </text>
                </motion.g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Edge-Aware Hover Tooltip */}
      <AnimatePresence>
        {hoveredNode && (
          <motion.div
            key={hoveredNode.id}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={prefersReducedMotion ? REDUCED_FADE_TRANSITION : { duration: 0.12 }}
            style={{ left: tooltipPos.left, top: tooltipPos.top }}
            className="pointer-events-none absolute z-20 w-60 rounded-xl border border-[#E5E3DC] bg-white/96 p-3 shadow-xl backdrop-blur-md dark:border-[#2F2F2C] dark:bg-[#21211F]/96"
          >
            {hoveredNode.arabicName && (
              <p
                dir="rtl"
                style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                className="text-right text-base leading-relaxed text-[#8A6A00] dark:text-[#E5C457]"
              >
                {hoveredNode.arabicName}
              </p>
            )}
            <p className="text-xs font-semibold leading-snug text-[#18181B] dark:text-[#F4F3EE]">
              {hoveredNode.fullName}
            </p>
            <p
              className={`mt-1 text-[11px] font-medium ${
                getGradePalette(hoveredNode.tier).textClass
              }`}
            >
              {hoveredNode.gradeLabel}
            </p>
            <p className="mt-1 font-code text-[10px] tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
              {hoveredNode.tabaqahLabel}
              {hoveredNode.lifespanAH ? ` · ${hoveredNode.lifespanAH}` : ''}
            </p>
            {(hoveredNode.provenance === 'curated' ||
              hoveredNode.provenance === 'custom') && (
              <p className="mt-1.5 border-t border-[#E5E3DC] pt-1.5 text-[10px] font-medium text-[#3953BD] dark:border-[#2F2F2C] dark:text-[#B9C3FF]">
                Click again or use detail rail for biography
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal Inline Authenticity Grade Legend */}
      <div
        aria-label="Authenticity grade ring legend"
        className="pointer-events-none absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-68px)] flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[#E5E3DC]/90 bg-white/88 px-2.5 py-1.5 text-[10px] font-medium text-[#52524E] backdrop-blur-sm dark:border-[#2F2F2C] dark:bg-[#1B1B19]/88 dark:text-[#C5C3BC]"
      >
        {(
          ['mutawatir', 'sahabi', 'thiqah', 'saduq', 'review'] as NarratorReliabilityTier[]
        ).map((tier) => {
          const p = getGradePalette(tier);
          return (
            <span key={tier} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full border-2 ${p.dotClass}`}
              />
              <span>{p.label}</span>
            </span>
          );
        })}
      </div>

      {/* Floating Accessible Zoom Controls */}
      <div
        role="toolbar"
        aria-label="Isnad graph zoom controls"
        data-isnad-interactive="true"
        className="absolute right-3 bottom-3 z-10 flex flex-col items-center gap-1 rounded-xl border border-[#E5E3DC] bg-white/92 p-1 shadow-md backdrop-blur-md dark:border-[#2F2F2C] dark:bg-[#1B1B19]/92"
      >
        <button
          type="button"
          onClick={() => handleZoomBy(1.22)}
          disabled={zoomTransform.k >= 1.88}
          aria-label="Zoom in on Isnad graph"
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
          aria-label="Zoom out on Isnad graph"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#18181B] hover:bg-[#F3F1EC] disabled:opacity-40 dark:text-[#F4F3EE] dark:hover:bg-[#2A2A26]"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleFitView}
          aria-label="Fit Isnad graph to view"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#52524E] hover:bg-[#F3F1EC] dark:text-[#A1A09A] dark:hover:bg-[#2A2A26]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleFitView}
          aria-label="Reset Isnad pan and zoom"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#52524E] hover:bg-[#F3F1EC] dark:text-[#A1A09A] dark:hover:bg-[#2A2A26]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
