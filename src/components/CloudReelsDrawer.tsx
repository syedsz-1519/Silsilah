import type { User } from 'firebase/auth';
import {
  Cloud,
  FolderOpen,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GSAPTemplateData } from '../gsap/TemplateContext';
import { signInWithGoogle, signOutUser } from '../lib/firebase';
import {
  deleteCloudReel,
  listCloudReels,
  saveCloudReel,
  type CloudReelRecord,
} from '../lib/firestoreReels';
import { useReelStore } from '../store/useReelStore';

interface CloudReelsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  authReady: boolean;
  currentPresetId: string;
  currentPresetName: string;
  currentEngineId: string;
  currentThemeId: string;
  currentDurationSec: number;
  currentData: GSAPTemplateData;
  onLoadCloudReel: (record: CloudReelRecord) => void;
}

export function CloudReelsDrawer({
  isOpen,
  onClose,
  user,
  authReady,
  currentPresetId,
  currentPresetName,
  currentEngineId,
  currentThemeId,
  currentDurationSec,
  currentData,
  onLoadCloudReel,
}: CloudReelsDrawerProps) {
  const [titleInput, setTitleInput] = useState(currentPresetName);
  const [reels, setReels] = useState<CloudReelRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeReelId, setActiveReelId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    setTitleInput(currentData.headline || currentPresetName);
  }, [currentData.headline, currentPresetName]);

  const loadList = async (uid: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const rows = await listCloudReels(uid);
      setReels(rows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load Cloud Reels.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !authReady || !user) return;
    void loadList(user.uid);
  }, [isOpen, authReady, user]);

  if (!isOpen) return null;

  const handleSignIn = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Google Sign-In failed.',
      );
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await signOutUser();
      setReels([]);
      setActiveReelId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign out failed.');
    }
  };

  const handleSave = async (asNewCopy: boolean) => {
    if (!user) return;
    setSaving(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    const storeState = useReelStore.getState();
    try {
      const saved = await saveCloudReel(
        user,
        {
          title: titleInput || currentPresetName || 'Untitled Reel',
          templateId: currentPresetId,
          engineId: currentEngineId,
          themeId: currentThemeId,
          durationSec: currentDurationSec,
          headline: currentData.headline,
          subtitle: currentData.subtitle,
          arabicText: currentData.arabicText,
          codeSnippet: currentData.codeSnippet,
          ctaLabel: currentData.ctaLabel,
          promptText: currentData.promptText ?? '',
          citationRef: storeState.citation.reference,
          citationStatus: storeState.citation.status,
          originTemplateId: storeState.lineage.originTemplateId,
          lineageChain: storeState.lineage.attributionChain,
        },
        asNewCopy ? undefined : (activeReelId ?? undefined),
      );
      setActiveReelId(saved.id);
      setNoticeMsg(
        asNewCopy ? 'Saved new Cloud Reel.' : 'Updated Cloud Reel.',
      );
      await loadList(user.uid);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save Cloud Reel.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (reelId: string) => {
    if (!user) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await deleteCloudReel(user.uid, reelId);
      if (activeReelId === reelId) setActiveReelId(null);
      setReels((prev) => prev.filter((r) => r.id !== reelId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-reels-title"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#C5C5D5] bg-[#FBF8FF] shadow-2xl dark:border-[#444653] dark:bg-[#121319]">
        <div className="flex items-center justify-between border-b border-[#C5C5D5] bg-[#F4F2FC] px-6 py-4 dark:border-[#444653] dark:bg-[#1A1B22]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3953BD]/15 text-[#3953BD] dark:bg-[#B9C3FF]/15 dark:text-[#B9C3FF]">
              <Cloud className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="cloud-reels-title"
                className="font-headline text-sm font-bold text-[#1A1B22] dark:text-[#E3E1EB]"
              >
                Cloud Reels Library
              </h2>
              <p className="text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                Save and sync Silsilah 9:16 templates across sessions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cloud Reels"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#C5C5D5] text-[#444653] transition hover:bg-[#E3E1EB] dark:border-[#444653] dark:text-[#C5C5D5] dark:hover:bg-[#292931]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {errorMsg && (
            <div className="rounded-lg border border-[#BA1A1A]/30 bg-[#BA1A1A]/10 px-3 py-2 text-xs text-[#BA1A1A] dark:border-[#FFB4AB]/30 dark:bg-[#FFB4AB]/10 dark:text-[#FFB4AB]">
              {errorMsg}
            </div>
          )}

          {noticeMsg && (
            <div className="rounded-lg border border-[#006D37]/30 bg-[#006D37]/10 px-3 py-2 text-xs font-medium text-[#006D37] dark:border-[#61DE8A]/30 dark:bg-[#61DE8A]/10 dark:text-[#61DE8A]">
              {noticeMsg}
            </div>
          )}

          {!authReady ? (
            <div className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-5 text-xs text-[#444653] dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#C5C5D5]">
              Loading account session...
            </div>
          ) : !user ? (
            <div className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-6 text-center dark:border-[#444653] dark:bg-[#1A1B22]">
              <Cloud className="mx-auto h-9 w-9 text-[#3953BD] dark:text-[#B9C3FF]" />
              <h3 className="mt-3 font-headline text-sm font-bold text-[#1A1B22] dark:text-[#E3E1EB]">
                Sign in to save your Reels
              </h3>
              <p className="mt-1.5 text-xs text-[#444653] dark:text-[#C5C5D5]">
                Your saved 9:16 templates, scripts, and custom brand palettes
                sync privately to your account.
              </p>
              <button
                type="button"
                onClick={handleSignIn}
                className="mt-5 inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[#3953BD] px-5 py-2 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#B9C3FF] dark:text-[#002388]"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : (
            <>
              {/* Account Bar */}
              <div className="flex items-center justify-between rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] px-4 py-3 dark:border-[#444653] dark:bg-[#1A1B22]">
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#1A1B22] dark:text-[#E3E1EB]">
                    {user.displayName || 'Creator Account'}
                  </div>
                  <div className="truncate text-[11px] text-[#444653] dark:text-[#C5C5D5]">
                    {user.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-1 text-[11px] font-semibold text-[#1A1B22] transition hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB] dark:hover:bg-[#292931]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              {/* Save Current Reel */}
              <div className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 dark:border-[#444653] dark:bg-[#1A1B22]">
                <label
                  htmlFor="cloud-reel-title-input"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#444653] dark:text-[#C5C5D5]"
                >
                  Save Current Studio Reel
                </label>
                <input
                  id="cloud-reel-title-input"
                  type="text"
                  maxLength={120}
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Enter reel title..."
                  className="mt-2 h-10 w-full rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 text-xs text-[#1A1B22] outline-none focus:border-[#3953BD] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB] dark:focus:border-[#B9C3FF]"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeReelId ? (
                    <>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSave(false)}
                        className="inline-flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3953BD] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50 dark:bg-[#B9C3FF] dark:text-[#002388]"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{saving ? 'Saving...' : 'Update Cloud Reel'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSave(true)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-3 py-1.5 text-xs font-semibold text-[#1A1B22] transition hover:bg-[#E3E1EB] disabled:opacity-50 dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Save New</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSave(true)}
                      className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3953BD] px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50 dark:bg-[#B9C3FF] dark:text-[#002388]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>
                        {saving ? 'Saving to Cloud...' : 'Save Reel to Cloud'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Saved Reels List */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#444653] dark:text-[#C5C5D5]">
                    Saved Reels ({reels.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => void loadList(user.uid)}
                    disabled={loading}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#3953BD] hover:underline dark:text-[#B9C3FF]"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`}
                    />
                    <span>Refresh</span>
                  </button>
                </div>

                {loading && reels.length === 0 ? (
                  <p className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 text-xs text-[#444653] dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#C5C5D5]">
                    Fetching saved reels...
                  </p>
                ) : reels.length === 0 ? (
                  <p className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 text-xs text-[#444653] dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#C5C5D5]">
                    No saved Cloud Reels yet. Save your active template above.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {reels.map((r) => (
                      <div
                        key={r.id}
                        className={`rounded-xl border p-3.5 transition ${
                          activeReelId === r.id
                            ? 'border-[#3953BD] bg-[#E9E7F1] dark:border-[#B9C3FF] dark:bg-[#292931]'
                            : 'border-[#C5C5D5] bg-[#F4F2FC] dark:border-[#444653] dark:bg-[#1A1B22]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#1A1B22] dark:text-[#E3E1EB]">
                              {r.title}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#444653] tabular-nums dark:text-[#C5C5D5]">
                              {r.engineId} · {r.durationSec}s
                              {r.citationRef ? ` · ${r.citationRef}` : ''}
                            </div>
                            {r.lineageChain.length > 0 && (
                              <div className="mt-0.5 truncate text-[10px] text-[#6B6A65] dark:text-[#A1A09A]">
                                {r.lineageChain.join(' → ')}
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveReelId(r.id);
                                onLoadCloudReel(r);
                                setNoticeMsg(`Loaded "${r.title}" onto stage.`);
                              }}
                              className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-md bg-[#3953BD] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-90 dark:bg-[#B9C3FF] dark:text-[#002388]"
                            >
                              <FolderOpen className="h-3 w-3" />
                              <span>Load</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(r.id)}
                              aria-label={`Delete ${r.title}`}
                              className="inline-flex min-h-[30px] cursor-pointer items-center justify-center rounded-md border border-[#C5C5D5] px-2 py-1 text-[#BA1A1A] transition hover:bg-[#BA1A1A]/10 dark:border-[#444653] dark:text-[#FFB4AB] dark:hover:bg-[#FFB4AB]/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
