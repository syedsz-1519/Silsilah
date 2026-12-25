import QRCode from 'qrcode';

export function buildPublicChainUrl(chainId: string): string {
  if (typeof window === 'undefined') {
    return `?chainId=${encodeURIComponent(chainId)}`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('chainId', chainId);
  return url.toString();
}

export function buildEmbedChainUrl(chainId: string): string {
  if (typeof window === 'undefined') {
    return `?chainId=${encodeURIComponent(chainId)}&embed=1`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('chainId', chainId);
  url.searchParams.set('embed', '1');
  return url.toString();
}

export function buildEmbedIframeSnippet(chainId: string, title: string): string {
  const safeTitle = (title || 'Silsilah Reel').replace(/"/g, '&quot;');
  const src = buildEmbedChainUrl(chainId);
  return `<iframe src="${src}" title="${safeTitle}" width="360" height="680" style="border:1px solid #E5E3DC;border-radius:16px;overflow:hidden;" loading="lazy" allow="autoplay"></iframe>`;
}

export async function generateQrDataUrl(
  value: string,
  sizePx = 512,
): Promise<string> {
  return QRCode.toDataURL(value, {
    width: sizePx,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#18181B',
      light: '#FFFFFF',
    },
  });
}

export async function downloadQrPng(
  value: string,
  filenameBase: string,
): Promise<void> {
  const dataUrl = await generateQrDataUrl(value, 1024);
  const safeBase = filenameBase
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'silsilah-chain';
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${safeBase}-qr.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function formatShortDate(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return 'Recently published';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return 'Published';
  }
}
