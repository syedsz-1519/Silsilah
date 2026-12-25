import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Cloud,
  Copy,
  ExternalLink,
  FolderOpen,
  Globe2,
  LogIn,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GSAPTemplateData } from '../gsap/TemplateContext';
import { signInWithGoogle, signOutUser } from '../lib/firebase';
import {
  deleteCloudReel,
  listCloudReels,
  listPublishedChains,
  saveCloudReel,
  unpublishSharedChain,
  type CloudReelRecord,
  type PublishedChainIndexRecord,
} from '../lib/firestoreReels';
import { buildPublicChainUrl, formatShortDate } from '../lib/shareLinks';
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
  onOpenPublicChain?: (chainId: string) => void;
  onShowChainQr?: (chainId: string, title: string) => void;
  onPublishNew?: () => void;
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
  onOpenPublicChain,
  onShowChainQr,
  onPublishNew,
}: CloudReelsDrawerProps) {
  const [drawerTab, setDrawerTab] = useState<'reels' | 'published'>('reels');
  const [titleInput, setTitleInput] = useState(currentPresetName);
  const [reels, setReels] = useState<CloudReelRecord[]>([]);
  const [publishedLinks, setPublishedLinks] = useState<PublishedChainIndexRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingPublished, setLoadingPublished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeReelId, setActiveReelId] = useState<string | null>(null);
  const [confirmUnpublishId, setConfirmUnpublishId] = useState<string | null>(null);
  const [unpublishingId, setUnpublishingId] = useState<string | null>(null);
  const [copiedChainId, setCopiedChainId] = useState<string | null>(null);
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

  const loadPublishedList = async (uid: string) => {
    setLoadingPublished(true);
    setErrorMsg(null);
    try {
      const rows = await listPublishedChains(uid);
      setPublishedLinks(rows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load published links.',
      );
    } finally {
      setLoadingPublished(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !authReady || !user) return;
    void loadList(user.uid);
    void loadPublishedList(user.uid);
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
      setPublishedLinks([]);
      setActiveReelId(null);
      setConfirmUnpublishId(null);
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

  const handleCopyPublishedUrl = async (chainId: string) => {
    const url = buildPublicChainUrl(chainId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedChainId(chainId);
      setNoticeMsg('Copied public share link.');
      window.setTimeout(() => setCopiedChainId(null), 1800);
    } catch {
      setNoticeMsg(url);
    }
  };

  const handleUnpublish = async (chainId: string, title: string) => {
    if (!user) return;
    setUnpublishingId(chainId);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await unpublishSharedChain(user.uid, chainId);
      setPublishedLinks((prev) => prev.filter((item) => item.chainId !== chainId));
      setConfirmUnpublishId(null);
      setNoticeMsg(`Unpublished "${title}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to unpublish link.');
    } finally {
      setUnpublishingId(null);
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

              {/* Drawer Mode Switcher */}
              <div
                role="tablist"
                aria-label="Cloud Reels sections"
                className="grid grid-cols-2 gap-1 rounded-lg border border-[#C5C5D5] bg-[#EEEDF6] p-1 dark:border-[#444653] dark:bg-[#1E1F26]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'reels'}
                  onClick={() => setDrawerTab('reels')}
                  className={`min-h-[32px] cursor-pointer rounded-md px-3 text-xs font-semibold transition whitespace-nowrap ${
                    drawerTab === 'reels'
                      ? 'bg-white text-[#1A1B22] shadow-2xs dark:bg-[#292931] dark:text-[#E3E1EB]'
                      : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                  }`}
                >
                  Saved Reels ({reels.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'published'}
                  onClick={() => setDrawerTab('published')}
                  className={`min-h-[32px] cursor-pointer rounded-md px-3 text-xs font-semibold transition whitespace-nowrap ${
                    drawerTab === 'published'
                      ? 'bg-white text-[#1A1B22] shadow-2xs dark:bg-[#292931] dark:text-[#E3E1EB]'
                      : 'text-[#444653] hover:text-[#1A1B22] dark:text-[#C5C5D5] dark:hover:text-[#E3E1EB]'
                  }`}
                >
                  Published Links ({publishedLinks.length})
                </button>
              </div>

              {drawerTab === 'reels' ? (
                <>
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
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#1A1B22] dark:text-[#E3E1EB]">
                      Your Public Reel &amp; Isnad Pages
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void loadPublishedList(user.uid)}
                        disabled={loadingPublished}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#3953BD] hover:underline dark:text-[#B9C3FF]"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${loadingPublished ? 'animate-spin' : ''}`}
                        />
                        <span>Refresh</span>
                      </button>
                    </div>
                  </div>

                  {onPublishNew && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onPublishNew();
                      }}
                      className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E]"
                    >
                      <Globe2 className="h-3.5 w-3.5" />
                      <span>Publish Active Reel Page</span>
                    </button>
                  )}

                  {loadingPublished && publishedLinks.length === 0 ? (
                    <p className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 text-xs text-[#444653] dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#C5C5D5]">
                      Fetching published links...
                    </p>
                  ) : publishedLinks.length === 0 ? (
                    <p className="rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-4 text-xs leading-relaxed text-[#444653] dark:border-[#444653] dark:bg-[#1A1B22] dark:text-[#C5C5D5]">
                      No published links yet. Publish any reel to get a permanent
                      shareable page, QR code, and embed snippet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {publishedLinks.map((item) => {
                        const isConfirming = confirmUnpublishId === item.chainId;
                        return (
                          <div
                            key={item.chainId}
                            className="space-y-2.5 rounded-xl border border-[#C5C5D5] bg-[#F4F2FC] p-3.5 dark:border-[#444653] dark:bg-[#1A1B22]"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-xs font-bold text-[#1A1B22] dark:text-[#E3E1EB]">
                                  {item.title}
                                </p>
                                <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold">
                                  {item.citationStatus === 'verified' ? (
                                    <>
                                      <ShieldCheck className="h-3 w-3 text-[#0F766E] dark:text-[#34D399]" />
                                      <span className="text-[#0F766E] dark:text-[#34D399]">
                                        Verified
                                      </span>
                                    </>
                                  ) : item.citationStatus === 'warning' ? (
                                    <>
                                      <AlertTriangle className="h-3 w-3 text-amber-600 dark:text-amber-300" />
                                      <span className="text-amber-700 dark:text-amber-300">
                                        Review
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-[#6B6A65] dark:text-[#A1A09A]">
                                      Unchecked
                                    </span>
                                  )}
                                </span>
                              </div>
                              <p className="mt-0.5 font-code text-[10px] tabular-nums text-[#444653] dark:text-[#C5C3BC]">
                                {item.durationSec}s · {formatShortDate(item.createdAtMs)}
                                {item.citationRef ? ` · ${item.citationRef}` : ''}
                              </p>
                            </div>

                            {isConfirming ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300">
                                <span>Unpublish this link?</span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={unpublishingId === item.chainId}
                                    onClick={() =>
                                      void handleUnpublish(item.chainId, item.title)
                                    }
                                    className="cursor-pointer rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                                  >
                                    {unpublishingId === item.chainId
                                      ? 'Removing...'
                                      : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmUnpublishId(null)}
                                    className="cursor-pointer rounded-md border border-[#C5C5D5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1A1B22] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {onOpenPublicChain && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenPublicChain(item.chainId);
                                    }}
                                    className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-md bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E]"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    <span>Open</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleCopyPublishedUrl(item.chainId)}
                                  className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-md border border-[#C5C5D5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1A1B22] hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                                >
                                  {copiedChainId === item.chainId ? (
                                    <>
                                      <Check className="h-3 w-3 text-[#0F766E] dark:text-[#34D399]" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                                {onShowChainQr && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onShowChainQr(item.chainId, item.title);
                                    }}
                                    className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-md border border-[#C5C5D5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1A1B22] hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
                                  >
                                    <QrCode className="h-3 w-3" />
                                    <span>QR</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setConfirmUnpublishId(item.chainId)}
                                  aria-label={`Unpublish ${item.title}`}
                                  className="ml-auto inline-flex min-h-[30px] cursor-pointer items-center justify-center rounded-md border border-[#C5C5D5] px-2 py-1 text-[#BA1A1A] hover:bg-[#BA1A1A]/10 dark:border-[#444653] dark:text-[#FFB4AB]"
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
