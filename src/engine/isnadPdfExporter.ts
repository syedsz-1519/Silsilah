import * as d3 from 'd3';
import { jsPDF } from 'jspdf';
import type { CitationConfig, SilsilahLineage } from '../store/useReelStore';
import type { LineageNodeDatum, LineageNodeType } from './silsilahGraph';

export interface ExportIsnadPdfInput {
  reportTitle: string;
  headline: string;
  lineage: SilsilahLineage;
  citation: CitationConfig;
  treeRoot: LineageNodeDatum;
  activeNode?: LineageNodeDatum;
}

export interface ExportIsnadPdfResult {
  filename: string;
  pageCount: number;
  nodeCount: number;
}

// High-resolution A4 canvas dimensions (~150 DPI, crisp print text + compact PDF)
const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 76;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const FOOTER_Y = PAGE_H - 58;

const COLOR_BG = '#FFFFFF';
const COLOR_INK = '#18181B';
const COLOR_MUTED = '#52524E';
const COLOR_SOFT_TEXT = '#6B6A65';
const COLOR_BORDER = '#D9D6CE';
const COLOR_SURFACE = '#FAF9F5';
const COLOR_TEAL = '#0F766E';
const COLOR_TEAL_BG = '#EDF7F5';
const COLOR_GOLD = '#8A6A00';
const COLOR_GOLD_BG = '#FBF7EA';
const COLOR_INDIGO = '#3953BD';
const COLOR_INDIGO_BG = '#EEF1FB';
const COLOR_AMBER = '#B45309';

function getRoleMeta(nodeType: LineageNodeType): {
  label: string;
  color: string;
  bg: string;
} {
  switch (nodeType) {
    case 'source':
      return { label: 'Sacred Source', color: COLOR_TEAL, bg: COLOR_TEAL_BG };
    case 'narrator':
      return { label: 'Transmission', color: COLOR_TEAL, bg: COLOR_TEAL_BG };
    case 'template':
      return { label: 'Template Ancestor', color: COLOR_INDIGO, bg: COLOR_INDIGO_BG };
    case 'reel':
      return { label: 'Active Reel', color: COLOR_GOLD, bg: COLOR_GOLD_BG };
    case 'shared':
      return { label: 'Shared Chain', color: COLOR_TEAL, bg: COLOR_TEAL_BG };
    case 'root':
      return { label: 'Root Archive', color: COLOR_INK, bg: '#F3F1EC' };
    case 'remix':
    default:
      return { label: 'Saved Remix', color: COLOR_MUTED, bg: '#F3F1EC' };
  }
}

function getStatusLabel(status: LineageNodeDatum['verificationStatus']): {
  label: string;
  color: string;
} {
  if (status === 'verified') return { label: 'Verified', color: COLOR_TEAL };
  if (status === 'warning') return { label: 'Needs Review', color: COLOR_AMBER };
  return { label: 'Unchecked', color: COLOR_SOFT_TEXT };
}

interface FlatLedgerRow {
  depth: number;
  node: LineageNodeDatum;
}

function flattenTree(root: LineageNodeDatum): FlatLedgerRow[] {
  const rows: FlatLedgerRow[] = [];
  const walk = (node: LineageNodeDatum, depth: number) => {
    rows.push({ depth, node });
    for (const child of node.children ?? []) {
      walk(child, depth + 1);
    }
  };
  walk(root, 0);
  return rows;
}

function createPageCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable for PDF generation.');
  }
  ctx.fillStyle = COLOR_BG;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  return { canvas, ctx };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4,
): string[] {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines - 1) {
        let tail = word;
        while (
          tail.length > 1 &&
          ctx.measureText(`${tail}…`).width > maxWidth
        ) {
          tail = tail.slice(0, -1);
        }
        lines.push(`${tail}…`);
        return lines;
      }
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let clipped = clean;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

function drawPageFrameAndFooter(
  ctx: CanvasRenderingContext2D,
  pageNum: number,
  totalPages: number,
  chainSlug: string,
  generatedStr: string,
) {
  // Subtle outer editorial double hairline
  ctx.strokeStyle = COLOR_BORDER;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(32, 32, PAGE_W - 64, PAGE_H - 64);

  // Top accent bar
  ctx.fillStyle = COLOR_TEAL;
  ctx.fillRect(32, 32, PAGE_W - 64, 6);

  // Footer divider
  ctx.strokeStyle = COLOR_BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, FOOTER_Y - 22);
  ctx.lineTo(PAGE_W - MARGIN_X, FOOTER_Y - 22);
  ctx.stroke();

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOR_SOFT_TEXT;
  ctx.font = '500 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(
    `SILSILAH ARCHIVE · ${chainSlug || 'silsilah-chain'} · ${generatedStr}`,
    MARGIN_X,
    FOOTER_Y,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = COLOR_INK;
  ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`Page ${pageNum} of ${totalPages}`, PAGE_W - MARGIN_X, FOOTER_Y);
  ctx.textAlign = 'left';
}

function drawGraphDiagram(
  ctx: CanvasRenderingContext2D,
  root: LineageNodeDatum,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
) {
  // Outer diagram container
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 14);
  ctx.fillStyle = COLOR_SURFACE;
  ctx.fill();
  ctx.strokeStyle = COLOR_BORDER;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Diagram title strip
  ctx.fillStyle = COLOR_SOFT_TEXT;
  ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ATTRIBUTION GRAPH DIAGRAM (LEFT → RIGHT)', boxX + 22, boxY + 32);

  // Subtle legend on right
  ctx.textAlign = 'right';
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = COLOR_TEAL;
  ctx.fillText('● Sources & Isnad', boxX + boxW - 220, boxY + 32);
  ctx.fillStyle = COLOR_INDIGO;
  ctx.fillText('● Templates', boxX + boxW - 115, boxY + 32);
  ctx.fillStyle = COLOR_GOLD;
  ctx.fillText('● Active Reel', boxX + boxW - 22, boxY + 32);
  ctx.textAlign = 'left';

  // Compute real D3 tree coordinates inside diagram viewport
  const hierarchy = d3.hierarchy<LineageNodeDatum>(root);
  const nodeW = 190;
  const nodeH = 66;
  const treeLayout = d3
    .tree<LineageNodeDatum>()
    .nodeSize([nodeH + 22, nodeW + 58])
    .separation((a, b) => (a.parent === b.parent ? 1 : 1.18));
  const laidOut = treeLayout(hierarchy);
  const nodes = laidOut.descendants();
  const links = laidOut.links();

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.y - nodeW / 2);
    maxX = Math.max(maxX, n.y + nodeW / 2);
    minY = Math.min(minY, n.x - nodeH / 2);
    maxY = Math.max(maxY, n.x + nodeH / 2);
  }

  const innerX = boxX + 26;
  const innerY = boxY + 52;
  const innerW = boxW - 52;
  const innerH = boxH - 74;

  const spanW = Math.max(100, maxX - minX);
  const spanH = Math.max(80, maxY - minY);
  const scale = Math.min(1.05, innerW / spanW, innerH / spanH);

  const offsetX = innerX + (innerW - spanW * scale) / 2 - minX * scale;
  const offsetY = innerY + (innerH - spanH * scale) / 2 - minY * scale;

  ctx.save();
  ctx.beginPath();
  ctx.rect(boxX + 4, boxY + 42, boxW - 8, boxH - 46);
  ctx.clip();

  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Draw cubic Bezier edges
  for (const link of links) {
    const sx = link.source.y + nodeW / 2;
    const sy = link.source.x;
    const tx = link.target.y - nodeW / 2;
    const ty = link.target.x;
    const mx = (sx + tx) / 2;

    const targetMeta = getRoleMeta(link.target.data.nodeType);
    ctx.strokeStyle =
      link.target.data.nodeType === 'reel' ||
      link.target.data.nodeType === 'source'
        ? targetMeta.color
        : '#B5B0A4';
    ctx.lineWidth = link.target.data.nodeType === 'reel' ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.bezierCurveTo(mx, sy, mx, ty, tx, ty);
    ctx.stroke();
  }

  // Draw nodes
  for (const pt of nodes) {
    const d = pt.data;
    const nx = pt.y - nodeW / 2;
    const ny = pt.x - nodeH / 2;
    const role = getRoleMeta(d.nodeType);

    drawRoundedRect(ctx, nx, ny, nodeW, nodeH, 10);
    ctx.fillStyle = COLOR_BG;
    ctx.fill();
    ctx.strokeStyle =
      d.nodeType === 'reel'
        ? COLOR_GOLD
        : d.nodeType === 'source'
          ? COLOR_TEAL
          : d.nodeType === 'template'
            ? COLOR_INDIGO
            : COLOR_BORDER;
    ctx.lineWidth = d.nodeType === 'reel' ? 2.4 : 1.4;
    ctx.stroke();

    // Role label
    ctx.fillStyle = role.color;
    ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(role.label.toUpperCase(), nx + 12, ny + 20);

    // Depth + status glyph
    ctx.fillStyle =
      d.verificationStatus === 'verified'
        ? COLOR_TEAL
        : d.verificationStatus === 'warning'
          ? COLOR_AMBER
          : COLOR_SOFT_TEXT;
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `${d.verificationStatus === 'verified' ? '✓ ' : ''}D${pt.depth}`,
      nx + nodeW - 12,
      ny + 20,
    );

    // Title
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOR_INK;
    ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, d.title, nodeW - 24), nx + 12, ny + 39);

    // Subtitle
    ctx.fillStyle = COLOR_SOFT_TEXT;
    ctx.font = '500 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, d.subtitle, nodeW - 24), nx + 12, ny + 55);
  }

  ctx.restore();
}

export async function exportIsnadPdfReport(
  input: ExportIsnadPdfInput,
): Promise<ExportIsnadPdfResult> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const flatRows = flattenTree(input.treeRoot);
  const verifiedCount = flatRows.filter(
    (r) => r.node.verificationStatus === 'verified',
  ).length;
  const sourceCount = flatRows.filter(
    (r) => r.node.nodeType === 'source' || r.node.nodeType === 'narrator',
  ).length;
  const now = new Date();
  const generatedStr = `${now.getUTCFullYear()}-${String(
    now.getUTCMonth() + 1,
  ).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')} ${String(
    now.getUTCHours(),
  ).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')} UTC`;

  const pages: HTMLCanvasElement[] = [];

  // ==================== PAGE 1: OFFICIAL REPORT HEADER, CITATION & GRAPH ====================
  const p1 = createPageCanvas();
  pages.push(p1.canvas);
  const ctx = p1.ctx;

  let y = 92;

  // Masthead kicker
  ctx.fillStyle = COLOR_TEAL;
  ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('SILSILAH STUDIO · OFFICIAL ISNAD & ATTRIBUTION REPORT', MARGIN_X, y);
  y += 42;

  // Main title
  ctx.fillStyle = COLOR_INK;
  ctx.font = '800 38px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapTextLines(
    ctx,
    input.headline || input.reportTitle || 'Islamic-Tech Reel Attribution Report',
    CONTENT_W,
    2,
  );
  for (const line of titleLines) {
    ctx.fillText(line, MARGIN_X, y);
    y += 46;
  }

  y += 4;
  ctx.fillStyle = COLOR_MUTED;
  ctx.font = '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'Verified chain of narration, sacred citation anchors, and template ancestor provenance.',
    MARGIN_X,
    y,
  );
  y += 28;

  // Hairline rule
  ctx.strokeStyle = COLOR_BORDER;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(PAGE_W - MARGIN_X, y);
  ctx.stroke();
  y += 30;

  // 4-Column Summary Strip
  const statBoxW = (CONTENT_W - 36) / 4;
  const statBoxH = 88;
  const stats = [
    { label: 'CHAIN SLUG', value: input.lineage.chainSlug || 'silsilah-core' },
    { label: 'REMIX DEPTH', value: `Depth #${input.lineage.remixDepth}` },
    { label: 'NODES LOGGED', value: `${flatRows.length} Total` },
    { label: 'VERIFIED / SOURCES', value: `${verifiedCount} / ${sourceCount}` },
  ];
  stats.forEach((stat, idx) => {
    const bx = MARGIN_X + idx * (statBoxW + 12);
    drawRoundedRect(ctx, bx, y, statBoxW, statBoxH, 10);
    ctx.fillStyle = COLOR_SURFACE;
    ctx.fill();
    ctx.strokeStyle = COLOR_BORDER;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = COLOR_SOFT_TEXT;
    ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(stat.label, bx + 16, y + 29);

    ctx.fillStyle = COLOR_INK;
    ctx.font = '700 19px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(truncateText(ctx, stat.value, statBoxW - 32), bx + 16, y + 63);
  });
  y += statBoxH + 34;

  // Primary Sacred Citation Box
  const activeArabic =
    input.citation.arabicVerifiedText ||
    input.activeNode?.arabicText ||
    '';
  const citBoxH = activeArabic ? 258 : 178;
  drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, citBoxH, 14);
  ctx.fillStyle = COLOR_GOLD_BG;
  ctx.fill();
  ctx.strokeStyle = '#DFD1A0';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  const statusMeta = getStatusLabel(input.citation.status);
  ctx.fillStyle = COLOR_GOLD;
  ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('PRIMARY SACRED SOURCE ANCHOR', MARGIN_X + 26, y + 34);

  ctx.textAlign = 'right';
  ctx.fillStyle = statusMeta.color;
  ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(
    statusMeta.label.toUpperCase(),
    MARGIN_X + CONTENT_W - 26,
    y + 34,
  );
  ctx.textAlign = 'left';

  let cy = y + 64;
  ctx.fillStyle = COLOR_INK;
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `${(input.citation.sourceType || 'quran').toUpperCase()} · ${
      input.citation.reference || 'No reference specified'
    }`,
    MARGIN_X + 26,
    cy,
  );
  cy += 24;

  if (activeArabic) {
    cy += 34;
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = COLOR_GOLD;
    ctx.font = '400 34px "Amiri Quran", "Amiri", serif';
    ctx.fillText(
      truncateText(ctx, activeArabic, CONTENT_W - 56),
      MARGIN_X + CONTENT_W - 26,
      cy,
    );
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    cy += 36;
  }

  if (input.citation.translationSnippet) {
    ctx.fillStyle = COLOR_MUTED;
    ctx.font = 'italic 500 17px "Plus Jakarta Sans", system-ui, sans-serif';
    const transLines = wrapTextLines(
      ctx,
      `“${input.citation.translationSnippet}”`,
      CONTENT_W - 52,
      2,
    );
    for (const line of transLines) {
      ctx.fillText(line, MARGIN_X + 26, cy);
      cy += 24;
    }
  }

  ctx.fillStyle = COLOR_SOFT_TEXT;
  ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
  const noteLine = [
    input.citation.gradingLabel,
    input.citation.sourceUrl,
  ]
    .filter(Boolean)
    .join(' · ');
  ctx.fillText(
    truncateText(ctx, noteLine || 'Verify reference links before broadcast', CONTENT_W - 52),
    MARGIN_X + 26,
    y + citBoxH - 22,
  );

  y += citBoxH + 34;

  // Attribution Chain Summary Strip
  ctx.fillStyle = COLOR_INK;
  ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Active Attribution Chain (Isnad)', MARGIN_X, y);
  y += 26;

  ctx.fillStyle = COLOR_MUTED;
  ctx.font = '500 15px "JetBrains Mono", ui-monospace, monospace';
  const chainText =
    input.lineage.attributionChain.length > 0
      ? input.lineage.attributionChain.join('  →  ')
      : 'Silsilah Root Library';
  const chainLines = wrapTextLines(ctx, chainText, CONTENT_W, 2);
  for (const line of chainLines) {
    ctx.fillText(line, MARGIN_X, y);
    y += 24;
  }
  y += 18;

  // D3 Attribution Graph Snapshot fills remainder of Page 1
  const remainingH = Math.max(420, FOOTER_Y - 56 - y);
  drawGraphDiagram(ctx, input.treeRoot, MARGIN_X, y, CONTENT_W, remainingH);

  // ==================== PAGE 2+: FULL NARRATOR & ANCESTOR LEDGER ====================
  const startLedgerPage = () => {
    const pg = createPageCanvas();
    pages.push(pg.canvas);
    const lctx = pg.ctx;

    let ly = 90;
    lctx.fillStyle = COLOR_TEAL;
    lctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
    lctx.fillText('COMPLETE NARRATOR CHAIN & TEMPLATE ANCESTOR LEDGER', MARGIN_X, ly);
    ly += 34;

    lctx.fillStyle = COLOR_INK;
    lctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    lctx.fillText(
      truncateText(lctx, `${input.reportTitle} · Node Registry`, CONTENT_W),
      MARGIN_X,
      ly,
    );
    ly += 34;

    // Table header bar
    drawRoundedRect(lctx, MARGIN_X, ly, CONTENT_W, 42, 8);
    lctx.fillStyle = '#F3F1EC';
    lctx.fill();
    lctx.fillStyle = COLOR_MUTED;
    lctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
    lctx.fillText('DEPTH', MARGIN_X + 16, ly + 26);
    lctx.fillText('ROLE', MARGIN_X + 90, ly + 26);
    lctx.fillText('NODE TITLE & PROVENANCE', MARGIN_X + 260, ly + 26);
    lctx.fillText('REFERENCE / NOTES', MARGIN_X + 675, ly + 26);
    lctx.textAlign = 'right';
    lctx.fillText('STATUS', MARGIN_X + CONTENT_W - 16, ly + 26);
    lctx.textAlign = 'left';

    return { lctx, ly: ly + 52 };
  };

  let { lctx, ly } = startLedgerPage();
  const rowH = 82;

  for (const row of flatRows) {
    if (ly + rowH > FOOTER_Y - 40) {
      const next = startLedgerPage();
      lctx = next.lctx;
      ly = next.ly;
    }

    const { node, depth } = row;
    const role = getRoleMeta(node.nodeType);
    const st = getStatusLabel(node.verificationStatus);

    drawRoundedRect(lctx, MARGIN_X, ly, CONTENT_W, rowH - 10, 8);
    lctx.fillStyle = node.isCurrentReel ? COLOR_GOLD_BG : COLOR_BG;
    lctx.fill();
    lctx.strokeStyle = node.isCurrentReel ? '#DFD1A0' : COLOR_BORDER;
    lctx.lineWidth = node.isCurrentReel ? 1.6 : 1;
    lctx.stroke();

    // Depth
    lctx.fillStyle = COLOR_SOFT_TEXT;
    lctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
    lctx.fillText(`D${depth}`, MARGIN_X + 16, ly + 40);

    // Role
    lctx.fillStyle = role.color;
    lctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
    lctx.fillText(truncateText(lctx, role.label, 155), MARGIN_X + 90, ly + 40);

    // Title & subtitle
    lctx.fillStyle = COLOR_INK;
    lctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
    lctx.fillText(truncateText(lctx, node.title, 395), MARGIN_X + 260, ly + 31);

    lctx.fillStyle = COLOR_SOFT_TEXT;
    lctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif';
    lctx.fillText(
      truncateText(lctx, node.subtitle, 395),
      MARGIN_X + 260,
      ly + 52,
    );

    // Reference / grading notes
    lctx.fillStyle = COLOR_MUTED;
    lctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
    lctx.fillText(
      truncateText(lctx, node.reference || node.chainId || '—', 250),
      MARGIN_X + 675,
      ly + 31,
    );
    lctx.fillStyle = COLOR_SOFT_TEXT;
    lctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
    lctx.fillText(
      truncateText(lctx, node.gradingLabel || node.createdAtLabel || '', 250),
      MARGIN_X + 675,
      ly + 52,
    );

    // Status
    lctx.textAlign = 'right';
    lctx.fillStyle = st.color;
    lctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
    lctx.fillText(st.label, MARGIN_X + CONTENT_W - 16, ly + 40);
    lctx.textAlign = 'left';

    ly += rowH;
  }

  // Stamp consistent frame + page numbering across all pages
  const totalPages = pages.length;
  pages.forEach((canvas, idx) => {
    const pctx = canvas.getContext('2d');
    if (pctx) {
      drawPageFrameAndFooter(
        pctx,
        idx + 1,
        totalPages,
        input.lineage.chainSlug,
        generatedStr,
      );
    }
  });

  // Assemble authentic A4 PDF via jsPDF
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });

  pdf.setProperties({
    title: `${input.headline || input.reportTitle} — Official Isnad Report`,
    subject: 'Silsilah Lineage & Sacred Source Attribution Report',
    author: 'Silsilah Studio',
    keywords: 'isnad, silsilah, attribution, citation, lineage',
    creator: 'Silsilah Studio',
  });

  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  });

  const slug =
    (input.headline || input.reportTitle || 'silsilah')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'silsilah';
  const filename = `${slug}-isnad-report.pdf`;
  pdf.save(filename);

  return {
    filename,
    pageCount: totalPages,
    nodeCount: flatRows.length,
  };
}
