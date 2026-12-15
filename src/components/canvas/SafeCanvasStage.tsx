import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface SafeCanvasStageProps {
  children: React.ReactNode;
  /** External HTML/React overlay rendered cleanly OUTSIDE <canvas> bounds so bubbles never clip */
  overlaySlot?: React.ReactNode;
  /** Reserves consistent height for overlaySlot so controls below never jump on reaction appearance */
  reserveOverlaySpace?: boolean;
  /** Single-line concise mobile prompt shown cleanly below or above canvas without clipping */
  mobileHint?: string;
  /** Detailed prompt text revealed in an accessible mobile Bottom Sheet drawer */
  mobileFullHelp?: string;
  /** Optional scene title shown in expanded fullscreen mode */
  expandTitle?: string;
  /** Fires false when tab is hidden or container is offscreen so engines sleep at 0% CPU */
  onVisibilityChange?: (isVisible: boolean) => void;
  /** Optional subtle status tag when physics/animation loop is sleeping */
  isIdleSleeping?: boolean;
  /** Accessible aria-live textual twin describing the current <canvas> state */
  liveDescription?: string;
  /** Notifies parent engine when stage width crosses portrait threshold (< 520px) */
  onNarrowChange?: (isNarrow: boolean) => void;
  frameClassName?: string;
  className?: string;
}

export const SafeCanvasStage: React.FC<SafeCanvasStageProps> = ({
  children,
  overlaySlot,
  reserveOverlaySpace = false,
  mobileHint,
  mobileFullHelp,
  expandTitle = 'Інтерактивна сцена',
  onVisibilityChange,
  isIdleSleeping = true,
  liveDescription,
  onNarrowChange,
  frameClassName = '',
  className = '',
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState<number>(640);
  const [isSheetOpen, setIsSheetOpen] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [showTextTwin, setShowTextTwin] = useState<boolean>(false);

  // Measure adaptive Safe Bounding Box cleanly without layout thrashing
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && Math.abs(w - stageWidth) >= 2) {
        setStageWidth(Math.round(w));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [stageWidth]);

  // 0% CPU Idle Sleep guard on tab switch or viewport exit
  useEffect(() => {
    if (!onVisibilityChange) return;
    let isDocVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let isIntersecting = true;

    const emit = () => onVisibilityChange(isDocVisible && isIntersecting);

    const handleVisibility = () => {
      isDocVisible = !document.hidden;
      emit();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let io: IntersectionObserver | null = null;
    if (stageRef.current && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          isIntersecting = entries[0]?.isIntersecting ?? true;
          emit();
        },
        { threshold: 0.05 }
      );
      io.observe(stageRef.current);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      io?.disconnect();
    };
  }, [onVisibilityChange]);

  // Close expanded stage on Escape
  useEffect(() => {
    if (!isExpanded) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isExpanded]);

  const isNarrow = stageWidth < 520;
  const shouldRenderOverlayZone = Boolean(overlaySlot) || reserveOverlaySpace;

  useEffect(() => {
    onNarrowChange?.(isNarrow);
  }, [isNarrow, onNarrowChange]);

  return (
    <div
      ref={stageRef}
      className={`safe-canvas-stage space-y-1.5 ${isExpanded ? 'safe-canvas-stage--expanded' : ''} ${className}`}
      data-narrow={isNarrow ? 'true' : 'false'}
      onClick={isExpanded ? () => setIsExpanded(false) : undefined}
    >
      <div
        className={isExpanded ? 'safe-canvas-expanded-shell' : 'space-y-1.5'}
        onClick={isExpanded ? (e) => e.stopPropagation() : undefined}
        role={isExpanded ? 'dialog' : undefined}
        aria-modal={isExpanded ? true : undefined}
        aria-label={isExpanded ? expandTitle : undefined}
      >
        {isExpanded && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)] min-w-0 max-w-full">
            <span className="text-xs font-extrabold text-[var(--primary-dark)] truncate">
              ⛶ {expandTitle}
            </span>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="btn btn-outline btn-sm shrink-0"
              aria-label="Згорнути сцену"
            >
              ✕ Згорнути
            </button>
          </div>
        )}

        {/* Pure Canvas Viewport Box */}
        <div
          className={`safe-canvas-frame relative rounded-[var(--radius-sm)] sm:rounded-[var(--radius-md)] overflow-hidden border border-[var(--border)] bg-[var(--surface)] ${frameClassName}`}
        >
          {children}

          {isIdleSleeping && (
            <span className="sr-only" aria-live="off">
              Сцена у режимі енергозбереження (0% CPU)
            </span>
          )}
          <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {liveDescription || mobileHint || expandTitle}
          </div>
        </div>

        {/* Unboxed 1-Line Mobile Hint + Textual Twin + Fullscreen Expand + Bottom Sheet Details */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 pt-0.5 text-xs min-w-0 max-w-full">
          <span className="truncate font-semibold text-[var(--text-muted)] flex-prose-safe">
            {mobileHint || mobileFullHelp || 'Інтерактивна сцена'}
          </span>
          <div className="flex flex-wrap items-center gap-2.5 min-w-0 max-w-full">
            {(liveDescription || mobileHint) && (
              <button
                type="button"
                onClick={() => setShowTextTwin((v) => !v)}
                aria-expanded={showTextTwin}
                className="font-bold text-[var(--primary-dark)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                title="Текстовий двійник стану сцени для читання з екрана"
              >
                🔤 Текст
              </button>
            )}
            {!isExpanded && (
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="font-bold text-[var(--primary-dark)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                title="Розгорнути сцену на весь екран"
                aria-label="Розгорнути сцену на весь екран"
              >
                ⛶ Розгорнути
              </button>
            )}
            {mobileFullHelp && (
              <button
                type="button"
                onClick={() => setIsSheetOpen(true)}
                className="font-extrabold text-[var(--primary-dark)] hover:text-[var(--accent)] underline cursor-pointer whitespace-nowrap"
              >
                Деталі ▴
              </button>
            )}
          </div>
        </div>

        {showTextTwin && (
          <div
            className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text)] leading-relaxed"
            aria-label="Текстовий опис інтерактивної сцени"
          >
            <strong className="text-[var(--primary-dark)]">Стан сцени: </strong>
            {liveDescription || mobileHint}
          </div>
        )}

        {/* External React Overlay OUTSIDE <canvas> (with optional zero-CLS reserved height) */}
        {shouldRenderOverlayZone && (
          <div
            className={`safe-canvas-external-overlay space-y-2 ${
              reserveOverlaySpace ? 'safe-canvas-external-overlay--reserved' : ''
            }`}
          >
            {overlaySlot || (
              <div className="text-[11px] font-medium text-[var(--text-muted)] px-2 py-1 opacity-75">
                💬 Коментар наставника з’явиться тут після запуску чи дії.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mobile Bottom Sheet Drawer (portaled to body for guaranteed viewport containment) */}
      {isSheetOpen &&
        mobileFullHelp &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="bottom-sheet-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Деталі симуляції"
            onClick={() => setIsSheetOpen(false)}
          >
            <div className="bottom-sheet-panel" onClick={(e) => e.stopPropagation()}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)] min-w-0">
                <span className="text-xs font-extrabold uppercase tracking-wide text-[var(--primary-dark)] flex-prose-safe">
                  📋 Пояснення до сцени
                </span>
                <button
                  type="button"
                  onClick={() => setIsSheetOpen(false)}
                  className="btn btn-outline btn-sm shrink-0"
                  aria-label="Закрити пояснення"
                >
                  ✕
                </button>
              </div>
              <p className="text-sm leading-relaxed text-[var(--text)] font-medium pt-2">
                {mobileFullHelp}
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
