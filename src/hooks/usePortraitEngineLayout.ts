import { useEffect, useState, type RefObject } from 'react';

/**
 * Tracks container width (via ResizeObserver) or viewport width to detect
 * portrait / narrow phone layouts (< breakpoint) without remounting canvases.
 */
export function usePortraitEngineLayout(
  containerRef?: RefObject<HTMLElement | null>,
  breakpointPx: number = 520
): { isPortrait: boolean; containerWidth: number } {
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 768
  );

  useEffect(() => {
    const el = containerRef?.current;
    if (el && typeof ResizeObserver !== 'undefined') {
      const initialW = el.getBoundingClientRect().width;
      if (initialW > 0) {
        setContainerWidth(Math.round(initialW));
      }
      const ro = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect?.width;
        if (w && w > 0) {
          setContainerWidth((prev) => (Math.abs(prev - w) >= 2 ? Math.round(w) : prev));
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    if (typeof window === 'undefined') return;
    const onResize = () => setContainerWidth(window.innerWidth);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [containerRef]);

  return {
    isPortrait: containerWidth < breakpointPx,
    containerWidth,
  };
}
