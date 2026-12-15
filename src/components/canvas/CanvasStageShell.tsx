import React, { useEffect, useRef } from 'react';
import { SafeCanvasStage } from './SafeCanvasStage';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { usePortraitEngineLayout } from '../../hooks/usePortraitEngineLayout';
import { LiveThemePalette, readThemeColors } from '../../utils/themeColors';
import { Button } from '../ui/Button';

export interface CanvasStageShellProps {
  logicalWidth?: number;
  logicalHeight?: number;
  /** Taller logical height automatically used in portrait/narrow containers (< 520px) without stretching */
  portraitLogicalHeight?: number;
  onDraw: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    palette: LiveThemePalette
  ) => void;
  onStageClick?: (logicalX: number, logicalY: number) => void;
  onStagePointerDown?: (logicalX: number, logicalY: number) => void;
  onStagePointerMove?: (logicalX: number, logicalY: number) => void;
  onStagePointerUp?: () => void;
  mobileHint?: string;
  mobileFullHelp?: string;
  liveDescription?: string;
  expandTitle?: string;
  overlaySlot?: React.ReactNode;
  reserveOverlaySpace?: boolean;
  onVisibilityChange?: (isVisible: boolean) => void;
  isIdleSleeping?: boolean;
  toolbarSlot?: React.ReactNode;
  footerLeft?: React.ReactNode;
  onReset?: () => void;
  onVerify?: () => void;
  verifyLabel?: string;
  isReadOnly?: boolean;
  canvasCursorClass?: string;
  ariaLabel?: string;
  className?: string;
}

export const CanvasStageShell: React.FC<CanvasStageShellProps> = ({
  logicalWidth = 560,
  logicalHeight = 260,
  portraitLogicalHeight,
  onDraw,
  onStageClick,
  onStagePointerDown,
  onStagePointerMove,
  onStagePointerUp,
  mobileHint,
  mobileFullHelp,
  liveDescription,
  expandTitle,
  overlaySlot,
  reserveOverlaySpace,
  onVisibilityChange,
  isIdleSleeping = true,
  toolbarSlot,
  footerLeft,
  onReset,
  onVerify,
  verifyLabel = '✓ Перевірити',
  isReadOnly = false,
  canvasCursorClass = 'cursor-pointer',
  ariaLabel = 'Інтерактивна канвас-сцена',
  className = '',
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const visualThemeKey = useVisualThemeKey();
  const { isPortrait } = usePortraitEngineLayout(wrapperRef, 520);
  const effectiveHeight =
    isPortrait && portraitLogicalHeight && portraitLogicalHeight > logicalHeight
      ? portraitLogicalHeight
      : logicalHeight;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const targetW = Math.round(logicalWidth * dpr);
    const targetH = Math.round(effectiveHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const palette = readThemeColors();
    onDraw(ctx, logicalWidth, effectiveHeight, palette);
    ctx.restore();
  }, [logicalWidth, effectiveHeight, onDraw, visualThemeKey]);

  const toLogicalCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = rect.width > 0 ? ((clientX - rect.left) / rect.width) * logicalWidth : 0;
    const y = rect.height > 0 ? ((clientY - rect.top) / rect.height) * effectiveHeight : 0;
    return { x, y };
  };

  return (
    <div ref={wrapperRef} className={`space-y-2 ${className}`}>
      {toolbarSlot && (
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          {toolbarSlot}
        </div>
      )}

      <SafeCanvasStage
        mobileHint={mobileHint}
        mobileFullHelp={mobileFullHelp}
        liveDescription={liveDescription}
        expandTitle={expandTitle}
        overlaySlot={overlaySlot}
        reserveOverlaySpace={reserveOverlaySpace}
        onVisibilityChange={onVisibilityChange}
        isIdleSleeping={isIdleSleeping}
      >
        <canvas
          ref={canvasRef}
          style={{ aspectRatio: `${logicalWidth} / ${effectiveHeight}` }}
          className={`w-full max-w-full h-auto block bg-[var(--surface)] touch-none ${canvasCursorClass}`}
          aria-label={ariaLabel}
          onClick={(e) => {
            if (isReadOnly || !onStageClick) return;
            const { x, y } = toLogicalCoords(e.clientX, e.clientY);
            onStageClick(x, y);
          }}
          onPointerDown={(e) => {
            if (isReadOnly || !onStagePointerDown) return;
            const { x, y } = toLogicalCoords(e.clientX, e.clientY);
            onStagePointerDown(x, y);
          }}
          onPointerMove={(e) => {
            if (isReadOnly || !onStagePointerMove) return;
            const { x, y } = toLogicalCoords(e.clientX, e.clientY);
            onStagePointerMove(x, y);
          }}
          onPointerUp={() => {
            if (isReadOnly || !onStagePointerUp) return;
            onStagePointerUp();
          }}
          onPointerLeave={() => {
            if (isReadOnly || !onStagePointerUp) return;
            onStagePointerUp();
          }}
        />
      </SafeCanvasStage>

      {(footerLeft || (!isReadOnly && (onReset || onVerify))) && (
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div className="text-xs font-semibold text-[var(--text-muted)]">{footerLeft}</div>
          {!isReadOnly && (onReset || onVerify) && (
            <div className="flex flex-wrap items-center gap-2">
              {onReset && (
                <Button type="button" size="sm" variant="outline" onClick={onReset}>
                  ↺ Скинути
                </Button>
              )}
              {onVerify && (
                <Button type="button" size="md" variant="accent" onClick={onVerify}>
                  {verifyLabel}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
