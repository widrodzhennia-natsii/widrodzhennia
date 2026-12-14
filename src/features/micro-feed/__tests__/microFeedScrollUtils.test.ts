import { describe, expect, it } from 'vitest';
import {
  clampSlideIndex,
  isSlideInRenderWindow,
  resolveSlideIndexFromScroll,
  resolveSnapSettleIndex,
  shouldDeferScrollSync,
} from '../microFeedScrollUtils';
import {
  createInitialPaceSnapshot,
  pausePaceSnapshot,
  resumePaceSnapshot,
} from '../useMicroFeedPaceTimer';

describe('microFeedScrollUtils', () => {
  it('clamps slide index and computes index from scrollTop', () => {
    expect(clampSlideIndex(-2, 5)).toBe(0);
    expect(clampSlideIndex(9, 5)).toBe(4);
    expect(clampSlideIndex(2, 0)).toBe(0);

    expect(resolveSlideIndexFromScroll(0, 700, 5)).toBe(0);
    expect(resolveSlideIndexFromScroll(340, 700, 5)).toBe(0);
    expect(resolveSlideIndexFromScroll(360, 700, 5)).toBe(1);
    expect(resolveSlideIndexFromScroll(2800, 700, 5)).toBe(4);
    expect(resolveSlideIndexFromScroll(5000, 700, 5)).toBe(4);
  });

  it('advances or retreats on a light >=20% finger nudge instead of snapping backwards', () => {
    // User starts at slide 1 (scrollTop = 700), nudges down by 160px (~23%)
    expect(
      resolveSnapSettleIndex({
        scrollTop: 860,
        clientHeight: 700,
        totalSlides: 5,
        dragStartIndex: 1,
      })
    ).toBe(2);

    // User starts at slide 2 (scrollTop = 1400), nudges up by 150px (~21%)
    expect(
      resolveSnapSettleIndex({
        scrollTop: 1250,
        clientHeight: 700,
        totalSlides: 5,
        dragStartIndex: 2,
      })
    ).toBe(1);

    // Tiny accidental touch (<20%) snaps cleanly back to current card
    expect(
      resolveSnapSettleIndex({
        scrollTop: 760,
        clientHeight: 700,
        totalSlides: 5,
        dragStartIndex: 1,
      })
    ).toBe(1);

    // Respects bounds on first/last slide
    expect(
      resolveSnapSettleIndex({
        scrollTop: 0,
        clientHeight: 700,
        totalSlides: 5,
        dragStartIndex: 0,
      })
    ).toBe(0);
    expect(
      resolveSnapSettleIndex({
        scrollTop: 2800,
        clientHeight: 700,
        totalSlides: 5,
        dragStartIndex: 4,
      })
    ).toBe(4);
  });

  it('defers handleScroll reversion while programmatic Next/Prev animation is in flight', () => {
    const guard = { targetIndex: 1, targetTop: 700, untilMs: 1600 };

    // Mid-flight at scrollTop=20px before reaching 700px -> defer so currentIndex stays 1
    expect(shouldDeferScrollSync(guard, 20, 1050)).toEqual({
      defer: true,
      arrived: false,
    });

    // Arrived within 4px of targetTop -> stop deferring and mark arrived
    expect(shouldDeferScrollSync(guard, 698, 1200)).toEqual({
      defer: false,
      arrived: true,
    });

    // Guard expired -> allow normal sync
    expect(shouldDeferScrollSync(guard, 20, 1650)).toEqual({
      defer: false,
      arrived: false,
    });

    // No guard -> normal sync
    expect(shouldDeferScrollSync(null, 20, 1000)).toEqual({
      defer: false,
      arrived: false,
    });
  });

  it('keeps +-2 static window around settled slide and pre-mounts long-jump targets', () => {
    expect(isSlideInRenderWindow(0, 2)).toBe(true);
    expect(isSlideInRenderWindow(4, 2)).toBe(true);
    expect(isSlideInRenderWindow(5, 2)).toBe(false);
    expect(isSlideInRenderWindow(8, 1, 8)).toBe(true);
    expect(isSlideInRenderWindow(7, 1, 8)).toBe(true);
    expect(isSlideInRenderWindow(5, 1, 8)).toBe(false);
  });

  it('tracks pause/resume remaining milliseconds cleanly for auto-advance timer', () => {
    const init = createInitialPaceSnapshot(15);
    expect(init.remainingMs).toBe(15000);
    expect(init.lastResumedAtMs).toBeNull();

    const running = resumePaceSnapshot(init, 1000);
    expect(running.lastResumedAtMs).toBe(1000);

    const paused = pausePaceSnapshot(running, 6200);
    expect(paused.remainingMs).toBe(9800);
    expect(paused.lastResumedAtMs).toBeNull();

    const resumed = resumePaceSnapshot(paused, 9000);
    expect(resumed.remainingMs).toBe(9800);
    expect(resumed.lastResumedAtMs).toBe(9000);
  });
});

