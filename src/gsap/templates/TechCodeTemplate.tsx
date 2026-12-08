import { forwardRef, useImperativeHandle } from 'react';
import { useTemplateContext } from '../TemplateContext';
import { useGSAPTimeline, type GSAPTimelineControls } from '../useGSAPTimeline';
import styles from './TechCode.module.css';

function tokenizeLine(line: string): { text: string; color: string }[] {
  const parts = line.split(/(\bdef\b|\bconst\b|\breturn\b|\bimport\b|\bfrom\b|\basync\b|\bawait\b|"[^"]*"|'[^']*'|\(|\)|:)/g);
  return parts.filter(Boolean).map((tok) => {
    if (/^(def|const|return|import|from|async|await)$/.test(tok)) {
      return { text: tok, color: '#f6d365' };
    }
    if (/^(".*"|'.*')$/.test(tok)) {
      return { text: tok, color: '#4ade80' };
    }
    if (/^[():]$/.test(tok)) {
      return { text: tok, color: '#f472b6' };
    }
    return { text: tok, color: '#a5f3fc' };
  });
}

export const TechCodeTemplate = forwardRef<GSAPTimelineControls>(
  function TechCodeTemplate(_, ref) {
    const { data, theme, durationSec } = useTemplateContext();
    const codeLines = data.codeSnippet.split('\n');

    const controls = useGSAPTimeline({
      durationSec,
      autoPlay: true,
      deps: [data.headline, data.codeSnippet, data.arabicText, data.ctaLabel],
      buildTimeline: (tl, root) => {
        const header = root.querySelector('[data-anim="header"]');
        const terminal = root.querySelector('[data-anim="terminal"]');
        const chars = root.querySelectorAll('[data-anim="char"]');
        const arabic = root.querySelector('[data-anim="arabic"]');
        const cta = root.querySelector('[data-anim="cta"]');

        tl.fromTo(
          header,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.65, ease: 'power3.out' },
          0.1,
        );
        tl.fromTo(
          terminal,
          { opacity: 0, y: 24, scale: 0.94 },
          { opacity: 1, y: 0, scale: 1, duration: 0.65, ease: 'power3.out' },
          0.3,
        );
        if (chars.length > 0) {
          const totalTyping = Math.min(3.5, Math.max(1.2, durationSec * 0.45));
          tl.fromTo(
            chars,
            { opacity: 0 },
            {
              opacity: 1,
              duration: 0.02,
              stagger: totalTyping / Math.max(1, chars.length),
              ease: 'none',
            },
            0.7,
          );
        }
        tl.fromTo(
          arabic,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' },
          1.4,
        );
        tl.fromTo(
          cta,
          { opacity: 0, scale: 0.9 },
          { opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(1.5)' },
          1.7,
        );
      },
    });

    useImperativeHandle(ref, () => controls, [controls]);

    return (
      <div
        ref={controls.containerRef}
        className={styles.stage}
        style={{
          background: `linear-gradient(155deg, ${theme.bgStart} 0%, ${theme.bgEnd} 100%)`,
        }}
      >
        <div className={styles.safeZone}>
          <div data-anim="header" className={styles.headerSlot}>
            <span
              className="mb-2 inline-block rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wider uppercase"
              style={{ backgroundColor: theme.accentSecondary, color: '#ffffff' }}
            >
              {data.badge}
            </span>
            <h2
              className="text-[24px] leading-tight font-extrabold"
              style={{ color: theme.textPrimary }}
            >
              {data.headline}
            </h2>
            <p className="mt-1 text-xs font-medium text-white/80">
              {data.subtitle}
            </p>
          </div>

          <div data-anim="terminal" className={styles.terminalCard}>
            <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-mono text-[10px] font-bold text-[#f6d365]">
                {data.codeLanguage || 'serve_ummah.py'}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                UTF-8 · 60fps
              </span>
            </div>
            <div className="space-y-1">
              {codeLines.map((line, lIdx) => (
                <div key={lIdx} className={styles.codeLine}>
                  {tokenizeLine(line).map((tok, tIdx) =>
                    tok.text.split('').map((ch, cIdx) => (
                      <span
                        key={`${lIdx}-${tIdx}-${cIdx}`}
                        data-anim="char"
                        style={{ color: tok.color }}
                      >
                        {ch}
                      </span>
                    )),
                  )}
                </div>
              ))}
            </div>
          </div>

          <div data-anim="arabic" className={styles.arabicTag}>
            <p
              className="text-[24px] font-bold"
              style={{
                fontFamily: `"${data.arabicFont}", serif`,
                color: theme.accentPrimary,
              }}
            >
              {data.arabicText}
            </p>
          </div>

          <div data-anim="cta" className={styles.ctaSlot}>
            <div
              className="rounded-full px-4 py-1.5 text-xs font-extrabold shadow-lg whitespace-nowrap"
              style={{ backgroundColor: theme.cardBg, color: theme.cardText }}
            >
              {data.ctaLabel}
            </div>
          </div>
        </div>
      </div>
    );
  },
);
