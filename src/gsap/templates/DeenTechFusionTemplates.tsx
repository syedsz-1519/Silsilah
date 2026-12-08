import { forwardRef, useImperativeHandle } from 'react';
import { analyzePromptForReel } from '../../engine/promptSentiment';
import { useTemplateContext } from '../TemplateContext';
import { useGSAPTimeline, type GSAPTimelineControls } from '../useGSAPTimeline';

/* ============================================================================
   Template A: The Digital Scholar (Character-Centric Vector Blink + Typing)
   ============================================================================ */
export const DigitalScholarTemplate = forwardRef<GSAPTimelineControls>(
  function DigitalScholarTemplate(_props, ref) {
    const { data, durationSec } = useTemplateContext();

    const controls = useGSAPTimeline({
      durationSec,
      deps: [data.headline, data.arabicText, data.codeSnippet],
      buildTimeline: (tl, root) => {
        const badge = root.querySelector('[data-el="badge"]');
        const headline = root.querySelector('[data-el="headline"]');
        const scholar = root.querySelector('[data-el="scholar"]');
        const eyes = root.querySelectorAll('[data-el="eye"]');
        const codeCard = root.querySelector('[data-el="code"]');
        const verses = root.querySelectorAll('[data-el="verse"]');
        const cta = root.querySelector('[data-el="cta"]');

        if (badge) tl.from(badge, { scale: 0.85, opacity: 0, duration: 0.5 }, 0.1);
        if (headline) tl.from(headline, { y: 20, opacity: 0, duration: 0.65 }, 0.25);
        if (scholar) tl.from(scholar, { scale: 0.86, opacity: 0, duration: 0.7 }, 0.35);
        if (codeCard) tl.from(codeCard, { y: 24, opacity: 0, duration: 0.65 }, 0.6);
        if (verses.length) {
          tl.from(verses, { opacity: 0, y: 14, stagger: 0.2, duration: 0.8 }, 0.45);
        }
        if (eyes.length) {
          tl.to(
            eyes,
            {
              scaleY: 0.12,
              transformOrigin: '50% 50%',
              duration: 0.1,
              yoyo: true,
              repeat: 5,
              repeatDelay: 2.6,
            },
            1.4,
          );
        }
        if (cta) tl.from(cta, { scale: 0.88, opacity: 0, duration: 0.5 }, 0.9);
      },
    });

    useImperativeHandle(ref, () => controls, [controls]);

    return (
      <div
        ref={controls.containerRef}
        className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[#0f172a] via-[#1e1b4b] to-[#121319] text-white"
      >
        <div className="relative z-10 flex h-full w-full flex-col items-center justify-between px-[10%] py-[11%] text-center">
          <div className="space-y-2">
            <span
              data-el="badge"
              style={{ willChange: 'transform, opacity' }}
              className="font-code inline-block rounded-full bg-[#27ae60] px-3 py-1 text-[10px] font-bold tracking-wider uppercase text-white"
            >
              {data.badge}
            </span>
            <h2
              data-el="headline"
              style={{ willChange: 'transform, opacity' }}
              className="font-headline text-xl font-bold leading-tight text-balance"
            >
              {data.headline}
            </h2>
          </div>

          {/* Floating Glowing Quranic Verse */}
          <p
            data-el="verse"
            dir="rtl"
            style={{
              willChange: 'transform, opacity',
              fontFamily: `"${data.arabicFont}", serif`,
              textShadow: '0 0 18px rgba(246, 211, 101, 0.55)',
            }}
            className="text-lg font-bold text-[#f6d365]"
          >
            {data.arabicText}
          </p>

          {/* Consistent Custom Vector Scholar + Laptop */}
          <svg
            data-el="scholar"
            viewBox="0 0 220 180"
            className="h-36 w-44 shrink-0"
            style={{ willChange: 'transform, opacity' }}
          >
            <rect x="45" y="96" width="130" height="70" rx="28" fill="#29325a" stroke="#f6d365" strokeWidth="2" />
            <circle cx="110" cy="58" r="30" fill="#eab68d" />
            <rect x="82" y="20" width="56" height="22" rx="8" fill="#f8fafc" />
            <rect x="82" y="37" width="56" height="4" fill="#f6d365" />
            <rect x="88" y="49" width="18" height="12" rx="3" fill="none" stroke="#1e293b" strokeWidth="2" />
            <rect x="114" y="49" width="18" height="12" rx="3" fill="none" stroke="#1e293b" strokeWidth="2" />
            <circle data-el="eye" cx="97" cy="55" r="2.6" fill="#0f172a" />
            <circle data-el="eye" cx="123" cy="55" r="2.6" fill="#0f172a" />
            <path d="M84 68c4 16 48 16 52 0v8c-6 14-46 14-52 0z" fill="#1e293b" />
            <rect x="34" y="148" width="152" height="10" rx="4" fill="#cbd5e1" />
            <rect x="46" y="102" width="128" height="48" rx="6" fill="#1e293b" stroke="#61DE8A" strokeWidth="2" />
            <circle cx="110" cy="126" r="8" fill="#f6d365" />
          </svg>

          {/* Live Code Box */}
          <pre
            data-el="code"
            style={{ willChange: 'transform, opacity' }}
            className="font-code w-full overflow-hidden rounded-xl border border-[#61DE8A]/40 bg-[#121319]/90 p-2.5 text-left text-[10px] leading-relaxed text-[#61DE8A]"
          >
            {data.codeSnippet || 'const niyyah = "Sincere";'}
          </pre>

          <div
            data-el="cta"
            style={{ willChange: 'transform, opacity' }}
            className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-[#1A1B22]"
          >
            {data.ctaLabel}
          </div>
        </div>
      </div>
    );
  },
);

/* ============================================================================
   Template B: Ayah & Algorithm (Split Screen Calligraphy + Ummah Network Graph)
   ============================================================================ */
export const AyahAlgorithmTemplate = forwardRef<GSAPTimelineControls>(
  function AyahAlgorithmTemplate(_props, ref) {
    const { data, durationSec } = useTemplateContext();

    const controls = useGSAPTimeline({
      durationSec,
      deps: [data.headline, data.arabicText],
      buildTimeline: (tl, root) => {
        const stroke = root.querySelector('[data-el="ayah-stroke"]');
        const ayahText = root.querySelector('[data-el="ayah-text"]');
        const nodes = root.querySelectorAll('[data-el="graph-node"]');
        const headline = root.querySelector('[data-el="headline"]');

        if (stroke) {
          tl.fromTo(
            stroke,
            { strokeDashoffset: 320 },
            { strokeDashoffset: 0, duration: 2.2, ease: 'power2.out' },
            0.2,
          );
        }
        if (ayahText) tl.from(ayahText, { opacity: 0, y: 12, duration: 1.0 }, 0.4);
        if (headline) tl.from(headline, { opacity: 0, y: 10, duration: 0.7 }, 0.6);
        if (nodes.length) {
          tl.fromTo(
            nodes,
            { scale: 0.5, opacity: 0 },
            {
              scale: 1,
              opacity: 1,
              stagger: 0.12,
              duration: 0.5,
              ease: 'back.out(1.7)',
            },
            0.5,
          );
        }
      },
    });

    useImperativeHandle(ref, () => controls, [controls]);

    return (
      <div
        ref={controls.containerRef}
        className="relative flex h-full w-full flex-col overflow-hidden text-white"
      >
        {/* Top Split: Arabic Calligraphy */}
        <div className="flex flex-1 flex-col items-center justify-center bg-gradient-to-br from-[#132a24] to-[#1e3a5f] px-6 text-center">
          <span className="font-code mb-2 rounded-full bg-[#27ae60] px-3 py-0.5 text-[10px] font-bold uppercase">
            {data.badge}
          </span>
          <p
            data-el="ayah-text"
            dir="rtl"
            style={{ fontFamily: `"${data.arabicFont}", serif`, willChange: 'transform, opacity' }}
            className="text-2xl font-bold text-[#f6d365]"
          >
            {data.arabicText}
          </p>
          <svg viewBox="0 0 260 16" className="mt-2 h-3 w-52">
            <path
              data-el="ayah-stroke"
              d="M250 8 Q 190 2, 130 8 T 10 8"
              fill="none"
              stroke="#f6d365"
              strokeWidth="2.5"
              strokeDasharray="320"
              strokeLinecap="round"
            />
          </svg>
          <h2
            data-el="headline"
            style={{ willChange: 'transform, opacity' }}
            className="font-headline mt-2 text-base font-bold"
          >
            {data.headline}
          </h2>
        </div>

        <div className="h-0.5 w-full bg-[#f6d365]" />

        {/* Bottom Split: Ummah Connection Graph */}
        <div className="relative flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-[#0f1224] to-[#1b1738] px-5">
          <svg viewBox="0 0 240 160" className="h-40 w-56">
            <g stroke="rgba(185,195,255,0.35)" strokeWidth="1.8">
              <line x1="120" y1="76" x2="60" y2="38" />
              <line x1="120" y1="76" x2="180" y2="38" />
              <line x1="120" y1="76" x2="48" y2="112" />
              <line x1="120" y1="76" x2="192" y2="112" />
              <line x1="60" y1="38" x2="48" y2="112" />
              <line x1="180" y1="38" x2="192" y2="112" />
            </g>
            {[
              { cx: 120, cy: 76, r: 16, fill: '#f6d365' },
              { cx: 60, cy: 38, r: 10, fill: '#B9C3FF' },
              { cx: 180, cy: 38, r: 10, fill: '#61DE8A' },
              { cx: 48, cy: 112, r: 10, fill: '#61DE8A' },
              { cx: 192, cy: 112, r: 10, fill: '#B9C3FF' },
            ].map((n, i) => (
              <circle
                key={i}
                data-el="graph-node"
                cx={n.cx}
                cy={n.cy}
                r={n.r}
                fill={n.fill}
                style={{ willChange: 'transform, opacity' }}
              />
            ))}
          </svg>
          <span className="mt-2 rounded-full bg-white px-4 py-1.5 text-[11px] font-bold text-[#1A1B22]">
            {data.ctaLabel}
          </span>
        </div>
      </div>
    );
  },
);

/* ============================================================================
   Template C: The Halal Tech Stack (Isometric 3D Blocks + Thud Impact)
   ============================================================================ */
export const HalalTechStackTemplate = forwardRef<GSAPTimelineControls>(
  function HalalTechStackTemplate(_props, ref) {
    const { data, durationSec } = useTemplateContext();
    const stackItems =
      data.stackItems && data.stackItems.length > 0
        ? data.stackItems
        : ['Python · AI', 'React · UI', 'TypeScript', 'FFmpeg 60fps', 'Ethical Data'];

    const controls = useGSAPTimeline({
      durationSec,
      deps: [data.headline, stackItems.join(',')],
      buildTimeline: (tl, root) => {
        const blocks = root.querySelectorAll('[data-el="iso-block"]');
        if (blocks.length) {
          tl.fromTo(
            blocks,
            { y: -90, opacity: 0, scale: 0.9 },
            {
              y: 0,
              opacity: 1,
              scale: 1,
              stagger: 0.35,
              duration: 0.55,
              ease: 'bounce.out',
            },
            0.3,
          );
        }
      },
    });

    useImperativeHandle(ref, () => controls, [controls]);

    const colors = ['#3953BD', '#006D37', '#764ba2', '#b45309', '#0f766e'];

    return (
      <div
        ref={controls.containerRef}
        className="relative flex h-full w-full flex-col items-center justify-between bg-gradient-to-b from-[#121319] to-[#1e293b] px-[10%] py-[12%] text-center text-white"
      >
        <div className="space-y-1.5">
          <span className="font-code inline-block rounded-full bg-[#27ae60] px-3 py-1 text-[10px] font-bold uppercase">
            {data.badge}
          </span>
          <h2 className="font-headline text-lg font-bold">{data.headline}</h2>
        </div>

        <div className="flex flex-col-reverse items-center gap-1.5">
          {stackItems.map((label, idx) => (
            <div
              key={label}
              data-el="iso-block"
              style={{
                willChange: 'transform, opacity',
                backgroundColor: colors[idx % colors.length],
              }}
              className="font-code w-44 -skew-x-12 rounded-md border border-[#f6d365]/60 px-3 py-2 text-xs font-bold shadow-lg"
            >
              {label}
            </div>
          ))}
        </div>

        <div className="rounded-full bg-white px-5 py-2 text-xs font-bold text-[#1A1B22]">
          {data.ctaLabel}
        </div>
      </div>
    );
  },
);

/* ============================================================================
   Template D: Masjid of the Future (PCB Circuit Traces + Glowing Minaret)
   ============================================================================ */
export const MasjidFutureTemplate = forwardRef<GSAPTimelineControls>(
  function MasjidFutureTemplate(_props, ref) {
    const { data, durationSec } = useTemplateContext();

    const controls = useGSAPTimeline({
      durationSec,
      deps: [data.headline, data.arabicText],
      buildTimeline: (tl, root) => {
        const circuits = root.querySelectorAll('[data-el="circuit-line"]');
        const beacon = root.querySelector('[data-el="minaret-glow"]');

        if (circuits.length) {
          tl.fromTo(
            circuits,
            { strokeDashoffset: 400 },
            { strokeDashoffset: 0, stagger: 0.25, duration: 1.6, ease: 'power2.out' },
            0.2,
          );
        }
        if (beacon) {
          tl.fromTo(
            beacon,
            { scale: 0.5, opacity: 0.2 },
            {
              scale: 1.35,
              opacity: 1,
              duration: 0.9,
              yoyo: true,
              repeat: -1,
            },
            1.2,
          );
        }
      },
    });

    useImperativeHandle(ref, () => controls, [controls]);

    return (
      <div
        ref={controls.containerRef}
        className="relative flex h-full w-full flex-col items-center justify-between bg-gradient-to-b from-[#070a14] via-[#0f172a] to-[#121319] px-[10%] py-[12%] text-center text-white"
      >
        <div className="space-y-1.5">
          <span className="font-code inline-block rounded-full bg-[#3953BD] px-3 py-1 text-[10px] font-bold uppercase">
            {data.badge}
          </span>
          <h2 className="font-headline text-lg font-bold">{data.headline}</h2>
        </div>

        <svg viewBox="0 0 240 200" className="h-52 w-56">
          {/* Glowing Minaret Tip */}
          <circle
            data-el="minaret-glow"
            cx="120"
            cy="28"
            r="16"
            fill="rgba(246, 211, 101, 0.45)"
            style={{ willChange: 'transform, opacity' }}
          />
          <circle cx="120" cy="28" r="5" fill="#f6d365" />

          {/* Circuit Board Masjid Wireframe */}
          <path
            data-el="circuit-line"
            d="M40 180 V70 L48 56 L56 70 V180"
            fill="none"
            stroke="#61DE8A"
            strokeWidth="2.5"
            strokeDasharray="400"
          />
          <path
            data-el="circuit-line"
            d="M184 180 V70 L192 56 L200 70 V180"
            fill="none"
            stroke="#61DE8A"
            strokeWidth="2.5"
            strokeDasharray="400"
          />
          <path
            data-el="circuit-line"
            d="M68 180 V120 Q120 35 172 120 V180"
            fill="none"
            stroke="#60a5fa"
            strokeWidth="3"
            strokeDasharray="400"
          />
          <path
            data-el="circuit-line"
            d="M100 180 V140 Q120 110 140 140 V180"
            fill="none"
            stroke="#f6d365"
            strokeWidth="2"
            strokeDasharray="400"
          />
        </svg>

        <p
          dir="rtl"
          style={{ fontFamily: `"${data.arabicFont}", serif` }}
          className="text-lg font-bold text-[#f6d365]"
        >
          {data.arabicText}
        </p>

        <div className="rounded-full bg-white px-5 py-2 text-xs font-bold text-[#1A1B22]">
          {data.ctaLabel}
        </div>
      </div>
    );
  },
);

/* ============================================================================
   Template E: Prompt-to-Reel (Sentiment-Reactive Kinetic Typography + Particles)
   ============================================================================ */
export const PromptToReelTemplate = forwardRef<GSAPTimelineControls>(
  function PromptToReelTemplate(_props, ref) {
    const { data, durationSec } = useTemplateContext();
    const promptText = data.promptText || data.headline;
    const analysis = analyzePromptForReel(promptText, data.sentimentOverride || 'auto');

    const controls = useGSAPTimeline({
      durationSec,
      deps: [promptText, data.sentimentOverride],
      buildTimeline: (tl, root) => {
        const words = root.querySelectorAll('[data-el="prompt-word"]');
        const particles = root.querySelectorAll('[data-el="sent-particle"]');

        if (words.length) {
          tl.fromTo(
            words,
            { y: 18, opacity: 0 },
            { y: 0, opacity: 1, stagger: 0.12, duration: 0.45, ease: 'power3.out' },
            0.25,
          );
        }
        if (particles.length) {
          tl.to(
            particles,
            { y: -120, opacity: 0.2, stagger: 0.08, duration: 2.5, repeat: -1 },
            0,
          );
        }
      },
    });

    useImperativeHandle(ref, () => controls, [controls]);

    return (
      <div
        ref={controls.containerRef}
        style={{
          background: `linear-gradient(160deg, ${analysis.bgTintStart}, ${analysis.bgTintEnd})`,
        }}
        className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden px-[10%] py-[13%] text-center text-white"
      >
        {/* Sentiment Particles */}
        <div className="pointer-events-none absolute inset-0">
          {Array.from({ length: 14 }).map((_, i) => (
            <span
              key={i}
              data-el="sent-particle"
              style={{
                left: `${8 + ((i * 23) % 84)}%`,
                top: `${55 + (i % 4) * 10}%`,
                backgroundColor:
                  i % 2 === 0 ? analysis.particlePrimary : analysis.particleSecondary,
                willChange: 'transform, opacity',
              }}
              className="absolute h-2.5 w-2.5 rounded-full opacity-75"
            />
          ))}
        </div>

        <span
          style={{ color: analysis.particlePrimary }}
          className="font-code relative z-10 text-[11px] font-semibold"
        >
          {analysis.label}
        </span>

        <div className="relative z-10 flex flex-wrap justify-center gap-x-2 gap-y-1">
          {analysis.headlineWords.map((word, idx) => (
            <span
              key={`${word}-${idx}`}
              data-el="prompt-word"
              style={{
                willChange: 'transform, opacity',
                color: idx % 3 === 1 ? analysis.particlePrimary : '#ffffff',
              }}
              className="font-headline text-xl font-bold"
            >
              {word}
            </span>
          ))}
        </div>

        <p
          dir="rtl"
          style={{ fontFamily: `"${data.arabicFont}", serif` }}
          className="relative z-10 text-xl font-bold text-[#f6d365]"
        >
          {data.arabicText || analysis.arabicCompanion}
        </p>

        <div className="relative z-10 rounded-full bg-white px-5 py-2 text-xs font-bold text-[#1A1B22]">
          {data.ctaLabel}
        </div>
      </div>
    );
  },
);
