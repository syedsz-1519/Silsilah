import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  ARABIC_SNIPPETS,
  ISLAMIC_TECH_ICONS,
  VECTOR_ELEMENTS,
} from '../data/themesAndAssets';
import type { LayerNode, LayerType, VectorKind } from '../types/animator';

interface LeftAssetPanelProps {
  layers: LayerNode[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onAddLayer: (layer: LayerNode) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onMoveLayer: (id: string, dir: 'up' | 'down') => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
}

function createNewLayer(
  type: LayerType,
  overrides: Partial<LayerNode> = {},
): LayerNode {
  const id = `layer-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const defaults: Record<LayerType, Partial<LayerNode>> = {
    text: {
      name: 'Kinetic Text',
      content: 'Your Message Here',
      fontSize: 56,
      color: '#ffffff',
      width: 82,
    },
    arabic: {
      name: 'Arabic Calligraphy',
      content: ARABIC_SNIPPETS[0].arabic,
      arabicFont: 'Amiri',
      rtl: true,
      fontSize: 64,
      color: '#f6d365',
      width: 84,
    },
    icon: {
      name: 'Icon',
      content: '🕌',
      fontSize: 96,
      width: 28,
    },
    card: {
      name: 'Info Card',
      content: '✨ Feature Highlight',
      subContent: 'Built with Barakah & Precision',
      fontSize: 36,
      color: '#2c3e50',
      bgColor: 'rgba(255,255,255,0.95)',
      accentColor: '#27ae60',
      width: 82,
    },
    code: {
      name: 'Code Block',
      content: 'const impact = buildForUmmah(ai);',
      fontSize: 28,
      color: '#a5f3fc',
      bgColor: '#141b2d',
      accentColor: '#f6d365',
      width: 84,
    },
    progress: {
      name: 'Progress Bar',
      content: 'Goal Progress · 75%',
      fontSize: 30,
      color: '#f6d365',
      bgColor: 'rgba(255,255,255,0.22)',
      width: 80,
    },
    cta: {
      name: 'Action CTA',
      content: 'Follow @deen.and.tech',
      fontSize: 34,
      color: '#ffffff',
      bgColor: '#27ae60',
      width: 58,
    },
    vector: {
      name: 'Islamic Vector',
      content: 'Vector',
      vectorKind: 'crescent',
      fontSize: 48,
      color: '#f6d365',
      width: 28,
    },
    shape: {
      name: 'Glass Container',
      content: '',
      fontSize: 32,
      color: 'rgba(255,255,255,0.35)',
      bgColor: 'rgba(15,23,42,0.42)',
      width: 82,
    },
    image: {
      name: 'Uploaded Image',
      content: 'Image',
      fontSize: 32,
      color: '#ffffff',
      width: 72,
    },
  };

  const base = defaults[type];
  return {
    id,
    name: base.name ?? 'Layer',
    type,
    visible: true,
    locked: false,
    x: 50,
    y: 50,
    width: base.width ?? 80,
    scale: 1,
    opacity: 1,
    content: base.content ?? '',
    subContent: base.subContent,
    fontSize: base.fontSize ?? 48,
    fontWeight: 800,
    arabicFont: base.arabicFont,
    rtl: base.rtl,
    color: base.color ?? '#ffffff',
    bgColor: base.bgColor,
    accentColor: base.accentColor,
    vectorKind: base.vectorKind,
    animationPreset: 'slide-up',
    easing: 'material-standard',
    delaySec: 0.2,
    animDurationSec: 0.55,
    ...overrides,
  };
}

export function LeftAssetPanel({
  layers,
  selectedLayerId,
  onSelectLayer,
  onAddLayer,
  onToggleVisibility,
  onToggleLock,
  onMoveLayer,
  onDuplicateLayer,
  onDeleteLayer,
}: LeftAssetPanelProps) {
  const [panelTab, setPanelTab] = useState<'layers' | 'components'>('layers');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onAddLayer(
          createNewLayer('image', {
            name: file.name.slice(0, 22),
            imageUrl: reader.result,
          }),
        );
        setPanelTab('layers');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <aside className="flex flex-col rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] text-[#1A1B22] dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]">
      {/* Panel Tabs */}
      <div className="grid grid-cols-2 gap-1 border-b border-[#C5C5D5] p-2 dark:border-[#444653]">
        <button
          type="button"
          onClick={() => setPanelTab('layers')}
          className={`min-h-[38px] cursor-pointer rounded-lg text-xs font-bold transition whitespace-nowrap ${
            panelTab === 'layers'
              ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
              : 'text-[#444653] hover:bg-[#EEEDF6] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:bg-[#292931] dark:hover:text-[#E3E1EB]'
          }`}
        >
          Layers ({layers.length})
        </button>
        <button
          type="button"
          onClick={() => setPanelTab('components')}
          className={`min-h-[38px] cursor-pointer rounded-lg text-xs font-bold transition whitespace-nowrap ${
            panelTab === 'components'
              ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
              : 'text-[#444653] hover:bg-[#EEEDF6] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:bg-[#292931] dark:hover:text-[#E3E1EB]'
          }`}
        >
          Add Elements
        </button>
      </div>

      {/* LAYERS TAB */}
      {panelTab === 'layers' && (
        <div className="flex max-h-[540px] flex-col overflow-y-auto p-2.5">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Active Scene Stack
            </span>
            <button
              type="button"
              onClick={() => setPanelTab('components')}
              className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-md border border-[#C5C5D5] bg-[#FBF8FF] px-2 py-1 text-[11px] font-semibold text-[#1A1B22] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB] dark:hover:bg-[#292931]"
            >
              <Plus className="h-3 w-3" />
              <span>Add</span>
            </button>
          </div>

          {layers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#C5C5D5] p-5 text-center dark:border-[#444653]">
              <p className="text-xs text-[#444653] dark:text-[#C5C5D5]">
                No layers in this scene yet.
              </p>
              <button
                type="button"
                onClick={() => setPanelTab('components')}
                className="mt-3 min-h-[36px] cursor-pointer rounded-lg bg-[#006D37] px-3 py-1.5 text-xs font-bold text-white dark:bg-[#61DE8A] dark:text-[#00391A]"
              >
                Add First Element
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {[...layers].reverse().map((l) => {
                const isSelected = l.id === selectedLayerId;
                return (
                  <div
                    key={l.id}
                    className={`rounded-xl border p-2 transition ${
                      isSelected
                        ? 'border-[#3953BD] bg-[#E9E7F1] dark:border-[#B9C3FF] dark:bg-[#292931]'
                        : 'border-[#C5C5D5] bg-[#EEEDF6] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:bg-[#292931]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectLayer(l.id)}
                        className="flex min-h-[32px] min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      >
                        <span className="font-code text-[10px] text-[#444653] uppercase shrink-0 dark:text-[#C5C5D5]">
                          {l.type}
                        </span>
                        <span className="truncate text-xs font-semibold">
                          {l.name}
                        </span>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleVisibility(l.id)}
                          aria-label={l.visible ? 'Hide layer' : 'Show layer'}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#444653] hover:bg-[#FBF8FF] dark:text-[#C5C5D5] dark:hover:bg-[#121319]"
                        >
                          {l.visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleLock(l.id)}
                          aria-label={l.locked ? 'Unlock layer' : 'Lock layer'}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#444653] hover:bg-[#FBF8FF] dark:text-[#C5C5D5] dark:hover:bg-[#121319]"
                        >
                          {l.locked ? (
                            <Lock className="h-3.5 w-3.5 text-[#735C00] dark:text-[#E5C457]" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isSelected && (
                      <div className="mt-2 flex items-center justify-end gap-1 border-t border-[#C5C5D5] pt-1.5 dark:border-[#444653]">
                        <button
                          type="button"
                          onClick={() => onMoveLayer(l.id, 'up')}
                          title="Bring forward"
                          aria-label="Bring layer forward"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded bg-[#FBF8FF] text-[#444653] hover:text-[#1A1B22] dark:bg-[#121319] dark:text-[#C5C5D5]"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveLayer(l.id, 'down')}
                          title="Send backward"
                          aria-label="Send layer backward"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded bg-[#FBF8FF] text-[#444653] hover:text-[#1A1B22] dark:bg-[#121319] dark:text-[#C5C5D5]"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateLayer(l.id)}
                          title="Duplicate layer"
                          aria-label="Duplicate layer"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded bg-[#FBF8FF] text-[#444653] hover:text-[#1A1B22] dark:bg-[#121319] dark:text-[#C5C5D5]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLayer(l.id)}
                          title="Delete layer"
                          aria-label="Delete layer"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded bg-[#BA1A1A]/15 text-[#BA1A1A] hover:bg-[#BA1A1A]/25 dark:bg-[#FFB4AB]/15 dark:text-[#FFB4AB]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* COMPONENTS & ASSETS TAB */}
      {panelTab === 'components' && (
        <div className="max-h-[540px] space-y-4 overflow-y-auto p-3">
          <div>
            <p className="mb-2 text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Core Blocks
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { type: 'text', label: 'Kinetic Text' },
                  { type: 'arabic', label: 'Arabic RTL' },
                  { type: 'card', label: 'Glass Card' },
                  { type: 'code', label: 'Code Snippet' },
                  { type: 'progress', label: 'Progress Bar' },
                  { type: 'cta', label: 'CTA Pill' },
                  { type: 'shape', label: 'Shape Box' },
                ] as const
              ).map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => {
                    onAddLayer(createNewLayer(item.type));
                    setPanelTab('layers');
                  }}
                  className="min-h-[40px] cursor-pointer rounded-xl border border-[#C5C5D5] bg-[#EEEDF6] px-2.5 py-2 text-left text-xs font-semibold transition hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:border-[#B9C3FF]"
                >
                  + {item.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#C5C5D5] bg-[#EEEDF6] px-2.5 py-2 text-left text-xs font-semibold transition hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:border-[#B9C3FF]"
              >
                <ImagePlus className="h-3.5 w-3.5 text-[#735C00] dark:text-[#E5C457]" />
                <span>Upload Image</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Islamic Vector Graphics
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {VECTOR_ELEMENTS.map((vec) => (
                <button
                  key={vec.kind}
                  type="button"
                  onClick={() => {
                    onAddLayer(
                      createNewLayer('vector', {
                        name: vec.label,
                        vectorKind: vec.kind as VectorKind,
                      }),
                    );
                    setPanelTab('layers');
                  }}
                  className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-xl border border-[#C5C5D5] bg-[#EEEDF6] px-3 py-2 text-left transition hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:border-[#B9C3FF]"
                >
                  <span className="text-xs font-semibold">{vec.label}</span>
                  <span className="text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    {vec.description}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#444653] dark:text-[#C5C5D5]">
              Islamic &amp; Tech Icons
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {ISLAMIC_TECH_ICONS.map((ic) => (
                <button
                  key={ic.label}
                  type="button"
                  title={ic.label}
                  onClick={() => {
                    onAddLayer(
                      createNewLayer('icon', {
                        name: ic.label,
                        content: ic.emoji,
                      }),
                    );
                    setPanelTab('layers');
                  }}
                  className="flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border border-[#C5C5D5] bg-[#EEEDF6] text-xl transition hover:border-[#3953BD] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:border-[#B9C3FF]"
                >
                  {ic.emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
