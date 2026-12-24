import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { acquireRootInert } from '../../core/utils/modalInertManager';
import {
  isTopmostModal,
  registerModal,
  trapTabKey,
  unregisterModal,
} from '../../core/utils/modalStackManager';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  fullScreen?: boolean;
}

const MODAL_WIDTH_PX: Record<string, string> = {
  'max-w-xs': '320px',
  'max-w-sm': '384px',
  'max-w-md': '448px',
  'max-w-lg': '512px',
  'max-w-xl': '576px',
  'max-w-2xl': '672px',
  'max-w-3xl': '768px',
  'max-w-4xl': '896px',
  'max-w-5xl': '1024px',
  'max-w-6xl': '1152px',
  'max-w-7xl': '1280px',
  'max-w-full': '100%',
};

export function resolveModalMaxWidth(maxWidthClass: string): string {
  for (const token of maxWidthClass.split(/\s+/)) {
    if (MODAL_WIDTH_PX[token]) {
      return MODAL_WIDTH_PX[token];
    }
    const arbitrary = token.match(/^max-w-\[(\d+(?:\.\d+)?(?:px|rem|em|vw|%))\]$/);
    if (arbitrary) {
      return arbitrary[1];
    }
  }
  return '540px';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
  fullScreen = false,
}) => {
  const modalId = useId();
  const titleId = `${modalId}-title`;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    registerModal(modalId);
    const releaseInert = acquireRootInert();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTopmostModal(modalId)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        trapTabKey(e, panelRef.current);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      unregisterModal(modalId);
      releaseInert();
    };
  }, [isOpen, modalId]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const rafId = requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
    });

    return () => {
      cancelAnimationFrame(rafId);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const resolvedMaxW = resolveModalMaxWidth(maxWidthClass);
  const modalStyle = fullScreen
    ? undefined
    : ({
        '--modal-max-w': resolvedMaxW,
        maxWidth: `min(${resolvedMaxW}, calc(100% - 16px))`,
      } as React.CSSProperties);

  return createPortal(
    <div
      className={`modal-overlay ${fullScreen ? 'modal-overlay--fullscreen' : 'p-2'}`}
      onClick={fullScreen ? undefined : onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        style={modalStyle}
        className={`modal-content w-full min-w-0 outline-none ${
          fullScreen
            ? 'modal-content--fullscreen'
            : 'flex flex-col max-h-[calc(100dvh-16px)] overflow-hidden'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[var(--color-border)] gap-2 min-w-0 shrink-0">
          <h3
            id={titleId}
            className="text-base sm:text-xl font-bold text-[var(--color-text)] min-w-0 flex-1 break-words leading-snug"
          >
            {title}
          </h3>
          <button
            onClick={onClose}
            type="button"
            className="inline-flex items-center gap-1.5 text-[var(--color-muted)] hover:text-[var(--color-text)] px-2.5 py-1.5 font-bold text-sm sm:text-base bg-[var(--surface-alt)] border border-[var(--border)] hover:border-[var(--accent)] rounded-[var(--radius-sm)] transition-colors cursor-pointer shrink-0"
            aria-label="Закрити модальне вікно"
          >
            <span>✕</span>
            {fullScreen && <span className="text-xs font-extrabold">Закрити</span>}
          </button>
        </div>
        <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden pr-0.5">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};

