import type { ProjectDocument } from '../types/animator';

export type KaraokeStyleId = 'karaoke-gold' | 'emerald-spot' | 'editorial-bar';
export type KaraokeTypographyId = 'bold-sans' | 'editorial-serif' | 'studio-mono';
export type CaptionSourceMode = 'script' | 'bilingual' | 'custom';

export interface CaptionWord {
  text: string;
  startSec: number;
  endSec: number;
  isArabic: boolean;
}

export interface CaptionCue {
  id: number;
  startSec: number;
  endSec: number;
  text: string;
  isRtl: boolean;
  words: CaptionWord[];
}

export interface GenerateAutoCaptionsOptions {
  arabicText?: string;
  sourceMode?: CaptionSourceMode;
  customText?: string;
  voiceSpeed?: number;
  uthmaniLock?: boolean;
  timingOffsetSec?: number;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function containsArabic(text: string): boolean {
  return ARABIC_CHAR_RE.test(text);
}

function getWordSpeechWeight(word: string): number {
  const clean = word.replace(/[^\p{L}\p{N}]/gu, '');
  const base = Math.max(2, clean.length);
  if (/[.!?؟۔]$/.test(word)) return base + 3.2;
  if (/[,،؛;:]$/.test(word)) return base + 1.6;
  return base;
}

function applyTimingOffsetToCues(
  cues: CaptionCue[],
  offsetSec: number,
  maxDurationSec: number,
): CaptionCue[] {
  const clampedOffset = Math.max(
    -2.0,
    Math.min(2.0, Number.isFinite(offsetSec) ? offsetSec : 0),
  );
  if (Math.abs(clampedOffset) < 0.001) return cues;
  const ceiling = Math.max(1, maxDurationSec + 2.0);

  return cues
    .map((cue) => {
      const startSec = Number(
        Math.max(0, Math.min(ceiling - 0.1, cue.startSec + clampedOffset)).toFixed(3),
      );
      const endSec = Number(
        Math.max(startSec + 0.12, Math.min(ceiling, cue.endSec + clampedOffset)).toFixed(3),
      );
      const words: CaptionWord[] = cue.words.map((w, idx) => {
        const wStart = Number(
          Math.max(startSec, Math.min(endSec - 0.04, w.startSec + clampedOffset)).toFixed(3),
        );
        const wEnd =
          idx === cue.words.length - 1
            ? endSec
            : Number(
                Math.max(wStart + 0.03, Math.min(endSec, w.endSec + clampedOffset)).toFixed(3),
              );
        return { ...w, startSec: wStart, endSec: wEnd };
      });
      return { ...cue, startSec, endSec, words };
    })
    .filter((cue) => cue.endSec > cue.startSec);
}

/**
 * Generates phrase-level captions enriched with syllable/character-weighted
 * word timestamps and optional timing offset for real-time kinetic karaoke highlighting.
 */
export function generateAutoCaptions(
  promptText: string,
  headline: string,
  durationSec: number,
  options: GenerateAutoCaptionsOptions = {},
): CaptionCue[] {
  const sourceMode = options.sourceMode ?? 'script';
  const speed = Math.max(0.7, Math.min(1.4, options.voiceSpeed ?? 1.0));
  const arabicLine = (options.arabicText || '').trim();
  const baseNarrative = (
    promptText ||
    headline ||
    'Faith and technology serving humanity with ihsaan'
  )
    .replace(/\s+/g, ' ')
    .trim();

  const segments: string[] = [];
  if (sourceMode === 'custom' && (options.customText || '').trim()) {
    segments.push(
      ...(options.customText || '')
        .split(/\r?\n+/)
        .map((l) => l.trim())
        .filter(Boolean),
    );
  } else if (sourceMode === 'bilingual') {
    if (arabicLine) segments.push(arabicLine);
    if (baseNarrative) segments.push(baseNarrative);
  } else {
    segments.push(baseNarrative);
  }

  const rawPhrases: string[][] = [];
  for (const seg of segments) {
    const tokens = seg.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const chunkSize = tokens.length <= 6 ? 2 : containsArabic(seg) ? 3 : 3;
    for (let i = 0; i < tokens.length; i += chunkSize) {
      rawPhrases.push(tokens.slice(i, i + chunkSize));
    }
  }

  if (rawPhrases.length === 0) return [];

  const startOffset = Math.min(0.55, durationSec * 0.08);
  const endPadding = Math.min(0.55, durationSec * 0.08);
  const availableSpan = Math.max(1.5, durationSec - startOffset - endPadding);
  const paceSpan = Math.min(
    availableSpan,
    Math.max(1.5, availableSpan / Math.sqrt(speed)),
  );

  const phraseWeights = rawPhrases.map((phraseWords) =>
    phraseWords.reduce((sum, w) => sum + getWordSpeechWeight(w), 0),
  );
  const totalWeight = Math.max(
    1,
    phraseWeights.reduce((a, b) => a + b, 0),
  );

  let cursor = startOffset;
  const cues: CaptionCue[] = rawPhrases.map((phraseWords, idx) => {
    const phraseDur = (phraseWeights[idx] / totalWeight) * paceSpan;
    const cueStart = Number(cursor.toFixed(3));
    const cueEnd = Number((cursor + phraseDur).toFixed(3));
    cursor += phraseDur;

    const wordWeights = phraseWords.map(getWordSpeechWeight);
    const totalWordWeight = Math.max(
      1,
      wordWeights.reduce((a, b) => a + b, 0),
    );

    let wordCursor = cueStart;
    const words: CaptionWord[] = phraseWords.map((wordText, wIdx) => {
      const wordDur = (wordWeights[wIdx] / totalWordWeight) * phraseDur;
      const wStart = Number(wordCursor.toFixed(3));
      const wEnd =
        wIdx === phraseWords.length - 1
          ? cueEnd
          : Number((wordCursor + wordDur).toFixed(3));
      wordCursor += wordDur;
      return {
        text: wordText,
        startSec: wStart,
        endSec: wEnd,
        isArabic: containsArabic(wordText),
      };
    });

    const joined = phraseWords.join(' ');
    return {
      id: idx + 1,
      startSec: cueStart,
      endSec: cueEnd,
      text: joined,
      isRtl: options.uthmaniLock !== false && containsArabic(joined),
      words,
    };
  });

  return applyTimingOffsetToCues(
    cues,
    options.timingOffsetSec ?? 0,
    durationSec,
  );
}

/**
 * Fallback SRT extractor from Storyboard project scenes when no active
 * karaoke script cues are present.
 */
export function extractCaptionsFromProjectScenes(
  project: ProjectDocument,
  timingOffsetSec = 0,
): CaptionCue[] {
  const cues: CaptionCue[] = [];
  let sceneCursor = 0;
  let totalDur = 0;
  let cueId = 1;

  for (const scene of project.scenes) {
    const dur = Math.max(0.5, scene.durationSec);
    totalDur += dur;

    const textItems = scene.layers
      .filter(
        (l) =>
          l.visible &&
          (l.type === 'text' ||
            l.type === 'arabic' ||
            l.type === 'card' ||
            l.type === 'cta') &&
          Boolean((l.content || l.subContent || '').trim()),
      )
      .map((l) => ({
        text: `${l.content}${l.subContent ? ` — ${l.subContent}` : ''}`
          .replace(/\s+/g, ' ')
          .trim(),
        isRtl: Boolean(l.rtl) || containsArabic(l.content),
      }))
      .filter((item) => item.text.length > 0);

    if (textItems.length > 0) {
      const sliceDur = dur / textItems.length;
      textItems.forEach((item, idx) => {
        const startSec = Number((sceneCursor + idx * sliceDur).toFixed(3));
        const endSec = Number((sceneCursor + (idx + 1) * sliceDur).toFixed(3));
        const tokens = item.text.split(/\s+/).filter(Boolean);
        const wordWeights = tokens.map(getWordSpeechWeight);
        const totalW = Math.max(1, wordWeights.reduce((a, b) => a + b, 0));
        let wCursor = startSec;
        const words: CaptionWord[] = tokens.map((wText, wIdx) => {
          const wDur = (wordWeights[wIdx] / totalW) * sliceDur;
          const wStart = Number(wCursor.toFixed(3));
          const wEnd =
            wIdx === tokens.length - 1
              ? endSec
              : Number((wCursor + wDur).toFixed(3));
          wCursor += wDur;
          return {
            text: wText,
            startSec: wStart,
            endSec: wEnd,
            isArabic: containsArabic(wText),
          };
        });
        cues.push({
          id: cueId,
          startSec,
          endSec,
          text: item.text,
          isRtl: item.isRtl,
          words,
        });
        cueId += 1;
      });
    }

    sceneCursor += dur;
  }

  return applyTimingOffsetToCues(cues, timingOffsetSec, Math.max(1, totalDur));
}

export function getActiveCaptionAtTime(
  cues: CaptionCue[],
  timeSec: number,
): CaptionCue | null {
  for (const cue of cues) {
    if (timeSec >= cue.startSec && timeSec < cue.endSec) {
      return cue;
    }
  }
  return null;
}

function formatSrtTimestamp(sec: number): string {
  const clamped = Math.max(0, sec);
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`;
}

export function serializeCaptionsToSrt(cues: CaptionCue[]): string {
  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTimestamp(cue.startSec)} --> ${formatSrtTimestamp(cue.endSec)}\n${cue.text}\n`,
    )
    .join('\n');
}

export function drawCaptionOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  cueOrText: CaptionCue | string,
  width: number,
  height: number,
  timeSec = 0,
  styleId: KaraokeStyleId = 'karaoke-gold',
  typographyId: KaraokeTypographyId = 'bold-sans',
) {
  const cue: CaptionCue | null =
    typeof cueOrText === 'string'
      ? cueOrText
        ? {
            id: 1,
            startSec: 0,
            endSec: 999,
            text: cueOrText,
            isRtl: containsArabic(cueOrText),
            words: cueOrText.split(/\s+/).filter(Boolean).map((w) => ({
              text: w,
              startSec: 0,
              endSec: 999,
              isArabic: containsArabic(w),
            })),
          }
        : null
      : cueOrText;

  if (!cue || cue.words.length === 0) return;

  const scale = width / 1080;
  const isRtl = cue.isRtl;

  let fontSize = Math.round((isRtl ? 44 : 38) * scale);
  let fontFamily = isRtl
    ? '"Amiri Quran", "Amiri", serif'
    : '"Plus Jakarta Sans", sans-serif';

  if (typographyId === 'editorial-serif') {
    fontSize = Math.round((isRtl ? 46 : 40) * scale);
    fontFamily = isRtl
      ? '"Amiri Quran", "Amiri", serif'
      : '"Playfair Display", Georgia, serif';
  } else if (typographyId === 'studio-mono') {
    fontSize = Math.round((isRtl ? 42 : 34) * scale);
    fontFamily = isRtl
      ? '"Amiri Quran", "Amiri", serif'
      : '"JetBrains Mono", monospace';
  }

  ctx.save();
  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';

  const maxLineWidth = width * 0.76;
  const spaceGap = Math.round(
    (typographyId === 'studio-mono' ? 12 : 14) * scale,
  );

  // Measure and lay out into 1 or 2 crisp lines
  const lines: { word: CaptionWord; width: number }[][] = [[]];
  let currentLineWidth = 0;

  for (const word of cue.words) {
    const displayWord = word.isArabic ? `\u2067${word.text}\u2069` : word.text;
    const wWidth = ctx.measureText(displayWord).width;
    const lineIdx = lines.length - 1;
    const nextWidth =
      lines[lineIdx].length === 0
        ? wWidth
        : currentLineWidth + spaceGap + wWidth;

    if (nextWidth > maxLineWidth && lines[lineIdx].length > 0 && lines.length < 2) {
      lines.push([{ word, width: wWidth }]);
      currentLineWidth = wWidth;
    } else {
      lines[lineIdx].push({ word, width: wWidth });
      currentLineWidth = nextWidth;
    }
  }

  const lineWidths = lines.map((line) =>
    line.reduce(
      (sum, item, idx) => sum + item.width + (idx > 0 ? spaceGap : 0),
      0,
    ),
  );
  const widestLine = Math.max(...lineWidths, 80 * scale);
  const lineH = Math.round(
    (isRtl ? 56 : typographyId === 'editorial-serif' ? 50 : 48) * scale,
  );
  const padX = 28 * scale;
  const padY = 16 * scale;
  const boxW = Math.min(width * 0.84, widestLine + padX * 2);
  const boxH = lines.length * lineH + padY * 2;
  const bx = (width - boxW) / 2;
  const centerY = height * 0.775;
  const by = centerY - boxH / 2;
  const rad = (typographyId === 'studio-mono' ? 12 : 18) * scale;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, rad);
  ctx.fill();

  ctx.strokeStyle =
    styleId === 'emerald-spot'
      ? 'rgba(52, 211, 153, 0.58)'
      : styleId === 'editorial-bar'
        ? 'rgba(185, 195, 255, 0.5)'
        : 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.stroke();

  const firstLineCenterY = by + padY + lineH / 2;

  lines.forEach((line, lIdx) => {
    const totalLineW = lineWidths[lIdx];
    const lineY = firstLineCenterY + lIdx * lineH;
    let cursorX = isRtl
      ? width * 0.5 + totalLineW / 2
      : width * 0.5 - totalLineW / 2;

    for (const item of line) {
      const { word, width: wordW } = item;
      const wordCenterX = isRtl ? cursorX - wordW / 2 : cursorX + wordW / 2;

      const isActive = timeSec >= word.startSec && timeSec < word.endSec;
      const isSpoken = timeSec >= word.endSec;

      ctx.save();
      ctx.translate(wordCenterX, lineY);

      if (isActive) {
        if (styleId === 'emerald-spot') {
          const pillW = wordW + 14 * scale;
          const pillH = fontSize * 1.15;
          ctx.fillStyle = '#34d399';
          ctx.beginPath();
          ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 8 * scale);
          ctx.fill();
        } else if (styleId === 'karaoke-gold') {
          const pillW = wordW + 12 * scale;
          const pillH = fontSize * 1.12;
          ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
          ctx.beginPath();
          ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 8 * scale);
          ctx.fill();
        } else if (styleId === 'editorial-bar') {
          ctx.fillStyle = '#f6d365';
          ctx.fillRect(
            -wordW / 2,
            fontSize * 0.48,
            wordW,
            Math.max(2, 3.5 * scale),
          );
        }
        ctx.scale(1.06, 1.06);
      }

      if (styleId === 'emerald-spot') {
        ctx.fillStyle = isActive
          ? '#022c22'
          : isSpoken
            ? '#ffffff'
            : 'rgba(226, 232, 240, 0.58)';
      } else if (styleId === 'editorial-bar') {
        ctx.fillStyle = isActive
          ? '#ffffff'
          : isSpoken
            ? '#e2e8f0'
            : 'rgba(148, 163, 184, 0.65)';
      } else {
        ctx.fillStyle = isActive
          ? '#fbbf24'
          : isSpoken
            ? '#fef3c7'
            : 'rgba(226, 232, 240, 0.62)';
      }

      ctx.textAlign = 'center';
      ctx.direction = word.isArabic ? 'rtl' : 'ltr';
      const label = word.isArabic ? `\u2067${word.text}\u2069` : word.text;
      ctx.fillText(label, 0, 0);
      ctx.restore();

      cursorX = isRtl
        ? cursorX - (wordW + spaceGap)
        : cursorX + (wordW + spaceGap);
    }
  });

  ctx.restore();
}
