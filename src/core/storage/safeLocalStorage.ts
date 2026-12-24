/**
 * Безпечна обгортка над `localStorage` для WebView, приватного режиму й обмеженої квоти.
 * Жодних необроблених `SecurityError`, `SyntaxError` або `QuotaExceededError`.
 */

export type StorageFailureReason = 'unavailable' | 'quota' | 'corrupt';

export type StorageWriteResult =
  | { ok: true }
  | { ok: false; reason: StorageFailureReason; error?: unknown };

export type StorageReadResult<T> =
  | { ok: true; value: T; found: true }
  | { ok: true; value: T; found: false }
  | { ok: false; value: T; reason: StorageFailureReason; error?: unknown };

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
    return null;
  } catch {
    return null;
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

export function readRaw(key: string): string | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export function writeRaw(key: string, value: string): StorageWriteResult {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, reason: 'unavailable' };
  }
  try {
    storage.setItem(key, value);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      reason: isQuotaExceededError(error) ? 'quota' : 'unavailable',
      error,
    };
  }
}

export function removeStorageKey(key: string): StorageWriteResult {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, reason: 'unavailable' };
  }
  try {
    storage.removeItem(key);
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: 'unavailable', error };
  }
}

export function listStorageKeys(): string[] {
  const storage = getStorage();
  if (!storage) return [];
  const keys: string[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k) keys.push(k);
    }
  } catch {
    return [];
  }
  return keys;
}

export function readJson<T>(
  key: string,
  fallback: T,
  validator?: (parsed: unknown) => parsed is T
): T {
  const raw = readRaw(key);
  if (raw === null) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (validator && !validator(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function readJsonDetailed<T>(
  key: string,
  fallback: T,
  validator?: (parsed: unknown) => parsed is T
): StorageReadResult<T> {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, value: fallback, reason: 'unavailable' };
  }
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch (error) {
    return { ok: false, value: fallback, reason: 'unavailable', error };
  }
  if (raw === null) {
    return { ok: true, value: fallback, found: false };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (validator && !validator(parsed)) {
      return { ok: false, value: fallback, reason: 'corrupt' };
    }
    return { ok: true, value: parsed as T, found: true };
  } catch (error) {
    return { ok: false, value: fallback, reason: 'corrupt', error };
  }
}

export function writeJson<T>(key: string, value: T): StorageWriteResult {
  try {
    return writeRaw(key, JSON.stringify(value));
  } catch (error) {
    return { ok: false, reason: 'corrupt', error };
  }
}
