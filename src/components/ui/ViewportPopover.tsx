import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface ViewportPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  preferredWidth?: number;
  preferredMaxHeight?: number;
  align?: 'start' | 'end' | 'center';
  gap?: number;
  gutter?: number;
  className?: string;
  ariaLabel: string;
  role?: React.AriaRole;
}

interface PopoverCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

function getViewportSize(): { vw: number; vh: number } {
  if (typeof window === 'undefined') {
    return { vw: 1024, vh: 768 };
  }
  const docEl = document.documentElement;
  const vv = window.visualViewport;
  const vw = Math.min(window.innerWidth, docEl?.clientWidth || window.innerWidth, vv?.width || window.innerWidth);
  const vh = Math.min(window.innerHeight, docEl?.clientHeight || window.innerHeight, vv?.height || window.innerHeight);
  return {
    vw: Math.max(240, Math.round(vw)),
    vh: Math.max(200, Math.round(vh)),
  };
}

export const ViewportPopover: React.FC<ViewportPopoverProps> = ({
  isOpen,
  onClose,
  triggerRef,
  children,
  preferredWidth = 320,
  preferredMaxHeight = 560,
  align = 'end',
  gap = 6,
  gutter = 8,
  className = '',
  ariaLabel,
  role = 'dialog',
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const computeCoords = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const { vw, vh } = getViewportSize();

    const maxViewportWidth = Math.max(180, vw - gutter * 2);
    const width = Math.min(preferredWidth, maxViewportWidth);

    let idealLeft: number;
    if (align === 'start') {
      idealLeft = rect.left;
    } else if (align === 'center') {
      idealLeft = rect.left + rect.width / 2 - width / 2;
    } else {
      idealLeft = rect.right - width;
    }

    const maxLeft = Math.max(gutter, vw - width - gutter);
    const left = Math.round(Math.max(gutter, Math.min(idealLeft, maxLeft)));

    const spaceBelow = Math.max(0, vh - rect.bottom - gap - gutter);
    const spaceAbove = Math.max(0, rect.top - gap - gutter);
    const maxAllowedHeight = Math.max(120, vh - gutter * 2);

    const measuredHeight = popoverRef.current?.scrollHeight || 0;
    const desiredHeight = Math.min(preferredMaxHeight, maxAllowedHeight);
    const fitsBelow = spaceBelow >= Math.min(desiredHeight, measuredHeight || 240);
    const openBelow = fitsBelow || spaceBelow >= spaceAbove;

    let maxHeight: number;
    let top: number;

    if (openBelow) {
      maxHeight = Math.max(120, Math.min(desiredHeight, spaceBelow > 120 ? spaceBelow : maxAllowedHeight));
      const unclampedTop = rect.bottom + gap;
      const effectiveHeight = measuredHeight > 0 ? Math.min(measuredHeight, maxHeight) : maxHeight;
      top = Math.max(gutter, Math.min(unclampedTop, vh - effectiveHeight - gutter));
    } else {
      maxHeight = Math.max(120, Math.min(desiredHeight, spaceAbove > 120 ? spaceAbove : maxAllowedHeight));
      const effectiveHeight = measuredHeight > 0 ? Math.min(measuredHeight, maxHeight) : maxHeight;
      top = Math.max(gutter, Math.min(rect.top - gap - effectiveHeight, vh - effectiveHeight - gutter));
    }

    setCoords((prev) => {
      if (
        prev &&
        prev.top === Math.round(top) &&
        prev.left === left &&
        prev.width === Math.round(width) &&
        prev.maxHeight === Math.round(maxHeight)
      ) {
        return prev;
      }
      return {
        top: Math.round(top),
        left,
        width: Math.round(width),
        maxHeight: Math.round(maxHeight),
      };
    });
  }, [triggerRef, preferredWidth, preferredMaxHeight, align, gap, gutter]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setCoords(null);
      return;
    }
    computeCoords();
    const rafId = requestAnimationFrame(computeCoords);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, computeCoords, children]);

  useEffect(() => {
    if (!isOpen) return;

    const handleUpdate = () => computeCoords();
    const handleOutsideMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      onClose();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);
    window.visualViewport?.addEventListener('resize', handleUpdate);
    window.visualViewport?.addEventListener('scroll', handleUpdate);
    document.addEventListener('mousedown', handleOutsideMouseDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
      window.visualViewport?.removeEventListener('resize', handleUpdate);
      window.visualViewport?.removeEventListener('scroll', handleUpdate);
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, triggerRef, computeCoords]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={popoverRef}
      role={role}
      aria-label={ariaLabel}
      className={`viewport-popover ${className}`.trim()}
      style={{
        position: 'fixed',
        top: coords ? `${coords.top}px` : '8px',
        left: coords ? `${coords.left}px` : '8px',
        width: coords ? `${coords.width}px` : `min(${preferredWidth}px, calc(100vw - ${gutter * 2}px))`,
        maxHeight: coords ? `${coords.maxHeight}px` : `calc(100dvh - ${gutter * 2}px)`,
        visibility: coords ? 'visible' : 'hidden',
      }}
    >
      {children}
    </div>,
    document.body
  );
};
