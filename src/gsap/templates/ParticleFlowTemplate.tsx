import gsap from 'gsap';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { useTemplateContext } from '../TemplateContext';
import { useGSAPTimeline, type GSAPTimelineControls } from '../useGSAPTimeline';
import styles from './ParticleFlow.module.css';

interface TrailParticle {
  x: number;
  y: number;
  vy: number;
  r: number;
  trail: number;
  color: string;
}

export const ParticleFlowTemplate = forwardRef<GSAPTimelineControls>(
  function ParticleFlowTemplate(_, ref) {
    const { data, theme, cameraFX, durationSec } = useTemplateContext();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const controls = useGSAPTimeline({
      durationSec,
      autoPlay: true,
      deps: [data.headline, data.subtitle, data.arabicText, data.ctaLabel],
      buildTimeline: (tl, root) => {
        const badge = root.querySelector('[data-anim="badge"]');
        const headline = root.querySelector('[data-anim="headline"]');
        const subtitle = root.querySelector('[data-anim="subtitle"]');
        const arabic = root.querySelector('[data-anim="arabic"]');
        const cta = root.querySelector('[data-anim="cta"]');

        tl.fromTo(
          badge,
          { opacity: 0, scale: 0.88, y: -14 },
          { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: 'back.out(1.5)' },
          0.1,
        );
        tl.fromTo(
          headline,
          { opacity: 0, y: 30, scale: 0.94 },
          { opacity: 1, y: 0, scale: 1, duration: 0.75, ease: 'power3.out' },
          0.3,
        );
        tl.fromTo(
          subtitle,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.65, ease: 'power2.out' },
          0.6,
        );
        tl.fromTo(
          arabic,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.75, ease: 'power3.out' },
          0.85,
        );
        tl.fromTo(
          cta,
          { opacity: 0, scale: 0.9 },
          { opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(1.6)' },
          1.15,
        );
      },
    });

    useImperativeHandle(ref, () => controls, [controls]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const resize = () => {
        canvas.width = canvas.offsetWidth * dpr;
        canvas.height = canvas.offsetHeight * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();
      window.addEventListener('resize', resize);

      const palette = [
        'rgba(255, 255, 255, 0.75)',
        theme.accentPrimary,
        theme.accentSecondary,
      ];
      const count = Math.max(20, cameraFX.particleDensity || 40);
      const particles: TrailParticle[] = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * (canvas.offsetWidth || 340),
        y: Math.random() * (canvas.offsetHeight || 600),
        vy: 0.9 + Math.random() * 1.6,
        r: 1.6 + Math.random() * 2.4,
        trail: 18 + Math.random() * 28,
        color: palette[i % palette.length],
      }));

      const tick = () => {
        const w = canvas.offsetWidth || 340;
        const h = canvas.offsetHeight || 600;
        ctx.clearRect(0, 0, w, h);

        for (const p of particles) {
          p.y -= p.vy;
          if (p.y < -40) {
            p.y = h + 20;
            p.x = Math.random() * w;
          }
          const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.trail);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = p.r;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x, p.y + p.trail);
          ctx.stroke();

          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        window.removeEventListener('resize', resize);
      };
    }, [theme.accentPrimary, theme.accentSecondary, cameraFX.particleDensity]);

    return (
      <div
        ref={controls.containerRef}
        className={styles.stage}
        style={{
          background: `linear-gradient(155deg, ${theme.bgStart} 0%, ${theme.bgEnd} 100%)`,
        }}
      >
        <canvas ref={canvasRef} className={styles.particleCanvas} />

        <div className={styles.safeZone}>
          <div data-anim="badge" className={styles.badgeSlot}>
            <span
              className="inline-block rounded-full px-3.5 py-1 text-[11px] font-extrabold tracking-wider uppercase shadow-lg whitespace-nowrap"
              style={{ backgroundColor: theme.accentSecondary, color: '#ffffff' }}
            >
              {data.badge}
            </span>
          </div>

          <div data-anim="headline" className={styles.headlineSlot}>
            <h2
              className="text-[29px] leading-[1.12] font-extrabold tracking-tight"
              style={{ color: theme.textPrimary, textShadow: '0 6px 24px rgba(0,0,0,0.35)' }}
            >
              {data.headline}
            </h2>
          </div>

          <div data-anim="subtitle" className={styles.subtitleSlot}>
            <p className="text-[13px] font-semibold text-white/90">
              {data.subtitle}
            </p>
          </div>

          <div data-anim="arabic" className={styles.arabicSlot}>
            <p
              className="text-[26px] font-bold"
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
              className="rounded-full px-5 py-2 text-xs font-extrabold shadow-xl whitespace-nowrap"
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
