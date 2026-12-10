import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { acquireRootInert } from '../../core/utils/modalInertManager';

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
};

function resolveModalMaxWidth(maxWidthClass: string): string {
  for (const token of maxWidthClass.split(/\s+/)) {
    if (MODAL_WIDTH_PX[token]) {
      return MODAL_WIDTH_PX[token];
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
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    return acquireRootInert();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      requestAnimationFrame(() => {
        panelRef.current?.focus({ preventScroll: true });
      });
    } else if (previousFocusRef.current) {
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    }
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const modalStyle = fullScreen
    ? undefined
    : ({
        '--modal-max-w': resolveModalMaxWidth(maxWidthClass),
        maxWidth: `min(${resolveModalMaxWidth(maxWidthClass)}, calc(100vw - 16px))`,
      } as React.CSSProperties);

  return createPortal(
    <div
      className={`modal-overlay ${fullScreen ? 'modal-overlay--fullscreen' : 'p-2'}`}
      onClick={fullScreen ? undefined : onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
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
          <h3 className="text-base sm:text-xl font-bold text-[var(--color-text)] min-w-0 flex-1 break-words leading-snug">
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
