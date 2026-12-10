import { useRef } from 'react';

export interface SurfacePointerPoint {
  x: number;
  y: number;
  pctX: number;
  pctY: number;
}

interface UseSurfacePointerDragOptions {
  viewWidth: number;
  viewHeight: number;
  disabled?: boolean;
  onPoint: (point: SurfacePointerPoint) => void;
}

/**
 * Shared direct-touch pointer drag foundation for interactive SVG widgets and HTML5 Canvases.
 * Uses Pointer Capture (`setPointerCapture`) + `stopPropagation()` so dragging inside
 * swipeable micro-feed cards or scrollable pages stays locked onto the interactive instrument.
 */
export function useSurfacePointerDrag<T extends Element>({
  viewWidth,
  viewHeight,
  disabled = false,
  onPoint,
}: UseSurfacePointerDragOptions) {
  const surfaceRef = useRef<T | null>(null);
  const draggingRef = useRef(false);

  const emitPoint = (clientX: number, clientY: number) => {
    const el = surfaceRef.current;
    if (!el || disabled) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pctX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const pctY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    onPoint({
      x: pctX * viewWidth,
      y: pctY * viewHeight,
      pctX,
      pctY,
    });
  };

  const bindPointerDrag = disabled
    ? {}
    : {
        onPointerDown: (e: React.PointerEvent<T>) => {
          e.stopPropagation();
          draggingRef.current = true;
          try {
            e.currentTarget.setPointerCapture?.(e.pointerId);
          } catch {
            // Ignore in synthetic test environments
          }
          emitPoint(e.clientX, e.clientY);
        },
        onPointerMove: (e: React.PointerEvent<T>) => {
          if (!draggingRef.current) return;
          e.stopPropagation();
          emitPoint(e.clientX, e.clientY);
        },
        onPointerUp: (e: React.PointerEvent<T>) => {
          if (!draggingRef.current) return;
          draggingRef.current = false;
          try {
            e.currentTarget.releasePointerCapture?.(e.pointerId);
          } catch {
            // Ignore in synthetic test environments
          }
        },
        onPointerCancel: () => {
          draggingRef.current = false;
        },
      };

  return { surfaceRef, bindPointerDrag };
}
