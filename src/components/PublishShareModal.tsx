import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Loader2,
  Lock,
  LogIn,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { GSAP_PRESET_TEMPLATES } from '../data/gsapTemplates';
import { publishSharedChain, type SharedChainRecord } from '../lib/firestoreReels';
import { REDUCED_FADE_TRANSITION } from '../lib/motionPresets';
import {
  buildEmbedIframeSnippet,
  buildPublicChainUrl,
  downloadQrPng,
  generateQrDataUrl,
} from '../lib/shareLinks';
import { useReelStore } from '../store/useReelStore';

interface PublishShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onRequestSignIn: () => void;
  onOpenPublicChain?: (chainId: string) => void;
  onPublished?: (record: SharedChainRecord) => void;
  /** When set, opens directly in share/QR/embed mode for an existing published chain */
  existingChainId?: string | null;
  existingTitle?: string | null;
}

export function PublishShareModal({
  isOpen,
  onClose,
  user,
  onRequestSignIn,
  onOpenPublicChain,
  onPublished,
  existingChainId = null,
  existingTitle = null,
}: PublishShareModalProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const {
    projectName,
    headline,
    subtitle,
    arabicText,
    codeSnippet,
    ctaLabel,
    durationSec,
    themeId,
    selectedTemplateId,
    citation,
    lineage,
    addToast,
  } = useReelStore();

  const [publishedChainId, setPublishedChainId] = useState<string | null>(null);
  const [publishedTitle, setPublishedTitle] = useState<string>('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'url' | 'embed' | null>(null);
  const [isDownloadingQr, setIsDownloadingQr] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setCopiedField(null);
    if (existingChainId) {
      setPublishedChainId(existingChainId);
      setPublishedTitle(existingTitle || projectName || headline || 'Silsilah Reel');
    } else {
      setPublishedChainId(null);
      setPublishedTitle(projectName || headline || 'Silsilah Reel');
    }
  }, [existingChainId, existingTitle, headline, isOpen, projectName]);

  useEffect(() => {
    if (!isOpen || !publishedChainId) {
      setQrDataUrl(null);
      return;
    }
    let active = true;
    const publicUrl = buildPublicChainUrl(publishedChainId);
    void generateQrDataUrl(publicUrl, 512)
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [isOpen, publishedChainId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handlePublish = async () => {
    if (!user) {
      onRequestSignIn();
      return;
    }
    setIsPublishing(true);
    setErrorMsg(null);
    try {
      const matchedTpl = GSAP_PRESET_TEMPLATES.find(
        (t) => t.id === selectedTemplateId,
      );
      const record = await publishSharedChain(user, {
        title: projectName || headline || 'Silsilah Reel Chain',
        templateId: selectedTemplateId,
        engineId: matchedTpl?.engineId ?? 'digital-scholar',
        themeId,
        durationSec,
        headline,
        subtitle,
        arabicText,
        codeSnippet,
        ctaLabel,
        citationRef: citation.reference,
        citationStatus: citation.status,
        attributionChain: lineage.attributionChain,
      });
      setPublishedChainId(record.chainId);
      setPublishedTitle(record.title);
      onPublished?.(record);
      addToast({
        kind: 'success',
        title: 'Public Page Published',
        message: `"${record.title}" is now shareable with its Isnad chain.`,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not publish public page. Make sure your account email is verified.',
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const publicUrl = publishedChainId ? buildPublicChainUrl(publishedChainId) : '';
  const embedSnippet = publishedChainId
    ? buildEmbedIframeSnippet(publishedChainId, publishedTitle)
    : '';

  const handleCopy = async (kind: 'url' | 'embed', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(kind);
      window.setTimeout(() => setCopiedField(null), 1800);
      addToast({
        kind: 'success',
        title: kind === 'url' ? 'Share Link Copied' : 'Embed Code Copied',
        message:
          kind === 'url'
            ? 'Anyone with this link can view the reel and Isnad tree.'
            : 'Paste this iframe into your course site or blog.',
      });
    } catch {
      addToast({
        kind: 'warning',
        title: 'Copy Unavailable',
        message: 'Select and copy the field manually.',
      });
    }
  };

  const handleDownloadQr = async () => {
    if (!publishedChainId || isDownloadingQr) return;
    setIsDownloadingQr(true);
    try {
      await downloadQrPng(publicUrl, publishedTitle);
      addToast({
        kind: 'success',
        title: 'QR Code Downloaded',
        message: 'High-resolution PNG ready for slides, flyers, and handouts.',
      });
    } catch {
      addToast({
        kind: 'error',
        title: 'QR Export Failed',
        message: 'Could not render QR code PNG.',
      });
    } finally {
      setIsDownloadingQr(false);
    }
  };

  const summaryTitle = projectName || headline || 'Untitled Silsilah Reel';

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="publish-share-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 8, scale: 0.98 }
            }
            transition={
              prefersReducedMotion
                ? REDUCED_FADE_TRANSITION
                : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
            }
            className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#E5E3DC] bg-white shadow-2xl dark:border-[#2F2F2C] dark:bg-[#1B1B19]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E3DC] bg-[#FAF9F5] px-6 py-4 dark:border-[#2F2F2C] dark:bg-[#141413]">
              <div className="min-w-0">
                <h2
                  id="publish-share-modal-title"
                  className="font-headline text-base font-semibold text-[#18181B] dark:text-[#F4F3EE]"
                >
                  {publishedChainId
                    ? 'Share Reel & Isnad Page'
                    : 'Publish Public Reel & Isnad Page'}
                </h2>
                <p className="mt-0.5 text-xs text-[#6B6A65] dark:text-[#A1A09A]">
                  {publishedChainId
                    ? 'Permanent link, scannable QR code, and embed snippet.'
                    : 'Create an immutable, read-only scholarly link anyone can open.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close publish and share dialog"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#52524E] transition hover:bg-[#F3F1EC] hover:text-[#18181B] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#A1A09A] dark:hover:bg-[#252522] dark:hover:text-[#F4F3EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {errorMsg && (
                <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {!publishedChainId ? (
                <>
                  {/* Pre-Publish Snapshot Summary */}
                  <div className="space-y-3 rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] p-4 dark:border-[#2F2F2C] dark:bg-[#141413]">
                    <div>
                      <p className="text-sm font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                        {summaryTitle}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 font-code text-[11px] tabular-nums text-[#6B6A65] dark:text-[#A1A09A]">
                        <span>{durationSec}s 9:16</span>
                        <span aria-hidden="true">·</span>
                        <span>Isnad Depth #{lineage.remixDepth}</span>
                        {citation.reference && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{citation.reference}</span>
                          </>
                        )}
                      </p>
                    </div>

                    {arabicText && (
                      <p
                        dir="rtl"
                        style={{ fontFamily: `'Amiri Quran', 'Amiri', serif` }}
                        className="border-t border-[#E5E3DC] pt-3 text-right text-lg leading-loose text-[#8A6A00] dark:border-[#2F2F2C] dark:text-[#E5C457]"
                      >
                        {arabicText}
                      </p>
                    )}

                    <dl className="divide-y divide-[#E5E3DC] border-t border-[#E5E3DC] text-xs dark:divide-[#2F2F2C] dark:border-[#2F2F2C]">
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-[#6B6A65] dark:text-[#A1A09A]">
                          Source Status
                        </dt>
                        <dd className="inline-flex items-center gap-1 font-medium text-[#18181B] dark:text-[#F4F3EE]">
                          {citation.status === 'verified' ? (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#34D399]" />
                              <span className="text-[#0F766E] dark:text-[#34D399]">
                                Verified
                              </span>
                            </>
                          ) : citation.status === 'warning' ? (
                            <>
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                              <span className="text-amber-700 dark:text-amber-300">
                                Needs Review
                              </span>
                            </>
                          ) : (
                            <span>Unchecked</span>
                          )}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-[#6B6A65] dark:text-[#A1A09A]">
                          Attribution Links
                        </dt>
                        <dd className="font-code text-[11px] tabular-nums text-[#18181B] dark:text-[#F4F3EE]">
                          {lineage.attributionChain.length} recorded
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-[#6B6A65] dark:text-[#A1A09A]">
                          Privacy
                        </dt>
                        <dd className="inline-flex items-center gap-1 text-[#52524E] dark:text-[#C5C3BC]">
                          <Lock className="h-3 w-3" />
                          <span>No email or private data shared</span>
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <p className="text-xs leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                    Published pages are accessible only to people with the link—never
                    listed in a public directory. You can unpublish any link anytime
                    from Cloud Reels under Published Links.
                  </p>

                  {!user ? (
                    <button
                      type="button"
                      onClick={onRequestSignIn}
                      className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0D655E] dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
                    >
                      <LogIn className="h-4 w-4" />
                      <span>Sign in to Publish Public Page</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isPublishing}
                      onClick={() => void handlePublish()}
                      className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0D655E] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none disabled:cursor-wait disabled:opacity-60 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
                    >
                      {isPublishing ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Publishing Snapshot...</span>
                        </>
                      ) : (
                        <>
                          <Globe2 className="h-4 w-4" />
                          <span>Publish Shareable Reel Page</span>
                        </>
                      )}
                    </button>
                  )}
                </>
              ) : (
                <>
                  {/* Direct Public Link */}
                  <div className="space-y-2">
                    <label
                      htmlFor="published-chain-url"
                      className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]"
                    >
                      Public Share Link
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="published-chain-url"
                        type="text"
                        readOnly
                        value={publicUrl}
                        onFocus={(e) => e.currentTarget.select()}
                        className="min-h-[40px] flex-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] px-3 font-code text-[11px] text-[#18181B] focus:border-[#0F766E] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#F4F3EE]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCopy('url', publicUrl)}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0D655E] whitespace-nowrap shrink-0 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
                      >
                        {copiedField === 'url' ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    {onOpenPublicChain && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPublicChain(publishedChainId);
                        }}
                        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline dark:text-[#34D399]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open Public Showcase Page</span>
                      </button>
                    )}
                  </div>

                  {/* QR Code Card */}
                  <div className="flex flex-col items-center gap-4 rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] p-4 sm:flex-row dark:border-[#2F2F2C] dark:bg-[#141413]">
                    <div className="flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E5E3DC] bg-white p-2 dark:border-[#2F2F2C]">
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt={`QR code for ${publishedTitle}`}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <QrCode className="h-8 w-8 text-[#8D8B84]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
                      <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]">
                        Slide &amp; Handout QR Code
                      </p>
                      <p className="text-xs leading-relaxed text-[#6B6A65] dark:text-[#A1A09A]">
                        Display during khutbahs, study circles, or print on handouts so
                        audiences can open the verified citation chain instantly.
                      </p>
                      <button
                        type="button"
                        disabled={!qrDataUrl || isDownloadingQr}
                        onClick={() => void handleDownloadQr()}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181B] transition hover:border-[#0F766E] hover:text-[#0F766E] whitespace-nowrap shrink-0 disabled:opacity-50 dark:border-[#2F2F2C] dark:bg-[#1B1B19] dark:text-[#F4F3EE] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download QR PNG</span>
                      </button>
                    </div>
                  </div>

                  {/* Embed Snippet */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="published-chain-embed"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EE]"
                      >
                        <Code2 className="h-3.5 w-3.5 text-[#3953BD] dark:text-[#B9C3FF]" />
                        <span>Embed on Course Site or Blog</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleCopy('embed', embedSnippet)}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#3953BD] hover:underline whitespace-nowrap shrink-0 dark:text-[#B9C3FF]"
                      >
                        {copiedField === 'embed' ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy Snippet</span>
                          </>
                        )}
                      </button>
                    </div>
                    <textarea
                      id="published-chain-embed"
                      readOnly
                      rows={3}
                      value={embedSnippet}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] p-2.5 font-code text-[11px] leading-relaxed text-[#52524E] focus:border-[#3953BD] focus:outline-none dark:border-[#2F2F2C] dark:bg-[#141413] dark:text-[#C5C3BC]"
                    />
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
