import { useEffect } from 'react';
import type { StoryBlock } from '../../../core/contracts/campaign.contract';
import { preloadKatex } from '../../../components/ui/richtext/MathFormulaRenderer';
import { preloadEngine } from '../../../engines/registry/loaders';

const IDLE_TIMEOUT_MS = 1500;
const FALLBACK_DELAY_MS = 150;

/**
 * Preloads KaTeX and dynamic chunks for interactive engines in the next 1–2
 * pipeline steps during browser idle time so step transitions stay instantaneous.
 */
export function useAdjacentBlockPreloader(
  steps: readonly StoryBlock[],
  activeIndex: number
): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const runPreload = () => {
      void preloadKatex().catch(() => {});

      const lookaheadEnd = Math.min(steps.length, activeIndex + 3);
      for (let i = Math.max(0, activeIndex + 1); i < lookaheadEnd; i++) {
        const step = steps[i] as { engineId?: unknown } | undefined;
        if (typeof step?.engineId === 'string' && step.engineId.trim()) {
          void preloadEngine(step.engineId);
        }
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(runPreload, { timeout: IDLE_TIMEOUT_MS });
      return () => {
        win.cancelIdleCallback?.(id);
      };
    }

    const timer = window.setTimeout(runPreload, FALLBACK_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [steps, activeIndex]);
}
