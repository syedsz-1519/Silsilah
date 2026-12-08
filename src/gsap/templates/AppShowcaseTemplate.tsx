import { forwardRef, useImperativeHandle } from 'react';
import { useTemplateContext } from '../TemplateContext';
import { useGSAPTimeline, type GSAPTimelineControls } from '../useGSAPTimeline';
import styles from './AppShowcase.module.css';

export const AppShowcaseTemplate = forwardRef<GSAPTimelineControls>(
  function AppShowcaseTemplate(_, ref) {
    const { data, theme, durationSec } = useTemplateContext();
    const cards = data.mockupCards.slice(0, 3);

    const controls = useGSAPTimeline({
      durationSec,
      autoPlay: true,
      deps: [data.headline, data.mockupHeader, data.ctaLabel],
      buildTimeline: (tl, root) => {
        const headline = root.querySelector('[data-anim="headline"]');
        const phone = root.querySelector('[data-anim="phone"]');
        const floatA = root.querySelector('[data-anim="floatA"]');
        const floatB = root.querySelector('[data-anim="floatB"]');
        const cta = root.querySelector('[data-anim="cta"]');

        tl.fromTo(
          headline,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.65, ease: 'power3.out' },
          0.1,
        );
        tl.fromTo(
          phone,
          { opacity: 0, y: 40, rotateY: -22, rotateX: 12, scale: 0.88 },
          {
            opacity: 1,
            y: 0,
            rotateY: -8,
            rotateX: 5,
            scale: 1,
            duration: 1.0,
            ease: 'power3.out',
          },
          0.25,
        );
        tl.to(
          phone,
          {
            rotateY: 8,
            rotateX: -4,
            duration: Math.max(2, durationSec - 1.5),
            ease: 'sine.inOut',
          },
          1.25,
        );
        tl.fromTo(
          floatA,
          { opacity: 0, x: -32, y: 12 },
          { opacity: 1, x: 0, y: 0, duration: 0.7, ease: 'back.out(1.4)' },
          0.7,
        );
        tl.fromTo(
          floatB,
          { opacity: 0, x: 32, y: 12 },
          { opacity: 1, x: 0, y: 0, duration: 0.7, ease: 'back.out(1.4)' },
          0.95,
        );
        tl.fromTo(
          cta,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' },
          1.3,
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
          <div data-anim="headline" className={styles.headlineSlot}>
            <span
              className="mb-1.5 inline-block rounded-full px-3 py-0.5 text-[10px] font-extrabold tracking-wider uppercase"
              style={{ backgroundColor: theme.accentSecondary, color: '#ffffff' }}
            >
              {data.badge}
            </span>
            <h2
              className="text-[22px] leading-tight font-extrabold"
              style={{ color: theme.textPrimary }}
            >
              {data.headline}
            </h2>
          </div>

          <div data-anim="phone" className={styles.phoneMockup}>
            <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-white/25" />
            <div className="text-center text-[11px] font-bold text-[#f6d365]">
              {data.mockupHeader}
            </div>
            <div className="mt-3 space-y-2">
              {cards.map((c) => (
                <div
                  key={c.title}
                  className="rounded-xl border border-white/15 bg-white/10 p-2 text-left"
                >
                  <div className="text-[11px] font-bold text-white">
                    {c.emoji} {c.title}
                  </div>
                  <div className="text-[9px] text-white/75">{c.subtitle}</div>
                </div>
              ))}
            </div>
          </div>

          <div data-anim="floatA" className={styles.floatingCardA}>
            <div className="text-[11px] font-extrabold">
              {cards[0]?.emoji ?? '🕌'} {cards[0]?.title ?? 'Masjid Ready'}
            </div>
            <div className="mt-0.5 text-[9px] font-semibold text-slate-600">
              {cards[0]?.subtitle ?? '60fps Native Feel'}
            </div>
          </div>

          <div data-anim="floatB" className={styles.floatingCardB}>
            <div className="text-[11px] font-extrabold">
              {cards[1]?.emoji ?? '⚡'} {cards[1]?.title ?? 'Real Impact'}
            </div>
            <div className="mt-0.5 text-[9px] font-medium text-white/90">
              {cards[1]?.subtitle ?? 'Built for the Ummah'}
            </div>
          </div>

          <div data-anim="cta" className={styles.ctaSlot}>
            <div
              className="rounded-full px-4 py-1.5 text-xs font-extrabold shadow-lg whitespace-nowrap"
              style={{ backgroundColor: theme.accentPrimary, color: '#0f172a' }}
            >
              {data.ctaLabel}
            </div>
          </div>
        </div>
      </div>
    );
  },
);
