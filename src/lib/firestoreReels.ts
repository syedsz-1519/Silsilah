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
} from 'firebase/firestore';
import type { GSAPEngineId } from '../gsap/TemplateContext';
import type { ThemePalette } from '../types/animator';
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
}

export interface CloudReelRecord extends CloudReelInput {
  id: string;
  ownerId: string;
  createdAtMs: number;
  updatedAtMs: number;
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

  const sanitizedMutable = {
    title: clampStr(input.title, 120, 'Untitled DeenTech Reel'),
    templateId: clampStr(input.templateId, 80, 'digital-scholar'),
    engineId: clampStr(input.engineId, 60, 'digital-scholar'),
    themeId: clampStr(input.themeId, 80, 'emerald-circuit'),
    durationSec: Math.max(5, Math.min(120, Math.round(input.durationSec || 15))),
    headline: clampStr(input.headline, 200, ''),
    subtitle: clampStr(input.subtitle, 300, ''),
    arabicText: clampStr(input.arabicText, 300, ''),
    codeSnippet: clampStr(input.codeSnippet, 2000, ''),
    ctaLabel: clampStr(input.ctaLabel, 120, ''),
    promptText: clampStr(input.promptText, 500, ''),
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
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'Untitled Reel'),
        templateId: String(data.templateId ?? 'digital-scholar'),
        engineId: String(data.engineId ?? 'digital-scholar'),
        themeId: String(data.themeId ?? 'emerald-circuit'),
        durationSec: Number(data.durationSec ?? 15),
        headline: String(data.headline ?? ''),
        subtitle: String(data.subtitle ?? ''),
        arabicText: String(data.arabicText ?? ''),
        codeSnippet: String(data.codeSnippet ?? ''),
        ctaLabel: String(data.ctaLabel ?? ''),
        promptText: String(data.promptText ?? ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    return rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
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
