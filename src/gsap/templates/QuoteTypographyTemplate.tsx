import { forwardRef, useImperativeHandle } from 'react';
import { useTemplateContext } from '../TemplateContext';
import { useGSAPTimeline, type GSAPTimelineControls } from '../useGSAPTimeline';
import styles from './QuoteTypography.module.css';

export const QuoteTypographyTemplate = forwardRef<GSAPTimelineControls>(
  function QuoteTypographyTemplate(_, ref) {
    const { data, theme, durationSec } = useTemplateContext();
    const words = data.headline.split(/\s+/).filter(Boolean);

    const controls = useGSAPTimeline({
      durationSec,
      autoPlay: true,
      deps: [data.headline, data.arabicText, data.badge, data.handle],
      buildTimeline: (tl, root) => {
        const badge = root.querySelector('[data-anim="badge"]');
        const frame = root.querySelector('[data-anim="frame"]');
        const arabic = root.querySelector('[data-anim="arabic"]');
        const wordEls = root.querySelectorAll('[data-anim="word"]');
        const handle = root.querySelector('[data-anim="handle"]');

        tl.fromTo(
          badge,
          { opacity: 0, y: -14, scale: 0.9 },
          { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.6)' },
          0.1,
        );
        tl.fromTo(
          frame,
          { opacity: 0, scale: 0.92 },
          { opacity: 1, scale: 1, duration: 0.7, ease: 'power3.out' },
          0.2,
        );
        tl.fromTo(
          arabic,
          { opacity: 0, y: 20, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.85, ease: 'power3.out' },
          0.45,
        );
        if (wordEls.length > 0) {
          tl.fromTo(
            wordEls,
            { opacity: 0, y: 22, scale: 0.88 },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.55,
              stagger: 0.11,
              ease: 'back.out(1.4)',
            },
            0.9,
          );
        }
        tl.fromTo(
          handle,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' },
          1.6,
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
          <div data-anim="badge" className={styles.badgeSlot}>
            <span
              className="inline-block rounded-full px-3.5 py-1 text-[11px] font-extrabold tracking-wider uppercase shadow-md whitespace-nowrap"
              style={{ backgroundColor: theme.accentSecondary, color: '#ffffff' }}
            >
              {data.badge}
            </span>
          </div>

          <div data-anim="frame" className={styles.glowFrame} />

          <div data-anim="arabic" className={styles.arabicCalligraphy}>
            <p
              className="text-[28px] font-bold"
              style={{
                fontFamily: `"${data.arabicFont}", serif`,
                color: theme.accentPrimary,
                textShadow: '0 0 22px rgba(246, 211, 101, 0.45)',
              }}
            >
              {data.arabicText}
            </p>
          </div>

          <div className={styles.staggerQuote}>
            {words.map((word, idx) => (
              <span
                key={`${word}-${idx}`}
                data-anim="word"
                className={`${styles.wordToken} text-[19px] leading-snug font-extrabold`}
                style={{ color: theme.textPrimary }}
              >
                {word}
              </span>
            ))}
          </div>

          <div data-anim="handle" className={styles.handleSlot}>
            <span
              className="inline-block rounded-full px-4 py-1.5 text-xs font-extrabold shadow-lg whitespace-nowrap"
              style={{ backgroundColor: theme.cardBg, color: theme.cardText }}
            >
              {data.handle || data.ctaLabel}
            </span>
          </div>
        </div>
      </div>
    );
  },
);
