import { useEffect, RefObject } from 'react';
import { ResolvedDensityMode } from '../../../core/state/useLayoutPrefsStore';

interface UseDocumentScrollTrackerOptions {
  effectiveDensity: ResolvedDensityMode;
  totalSteps: number;
  questId: string;
  docContainerRef: RefObject<HTMLDivElement | null>;
  setDocReadingProgress: (percent: number, activeStepIndex: number) => void;
}

export function useDocumentScrollTracker({
  effectiveDensity,
  totalSteps,
  questId,
  docContainerRef,
  setDocReadingProgress,
}: UseDocumentScrollTrackerOptions): void {
  useEffect(() => {
    if (effectiveDensity !== 'document' || totalSteps === 0 || typeof window === 'undefined') {
      return;
    }

    let rafId: number | null = null;

    const measureDocProgress = () => {
      rafId = null;
      const container = docContainerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const viewportH = window.innerHeight || 800;
      const totalScrollable = Math.max(1, container.offsetHeight - viewportH * 0.55);
      const passed = Math.max(0, 120 - rect.top);
      const rawPct = Math.min(100, Math.max(0, Math.round((passed / totalScrollable) * 100)));

      let activeSection = 0;
      for (let i = 0; i < totalSteps; i++) {
        const secEl = document.getElementById(`lesson-step-${i}`);
        if (!secEl) continue;
        if (secEl.getBoundingClientRect().top <= 170) {
          activeSection = i;
        }
      }

      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 36;
      const finalPct = nearBottom ? 100 : rawPct;
      const finalSection = nearBottom ? totalSteps - 1 : activeSection;

      setDocReadingProgress(finalPct, finalSection);
    };

    const scheduleMeasure = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(measureDocProgress);
      }
    };

    measureDocProgress();
    window.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, [effectiveDensity, totalSteps, questId, docContainerRef, setDocReadingProgress]);
}
