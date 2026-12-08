import {
  Check,
  Code2,
  Copy,
  Download,
  Film,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getTotalDuration } from '../engine/canvasRenderer';
import { generateProjectCSSSnapshot } from '../engine/videoExporter';
import type { ProjectDocument } from '../types/animator';

interface BottomTimelineDockProps {
  project: ProjectDocument;
  currentTime: number;
  activeSceneIdx: number;
  selectedLayerId: string | null;
  showCodeDrawer: boolean;
  onToggleCodeDrawer: () => void;
  onSeek: (timeSec: number) => void;
  onSelectScene: (idx: number) => void;
  onSelectLayer: (id: string) => void;
  onAddScene: () => void;
  onDeleteScene: (idx: number) => void;
  onChangeSceneDuration: (idx: number, durationSec: number) => void;
  onApplyProjectJSON: (nextProject: ProjectDocument) => void;
}

export function BottomTimelineDock({
  project,
  currentTime,
  activeSceneIdx,
  selectedLayerId,
  showCodeDrawer,
  onToggleCodeDrawer,
  onSeek,
  onSelectScene,
  onSelectLayer,
  onAddScene,
  onDeleteScene,
  onChangeSceneDuration,
  onApplyProjectJSON,
}: BottomTimelineDockProps) {
  const [codeTab, setCodeTab] = useState<'json' | 'css'>('json');
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const totalDuration = Math.max(1, getTotalDuration(project));
  const activeScene = project.scenes[activeSceneIdx] ?? project.scenes[0];

  useEffect(() => {
    if (showCodeDrawer) {
      setJsonDraft(JSON.stringify(project, null, 2));
      setJsonError(null);
    }
  }, [showCodeDrawer, project]);

  const handleApplyJSON = () => {
    try {
      const parsed = JSON.parse(jsonDraft) as ProjectDocument;
      if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        setJsonError('Project JSON must include a non-empty scenes array.');
        return;
      }
      setJsonError(null);
      onApplyProjectJSON(parsed);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON syntax');
    }
  };

  const handleDownloadJSON = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project'}.deentech.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSONFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ProjectDocument;
        if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
          onApplyProjectJSON(parsed);
          setJsonError(null);
        } else {
          setJsonError('Uploaded file is not a valid DeenTech project.');
        }
      } catch {
        setJsonError('Could not parse uploaded JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const cssSnapshot = generateProjectCSSSnapshot(project);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(
        codeTab === 'json' ? jsonDraft : cssSnapshot,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore
    }
  };

  let sceneCursor = 0;

  return (
    <section className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] text-[#1A1B22] dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#E3E1EB]">
      {/* Dock Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C5C5D5] px-4 py-2.5 dark:border-[#444653]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => showCodeDrawer && onToggleCodeDrawer()}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
              !showCodeDrawer
                ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                : 'text-[#444653] hover:bg-[#EEEDF6] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:bg-[#292931] dark:hover:text-[#E3E1EB]'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            <span>Timeline Editor</span>
          </button>
          <button
            type="button"
            onClick={() => !showCodeDrawer && onToggleCodeDrawer()}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
              showCodeDrawer
                ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                : 'text-[#444653] hover:bg-[#EEEDF6] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:bg-[#292931] dark:hover:text-[#E3E1EB]'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>HTML / CSS / JSON IDE</span>
          </button>
        </div>

        {!showCodeDrawer && activeScene && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 text-[#444653] dark:text-[#C5C5D5]">
              <span>Scene Duration:</span>
              <input
                type="number"
                min={1}
                max={30}
                step={0.5}
                value={activeScene.durationSec}
                onChange={(e) =>
                  onChangeSceneDuration(
                    activeSceneIdx,
                    Math.max(1, Math.min(30, Number(e.target.value) || 3)),
                  )
                }
                className="font-code w-16 rounded-md border border-[#C5C5D5] bg-[#FBF8FF] px-2 py-1 text-xs tabular-nums text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
              />
              <span>s</span>
            </label>
            <button
              type="button"
              onClick={onAddScene}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] px-2.5 py-1 text-xs font-semibold text-[#1A1B22] hover:bg-[#E9E7F1] whitespace-nowrap dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB] dark:hover:bg-[#292931]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Scene</span>
            </button>
            {project.scenes.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteScene(activeSceneIdx)}
                title="Delete current scene"
                className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-[#BA1A1A]/35 bg-[#BA1A1A]/10 px-2.5 py-1 text-xs font-semibold text-[#BA1A1A] hover:bg-[#BA1A1A]/20 whitespace-nowrap dark:border-[#FFB4AB]/35 dark:bg-[#FFB4AB]/10 dark:text-[#FFB4AB]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* TIMELINE TRACKS VIEW */}
      {!showCodeDrawer ? (
        <div className="space-y-3 p-4">
          {/* Global Playhead Scrubber */}
          <div className="relative">
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.05}
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Global timeline playhead"
              className="h-2 w-full cursor-pointer accent-[#3953BD] dark:accent-[#B9C3FF]"
            />
          </div>

          {/* Scene Blocks Track */}
          <div className="flex w-full gap-1 overflow-x-auto pb-1">
            {project.scenes.map((scene, idx) => {
              const startSec = sceneCursor;
              sceneCursor += scene.durationSec;
              const widthPct = Math.max(
                6,
                (scene.durationSec / totalDuration) * 100,
              );
              const isActive = idx === activeSceneIdx;

              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => {
                    onSelectScene(idx);
                    onSeek(startSec);
                  }}
                  style={{ width: `${widthPct}%` }}
                  className={`flex min-h-[46px] min-w-[76px] shrink-0 cursor-pointer flex-col justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                    isActive
                      ? 'border-[#3953BD] bg-[#E9E7F1] dark:border-[#B9C3FF] dark:bg-[#292931]'
                      : 'border-[#C5C5D5] bg-[#EEEDF6] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:hover:bg-[#292931]'
                  }`}
                >
                  <span className="truncate text-[11px] font-bold">
                    {idx + 1}. {scene.title}
                  </span>
                  <span className="font-code text-[10px] tabular-nums text-[#444653] dark:text-[#C5C5D5]">
                    {startSec.toFixed(1)}s · {scene.durationSec}s
                  </span>
                </button>
              );
            })}
          </div>

          {/* Layer Keyframe Timing Bars for Active Scene */}
          {activeScene && (
            <div className="max-h-[138px] space-y-1.5 overflow-y-auto rounded-xl border border-[#C5C5D5] bg-[#EEEDF6] p-2.5 dark:border-[#444653] dark:bg-[#121319]">
              {activeScene.layers.map((l) => {
                const dur = Math.max(1, activeScene.durationSec);
                const leftPct = Math.min(92, (l.delaySec / dur) * 100);
                const barWidthPct = Math.max(
                  10,
                  Math.min(100 - leftPct, (l.animDurationSec / dur) * 100),
                );
                const isSelected = l.id === selectedLayerId;

                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onSelectLayer(l.id)}
                    className={`flex min-h-[30px] w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1 text-left transition ${
                      isSelected
                        ? 'bg-[#E9E7F1] dark:bg-[#292931]'
                        : 'hover:bg-[#FBF8FF] dark:hover:bg-[#1E1F26]'
                    }`}
                  >
                    <span className="w-32 truncate text-[11px] font-semibold shrink-0">
                      {l.name}
                    </span>
                    <div className="relative h-4 flex-1 rounded-full bg-[#C5C5D5]/60 dark:bg-[#1E1F26]">
                      <div
                        className="absolute top-0.5 bottom-0.5 rounded-full"
                        style={{
                          left: `${leftPct}%`,
                          width: `${barWidthPct}%`,
                          background: isSelected
                            ? '#E5C457'
                            : 'linear-gradient(90deg, #3953BD, #006D37)',
                        }}
                      />
                    </div>
                    <span className="font-code w-20 text-right text-[10px] tabular-nums text-[#444653] shrink-0 dark:text-[#C5C5D5]">
                      +{l.delaySec}s · {l.animDurationSec}s
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* CODE IDE DRAWER */
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] p-1 dark:border-[#444653] dark:bg-[#121319]">
              <button
                type="button"
                onClick={() => setCodeTab('json')}
                className={`min-h-[30px] cursor-pointer rounded-md px-3 text-xs font-semibold transition ${
                  codeTab === 'json'
                    ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                    : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                }`}
              >
                Project JSON Schema
              </button>
              <button
                type="button"
                onClick={() => setCodeTab('css')}
                className={`min-h-[30px] cursor-pointer rounded-md px-3 text-xs font-semibold transition ${
                  codeTab === 'css'
                    ? 'bg-[#3953BD] text-white dark:bg-[#B9C3FF] dark:text-[#002388]'
                    : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                }`}
              >
                Generated CSS Keyframes
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] px-3 py-1.5 text-xs font-semibold text-[#1A1B22] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB] dark:hover:bg-[#292931]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#006D37] dark:text-[#61DE8A]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadJSON}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] px-3 py-1.5 text-xs font-semibold text-[#1A1B22] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB] dark:hover:bg-[#292931]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Save .json</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] px-3 py-1.5 text-xs font-semibold text-[#1A1B22] hover:bg-[#E9E7F1] dark:border-[#444653] dark:bg-[#1E1F26] dark:text-[#E3E1EB] dark:hover:bg-[#292931]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import .json</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportJSONFile}
                className="hidden"
              />
              {codeTab === 'json' && (
                <button
                  type="button"
                  onClick={handleApplyJSON}
                  className="min-h-[34px] cursor-pointer rounded-lg bg-[#006D37] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 dark:bg-[#61DE8A] dark:text-[#00391A]"
                >
                  Apply JSON
                </button>
              )}
            </div>
          </div>

          {jsonError && (
            <div className="rounded-lg border border-[#BA1A1A]/40 bg-[#BA1A1A]/10 px-3 py-2 text-xs text-[#BA1A1A] dark:border-[#FFB4AB]/40 dark:bg-[#FFB4AB]/10 dark:text-[#FFB4AB]">
              {jsonError}
            </div>
          )}

          {codeTab === 'json' ? (
            <textarea
              rows={8}
              value={jsonDraft}
              onChange={(e) => setJsonDraft(e.target.value)}
              spellCheck={false}
              className="font-code w-full rounded-xl border border-[#C5C5D5] bg-[#FBF8FF] p-3 text-xs leading-relaxed text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#61DE8A]"
            />
          ) : (
            <pre className="font-code max-h-[210px] overflow-auto rounded-xl border border-[#C5C5D5] bg-[#FBF8FF] p-3 text-xs leading-relaxed text-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:text-[#B9C3FF]">
              {cssSnapshot}
            </pre>
          )}
        </div>
      )}
    </section>
  );
}
