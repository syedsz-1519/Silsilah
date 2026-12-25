import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { GSAPEngineId } from '../gsap/TemplateContext';
import type {
  CreatorExportPreset,
  ExportFormatId,
  ExportQualityId,
  ThemePalette,
} from '../types/animator';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface CloudReelInput {
  title: string;
  templateId: string;
  engineId: GSAPEngineId | string;
  themeId: string;
  durationSec: number;
  headline: string;
  subtitle: string;
  arabicText: string;
  codeSnippet: string;
  ctaLabel: string;
  promptText: string;
  citationRef?: string;
  citationStatus?: 'unverified' | 'verified' | 'warning';
  originTemplateId?: string;
  lineageChain?: string[];
}

export interface CloudReelRecord extends CloudReelInput {
  id: string;
  ownerId: string;
  citationRef: string;
  citationStatus: 'unverified' | 'verified' | 'warning';
  originTemplateId: string;
  lineageChain: string[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SharedChainInput {
  title: string;
  templateId: string;
  engineId: string;
  themeId: string;
  durationSec: number;
  headline: string;
  subtitle: string;
  arabicText: string;
  codeSnippet: string;
  ctaLabel: string;
  citationRef: string;
  citationStatus: 'unverified' | 'verified' | 'warning';
  attributionChain: string[];
}

export interface SharedChainRecord extends SharedChainInput {
  chainId: string;
  ownerId: string;
  createdAtMs: number;
}

export interface PublishedChainIndexRecord {
  chainId: string;
  ownerId: string;
  title: string;
  templateId: string;
  durationSec: number;
  citationRef: string;
  citationStatus: 'unverified' | 'verified' | 'warning';
  createdAtMs: number;
}

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 128);
  if (cleaned.length >= 1) return cleaned;
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampStr(
  value: string | undefined | null,
  maxLen: number,
  fallback = '',
): string {
  const normalized = (value ?? fallback).trim();
  const base = normalized.length > 0 ? normalized : fallback;
  return base.slice(0, maxLen);
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

const profileSyncPromises = new Map<string, Promise<void>>();

export async function syncUserProfile(user: User): Promise<void> {
  const uid = user.uid;
  const inflight = profileSyncPromises.get(uid);
  if (inflight) return inflight;

  const task = (async () => {
    const profilePath = `users/${uid}`;
    const displayName = clampStr(
      user.displayName || user.email?.split('@')[0],
      100,
      'Creator',
    );
    try {
      const profileRef = doc(db, 'users', uid);
      const snap = await getDoc(profileRef);
      if (!snap.exists()) {
        await setDoc(profileRef, {
          uid,
          displayName,
          updatedAt: serverTimestamp(),
        });
      } else if (snap.data()?.displayName !== displayName) {
        await updateDoc(profileRef, {
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    }

    if (user.email) {
      const privatePath = `users/${uid}/private/info`;
      const email = clampStr(user.email, 254, 'creator@deentech.app');
      try {
        const privateRef = doc(db, 'users', uid, 'private', 'info');
        const privSnap = await getDoc(privateRef);
        if (!privSnap.exists()) {
          await setDoc(privateRef, {
            uid,
            email,
            createdAt: serverTimestamp(),
          });
        } else if (privSnap.data()?.email !== email) {
          await updateDoc(privateRef, { email });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, privatePath);
      }
    }
  })().finally(() => {
    profileSyncPromises.delete(uid);
  });

  profileSyncPromises.set(uid, task);
  return task;
}

export async function saveCloudReel(
  user: User,
  input: CloudReelInput,
  existingId?: string,
): Promise<CloudReelRecord> {
  await syncUserProfile(user);
  const uid = user.uid;
  const reelId = existingId
    ? sanitizeId(existingId, 'reel')
    : `reel-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const docPath = `users/${uid}/reels/${reelId}`;

  const normalizedChain =
    Array.isArray(input.lineageChain) && input.lineageChain.length > 0
      ? input.lineageChain
          .map((item) => clampStr(String(item), 120, 'Silsilah Root'))
          .filter((item) => item.length >= 1)
          .slice(0, 10)
      : ['Silsilah Root Library', clampStr(input.title, 120, 'Untitled DeenTech Reel')];

  const normalizedCitationStatus: 'unverified' | 'verified' | 'warning' =
    input.citationStatus === 'verified' || input.citationStatus === 'warning'
      ? input.citationStatus
      : 'unverified';

  const sanitizedMutable = {
    title: clampStr(input.title, 120, 'Untitled DeenTech Reel'),
    templateId: clampStr(input.templateId, 80, 'digital-scholar'),
    engineId: clampStr(input.engineId, 60, 'digital-scholar'),
    themeId: clampStr(input.themeId, 80, 'emerald-circuit'),
    durationSec: Math.max(5, Math.min(120, Math.round(input.durationSec || 60))),
    headline: clampStr(input.headline, 200, ''),
    subtitle: clampStr(input.subtitle, 300, ''),
    arabicText: clampStr(input.arabicText, 300, ''),
    codeSnippet: clampStr(input.codeSnippet, 2000, ''),
    ctaLabel: clampStr(input.ctaLabel, 120, ''),
    promptText: clampStr(input.promptText, 500, ''),
    citationRef: clampStr(input.citationRef, 120, ''),
    citationStatus: normalizedCitationStatus,
    originTemplateId: clampStr(input.originTemplateId || input.templateId, 80, 'gsap-fusion-digital-scholar'),
    lineageChain: normalizedChain.length > 0 ? normalizedChain : ['Silsilah Root Library'],
  };

  try {
    const ref = doc(db, 'users', uid, 'reels', reelId);
    if (existingId) {
      await updateDoc(ref, {
        ...sanitizedMutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: reelId,
        ownerId: uid,
        ...sanitizedMutable,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const now = Date.now();
    return {
      id: reelId,
      ownerId: uid,
      ...sanitizedMutable,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      docPath,
    );
  }
}

export async function listCloudReels(uid: string): Promise<CloudReelRecord[]> {
  const collectionPath = `users/${uid}/reels`;
  try {
    const q = query(
      collection(db, 'users', uid, 'reels'),
      where('ownerId', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    const rows: CloudReelRecord[] = snap.docs.map((d) => {
      const data = d.data();
      const rawStatus = String(data.citationStatus ?? 'unverified');
      const citationStatus: 'unverified' | 'verified' | 'warning' =
        rawStatus === 'verified' || rawStatus === 'warning'
          ? rawStatus
          : 'unverified';
      const lineageChain = Array.isArray(data.lineageChain)
        ? data.lineageChain.map((s) => String(s)).slice(0, 10)
        : ['Silsilah Root Library', String(data.title ?? 'Untitled Reel')];
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'Untitled Reel'),
        templateId: String(data.templateId ?? 'digital-scholar'),
        engineId: String(data.engineId ?? 'digital-scholar'),
        themeId: String(data.themeId ?? 'emerald-circuit'),
        durationSec: Number(data.durationSec ?? 60),
        headline: String(data.headline ?? ''),
        subtitle: String(data.subtitle ?? ''),
        arabicText: String(data.arabicText ?? ''),
        codeSnippet: String(data.codeSnippet ?? ''),
        ctaLabel: String(data.ctaLabel ?? ''),
        promptText: String(data.promptText ?? ''),
        citationRef: String(data.citationRef ?? ''),
        citationStatus,
        originTemplateId: String(data.originTemplateId ?? data.templateId ?? ''),
        lineageChain,
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    return rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function publishSharedChain(
  user: User,
  input: SharedChainInput,
): Promise<SharedChainRecord> {
  await syncUserProfile(user);
  const uid = user.uid;
  const chainId = sanitizeId(
    `chain-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    'chain',
  );
  const docPath = `sharedChains/${chainId}`;

  const attributionChain =
    Array.isArray(input.attributionChain) && input.attributionChain.length > 0
      ? input.attributionChain
          .map((s) => clampStr(String(s), 120, 'Silsilah Root Library'))
          .filter((s) => s.length >= 1)
          .slice(0, 10)
      : ['Silsilah Root Library', clampStr(input.title, 120, 'Silsilah Chain')];

  const payload = {
    chainId,
    ownerId: uid,
    title: clampStr(input.title, 120, 'Silsilah Reel Chain'),
    templateId: clampStr(input.templateId, 80, 'gsap-fusion-digital-scholar'),
    engineId: clampStr(input.engineId, 60, 'digital-scholar'),
    themeId: clampStr(input.themeId, 80, 'ramadan-nights'),
    durationSec: Math.max(5, Math.min(60, Math.round(input.durationSec || 60))),
    headline: clampStr(input.headline, 200, ''),
    subtitle: clampStr(input.subtitle, 300, ''),
    arabicText: clampStr(input.arabicText, 300, ''),
    codeSnippet: clampStr(input.codeSnippet, 2000, ''),
    ctaLabel: clampStr(input.ctaLabel, 120, ''),
    citationRef: clampStr(input.citationRef, 120, ''),
    citationStatus: (input.citationStatus === 'verified' || input.citationStatus === 'warning'
      ? input.citationStatus
      : 'unverified') as 'unverified' | 'verified' | 'warning',
    attributionChain: attributionChain.length > 0 ? attributionChain : ['Silsilah Root Library'],
  };

  const indexPayload = {
    chainId,
    ownerId: uid,
    title: payload.title,
    templateId: payload.templateId,
    durationSec: payload.durationSec,
    citationRef: payload.citationRef,
    citationStatus: payload.citationStatus,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'sharedChains', chainId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'publishedChains', chainId), {
      ...indexPayload,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      ...payload,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function listPublishedChains(
  uid: string,
): Promise<PublishedChainIndexRecord[]> {
  const collectionPath = `users/${uid}/publishedChains`;
  try {
    const q = query(
      collection(db, 'users', uid, 'publishedChains'),
      where('ownerId', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const rawStatus = String(data.citationStatus ?? 'unverified');
        const citationStatus: 'unverified' | 'verified' | 'warning' =
          rawStatus === 'verified' || rawStatus === 'warning'
            ? rawStatus
            : 'unverified';
        return {
          chainId: String(data.chainId ?? d.id),
          ownerId: String(data.ownerId ?? uid),
          title: String(data.title ?? 'Published Reel'),
          templateId: String(data.templateId ?? 'gsap-fusion-digital-scholar'),
          durationSec: Math.max(5, Math.min(60, Number(data.durationSec ?? 30))),
          citationRef: String(data.citationRef ?? ''),
          citationStatus,
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function unpublishSharedChain(
  uid: string,
  chainId: string,
): Promise<void> {
  const safeId = sanitizeId(chainId, 'chain');
  const docPath = `sharedChains/${safeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'sharedChains', safeId));
    batch.delete(doc(db, 'users', uid, 'publishedChains', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function getSharedChain(
  chainId: string,
): Promise<SharedChainRecord | null> {
  const safeId = sanitizeId(chainId, 'chain');
  const docPath = `sharedChains/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'sharedChains', safeId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const rawStatus = String(data.citationStatus ?? 'unverified');
    const citationStatus: 'unverified' | 'verified' | 'warning' =
      rawStatus === 'verified' || rawStatus === 'warning'
        ? rawStatus
        : 'unverified';
    return {
      chainId: String(data.chainId ?? snap.id),
      ownerId: String(data.ownerId ?? ''),
      title: String(data.title ?? 'Silsilah Shared Chain'),
      templateId: String(data.templateId ?? 'gsap-fusion-digital-scholar'),
      engineId: String(data.engineId ?? 'digital-scholar'),
      themeId: String(data.themeId ?? 'ramadan-nights'),
      durationSec: Math.max(5, Math.min(60, Number(data.durationSec ?? 60))),
      headline: String(data.headline ?? ''),
      subtitle: String(data.subtitle ?? ''),
      arabicText: String(data.arabicText ?? ''),
      codeSnippet: String(data.codeSnippet ?? ''),
      ctaLabel: String(data.ctaLabel ?? ''),
      citationRef: String(data.citationRef ?? ''),
      citationStatus,
      attributionChain: Array.isArray(data.attributionChain)
        ? data.attributionChain.map((s) => String(s)).slice(0, 10)
        : ['Silsilah Root Library'],
      createdAtMs: toMillis(data.createdAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function deleteCloudReel(
  uid: string,
  reelId: string,
): Promise<void> {
  const safeId = sanitizeId(reelId, 'reel');
  const docPath = `users/${uid}/reels/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'reels', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function saveCloudBrandTheme(
  user: User,
  palette: ThemePalette,
): Promise<ThemePalette> {
  await syncUserProfile(user);
  const uid = user.uid;
  const brandId = sanitizeId(palette.id || `brand-${Date.now()}`, 'brand');
  const docPath = `users/${uid}/brandThemes/${brandId}`;

  const payload = {
    id: brandId,
    ownerId: uid,
    name: clampStr(palette.name, 80, 'Custom Brand'),
    bgStart: clampStr(palette.bgStart, 20, '#0f172a'),
    bgEnd: clampStr(palette.bgEnd, 20, '#1e293b'),
    accentPrimary: clampStr(palette.accentPrimary, 20, '#f6d365'),
    accentSecondary: clampStr(palette.accentSecondary, 20, '#27ae60'),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'brandThemes', brandId), payload);
    return {
      ...palette,
      id: brandId,
      name: payload.name,
      bgStart: payload.bgStart,
      bgEnd: payload.bgEnd,
      accentPrimary: payload.accentPrimary,
      accentSecondary: payload.accentSecondary,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function listCloudBrandThemes(
  uid: string,
): Promise<ThemePalette[]> {
  const collectionPath = `users/${uid}/brandThemes`;
  try {
    const q = query(
      collection(db, 'users', uid, 'brandThemes'),
      where('ownerId', '==', uid),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? 'Cloud Brand'),
        subtitle: 'Cloud Brand Palette',
        bgStart: String(data.bgStart ?? '#0f172a'),
        bgEnd: String(data.bgEnd ?? '#1e293b'),
        accentPrimary: String(data.accentPrimary ?? '#f6d365'),
        accentSecondary: String(data.accentSecondary ?? '#27ae60'),
        cardBg: 'rgba(255, 255, 255, 0.94)',
        cardText: '#1A1B22',
        textPrimary: '#ffffff',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

function normalizePresetQuality(val: unknown): ExportQualityId {
  if (
    val === 'standard' ||
    val === 'hd' ||
    val === 'ultra' ||
    val === 'prores4k'
  ) {
    return val;
  }
  return 'hd';
}

function normalizePresetFormat(val: unknown): ExportFormatId {
  if (
    val === 'mp4' ||
    val === 'mov' ||
    val === 'webm' ||
    val === 'gif' ||
    val === 'png-zip'
  ) {
    return val;
  }
  return 'mp4';
}

export async function saveCloudExportPreset(
  user: User,
  preset: CreatorExportPreset,
): Promise<CreatorExportPreset> {
  await syncUserProfile(user);
  const uid = user.uid;
  const presetId = sanitizeId(preset.id || `preset-${Date.now()}`, 'preset');
  const docPath = `users/${uid}/exportPresets/${presetId}`;

  const quality = normalizePresetQuality(preset.quality);
  const format = normalizePresetFormat(preset.format);
  const crf = Math.max(15, Math.min(24, Math.round(Number(preset.crf) || 18)));
  const name = clampStr(preset.name, 80, 'Custom Export Preset');

  const payload = {
    id: presetId,
    ownerId: uid,
    name,
    quality,
    format,
    crf,
    includeAudio: Boolean(preset.includeAudio),
    showWatermark: Boolean(preset.showWatermark),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'exportPresets', presetId), payload);
    return {
      id: presetId,
      name,
      quality,
      format,
      crf,
      includeAudio: payload.includeAudio,
      showWatermark: payload.showWatermark,
      createdAtMs: preset.createdAtMs || Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function listCloudExportPresets(
  uid: string,
): Promise<CreatorExportPreset[]> {
  const collectionPath = `users/${uid}/exportPresets`;
  try {
    const q = query(
      collection(db, 'users', uid, 'exportPresets'),
      where('ownerId', '==', uid),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? 'Creator Preset'),
          quality: normalizePresetQuality(data.quality),
          format: normalizePresetFormat(data.format),
          crf: Math.max(15, Math.min(24, Math.round(Number(data.crf ?? 18)))),
          includeAudio: Boolean(data.includeAudio ?? true),
          showWatermark: Boolean(data.showWatermark ?? true),
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function deleteCloudExportPreset(
  uid: string,
  presetId: string,
): Promise<void> {
  const safeId = sanitizeId(presetId, 'preset');
  const docPath = `users/${uid}/exportPresets/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'exportPresets', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
