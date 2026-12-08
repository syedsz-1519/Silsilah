import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { syncUserProfile } from './firestoreReels';

export interface CloudChatThread {
  id: string;
  ownerId: string;
  title: string;
  modelId: string;
  useSearchGrounding: boolean;
  lastMessagePreview: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CloudChatMessage {
  id: string;
  ownerId: string;
  threadId: string;
  role: 'user' | 'assistant';
  text: string;
  modelId: string;
  createdAtMs: number;
}

export interface CloudResearchReport {
  id: string;
  ownerId: string;
  topic: string;
  interactionId: string;
  status: 'planning' | 'in_progress' | 'completed' | 'failed';
  reportMarkdown: string;
  summaryText: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CloudMediaGeneration {
  id: string;
  ownerId: string;
  modality: 'image' | 'video' | 'world_preset' | 'transcript';
  title: string;
  prompt: string;
  aspectRatio: string;
  modelId: string;
  notes: string;
  createdAtMs: number;
}

function sanitizeId(raw: string, prefix: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 128);
  return cleaned.length >= 1 ? cleaned : `${prefix}-${Date.now()}`;
}

function clampStr(val: string | null | undefined, maxLen: number, fallback = ''): string {
  const trimmed = (val ?? fallback).trim();
  const base = trimmed.length > 0 ? trimmed : fallback;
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

export async function listChatThreads(uid: string): Promise<CloudChatThread[]> {
  const path = `users/${uid}/chatThreads`;
  try {
    const q = query(
      collection(db, 'users', uid, 'chatThreads'),
      where('ownerId', '==', uid),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          ownerId: String(data.ownerId ?? uid),
          title: String(data.title ?? 'Studio Thread'),
          modelId: String(data.modelId ?? 'gemini-4-hydrogen'),
          useSearchGrounding: Boolean(data.useSearchGrounding),
          lastMessagePreview: String(data.lastMessagePreview ?? ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertChatThread(
  user: User,
  input: {
    id?: string;
    title: string;
    modelId: string;
    useSearchGrounding: boolean;
    lastMessagePreview: string;
  },
): Promise<CloudChatThread> {
  await syncUserProfile(user);
  const uid = user.uid;
  const threadId = input.id
    ? sanitizeId(input.id, 'thread')
    : `thread-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/chatThreads/${threadId}`;

  const mutable = {
    title: clampStr(input.title, 120, 'Silsilah Studio Chat'),
    modelId: clampStr(input.modelId, 80, 'gemini-4-hydrogen'),
    useSearchGrounding: Boolean(input.useSearchGrounding),
    lastMessagePreview: clampStr(input.lastMessagePreview, 300, ''),
  };

  try {
    const ref = doc(db, 'users', uid, 'chatThreads', threadId);
    if (input.id) {
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: threadId,
        ownerId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const now = Date.now();
    return {
      id: threadId,
      ownerId: uid,
      ...mutable,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (err) {
    handleFirestoreError(
      err,
      input.id ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function deleteChatThread(uid: string, threadId: string): Promise<void> {
  const safeId = sanitizeId(threadId, 'thread');
  const path = `users/${uid}/chatThreads/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'chatThreads', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listChatMessages(
  uid: string,
  threadId: string,
): Promise<CloudChatMessage[]> {
  const safeThreadId = sanitizeId(threadId, 'thread');
  const path = `users/${uid}/chatThreads/${safeThreadId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'chatThreads', safeThreadId, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId ?? uid),
        threadId: String(data.threadId ?? safeThreadId),
        role: data.role === 'assistant' ? 'assistant' : 'user',
        text: String(data.text ?? ''),
        modelId: String(data.modelId ?? 'gemini-4-hydrogen'),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function appendChatMessage(
  user: User,
  threadId: string,
  input: { role: 'user' | 'assistant'; text: string; modelId: string },
): Promise<CloudChatMessage> {
  await syncUserProfile(user);
  const uid = user.uid;
  const safeThreadId = sanitizeId(threadId, 'thread');
  const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/chatThreads/${safeThreadId}/messages/${msgId}`;

  const payload = {
    id: msgId,
    ownerId: uid,
    threadId: safeThreadId,
    role: input.role,
    text: clampStr(input.text, 12000, ' '),
    modelId: clampStr(input.modelId, 80, 'gemini-4-hydrogen'),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(
      doc(db, 'users', uid, 'chatThreads', safeThreadId, 'messages', msgId),
      payload,
    );
    return {
      ...payload,
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listResearchReports(uid: string): Promise<CloudResearchReport[]> {
  const path = `users/${uid}/researchReports`;
  try {
    const q = query(
      collection(db, 'users', uid, 'researchReports'),
      where('ownerId', '==', uid),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const status = data.status;
        return {
          id: String(data.id ?? d.id),
          ownerId: String(data.ownerId ?? uid),
          topic: String(data.topic ?? ''),
          interactionId: String(data.interactionId ?? ''),
          status: (status === 'planning' ||
          status === 'in_progress' ||
          status === 'completed' ||
          status === 'failed'
            ? status
            : 'completed') as CloudResearchReport['status'],
          reportMarkdown: String(data.reportMarkdown ?? ''),
          summaryText: String(data.summaryText ?? ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveResearchReport(
  user: User,
  input: {
    id?: string;
    topic: string;
    interactionId: string;
    status: CloudResearchReport['status'];
    reportMarkdown: string;
    summaryText: string;
  },
): Promise<CloudResearchReport> {
  await syncUserProfile(user);
  const uid = user.uid;
  const reportId = input.id
    ? sanitizeId(input.id, 'research')
    : `research-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/researchReports/${reportId}`;

  const mutable = {
    interactionId: clampStr(input.interactionId, 160, 'interaction'),
    status: input.status,
    reportMarkdown: clampStr(input.reportMarkdown, 40000, ''),
    summaryText: clampStr(input.summaryText, 600, ''),
  };

  try {
    const ref = doc(db, 'users', uid, 'researchReports', reportId);
    if (input.id) {
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: reportId,
        ownerId: uid,
        topic: clampStr(input.topic, 500, 'Deep Research'),
        ...mutable,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const now = Date.now();
    return {
      id: reportId,
      ownerId: uid,
      topic: clampStr(input.topic, 500, 'Deep Research'),
      ...mutable,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (err) {
    handleFirestoreError(
      err,
      input.id ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function deleteResearchReport(uid: string, reportId: string): Promise<void> {
  const safeId = sanitizeId(reportId, 'research');
  const path = `users/${uid}/researchReports/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'researchReports', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listMediaGenerations(uid: string): Promise<CloudMediaGeneration[]> {
  const path = `users/${uid}/mediaGenerations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'mediaGenerations'),
      where('ownerId', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const mod = data.modality;
        return {
          id: String(data.id ?? d.id),
          ownerId: String(data.ownerId ?? uid),
          modality: (mod === 'image' ||
          mod === 'video' ||
          mod === 'world_preset' ||
          mod === 'transcript'
            ? mod
            : 'image') as CloudMediaGeneration['modality'],
          title: String(data.title ?? 'Generated Asset'),
          prompt: String(data.prompt ?? ''),
          aspectRatio: String(data.aspectRatio ?? '9:16'),
          modelId: String(data.modelId ?? ''),
          notes: String(data.notes ?? ''),
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveMediaGeneration(
  user: User,
  input: Omit<CloudMediaGeneration, 'id' | 'ownerId' | 'createdAtMs'>,
): Promise<CloudMediaGeneration> {
  await syncUserProfile(user);
  const uid = user.uid;
  const genId = `gen-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/mediaGenerations/${genId}`;

  const payload = {
    id: genId,
    ownerId: uid,
    modality: input.modality,
    title: clampStr(input.title, 160, 'Studio Asset'),
    prompt: clampStr(input.prompt, 1200, 'Studio prompt'),
    aspectRatio: clampStr(input.aspectRatio, 24, '9:16'),
    modelId: clampStr(input.modelId, 80, 'gemini'),
    notes: clampStr(input.notes, 2000, ''),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'mediaGenerations', genId), payload);
    return {
      ...payload,
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteMediaGeneration(uid: string, genId: string): Promise<void> {
  const safeId = sanitizeId(genId, 'gen');
  const path = `users/${uid}/mediaGenerations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'mediaGenerations', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
