import { useEffect, useRef } from 'react';

export interface PaceTimerSnapshot {
  remainingMs: number;
  lastResumedAtMs: number | null;
  hasElapsed: boolean;
}

export function createInitialPaceSnapshot(durationSec: number): PaceTimerSnapshot {
  const safeMs = Math.max(1000, Math.round(durationSec * 1000));
  return {
    remainingMs: safeMs,
    lastResumedAtMs: null,
    hasElapsed: false,
  };
}

export function pausePaceSnapshot(
  snap: PaceTimerSnapshot,
  nowMs: number
): PaceTimerSnapshot {
  if (snap.lastResumedAtMs === null) return snap;
  const elapsed = Math.max(0, nowMs - snap.lastResumedAtMs);
  return {
    remainingMs: Math.max(0, snap.remainingMs - elapsed),
    lastResumedAtMs: null,
    hasElapsed: snap.hasElapsed,
  };
}

export function resumePaceSnapshot(
  snap: PaceTimerSnapshot,
  nowMs: number
): PaceTimerSnapshot {
  if (snap.hasElapsed || snap.lastResumedAtMs !== null) return snap;
  return {
    remainingMs: snap.remainingMs,
    lastResumedAtMs: nowMs,
    hasElapsed: false,
  };
}

interface UseMicroFeedPaceTimerOptions {
  slideKey: string;
  durationSec: number;
  enabled: boolean;
  isActive: boolean;
  isPaused: boolean;
  onElapsed: () => void;
}

/**
 * Reliable JS wall-clock timer for Micro Feed pace tracking & auto-advance.
 * Decoupled from CSS `onAnimationEnd` so auto-advance continues to work reliably
 * even when CSS animations are disabled (`prefers-reduced-motion`, `calmMode`,
 * or background tab throttling).
 */
export function useMicroFeedPaceTimer({
  slideKey,
  durationSec,
  enabled,
  isActive,
  isPaused,
  onElapsed,
}: UseMicroFeedPaceTimerOptions): void {
  const onElapsedRef = useRef(onElapsed);
  onElapsedRef.current = onElapsed;

  const snapRef = useRef<PaceTimerSnapshot>(createInitialPaceSnapshot(durationSec));
  const timerIdRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerIdRef.current !== null) {
      window.clearTimeout(timerIdRef.current);
      timerIdRef.current = null;
    }
  };

  // Reset countdown when entering a new slide, changing duration, or toggling timer enabled
  useEffect(() => {
    clearTimer();
    snapRef.current = createInitialPaceSnapshot(durationSec);
  }, [slideKey, durationSec, isActive, enabled]);

  useEffect(() => {
    clearTimer();
    const shouldRun =
      enabled &&
      isActive &&
      !isPaused &&
      !snapRef.current.hasElapsed &&
      (typeof document === 'undefined' || !document.hidden);

    if (!shouldRun) {
      snapRef.current = pausePaceSnapshot(snapRef.current, Date.now());
      return;
    }

    const scheduleRemaining = () => {
      clearTimer();
      snapRef.current = resumePaceSnapshot(snapRef.current, Date.now());
      const waitMs = Math.max(50, snapRef.current.remainingMs);
      timerIdRef.current = window.setTimeout(() => {
        timerIdRef.current = null;
        snapRef.current = {
          remainingMs: 0,
          lastResumedAtMs: null,
          hasElapsed: true,
        };
        onElapsedRef.current();
      }, waitMs);
    };

    scheduleRemaining();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearTimer();
        snapRef.current = pausePaceSnapshot(snapRef.current, Date.now());
      } else if (!snapRef.current.hasElapsed) {
        scheduleRemaining();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearTimer();
      snapRef.current = pausePaceSnapshot(snapRef.current, Date.now());
    };
  }, [enabled, isActive, isPaused, slideKey, durationSec]);
}
