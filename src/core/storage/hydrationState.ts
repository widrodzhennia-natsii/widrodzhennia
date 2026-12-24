/**
 * Уніфікований стан гідрації асинхронних сховищ (IndexedDB / Dexie).
 * Дозволяє інтерфейсу плавно показати `<CalmLoader />` замість хибного нуля чи порожньої полиці.
 */

export type HydrationStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface HydrationSnapshot {
  status: HydrationStatus;
  error: string | null;
}

export const INITIAL_HYDRATION: HydrationSnapshot = {
  status: 'idle',
  error: null,
};

export function createHydrationError(err: unknown, fallbackMessage: string): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  if (typeof err === 'string' && err.trim()) {
    return err.trim();
  }
  return fallbackMessage;
}
