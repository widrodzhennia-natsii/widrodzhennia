import { useEffect } from 'react';

interface NavigatorWithConnection extends Navigator {
  connection?: {
    saveData?: boolean;
  };
}

/**
 * Перевіряє, чи безпечно робити фоновий прогрів лінивих чанків
 * (вимикається при увімкненому режимі економії трафіку `saveData`).
 */
export function shouldPrefetchInBackground(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as NavigatorWithConnection).connection;
  if (conn?.saveData) return false;
  return true;
}

const prefetchedKeys = new Set<string>();

/**
 * Одноразовий тихий прогрів чанку при наведенні або фокусі (`onMouseEnter` / `onFocus`).
 * Не запускається, якщо ввімкнено `saveData`.
 */
export function prefetchChunkOnce(
  key: string,
  importer: () => Promise<unknown>
): void {
  if (!shouldPrefetchInBackground()) return;
  if (prefetchedKeys.has(key)) return;
  prefetchedKeys.add(key);
  try {
    void importer().catch(() => {
      prefetchedKeys.delete(key);
    });
  } catch {
    prefetchedKeys.delete(key);
  }
}

/**
 * Делікатний фоновий прогрів чанку у вільний час браузера.
 * Помилки ігноруються — реальне завантаження й так пройде через `lazyWithRetry`.
 */
export function useIdlePrefetch(
  importer: (() => Promise<unknown>) | null | undefined,
  activeKey: string
): void {
  useEffect(() => {
    if (!importer || !shouldPrefetchInBackground()) return;
    if (typeof window === 'undefined') return;

    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      prefetchChunkOnce(activeKey, importer);
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(run, { timeout: 2000 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }

    const timerId = window.setTimeout(run, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [importer, activeKey]);
}
