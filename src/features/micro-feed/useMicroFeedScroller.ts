import { useCallback, useEffect, useRef, useState } from 'react';
import { clampSlideIndex, resolveSlideIndexFromScroll } from './microFeedScrollUtils';

interface UseMicroFeedScrollerOptions {
  scrollerRef: React.RefObject<HTMLDivElement | null>;
  isFeedOpen: boolean;
  isLoadingDeck: boolean;
  totalSlides: number;
  currentIndex: number;
  reduceMotion: boolean;
  onSettleIndex: (idx: number) => void;
}

const PROGRAMMATIC_SCROLL_MS = 280;
const MANUAL_SETTLE_FALLBACK_MS = 210;
const WHEEL_STEP_THRESHOLD_PX = 28;
const WHEEL_GESTURE_COOLDOWN_MS = 380;

function getSlideTop(el: HTMLDivElement, idx: number): number {
  const slot = el.querySelector<HTMLElement>(`[data-slide-index="${idx}"]`);
  return slot ? slot.offsetTop : idx * el.clientHeight;
}

function canInnerBodyScroll(target: EventTarget | null, deltaY: number): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const body = target.closest<HTMLElement>('[data-micro-body-scroll="true"]');
  if (!body) return false;
  if (body.scrollHeight <= body.clientHeight + 2) return false;
  if (deltaY > 0) {
    return body.scrollTop + body.clientHeight < body.scrollHeight - 2;
  }
  if (deltaY < 0) {
    return body.scrollTop > 2;
  }
  return false;
}

export function useMicroFeedScroller({
  scrollerRef,
  isFeedOpen,
  isLoadingDeck,
  totalSlides,
  currentIndex,
  reduceMotion,
  onSettleIndex,
}: UseMicroFeedScrollerOptions) {
  const [premountTargetIndex, setPremountTargetIndex] = useState<number | null>(null);

  const settledIndexRef = useRef<number>(currentIndex);
  settledIndexRef.current = currentIndex;
  const totalSlidesRef = useRef<number>(totalSlides);
  totalSlidesRef.current = totalSlides;
  const reduceMotionRef = useRef<boolean>(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const onSettleIndexRef = useRef(onSettleIndex);
  onSettleIndexRef.current = onSettleIndex;

  const targetIndexRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const settleFallbackTimerRef = useRef<number | null>(null);
  const isTouchingRef = useRef<boolean>(false);
  const isProgrammaticRef = useRef<boolean>(false);

  const wheelLockUntilRef = useRef<number>(0);
  const wheelAccumRef = useRef<number>(0);
  const wheelResetTimerRef = useRef<number | null>(null);

  const clearSettleFallback = useCallback(() => {
    if (settleFallbackTimerRef.current !== null) {
      window.clearTimeout(settleFallbackTimerRef.current);
      settleFallbackTimerRef.current = null;
    }
  }, []);

  const cancelProgrammaticAnimation = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (isProgrammaticRef.current) {
      isProgrammaticRef.current = false;
      const el = scrollerRef.current;
      if (el) {
        el.style.scrollSnapType = '';
      }
    }
    targetIndexRef.current = null;
  }, [scrollerRef]);

  const clearAllTimers = useCallback(() => {
    cancelProgrammaticAnimation();
    clearSettleFallback();
    if (wheelResetTimerRef.current !== null) {
      window.clearTimeout(wheelResetTimerRef.current);
      wheelResetTimerRef.current = null;
    }
  }, [cancelProgrammaticAnimation, clearSettleFallback]);

  const finalizeManualSettle = useCallback(() => {
    clearSettleFallback();
    const el = scrollerRef.current;
    if (!el || el.clientHeight <= 0 || isTouchingRef.current || isProgrammaticRef.current) {
      return;
    }
    const slidesCount = totalSlidesRef.current;
    if (slidesCount <= 0) return;

    const settledIdx = resolveSlideIndexFromScroll(el.scrollTop, el.clientHeight, slidesCount);
    const exactTop = getSlideTop(el, settledIdx);
    if (Math.abs(el.scrollTop - exactTop) > 2) {
      el.scrollTop = exactTop;
    }
    setPremountTargetIndex(null);
    if (settledIdx !== settledIndexRef.current) {
      onSettleIndexRef.current(settledIdx);
    }
  }, [clearSettleFallback, scrollerRef]);

  const scheduleSettleFallback = useCallback(
    (delayMs = MANUAL_SETTLE_FALLBACK_MS) => {
      clearSettleFallback();
      settleFallbackTimerRef.current = window.setTimeout(() => {
        settleFallbackTimerRef.current = null;
        finalizeManualSettle();
      }, delayMs);
    },
    [clearSettleFallback, finalizeManualSettle]
  );

  const scrollToSlide = useCallback(
    (idx: number, instantOverride = false) => {
      const slidesCount = totalSlidesRef.current;
      const clamped = clampSlideIndex(idx, slidesCount);
      const el = scrollerRef.current;

      clearSettleFallback();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      if (!el || el.clientHeight <= 0) {
        isProgrammaticRef.current = false;
        targetIndexRef.current = null;
        setPremountTargetIndex(null);
        if (clamped !== settledIndexRef.current) {
          onSettleIndexRef.current(clamped);
        }
        return;
      }

      // Pre-mount far targets cleanly before motion starts so zero mounts happen mid-flight
      if (Math.abs(clamped - settledIndexRef.current) > 2) {
        setPremountTargetIndex(clamped);
      }

      const startTop = el.scrollTop;
      const targetTop = getSlideTop(el, clamped);
      const distance = targetTop - startTop;
      const instant = instantOverride || reduceMotionRef.current;

      if (instant || Math.abs(distance) <= 1) {
        isProgrammaticRef.current = false;
        targetIndexRef.current = null;
        el.style.scrollSnapType = 'none';
        el.scrollTop = targetTop;
        el.style.scrollSnapType = '';
        setPremountTargetIndex(null);
        if (clamped !== settledIndexRef.current) {
          onSettleIndexRef.current(clamped);
        }
        return;
      }

      isProgrammaticRef.current = true;
      targetIndexRef.current = clamped;
      el.style.scrollSnapType = 'none';
      const startTime = performance.now();

      const step = (now: number) => {
        const currentEl = scrollerRef.current;
        if (!currentEl || !isProgrammaticRef.current) {
          rafIdRef.current = null;
          return;
        }
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / PROGRAMMATIC_SCROLL_MS);
        const eased = 1 - Math.pow(1 - t, 3);
        currentEl.scrollTop = startTop + distance * eased;

        if (t < 1) {
          rafIdRef.current = window.requestAnimationFrame(step);
          return;
        }

        // Land at exact 0px offset before restoring CSS scroll-snap so browser never micro-jumps
        const exactTop = getSlideTop(currentEl, clamped);
        currentEl.scrollTop = exactTop;
        currentEl.style.scrollSnapType = '';
        rafIdRef.current = null;
        isProgrammaticRef.current = false;
        targetIndexRef.current = null;
        setPremountTargetIndex(null);

        if (clamped !== settledIndexRef.current) {
          onSettleIndexRef.current(clamped);
        }
      };

      rafIdRef.current = window.requestAnimationFrame(step);
    },
    [clearSettleFallback, scrollerRef]
  );

  const stepRelativeSlide = useCallback(
    (delta: number, instantOverride = false) => {
      const baseIndex = targetIndexRef.current ?? settledIndexRef.current;
      scrollToSlide(baseIndex + delta, instantOverride);
    },
    [scrollToSlide]
  );

  const handleScroll = useCallback(() => {
    if (isProgrammaticRef.current || isTouchingRef.current) return;
    scheduleSettleFallback(MANUAL_SETTLE_FALLBACK_MS);
  }, [scheduleSettleFallback]);

  const handleTouchStart = useCallback(() => {
    isTouchingRef.current = true;
    clearSettleFallback();
    if (isProgrammaticRef.current) {
      cancelProgrammaticAnimation();
    }
  }, [cancelProgrammaticAnimation, clearSettleFallback]);

  const handleTouchEnd = useCallback(() => {
    isTouchingRef.current = false;
    scheduleSettleFallback(MANUAL_SETTLE_FALLBACK_MS);
  }, [scheduleSettleFallback]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!isFeedOpen || !el) return;

    const handleScrollEnd = () => {
      if (isProgrammaticRef.current || isTouchingRef.current) return;
      finalizeManualSettle();
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < 1) return;
      if (canInnerBodyScroll(e.target, e.deltaY)) return;

      e.preventDefault();
      const now = Date.now();
      if (now < wheelLockUntilRef.current) return;

      wheelAccumRef.current += e.deltaY;
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccumRef.current = 0;
        wheelResetTimerRef.current = null;
      }, 150);

      if (Math.abs(wheelAccumRef.current) >= WHEEL_STEP_THRESHOLD_PX) {
        const dir = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        wheelLockUntilRef.current = now + WHEEL_GESTURE_COOLDOWN_MS;
        stepRelativeSlide(dir);
      }
    };

    const handleResize = () => {
      if (isTouchingRef.current || isProgrammaticRef.current || el.clientHeight <= 0) return;
      const exactTop = getSlideTop(el, settledIndexRef.current);
      if (Math.abs(el.scrollTop - exactTop) > 2) {
        el.style.scrollSnapType = 'none';
        el.scrollTop = exactTop;
        el.style.scrollSnapType = '';
      }
    };

    el.addEventListener('scrollend', handleScrollEnd);
    el.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('resize', handleResize);
    return () => {
      el.removeEventListener('scrollend', handleScrollEnd);
      el.removeEventListener('wheel', handleWheel);
      window.removeEventListener('resize', handleResize);
    };
  }, [isFeedOpen, isLoadingDeck, totalSlides, scrollerRef, finalizeManualSettle, stepRelativeSlide]);

  useEffect(() => {
    if (!isFeedOpen) {
      clearAllTimers();
      isTouchingRef.current = false;
      setPremountTargetIndex(null);
    }
  }, [isFeedOpen, clearAllTimers]);

  useEffect(() => clearAllTimers, [clearAllTimers]);

  return {
    premountTargetIndex,
    scrollToSlide,
    stepRelativeSlide,
    handleScroll,
    handleTouchStart,
    handleTouchEnd,
    clearScrollTimers: clearAllTimers,
  };
}
