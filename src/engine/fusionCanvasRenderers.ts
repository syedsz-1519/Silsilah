import type { BroadcastRenderOptions } from './broadcastRenderer';
import { evaluateTargetAtTime } from './gsapScriptParser';
import { analyzePromptForReel } from './promptSentiment';

function wrapRtl(text: string, lockRtl: boolean): string {
  if (!lockRtl || !text) return text;
  return `\u2067${text}\u2069`;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawBadgeAndCTA(
  ctx: CanvasRenderingContext2D,
  opts: BroadcastRenderOptions,
  timeSec: number,
  width: number,
  height: number,
) {
  const sf = width / 1080;
  const badgeSt = evaluateTargetAtTime(opts.parsedScript, 'badge', timeSec);
  if (badgeSt.opacity > 0.01) {
    ctx.save();
    ctx.globalAlpha = badgeSt.opacity;
    ctx.translate(width * 0.5 + badgeSt.x * sf, height * 0.145 + badgeSt.y * sf);
    ctx.scale(badgeSt.scale, badgeSt.scale);
    const label = (opts.data.badge || 'DEEN + TECH').toUpperCase();
    ctx.font = `700 ${Math.round(25 * sf)}px "JetBrains Mono", monospace`;
    const bw = ctx.measureText(label).width + 58 * sf;
    const bh = 50 * sf;
    roundRectPath(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2);
    ctx.fillStyle = opts.theme.accentSecondary || '#27ae60';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1 * sf);
    ctx.restore();
  }

  const ctaSt = evaluateTargetAtTime(opts.parsedScript, 'cta', timeSec);
  if (ctaSt.opacity > 0.01) {
    ctx.save();
    ctx.globalAlpha = ctaSt.opacity;
    ctx.translate(width * 0.5 + ctaSt.x * sf, height * 0.84 + ctaSt.y * sf);
    ctx.scale(ctaSt.scale, ctaSt.scale);
    const ctaText = opts.data.ctaLabel || 'Follow @deen.and.tech';
    ctx.font = `700 ${Math.round(28 * sf)}px "Plus Jakarta Sans", sans-serif`;
    const cw = Math.min(width * 0.78, ctx.measureText(ctaText).width + 68 * sf);
    const ch = 66 * sf;
    roundRectPath(ctx, -cw / 2, -ch / 2, cw, ch, ch / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = '#1A1B22';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ctaText, 0, 1 * sf);
    ctx.restore();
  }
}

/**
 * Template A: "The Digital Scholar" (Character-Centric)
 */
export function renderDigitalScholarFrame(
  ctx: CanvasRenderingContext2D,
  opts: BroadcastRenderOptions,
  timeSec: number,
  width: number,
  height: number,
) {
  const sf = width / 1080;

  // Deep studio night-scholar backdrop
  const bg = ctx.createLinearGradient(0, 0, width * 0.4, height);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.55, '#1e1b4b');
  bg.addColorStop(1, '#121319');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Floating glowing Quranic verses in background
  const verses = [
    opts.data.arabicText || 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
    'اقْرَأْ بِاسْمِ رَبِّكَ',
    'بَرَكَةٌ فِي العِلْمِ',
  ];
  verses.forEach((verse, i) => {
    const floatY = height * (0.23 + i * 0.09) + Math.sin(timeSec * 1.4 + i * 1.7) * 14 * sf;
    const floatX = width * (i % 2 === 0 ? 0.28 : 0.72) + Math.cos(timeSec * 0.9 + i) * 18 * sf;
    const pulse = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(timeSec * 2 + i));
    ctx.save();
    ctx.globalAlpha = pulse * 0.7;
    ctx.shadowColor = '#f6d365';
    ctx.shadowBlur = 24 * sf;
    ctx.font = `700 ${Math.round((i === 0 ? 44 : 32) * sf)}px "${opts.data.arabicFont || 'Amiri Quran'}", "Amiri Quran", "Amiri", serif`;
    ctx.fillStyle = '#f6d365';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillText(wrapRtl(verse, opts.data.uthmaniLock !== false), floatX, floatY);
    ctx.direction = 'ltr';
    ctx.restore();
  });

  // Consistent Vector Scholar Character at Laptop
  const breath = Math.sin(timeSec * 2.1) * 4 * sf;
  const headNod = Math.sin(timeSec * 1.4) * 0.02;
  const blinkCycle = timeSec % 3.4;
  const isBlinking = blinkCycle > 3.16 && blinkCycle < 3.34;
  const cx = width * 0.5;
  const deskY = height * 0.59;

  ctx.save();
  ctx.translate(cx, deskY);

  // Soft golden aura behind scholar
  const aura = ctx.createRadialGradient(0, -140 * sf, 10 * sf, 0, -140 * sf, 240 * sf);
  aura.addColorStop(0, 'rgba(185, 195, 255, 0.25)');
  aura.addColorStop(1, 'rgba(185, 195, 255, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -140 * sf, 240 * sf, 0, Math.PI * 2);
  ctx.fill();

  // Torso / Jubbah
  ctx.fillStyle = '#29325a';
  roundRectPath(ctx, -110 * sf, -95 * sf + breath, 220 * sf, 140 * sf, 52 * sf);
  ctx.fill();
  ctx.strokeStyle = '#f6d365';
  ctx.lineWidth = 3 * sf;
  ctx.stroke();

  // Collar / Trim
  ctx.fillStyle = '#f6d365';
  ctx.beginPath();
  ctx.moveTo(-28 * sf, -95 * sf + breath);
  ctx.lineTo(0, -52 * sf + breath);
  ctx.lineTo(28 * sf, -95 * sf + breath);
  ctx.closePath();
  ctx.fill();

  // Head + Consistent Face
  ctx.save();
  ctx.translate(0, -155 * sf + breath);
  ctx.rotate(headNod);

  // Face oval
  ctx.fillStyle = '#eab68d';
  ctx.beginPath();
  ctx.ellipse(0, 0, 56 * sf, 66 * sf, 0, 0, Math.PI * 2);
  ctx.fill();

  // Kufi cap
  ctx.fillStyle = '#f8fafc';
  roundRectPath(ctx, -50 * sf, -76 * sf, 100 * sf, 38 * sf, 14 * sf);
  ctx.fill();
  ctx.fillStyle = '#f6d365';
  ctx.fillRect(-50 * sf, -45 * sf, 100 * sf, 6 * sf);

  // Glasses frames
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3.5 * sf;
  roundRectPath(ctx, -40 * sf, -18 * sf, 32 * sf, 22 * sf, 6 * sf);
  ctx.stroke();
  roundRectPath(ctx, 8 * sf, -18 * sf, 32 * sf, 22 * sf, 6 * sf);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-8 * sf, -8 * sf);
  ctx.lineTo(8 * sf, -8 * sf);
  ctx.stroke();

  // Eyes (with natural periodic blinking!)
  ctx.fillStyle = '#0f172a';
  if (isBlinking) {
    ctx.lineWidth = 3 * sf;
    ctx.beginPath();
    ctx.moveTo(-32 * sf, -7 * sf);
    ctx.lineTo(-16 * sf, -7 * sf);
    ctx.moveTo(16 * sf, -7 * sf);
    ctx.lineTo(32 * sf, -7 * sf);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-24 * sf, -7 * sf, 4.5 * sf, 0, Math.PI * 2);
    ctx.arc(24 * sf, -7 * sf, 4.5 * sf, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beard + gentle smile
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, 20 * sf, 48 * sf, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5 * sf;
  ctx.beginPath();
  ctx.arc(0, 24 * sf, 14 * sf, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // Typing Hands
  const leftHandY = -8 * sf + Math.sin(timeSec * 14) * 5 * sf;
  const rightHandY = -8 * sf + Math.cos(timeSec * 15) * 5 * sf;
  ctx.fillStyle = '#eab68d';
  ctx.beginPath();
  ctx.arc(-52 * sf, leftHandY, 14 * sf, 0, Math.PI * 2);
  ctx.arc(52 * sf, rightHandY, 14 * sf, 0, Math.PI * 2);
  ctx.fill();

  // Laptop Base & Glowing Lid
  ctx.fillStyle = '#cbd5e1';
  roundRectPath(ctx, -140 * sf, -2 * sf, 280 * sf, 20 * sf, 8 * sf);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  roundRectPath(ctx, -125 * sf, -110 * sf, 250 * sf, 110 * sf, 12 * sf);
  ctx.fill();
  ctx.strokeStyle = '#61DE8A';
  ctx.lineWidth = 3 * sf;
  ctx.stroke();
  // Emblem on back of laptop lid
  ctx.fillStyle = '#f6d365';
  ctx.beginPath();
  ctx.arc(0, -56 * sf, 16 * sf, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Floating Live-Typing Code Card below desk
  const codeText =
    opts.data.codeSnippet ||
    `async function buildForUmmah() {\n  const niyyah = "Sincere";\n  return deployWithIhsaan(niyyah);\n}`;
  const typedLen = Math.min(codeText.length, Math.floor(timeSec * 24));
  const visibleCode = codeText.slice(0, typedLen) + (Math.floor(timeSec * 2) % 2 === 0 ? '|' : '');

  ctx.save();
  const cardW = width * 0.82;
  const cardH = 195 * sf;
  const cardX = (width - cardW) / 2;
  const cardY = height * 0.64;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 20 * sf);
  ctx.fillStyle = 'rgba(18, 19, 25, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(97, 222, 138, 0.45)';
  ctx.lineWidth = 2 * sf;
  ctx.stroke();

  ctx.font = `500 ${Math.round(23 * sf)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#61DE8A';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  visibleCode.split('\n').slice(0, 5).forEach((ln, idx) => {
    ctx.fillText(ln, cardX + 28 * sf, cardY + 26 * sf + idx * 34 * sf);
  });
  ctx.restore();

  // Headline
  const hlSt = evaluateTargetAtTime(opts.parsedScript, 'headline', timeSec);
  ctx.save();
  ctx.globalAlpha = hlSt.opacity;
  ctx.font = `700 ${Math.round(52 * sf)}px "Sora", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(opts.data.headline || 'Code With Purpose & Ihsaan', width * 0.5, height * 0.22);
  ctx.restore();

  drawBadgeAndCTA(ctx, opts, timeSec, width, height);
}

/**
 * Template B: "Ayah & Algorithm" (Split Screen)
 */
export function renderAyahAlgorithmFrame(
  ctx: CanvasRenderingContext2D,
  opts: BroadcastRenderOptions,
  timeSec: number,
  width: number,
  height: number,
) {
  const sf = width / 1080;

  // Top Half (Calligraphy)
  const topGrad = ctx.createLinearGradient(0, 0, width, height * 0.5);
  topGrad.addColorStop(0, '#132a24');
  topGrad.addColorStop(1, '#1e3a5f');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, height * 0.5);

  // Bottom Half (Algorithm Network Graph)
  const botGrad = ctx.createLinearGradient(0, height * 0.5, width, height);
  botGrad.addColorStop(0, '#0f1224');
  botGrad.addColorStop(1, '#1b1738');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, height * 0.5, width, height * 0.5);

  // Split Seam Glow
  const seamPulse = 0.65 + 0.35 * Math.sin(timeSec * 3.2);
  ctx.fillStyle = `rgba(246, 211, 101, ${seamPulse})`;
  ctx.fillRect(width * 0.08, height * 0.5 - 2 * sf, width * 0.84, 4 * sf);

  // Progressive "Self-Drawing" Calligraphy Reveal (RTL clip sweep)
  const revealFrac = Math.min(1, timeSec / 2.6);
  ctx.save();
  const clipW = width * 0.86 * revealFrac;
  ctx.beginPath();
  ctx.rect(width * 0.93 - clipW, height * 0.21, clipW, 240 * sf);
  ctx.clip();

  ctx.shadowColor = '#f6d365';
  ctx.shadowBlur = 18 * sf;
  ctx.font = `700 ${Math.round(58 * sf)}px "${opts.data.arabicFont || 'Amiri Quran'}", "Amiri Quran", "Amiri", serif`;
  ctx.fillStyle = '#f6d365';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    wrapRtl(
      opts.data.arabicText || 'وَاعْتَصِمُوا بِحَبْلِ اللَّهِ جَمِيعًا',
      opts.data.uthmaniLock !== false,
    ),
    width * 0.5,
    height * 0.31,
  );
  ctx.direction = 'ltr';
  ctx.restore();

  // Headline & Subtitle above seam
  ctx.save();
  ctx.font = `700 ${Math.round(44 * sf)}px "Sora", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(opts.data.headline || 'Connected Like One Body', width * 0.5, height * 0.415);
  ctx.font = `400 ${Math.round(25 * sf)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#C5C5D5';
  ctx.fillText(opts.data.subtitle || 'Quranic unity mirrored in network graphs', width * 0.5, height * 0.46);
  ctx.restore();

  // Network Graph ("Ummah Connection") in bottom half
  const nodes = [
    { x: 0.5, y: 0.65, core: true },
    { x: 0.25, y: 0.58, core: false },
    { x: 0.75, y: 0.58, core: false },
    { x: 0.2, y: 0.72, core: false },
    { x: 0.8, y: 0.72, core: false },
    { x: 0.36, y: 0.77, core: false },
    { x: 0.64, y: 0.77, core: false },
  ];
  const edges: [number, number][] = [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
    [0, 5],
    [0, 6],
    [1, 3],
    [2, 4],
    [3, 5],
    [5, 6],
    [6, 4],
  ];

  // Draw edges & traveling packets synced to reveal
  edges.forEach(([a, b], idx) => {
    const na = nodes[a];
    const nb = nodes[b];
    const x1 = na.x * width;
    const y1 = na.y * height;
    const x2 = nb.x * width;
    const y2 = nb.y * height;

    ctx.strokeStyle = 'rgba(185, 195, 255, 0.28)';
    ctx.lineWidth = 2.5 * sf;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const p = (timeSec * 0.8 + idx * 0.19) % 1;
    const px = x1 + (x2 - x1) * p;
    const py = y1 + (y2 - y1) * p;
    ctx.fillStyle = idx % 2 === 0 ? '#61DE8A' : '#f6d365';
    ctx.beginPath();
    ctx.arc(px, py, 5.5 * sf, 0, Math.PI * 2);
    ctx.fill();
  });

  // Draw pulsing nodes
  nodes.forEach((n, idx) => {
    const nx = n.x * width;
    const ny = n.y * height;
    const pulse = 1 + 0.16 * Math.sin(timeSec * 3.8 + idx * 0.9);
    const rad = (n.core ? 28 : 16) * sf * pulse;

    ctx.fillStyle = n.core ? 'rgba(246, 211, 101, 0.22)' : 'rgba(97, 222, 138, 0.18)';
    ctx.beginPath();
    ctx.arc(nx, ny, rad * 1.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = n.core ? '#f6d365' : '#B9C3FF';
    ctx.beginPath();
    ctx.arc(nx, ny, rad, 0, Math.PI * 2);
    ctx.fill();
  });

  drawBadgeAndCTA(ctx, opts, timeSec, width, height);
}

/**
 * Template C: "The Halal Tech Stack" (Isometric 3D Blocks + Impact Thud)
 */
export function renderHalalTechStackFrame(
  ctx: CanvasRenderingContext2D,
  opts: BroadcastRenderOptions,
  timeSec: number,
  width: number,
  height: number,
) {
  const sf = width / 1080;

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#121319');
  bg.addColorStop(1, '#1e293b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const stackLabels =
    opts.data.stackItems && opts.data.stackItems.length > 0
      ? opts.data.stackItems
      : ['Python · AI', 'React · UI', 'TypeScript', 'FFmpeg 60fps', 'Ethical Data'];

  const colors = ['#3953BD', '#006D37', '#764ba2', '#b45309', '#0f766e'];

  // Subtle camera impact shake when a block lands
  let impactShakeY = 0;
  stackLabels.forEach((_lbl, idx) => {
    const landTime = 0.45 + idx * 0.55 + 0.42;
    const dtLand = timeSec - landTime;
    if (dtLand >= 0 && dtLand < 0.25) {
      impactShakeY += Math.sin(dtLand * 45) * (1 - dtLand / 0.25) * 8 * sf;
    }
  });

  ctx.save();
  ctx.translate(0, impactShakeY);

  // Headline
  ctx.font = `700 ${Math.round(52 * sf)}px "Sora", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(opts.data.headline || 'Ethical Engineering Stack', width * 0.5, height * 0.22);

  // Draw Isometric Blocks bottom-up
  const baseX = width * 0.5;
  const baseY = height * 0.72;
  const isoW = 240 * sf;
  const isoH = 74 * sf;
  const blockDepth = 64 * sf;

  stackLabels.forEach((label, idx) => {
    const dropStart = 0.45 + idx * 0.55;
    const dropDur = 0.42;
    const raw = (timeSec - dropStart) / dropDur;
    if (raw < 0) return;

    const p = Math.min(1, raw);
    const easeOut = 1 - Math.pow(1 - p, 3);
    const targetY = baseY - idx * (blockDepth * 0.92);
    const curY = targetY - (1 - easeOut) * 320 * sf;
    const col = colors[idx % colors.length];

    // Impact Thud Ring
    const dtAfter = timeSec - (dropStart + dropDur);
    if (dtAfter >= 0 && dtAfter < 0.7) {
      const ringP = dtAfter / 0.7;
      ctx.save();
      ctx.globalAlpha = (1 - ringP) * 0.85;
      ctx.strokeStyle = '#f6d365';
      ctx.lineWidth = 4 * sf;
      ctx.beginPath();
      ctx.ellipse(
        baseX,
        targetY + 25 * sf,
        (isoW * 0.9 + ringP * 140 * sf),
        (isoH * 0.7 + ringP * 48 * sf),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }

    // Left Face
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(baseX - isoW, curY);
    ctx.lineTo(baseX, curY + isoH);
    ctx.lineTo(baseX, curY + isoH + blockDepth);
    ctx.lineTo(baseX - isoW, curY + blockDepth);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.45)';
    ctx.lineWidth = 2 * sf;
    ctx.stroke();

    // Right Face
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.moveTo(baseX, curY + isoH);
    ctx.lineTo(baseX + isoW, curY);
    ctx.lineTo(baseX + isoW, curY + blockDepth);
    ctx.lineTo(baseX, curY + isoH + blockDepth);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();

    // Top Diamond Face + Islamic Star Pattern
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(baseX, curY - isoH);
    ctx.lineTo(baseX + isoW, curY);
    ctx.lineTo(baseX, curY + isoH);
    ctx.lineTo(baseX - isoW, curY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f6d365';
    ctx.stroke();

    // Label on Top Face
    ctx.font = `700 ${Math.round(30 * sf)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, baseX, curY);
  });

  ctx.restore();
  drawBadgeAndCTA(ctx, opts, timeSec, width, height);
}

/**
 * Template D: "Masjid of the Future" (Circuit Board + Glowing Minaret)
 */
export function renderMasjidFutureFrame(
  ctx: CanvasRenderingContext2D,
  opts: BroadcastRenderOptions,
  timeSec: number,
  width: number,
  height: number,
) {
  const sf = width / 1080;

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#070a14');
  bg.addColorStop(0.55, '#0f172a');
  bg.addColorStop(1, '#121319');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle PCB Grid
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.08)';
  ctx.lineWidth = 1;
  const grid = 48 * sf;
  for (let x = 0; x < width; x += grid) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += grid) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const cx = width * 0.5;
  const baseY = height * 0.7;

  // Circuit paths forming Masjid silhouette
  const traces: [number, number][][] = [
    // Left Minaret PCB trace
    [
      [cx - 280 * sf, baseY],
      [cx - 280 * sf, baseY - 260 * sf],
      [cx - 255 * sf, baseY - 295 * sf],
      [cx - 230 * sf, baseY - 260 * sf],
      [cx - 230 * sf, baseY],
    ],
    // Right Minaret PCB trace
    [
      [cx + 230 * sf, baseY],
      [cx + 230 * sf, baseY - 260 * sf],
      [cx + 255 * sf, baseY - 295 * sf],
      [cx + 280 * sf, baseY - 260 * sf],
      [cx + 280 * sf, baseY],
    ],
    // Central Dome Circuit
    [
      [cx - 190 * sf, baseY],
      [cx - 190 * sf, baseY - 140 * sf],
      [cx - 110 * sf, baseY - 250 * sf],
      [cx, baseY - 340 * sf],
      [cx + 110 * sf, baseY - 250 * sf],
      [cx + 190 * sf, baseY - 140 * sf],
      [cx + 190 * sf, baseY],
    ],
    // Central Mihrab Portal Circuit up to Finial
    [
      [cx - 60 * sf, baseY],
      [cx - 60 * sf, baseY - 110 * sf],
      [cx, baseY - 170 * sf],
      [cx + 60 * sf, baseY - 110 * sf],
      [cx + 60 * sf, baseY],
    ],
  ];

  // Draw PCB trace lines & solder pads
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traces.forEach((pts, tIdx) => {
    ctx.strokeStyle = 'rgba(97, 222, 138, 0.35)';
    ctx.lineWidth = 4 * sf;
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Animated electricity light packet traveling along trace
    const totalSegs = pts.length - 1;
    const progress = ((timeSec * 0.55 + tIdx * 0.2) % 1) * totalSegs;
    const segIdx = Math.min(totalSegs - 1, Math.floor(progress));
    const localT = progress - segIdx;
    const [ax, ay] = pts[segIdx];
    const [bx, by] = pts[segIdx + 1];
    const lx = ax + (bx - ax) * localT;
    const ly = ay + (by - ay) * localT;

    ctx.save();
    ctx.shadowColor = '#60a5fa';
    ctx.shadowBlur = 22 * sf;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lx, ly, 7.5 * sf, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Solder pad nodes
    pts.forEach(([px, py]) => {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2.5 * sf;
      ctx.beginPath();
      ctx.arc(px, py, 6 * sf, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  });

  // Glowing Minaret & Dome Finial Beacon
  const beaconPulse = 0.6 + 0.4 * Math.sin(timeSec * 4.2);
  const beaconPoints = [
    [cx, baseY - 365 * sf],
    [cx - 255 * sf, baseY - 315 * sf],
    [cx + 255 * sf, baseY - 315 * sf],
  ];
  beaconPoints.forEach(([bx, by], idx) => {
    const rad = (idx === 0 ? 110 : 64) * sf;
    const g = ctx.createRadialGradient(bx, by, 2 * sf, bx, by, rad);
    g.addColorStop(0, `rgba(246, 211, 101, ${0.85 * beaconPulse})`);
    g.addColorStop(1, 'rgba(246, 211, 101, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(bx, by, (idx === 0 ? 12 : 8) * sf, 0, Math.PI * 2);
    ctx.fill();
  });

  // Title & Arabic Caption
  ctx.font = `700 ${Math.round(52 * sf)}px "Sora", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(opts.data.headline || 'Masjid of the Future', cx, height * 0.23);

  ctx.font = `700 ${Math.round(44 * sf)}px "${opts.data.arabicFont || 'Amiri Quran'}", "Amiri Quran", "Scheherazade New", serif`;
  ctx.fillStyle = '#f6d365';
  ctx.direction = 'rtl';
  ctx.fillText(
    wrapRtl(
      opts.data.arabicText || 'فِي بُيُوتٍ أَذِنَ اللَّهُ أَن تُرْفَعَ',
      opts.data.uthmaniLock !== false,
    ),
    cx,
    height * 0.75,
  );
  ctx.direction = 'ltr';

  drawBadgeAndCTA(ctx, opts, timeSec, width, height);
}

/**
 * Template E: "Prompt-to-Reel" (Dynamic Minimalist + Sentiment Particles)
 */
export function renderPromptToReelFrame(
  ctx: CanvasRenderingContext2D,
  opts: BroadcastRenderOptions,
  timeSec: number,
  width: number,
  height: number,
) {
  const sf = width / 1080;
  const promptText = opts.data.promptText || opts.data.headline || 'Build ethical AI with Barakah';
  const analysis = analyzePromptForReel(promptText, opts.data.sentimentOverride || 'auto');

  // Sentiment-driven clean minimalist background
  const bg = ctx.createLinearGradient(0, 0, width * 0.3, height);
  bg.addColorStop(0, analysis.bgTintStart);
  bg.addColorStop(1, analysis.bgTintEnd);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Sentiment Glow
  const glow = ctx.createRadialGradient(width * 0.5, height * 0.45, 0, width * 0.5, height * 0.45, width * 0.65);
  glow.addColorStop(0, analysis.glowColor);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Floating Sentiment Particles (Green for positive, Blue for tech, Gold for balanced)
  for (let i = 0; i < 36; i += 1) {
    const px = (((i * 157) % 100) / 100) * width + Math.sin(timeSec * 1.3 + i) * 24 * sf;
    const py = (((1 - ((timeSec * (0.05 + (i % 4) * 0.015) + i * 0.11) % 1.1)) + 1.1) % 1.1) * height;
    const r = (3.5 + (i % 4) * 2) * sf;
    ctx.fillStyle = i % 2 === 0 ? analysis.particlePrimary : analysis.particleSecondary;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Sentiment readout
  ctx.font = `600 ${Math.round(24 * sf)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = analysis.particlePrimary;
  ctx.textAlign = 'center';
  ctx.fillText(analysis.label, width * 0.5, height * 0.24);

  // Staggered Dynamic Kinetic Prompt Words
  const words = analysis.headlineWords;
  const perRow = 3;
  const rows: string[][] = [];
  for (let i = 0; i < words.length; i += perRow) {
    rows.push(words.slice(i, i + perRow));
  }

  let wordIdxGlobal = 0;
  rows.forEach((row, rIdx) => {
    const y = height * (0.37 + rIdx * 0.075);
    const lineText = row.join(' ');
    ctx.font = `700 ${Math.round(58 * sf)}px "Sora", sans-serif`;
    const totalW = ctx.measureText(lineText).width;
    let cursorX = width * 0.5 - totalW / 2;

    row.forEach((w) => {
      const appearAt = 0.25 + wordIdxGlobal * 0.16;
      const p = Math.max(0, Math.min(1, (timeSec - appearAt) / 0.4));
      const eased = 1 - Math.pow(1 - p, 3);
      const ww = ctx.measureText(`${w} `).width;

      if (eased > 0.01) {
        ctx.save();
        ctx.globalAlpha = eased;
        ctx.fillStyle = wordIdxGlobal % 3 === 1 ? analysis.particlePrimary : '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(w, cursorX, y + (1 - eased) * 24 * sf);
        ctx.restore();
      }
      cursorX += ww;
      wordIdxGlobal += 1;
    });
  });

  // Companion Arabic
  ctx.font = `700 ${Math.round(52 * sf)}px "${opts.data.arabicFont || 'Amiri Quran'}", "Amiri Quran", "Amiri", serif`;
  ctx.fillStyle = '#f6d365';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillText(
    wrapRtl(
      opts.data.arabicText || analysis.arabicCompanion,
      opts.data.uthmaniLock !== false,
    ),
    width * 0.5,
    height * 0.7,
  );
  ctx.direction = 'ltr';

  drawBadgeAndCTA(ctx, opts, timeSec, width, height);
}
