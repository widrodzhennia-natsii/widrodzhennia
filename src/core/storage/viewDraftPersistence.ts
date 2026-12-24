import { useCallback, useEffect, useRef, useState } from 'react';
import { readRaw, removeStorageKey, writeRaw } from './safeLocalStorage';

interface ViewDraftEnvelope<T> {
  version: number;
  savedAt: number;
  data: T;
}

const MAX_DRAFT_BYTES = 128 * 1024;
const FORBIDDEN_KEY_PATTERN = /(pin|password|secret|authorgate|token)/i;

function isForbiddenStorageKey(key: string): boolean {
  return FORBIDDEN_KEY_PATTERN.test(key);
}

/**
 * Безпечно зчитує версіоновану чернетку робочого вікна.
 * Застарілі версії або пошкоджений JSON ігноруються без збоїв.
 */
export function loadViewDraft<T>(
  key: string,
  version: number,
  fallback: T
): { value: T; restoredAt: number | null } {
  if (isForbiddenStorageKey(key)) {
    return { value: fallback, restoredAt: null };
  }
  const raw = readRaw(key);
  if (!raw) return { value: fallback, restoredAt: null };
  try {
    const parsed = JSON.parse(raw) as Partial<ViewDraftEnvelope<T>>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.version !== version ||
      !('data' in parsed)
    ) {
      return { value: fallback, restoredAt: null };
    }
    return {
      value: parsed.data as T,
      restoredAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return { value: fallback, restoredAt: null };
  }
}

/**
 * Зберігає легкий робочий стан вікна (вкладка, фільтр, чернетка) із лімітом розміру.
 * Чутливі ключі (PIN / секрети) блокуються.
 */
export function saveViewDraft<T>(key: string, version: number, value: T): boolean {
  if (isForbiddenStorageKey(key)) {
    return false;
  }
  try {
    const envelope: ViewDraftEnvelope<T> = {
      version,
      savedAt: Date.now(),
      data: value,
    };
    const serialized = JSON.stringify(envelope);
    if (serialized.length > MAX_DRAFT_BYTES) {
      return false;
    }
    return writeRaw(key, serialized).ok;
  } catch {
    return false;
  }
}

export function clearViewDraft(key: string): void {
  removeStorageKey(key);
}

export interface UseViewDraftOptions {
  debounceMs?: number;
  enabled?: boolean;
}

/**
 * Хук автозбереження легкого стану вікна з debounce та негайним flush
 * на `beforeunload`, `pagehide` і `visibilitychange → hidden` (критично для Android WebView).
 */
export function useViewDraftState<T>(
  key: string,
  version: number,
  initialValue: T,
  options: UseViewDraftOptions = {}
) {
  const { debounceMs = 350, enabled = true } = options;
  const [initialLoaded] = useState(() =>
    enabled ? loadViewDraft(key, version, initialValue) : { value: initialValue, restoredAt: null }
  );
  const [value, setValue] = useState<T>(initialLoaded.value);
  const [restoredAt, setRestoredAt] = useState<number | null>(initialLoaded.restoredAt);

  const latestRef = useRef<T>(value);
  const hasDirtyRef = useRef(false);
  latestRef.current = value;

  const flushNow = useCallback(() => {
    if (!enabled || !hasDirtyRef.current) return;
    if (saveViewDraft(key, version, latestRef.current)) {
      hasDirtyRef.current = false;
    }
  }, [enabled, key, version]);

  const updateValue = useCallback((updater: T | ((prev: T) => T)) => {
    hasDirtyRef.current = true;
    setValue(updater);
  }, []);

  const resetDraft = useCallback(() => {
    hasDirtyRef.current = false;
    clearViewDraft(key);
    setRestoredAt(null);
    setValue(initialValue);
  }, [key, initialValue]);

  useEffect(() => {
    if (!enabled || !hasDirtyRef.current) return;
    const timer = window.setTimeout(() => {
      flushNow();
    }, debounceMs);
    return () => window.clearTimeout(timer);
  }, [enabled, value, debounceMs, flushNow]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    const onPageExit = () => flushNow();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageExit);
    window.addEventListener('beforeunload', onPageExit);
    return () => {
      flushNow();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageExit);
      window.removeEventListener('beforeunload', onPageExit);
    };
  }, [enabled, flushNow]);

  return { value, setValue: updateValue, restoredAt, resetDraft, flushNow };
}

/**
 * Легка пам’ять позиції прокрутки сторінки для довгих списків (теми, банк задач).
 */
export function useScrollPositionMemory(storageKey: string, enabled = true): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const saved = loadViewDraft<number>(storageKey, 1, 0);
    if (saved.value > 0) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: saved.value, behavior: 'auto' });
      });
    }

    const saveCurrentScroll = () => {
      saveViewDraft<number>(storageKey, 1, Math.max(0, Math.round(window.scrollY)));
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveCurrentScroll();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', saveCurrentScroll);
    return () => {
      saveCurrentScroll();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', saveCurrentScroll);
    };
  }, [storageKey, enabled]);
}
