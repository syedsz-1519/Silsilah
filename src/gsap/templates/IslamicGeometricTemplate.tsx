import { useImperativeHandle, forwardRef } from 'react';
import { useTemplateContext } from '../TemplateContext';
import { useGSAPTimeline, type GSAPTimelineControls } from '../useGSAPTimeline';
import styles from './IslamicGeometric.module.css';

export const IslamicGeometricTemplate = forwardRef<
  GSAPTimelineControls,
  { onStateSync?: (time: number, duration: number, playing: boolean, reversed: boolean) => void }
>(function IslamicGeometricTemplate({ onStateSync }, ref) {
  const { data, theme, durationSec } = useTemplateContext();

  const controls = useGSAPTimeline({
    durationSec,
    autoPlay: true,
    deps: [data.headline, data.arabicText, data.badge, data.ctaLabel],
    buildTimeline: (tl, root) => {
      const mandala = root.querySelector('[data-anim="mandala"]');
      const rings = root.querySelectorAll('[data-anim="ring"]');
      const badge = root.querySelector('[data-anim="badge"]');
      const title = root.querySelector('[data-anim="title"]');
      const arabic = root.querySelector('[data-anim="arabic"]');
      const cta = root.querySelector('[data-anim="cta"]');

      tl.fromTo(
        mandala,
        { opacity: 0, scale: 0.72, rotation: -35 },
        { opacity: 0.34, scale: 1, rotation: 0, duration: 1.4, ease: 'power3.out' },
        0,
      );
      tl.to(
        mandala,
        { rotation: 180, duration: Math.max(4, durationSec - 0.5), ease: 'none' },
        0.4,
      );
      tl.fromTo(
        rings,
        { opacity: 0, scale: 0.85 },
        { opacity: 0.65, scale: 1, duration: 0.9, stagger: 0.18, ease: 'power2.out' },
        0.25,
      );
      tl.fromTo(
        badge,
        { opacity: 0, y: -18, scale: 0.9 },
        { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'back.out(1.6)' },
        0.35,
      );
      tl.fromTo(
        title,
        { opacity: 0, y: 26, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.75, ease: 'power3.out' },
        0.55,
      );
      tl.fromTo(
        arabic,
        { opacity: 0, y: 22 },
        { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' },
        0.85,
      );
      tl.fromTo(
        cta,
        { opacity: 0, y: 18, scale: 0.92 },
        { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(1.5)' },
        1.15,
      );
    },
  });

  useImperativeHandle(ref, () => controls, [controls]);

  if (onStateSync) {
    // State updates are read via controls by parent
  }

  return (
    <div
      ref={controls.containerRef}
      className={styles.stage}
      style={{
        background: `linear-gradient(155deg, ${theme.bgStart} 0%, ${theme.bgEnd} 100%)`,
      }}
    >
      <div className={styles.safeZone}>
        <div data-anim="mandala" className={styles.mandalaLayer}>
          <svg viewBox="0 0 400 400" className="h-full w-full" fill="none">
            <g stroke={theme.accentPrimary} strokeWidth="2.2">
              <polygon
                data-anim="ring"
                points="200,18 242,138 368,138 266,214 306,336 200,262 94,336 134,214 32,138 158,138"
              />
              <rect
                data-anim="ring"
                x="88"
                y="88"
                width="224"
                height="224"
                transform="rotate(45 200 200)"
              />
              <rect data-anim="ring" x="88" y="88" width="224" height="224" />
              <circle data-anim="ring" cx="200" cy="200" r="168" strokeDasharray="8 8" />
              <circle data-anim="ring" cx="200" cy="200" r="78" />
            </g>
          </svg>
        </div>

        <div data-anim="badge" className={styles.badgeSlot}>
          <span
            className="inline-block rounded-full px-3.5 py-1 text-[11px] font-extrabold tracking-wider uppercase shadow-lg whitespace-nowrap"
            style={{ backgroundColor: theme.accentSecondary, color: '#ffffff' }}
          >
            {data.badge}
          </span>
        </div>

        <div data-anim="title" className={styles.titleSlot}>
          <h2
            className="text-[28px] leading-[1.14] font-extrabold tracking-tight"
            style={{ color: theme.textPrimary, textShadow: '0 6px 24px rgba(0,0,0,0.35)' }}
          >
            {data.headline}
          </h2>
          <p className="mt-2.5 text-[13px] font-semibold text-white/85">
            {data.subtitle}
          </p>
        </div>

        <div data-anim="arabic" className={styles.arabicSlot}>
          <p
            className="text-[28px] font-bold"
            style={{
              fontFamily: `"${data.arabicFont}", serif`,
              color: theme.accentPrimary,
              textShadow: '0 4px 18px rgba(246, 211, 101, 0.35)',
            }}
          >
            {data.arabicText}
          </p>
        </div>

        <div data-anim="cta" className={styles.ctaSlot}>
          <div
            className="rounded-full px-5 py-2 text-xs font-extrabold shadow-xl whitespace-nowrap"
            style={{ backgroundColor: theme.cardBg, color: theme.cardText }}
          >
            {data.ctaLabel}
          </div>
        </div>
      </div>
    </div>
  );
});
