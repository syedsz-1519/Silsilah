import { BookmarkPlus, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  ANIMATION_PRESETS,
  ARABIC_FONTS,
  ARABIC_SNIPPETS,
  COLOR_GRADING_OPTIONS,
  EASING_OPTIONS,
  THEME_PRESETS,
} from '../data/themesAndAssets';
import { analyzePromptForReel } from '../engine/promptSentiment';
import type {
  GSAPEngineId,
  GSAPTemplateData,
  SentimentMode,
} from '../gsap/TemplateContext';
import type {
  AnimationPreset,
  ArabicFontFamily,
  BackgroundPattern,
  CameraFX,
  ColorGradePreset,
  EasingType,
  LayerNode,
  ProjectDocument,
  ThemePalette,
} from '../types/animator';

interface RightInspectorProps {
  mode: 'storyboard' | 'gsap';
  project: ProjectDocument;
  selectedLayer: LayerNode | null;
  gsapEngineId: GSAPEngineId;
  gsapData: GSAPTemplateData;
  gsapDuration: number;
  savedBrandThemes: ThemePalette[];
  onChangeGSAPData: (patch: Partial<GSAPTemplateData>) => void;
  onChangeGSAPEngine: (id: GSAPEngineId) => void;
  onChangeGSAPDuration: (sec: number) => void;
  onUpdateLayer: (patch: Partial<LayerNode>) => void;
  onSelectTheme: (themeId: string, customPalette?: ThemePalette) => void;
  onSaveBrandTheme: (palette: ThemePalette) => void;
  onUpdateCameraFX: (patch: Partial<CameraFX>) => void;
  onUpdateWatermark: (patch: Partial<ProjectDocument['watermark']>) => void;
}

export function RightInspector({
  mode,
  project,
  selectedLayer,
  gsapEngineId,
  gsapData,
  gsapDuration,
  savedBrandThemes,
  onChangeGSAPData,
  onChangeGSAPEngine,
  onChangeGSAPDuration,
  onUpdateLayer,
  onSelectTheme,
  onSaveBrandTheme,
  onUpdateCameraFX,
  onUpdateWatermark,
}: RightInspectorProps) {
  const [tab, setTab] = useState<'properties' | 'theme-fx'>('properties');
  const [brandName, setBrandName] = useState('My Islamic Brand');
  const [customStart, setCustomStart] = useState('#667eea');
  const [customEnd, setCustomEnd] = useState('#764ba2');
  const [customAccent, setCustomAccent] = useState('#f6d365');

  const handleSaveBrand = () => {
    const cleanName = brandName.trim() || 'Custom Brand';
    const palette: ThemePalette = {
      id: `brand-${Date.now()}`,
      name: cleanName,
      subtitle: 'Saved Brand Kit',
      bgStart: customStart,
      bgEnd: customEnd,
      accentPrimary: customAccent,
      accentSecondary: '#27ae60',
      cardBg: 'rgba(255, 255, 255, 0.95)',
      cardText: '#1e293b',
      textPrimary: '#ffffff',
    };
    onSaveBrandTheme(palette);
    onSelectTheme(palette.id, palette);
  };

  return (
    <aside className="flex flex-col rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] text-[#1A1B22] dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]">
      <div className="grid grid-cols-2 gap-1 border-b border-[#C5C5D5] p-2 dark:border-[#444653]">
        <button
          type="button"
          onClick={() => setTab('properties')}
          className={`min-h-[38px] cursor-pointer rounded-lg text-xs font-bold transition whitespace-nowrap ${
            tab === 'properties'
              ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
              : 'text-[#444653] hover:bg-[#EEEDF6] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:bg-[#292931] dark:hover:text-[#E3E1EB]'
          }`}
        >
          {mode === 'gsap' ? 'GSAP Content' : 'Layer Props'}
        </button>
        <button
          type="button"
          onClick={() => setTab('theme-fx')}
          className={`min-h-[38px] cursor-pointer rounded-lg text-xs font-bold transition whitespace-nowrap ${
            tab === 'theme-fx'
              ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
              : 'text-[#444653] hover:bg-[#EEEDF6] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:bg-[#292931] dark:hover:text-[#E3E1EB]'
          }`}
        >
          Theme &amp; Video FX
        </button>
      </div>

      {/* TAB 1: PROPERTIES */}
      {tab === 'properties' && (
        <div className="max-h-[540px] space-y-4 overflow-y-auto p-3.5">
          {mode === 'gsap' ? (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                  GSAP Engine Architecture
                </label>
                <select
                  value={gsapEngineId}
                  onChange={(e) =>
                    onChangeGSAPEngine(e.target.value as GSAPEngineId)
                  }
                  className="min-h-[38px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs font-semibold text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                >
                  <option value="digital-scholar">
                    Digital Scholar (Vector Character + Code)
                  </option>
                  <option value="ayah-algorithm">
                    Ayah &amp; Algorithm (Calligraphy + Ummah Graph)
                  </option>
                  <option value="halal-tech-stack">
                    Halal Tech Stack (Isometric 3D Blocks)
                  </option>
                  <option value="masjid-future">
                    Masjid of the Future (Circuit + Minaret)
                  </option>
                  <option value="prompt-to-reel">
                    Prompt-to-Reel (Sentiment Particles)
                  </option>
                  <option value="islamic-geometric">
                    Islamic Geometric (SVG Mandala)
                  </option>
                  <option value="tech-code">
                    Tech Code (Syntax Typewriter)
                  </option>
                  <option value="quote-typography">
                    Quote Typography (Stagger + Arabic)
                  </option>
                  <option value="app-showcase">
                    App Showcase (3D Tilt Mockup)
                  </option>
                  <option value="particle-flow">
                    Particle Flow (Gradient Trails)
                  </option>
                </select>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#444653] dark:text-[#C5C5D5]">
                    Reel Duration (5–60s)
                  </span>
                  <span className="font-code tabular-nums text-[#735C00] dark:text-[#E5C457]">
                    {gsapDuration}s
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={1}
                  value={gsapDuration}
                  onChange={(e) =>
                    onChangeGSAPDuration(Number(e.target.value))
                  }
                  className="h-1.5 w-full cursor-pointer accent-[#3953BD] dark:accent-[#B9C3FF]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                  Badge / Kicker
                </label>
                <input
                  type="text"
                  value={gsapData.badge}
                  onChange={(e) => onChangeGSAPData({ badge: e.target.value })}
                  className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                  Primary Headline
                </label>
                <textarea
                  rows={2}
                  value={gsapData.headline}
                  onChange={(e) =>
                    onChangeGSAPData({ headline: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-2 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                  Subtitle / Description
                </label>
                <input
                  type="text"
                  value={gsapData.subtitle}
                  onChange={(e) =>
                    onChangeGSAPData({ subtitle: e.target.value })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                />
              </div>

              {(gsapEngineId === 'tech-code' ||
                gsapEngineId === 'digital-scholar') && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                    Code Snippet (Typewriter Target)
                  </label>
                  <textarea
                    rows={4}
                    value={gsapData.codeSnippet}
                    onChange={(e) =>
                      onChangeGSAPData({ codeSnippet: e.target.value })
                    }
                    className="font-code w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-2 text-xs text-[#006D37] dark:border-[#444653] dark:bg-[#121319] dark:text-[#61DE8A]"
                  />
                </div>
              )}

              {gsapEngineId === 'halal-tech-stack' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                    Isometric Stack Blocks (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={(gsapData.stackItems ?? []).join(', ')}
                    onChange={(e) =>
                      onChangeGSAPData({
                        stackItems: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                  />
                </div>
              )}

              {gsapEngineId === 'prompt-to-reel' && (
                <div className="space-y-2 rounded-xl border border-[#C5C5D5] bg-[#EEEDF6] p-3 dark:border-[#444653] dark:bg-[#1E1F26]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#444653] dark:text-[#C5C5D5]">
                      Prompt-to-Reel Kinetic Text
                    </span>
                    <span className="font-code text-[11px] font-semibold text-[#006D37] dark:text-[#61DE8A]">
                      {
                        analyzePromptForReel(
                          gsapData.promptText || gsapData.headline,
                          gsapData.sentimentOverride,
                        ).label
                      }
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={gsapData.promptText ?? ''}
                    onChange={(e) =>
                      onChangeGSAPData({ promptText: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-2 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                  />
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'positive', label: 'Green' },
                        { id: 'tech', label: 'Blue' },
                        { id: 'balanced', label: 'Gold' },
                      ] as { id: SentimentMode; label: string }[]
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          onChangeGSAPData({ sentimentOverride: s.id })
                        }
                        className={`min-h-[28px] cursor-pointer rounded text-[11px] font-semibold transition ${
                          (gsapData.sentimentOverride ?? 'auto') === s.id
                            ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                            : 'bg-[#FBF8FF] text-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                  Arabic Calligraphy (RTL + Tashkeel)
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={gsapData.arabicText}
                  onChange={(e) =>
                    onChangeGSAPData({ arabicText: e.target.value })
                  }
                  className="font-arabic min-h-[40px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-base text-[#735C00] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E5C457]"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {ARABIC_SNIPPETS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => onChangeGSAPData({ arabicText: s.arabic })}
                      className="cursor-pointer rounded border border-[#C5C5D5] bg-[#EEEDF6] px-2 py-0.5 text-[10px] text-[#444653] hover:text-[#1A1B22] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                  Arabic Font Family
                </label>
                <select
                  value={gsapData.arabicFont}
                  onChange={(e) =>
                    onChangeGSAPData({
                      arabicFont: e.target.value as ArabicFontFamily,
                    })
                  }
                  className="min-h-[38px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                >
                  {ARABIC_FONTS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                  CTA / Handle Label
                </label>
                <input
                  type="text"
                  value={gsapData.ctaLabel}
                  onChange={(e) =>
                    onChangeGSAPData({ ctaLabel: e.target.value })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                />
              </div>
            </>
          ) : !selectedLayer ? (
            <div className="rounded-xl border border-dashed border-[#C5C5D5] p-6 text-center dark:border-[#444653]">
              <Sparkles className="mx-auto mb-2 h-5 w-5 text-[#735C00] dark:text-[#E5C457]" />
              <p className="text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                Click any element on the 9:16 Canvas or Layer Stack to inspect &amp; edit.
              </p>
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                  Layer Content
                </label>
                <textarea
                  rows={2}
                  dir={
                    selectedLayer.type === 'arabic' || selectedLayer.rtl
                      ? 'rtl'
                      : 'ltr'
                  }
                  value={selectedLayer.content}
                  onChange={(e) => onUpdateLayer({ content: e.target.value })}
                  className="w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-2 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                />
              </div>

              {(selectedLayer.type === 'card' ||
                selectedLayer.subContent !== undefined) && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                    Subtitle / Arabic Pair
                  </label>
                  <input
                    type="text"
                    value={selectedLayer.subContent ?? ''}
                    onChange={(e) =>
                      onUpdateLayer({ subContent: e.target.value })
                    }
                    className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                  />
                </div>
              )}

              {selectedLayer.type === 'arabic' && (
                <div className="space-y-2 rounded-xl border border-[#C5C5D5] bg-[#EEEDF6] p-3 dark:border-[#444653] dark:bg-[#1E1F26]">
                  <label className="block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                    Arabic Font &amp; Tashkeel Presets
                  </label>
                  <select
                    value={selectedLayer.arabicFont || 'Amiri'}
                    onChange={(e) =>
                      onUpdateLayer({
                        arabicFont: e.target.value as ArabicFontFamily,
                      })
                    }
                    className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                  >
                    {ARABIC_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-1">
                    {ARABIC_SNIPPETS.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => onUpdateLayer({ content: s.arabic })}
                        className="cursor-pointer rounded border border-[#C5C5D5] bg-[#FBF8FF] px-2 py-0.5 text-[10px] text-[#444653] hover:text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#C5C5D5]"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#444653] dark:text-[#C5C5D5]">
                    Text Color
                  </label>
                  <input
                    type="color"
                    value={
                      selectedLayer.color.startsWith('#')
                        ? selectedLayer.color
                        : '#ffffff'
                    }
                    onChange={(e) => onUpdateLayer({ color: e.target.value })}
                    className="h-9 w-full cursor-pointer rounded border border-[#C5C5D5] bg-[#FBF8FF] p-0.5 dark:border-[#444653] dark:bg-[#121319]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#444653] dark:text-[#C5C5D5]">
                    Surface / Accent
                  </label>
                  <input
                    type="color"
                    value={
                      selectedLayer.bgColor?.startsWith('#')
                        ? selectedLayer.bgColor
                        : '#27ae60'
                    }
                    onChange={(e) => onUpdateLayer({ bgColor: e.target.value })}
                    className="h-9 w-full cursor-pointer rounded border border-[#C5C5D5] bg-[#FBF8FF] p-0.5 dark:border-[#444653] dark:bg-[#121319]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    <span>X Pos</span>
                    <span className="font-code tabular-nums">
                      {selectedLayer.x}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={selectedLayer.x}
                    onChange={(e) =>
                      onUpdateLayer({ x: Number(e.target.value) })
                    }
                    className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    <span>Y Pos</span>
                    <span className="font-code tabular-nums">
                      {selectedLayer.y}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={88}
                    value={selectedLayer.y}
                    onChange={(e) =>
                      onUpdateLayer({ y: Number(e.target.value) })
                    }
                    className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    <span>Font Size</span>
                    <span className="font-code tabular-nums">
                      {selectedLayer.fontSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={130}
                    value={selectedLayer.fontSize}
                    onChange={(e) =>
                      onUpdateLayer({ fontSize: Number(e.target.value) })
                    }
                    className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    <span>Opacity</span>
                    <span className="font-code tabular-nums">
                      {Math.round(selectedLayer.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={selectedLayer.opacity}
                    onChange={(e) =>
                      onUpdateLayer({ opacity: Number(e.target.value) })
                    }
                    className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-[#C5C5D5] pt-3 dark:border-[#444653]">
                <label className="block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
                  Motion Preset &amp; Easing
                </label>
                <select
                  value={selectedLayer.animationPreset}
                  onChange={(e) =>
                    onUpdateLayer({
                      animationPreset: e.target.value as AnimationPreset,
                    })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                >
                  {ANIMATION_PRESETS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedLayer.easing}
                  onChange={(e) =>
                    onUpdateLayer({ easing: e.target.value as EasingType })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                >
                  {EASING_OPTIONS.map((ea) => (
                    <option key={ea.id} value={ea.id}>
                      {ea.label}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                      <span>Delay</span>
                      <span className="font-code tabular-nums">
                        {selectedLayer.delaySec}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.05}
                      value={selectedLayer.delaySec}
                      onChange={(e) =>
                        onUpdateLayer({ delaySec: Number(e.target.value) })
                      }
                      className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                      <span>Duration</span>
                      <span className="font-code tabular-nums">
                        {selectedLayer.animDurationSec}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={2.5}
                      step={0.05}
                      value={selectedLayer.animDurationSec}
                      onChange={(e) =>
                        onUpdateLayer({
                          animDurationSec: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: THEME & VIDEO FX */}
      {tab === 'theme-fx' && (
        <div className="max-h-[540px] space-y-4 overflow-y-auto p-3.5">
          <div>
            <p className="mb-2 text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Islamic-Tech Color Themes
            </p>
            <div className="space-y-1.5">
              {[...THEME_PRESETS, ...savedBrandThemes].map((t) => {
                const isActive = project.themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTheme(t.id, t)}
                    className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                      isActive
                        ? 'border-[#3953BD] bg-[#E9E7F1] dark:border-[#B9C3FF] dark:bg-[#292931]'
                        : 'border-[#C5C5D5] bg-[#EEEDF6] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:bg-[#292931]'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">{t.name}</div>
                      <div className="text-[10px] text-[#444653] dark:text-[#C5C5D5]">
                        {t.subtitle}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <span
                        className="h-4 w-4 rounded-full border border-[#C5C5D5] dark:border-[#444653]"
                        style={{
                          background: `linear-gradient(135deg, ${t.bgStart}, ${t.bgEnd})`,
                        }}
                      />
                      <span
                        className="h-4 w-4 rounded-full border border-[#C5C5D5] dark:border-[#444653]"
                        style={{ backgroundColor: t.accentPrimary }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Save Custom Brand Scheme */}
          <div className="space-y-2 rounded-xl border border-[#C5C5D5] bg-[#EEEDF6] p-3 dark:border-[#444653] dark:bg-[#1E1F26]">
            <p className="text-xs font-semibold">Save Custom Brand Color Kit</p>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Brand scheme name"
              className="min-h-[34px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="color"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                title="Background Start"
                className="h-8 w-full cursor-pointer rounded bg-[#FBF8FF] dark:bg-[#121319]"
              />
              <input
                type="color"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                title="Background End"
                className="h-8 w-full cursor-pointer rounded bg-[#FBF8FF] dark:bg-[#121319]"
              />
              <input
                type="color"
                value={customAccent}
                onChange={(e) => setCustomAccent(e.target.value)}
                title="Gold/Accent"
                className="h-8 w-full cursor-pointer rounded bg-[#FBF8FF] dark:bg-[#121319]"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveBrand}
              className="inline-flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] text-xs font-semibold text-[#1A1B22] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB] dark:hover:bg-[#292931]"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-[#735C00] dark:text-[#E5C457]" />
              <span>Save &amp; Apply Brand Kit</span>
            </button>
          </div>

          {/* Background Pattern & Particles */}
          <div className="space-y-2.5 border-t border-[#C5C5D5] pt-3 dark:border-[#444653]">
            <label className="block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Pattern &amp; Particles
            </label>
            <select
              value={project.cameraFX.bgPattern}
              onChange={(e) =>
                onUpdateCameraFX({
                  bgPattern: e.target.value as BackgroundPattern,
                })
              }
              className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
            >
              <option value="islamic-star">Islamic 8-Point Star</option>
              <option value="arabesque-grid">Arabesque Grid</option>
              <option value="minimal-dots">Minimalist Dots</option>
              <option value="none">Clean Gradient Only</option>
            </select>

            <div className="flex items-center justify-between text-xs">
              <span>Floating Particles</span>
              <input
                type="checkbox"
                checked={project.cameraFX.particlesEnabled}
                onChange={(e) =>
                  onUpdateCameraFX({ particlesEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#006D37] dark:accent-[#61DE8A]"
              />
            </div>

            {project.cameraFX.particlesEnabled && (
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                  <span>Particle Density</span>
                  <span className="font-code tabular-nums">
                    {project.cameraFX.particleDensity}
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={80}
                  value={project.cameraFX.particleDensity}
                  onChange={(e) =>
                    onUpdateCameraFX({
                      particleDensity: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
                />
              </div>
            )}
          </div>

          {/* Video-Like Post Processing */}
          <div className="space-y-2 border-t border-[#C5C5D5] pt-3 dark:border-[#444653]">
            <label className="block text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Broadcast Video Polish
            </label>
            <select
              value={project.cameraFX.colorGrade}
              onChange={(e) =>
                onUpdateCameraFX({
                  colorGrade: e.target.value as ColorGradePreset,
                })
              }
              className="min-h-[36px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
            >
              {COLOR_GRADING_OPTIONS.map((cg) => (
                <option key={cg.id} value={cg.id}>
                  Color Grade: {cg.label}
                </option>
              ))}
            </select>

            {(
              [
                { key: 'zoomMotion', label: 'Camera Zoom (Ken Burns)' },
                { key: 'panMotion', label: 'Subtle Camera Pan' },
                { key: 'filmGrain', label: '2% Film Grain (Anti-Banding)' },
                { key: 'lightLeak', label: 'Warm Light Leak Glow' },
                { key: 'vignette', label: 'Focus Vignette' },
                { key: 'motionBlur', label: 'Motion Blur Transitions' },
              ] as const
            ).map((fx) => (
              <label
                key={fx.key}
                className="flex min-h-[28px] cursor-pointer items-center justify-between text-xs"
              >
                <span>{fx.label}</span>
                <input
                  type="checkbox"
                  checked={project.cameraFX[fx.key]}
                  onChange={(e) =>
                    onUpdateCameraFX({ [fx.key]: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#006D37] dark:accent-[#61DE8A]"
                />
              </label>
            ))}

            <div>
              <div className="mb-1 flex justify-between text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                <span>Background Depth Blur</span>
                <span className="font-code tabular-nums">
                  {project.cameraFX.depthBlur}px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={6}
                step={1}
                value={project.cameraFX.depthBlur}
                onChange={(e) =>
                  onUpdateCameraFX({ depthBlur: Number(e.target.value) })
                }
                className="w-full accent-[#3953BD] dark:accent-[#B9C3FF]"
              />
            </div>
          </div>

          {/* Watermark */}
          <div className="space-y-2 border-t border-[#C5C5D5] pt-3 dark:border-[#444653]">
            <label className="flex cursor-pointer items-center justify-between text-xs font-semibold">
              <span>Custom Handle Watermark</span>
              <input
                type="checkbox"
                checked={project.watermark.enabled}
                onChange={(e) =>
                  onUpdateWatermark({ enabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#006D37] dark:accent-[#61DE8A]"
              />
            </label>
            {project.watermark.enabled && (
              <input
                type="text"
                value={project.watermark.text}
                onChange={(e) => onUpdateWatermark({ text: e.target.value })}
                placeholder="@your.handle"
                className="min-h-[34px] w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-2.5 text-xs text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
              />
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
