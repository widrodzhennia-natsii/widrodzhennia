export interface ProgrammaticScrollGuard {
  targetIndex: number;
  targetTop: number;
  untilMs: number;
}

export function clampSlideIndex(index: number, totalSlides: number): number {
  if (totalSlides <= 0) return 0;
  return Math.max(0, Math.min(totalSlides - 1, Math.round(index)));
}

export function resolveSlideIndexFromScroll(
  scrollTop: number,
  clientHeight: number,
  totalSlides: number
): number {
  if (totalSlides <= 0 || clientHeight <= 0) return 0;
  return clampSlideIndex(Math.round(scrollTop / clientHeight), totalSlides);
}

/**
 * Resolves which slide to settle on after a manual drag/wheel stops.
 * If the user nudged at least `nudgeThresholdRatio` (default 20%) of a card's height
 * from the starting slide and stalled short of 50%, advance/retreat cleanly in that
 * direction so a light finger flick switches cards reliably.
 */
export function resolveSnapSettleIndex(params: {
  scrollTop: number;
  clientHeight: number;
  totalSlides: number;
  dragStartIndex: number | null;
  nudgeThresholdRatio?: number;
}): number {
  const {
    scrollTop,
    clientHeight,
    totalSlides,
    dragStartIndex,
    nudgeThresholdRatio = 0.2,
  } = params;

  if (totalSlides <= 0 || clientHeight <= 0) return 0;

  const nearestIdx = resolveSlideIndexFromScroll(scrollTop, clientHeight, totalSlides);
  if (dragStartIndex === null || dragStartIndex < 0 || dragStartIndex >= totalSlides) {
    return nearestIdx;
  }

  const startTop = dragStartIndex * clientHeight;
  const delta = scrollTop - startTop;
  const minNudgePx = clientHeight * nudgeThresholdRatio;

  if (nearestIdx === dragStartIndex && Math.abs(delta) >= minNudgePx) {
    return clampSlideIndex(dragStartIndex + (delta > 0 ? 1 : -1), totalSlides);
  }

  return nearestIdx;
}

/**
 * Prevents onScroll from reverting `currentIndex` back to the origin slide while
 * a programmatic `scrollToSlide` animation is still travelling toward `targetTop`.
 */
export function shouldDeferScrollSync(
  guard: ProgrammaticScrollGuard | null,
  scrollTop: number,
  nowMs: number
): { defer: boolean; arrived: boolean } {
  if (!guard) return { defer: false, arrived: false };
  const arrived = Math.abs(scrollTop - guard.targetTop) <= 4;
  if (arrived) return { defer: false, arrived: true };
  if (nowMs <= guard.untilMs) return { defer: true, arrived: false };
  return { defer: false, arrived: false };
}

/**
 * Determines whether a slide index should be mounted in the DOM window.
 * Keeps a ±radius buffer around the settled index plus any long-jump target
 * so vertical transitions always animate pre-rendered static card layers.
 */
export function isSlideInRenderWindow(
  index: number,
  settledIndex: number,
  premountTargetIndex: number | null = null,
  radius = 2
): boolean {
  if (Math.abs(index - settledIndex) <= radius) return true;
  if (premountTargetIndex !== null && Math.abs(index - premountTargetIndex) <= 1) {
    return true;
  }
  return false;
}

