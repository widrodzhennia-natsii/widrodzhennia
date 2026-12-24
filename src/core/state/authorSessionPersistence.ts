import { ActiveView } from '../../app/appTypes';
import { normalizeActiveView } from '../../app/navigationRoutes';
import { readRaw, removeStorageKey, writeJson } from '../storage/safeLocalStorage';
import { STORAGE_KEYS } from '../storage/storageRegistry';

export const AUTHOR_SESSION_STORAGE_KEY = STORAGE_KEYS.AUTHOR_SESSION;
export const AUTHOR_SESSION_TTL_OPTIONS = [1, 4, 8, 24] as const;
export const DEFAULT_AUTHOR_SESSION_TTL_HOURS = 8;

export interface PersistedAuthorSession {
  unlockedAt: number;
  expiresAt: number;
  inStudio: boolean;
  returnView: ActiveView;
  gradeId?: string;
  subjectId?: string;
  chapterId?: string;
}

export function normalizeAuthorSessionTtlHours(raw: unknown): number {
  const num = Number(raw);
  if ((AUTHOR_SESSION_TTL_OPTIONS as readonly number[]).includes(num)) {
    return num;
  }
  return DEFAULT_AUTHOR_SESSION_TTL_HOURS;
}

function sanitizeReturnView(raw: unknown): ActiveView {
  const normalized = normalizeActiveView(raw);
  return normalized === 'author_studio' ? 'bookshelf' : normalized;
}

export function savePersistedAuthorSession(session: PersistedAuthorSession): void {
  writeJson(AUTHOR_SESSION_STORAGE_KEY, session);
}

export function clearPersistedAuthorSession(): void {
  removeStorageKey(AUTHOR_SESSION_STORAGE_KEY);
}

export function loadPersistedAuthorSession(now = Date.now()): PersistedAuthorSession | null {
  const raw = readRaw(AUTHOR_SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedAuthorSession>;
    const expiresAt = Number(parsed?.expiresAt);
    const unlockedAt = Number(parsed?.unlockedAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= now) {
      clearPersistedAuthorSession();
      return null;
    }
    return {
      unlockedAt: Number.isFinite(unlockedAt) ? unlockedAt : now,
      expiresAt,
      inStudio: Boolean(parsed?.inStudio),
      returnView: sanitizeReturnView(parsed?.returnView),
      gradeId: typeof parsed?.gradeId === 'string' && parsed.gradeId ? parsed.gradeId : undefined,
      subjectId:
        typeof parsed?.subjectId === 'string' && parsed.subjectId ? parsed.subjectId : undefined,
      chapterId:
        typeof parsed?.chapterId === 'string' && parsed.chapterId ? parsed.chapterId : undefined,
    };
  } catch {
    clearPersistedAuthorSession();
    return null;
  }
}

export function createPersistedAuthorSession(
  ttlHours: number,
  now = Date.now(),
  extra?: Partial<Pick<PersistedAuthorSession, 'inStudio' | 'returnView' | 'gradeId' | 'subjectId' | 'chapterId'>>
): PersistedAuthorSession {
  const safeHours = normalizeAuthorSessionTtlHours(ttlHours);
  return {
    unlockedAt: now,
    expiresAt: now + safeHours * 60 * 60 * 1000,
    inStudio: Boolean(extra?.inStudio),
    returnView: sanitizeReturnView(extra?.returnView),
    gradeId: extra?.gradeId,
    subjectId: extra?.subjectId,
    chapterId: extra?.chapterId,
  };
}

export function patchPersistedAuthorSession(
  patch: Partial<Pick<PersistedAuthorSession, 'inStudio' | 'returnView' | 'gradeId' | 'subjectId' | 'chapterId'>>,
  now = Date.now()
): PersistedAuthorSession | null {
  const current = loadPersistedAuthorSession(now);
  if (!current) return null;
  const next: PersistedAuthorSession = {
    ...current,
    ...(patch.inStudio !== undefined ? { inStudio: Boolean(patch.inStudio) } : {}),
    ...(patch.returnView !== undefined ? { returnView: sanitizeReturnView(patch.returnView) } : {}),
    ...(patch.gradeId !== undefined ? { gradeId: patch.gradeId || undefined } : {}),
    ...(patch.subjectId !== undefined ? { subjectId: patch.subjectId || undefined } : {}),
    ...(patch.chapterId !== undefined ? { chapterId: patch.chapterId || undefined } : {}),
  };
  savePersistedAuthorSession(next);
  return next;
}

export function touchPersistedAuthorSession(
  ttlHours: number,
  now = Date.now(),
  force = false
): PersistedAuthorSession | null {
  const current = loadPersistedAuthorSession(now);
  if (!current) return null;
  const safeHours = normalizeAuthorSessionTtlHours(ttlHours);
  const ttlMs = safeHours * 60 * 60 * 1000;
  const remainingMs = current.expiresAt - now;
  if (!force && remainingMs > ttlMs * 0.75) {
    return current;
  }
  const next: PersistedAuthorSession = {
    ...current,
    expiresAt: now + ttlMs,
  };
  savePersistedAuthorSession(next);
  return next;
}
