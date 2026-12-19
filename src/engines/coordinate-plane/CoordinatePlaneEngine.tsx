import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { EngineProps } from '../adapter';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { drawDualCodedMarker, readThemeColors } from '../../utils/themeColors';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { computeCoordinateBounds } from './coordinateBounds';

export interface CoordinatePlaneConfig {
  title?: string;
  vesselSymbol?: string;
  targetLabel?: string;
  targetPoint?: { x: number; y: number };
  obstacles?: Array<{ x: number; y: number; label: string }>;
  allowNegative?: boolean;
  instruction?: string;
}

export const CoordinatePlaneEngine: React.FC<EngineProps<CoordinatePlaneConfig>> = ({
  config,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const target = useMemo(() => {
    const raw = config.targetPoint;
    const x = Number(raw?.x);
    const y = Number(raw?.y);
    return {
      x: raw && Number.isFinite(x) ? x : 6,
      y: raw && Number.isFinite(y) ? y : 4,
    };
  }, [config.targetPoint]);
  const vesselSymbol = config.vesselSymbol || '📍';
  const targetLabel = config.targetLabel || 'Пункт призначення';
  const obstacles = useMemo(
    () =>
      (config.obstacles || [
        { x: 2, y: 3, label: '⚠️ Перешкода A' },
        { x: 5, y: 8, label: '⚠️ Перешкода B' },
      ]).map((obs) => ({
        ...obs,
        x: Number.isFinite(Number(obs.x)) ? Number(obs.x) : 0,
        y: Number.isFinite(Number(obs.y)) ? Number(obs.y) : 0,
      })),
    [config.obstacles]
  );

  const bounds = useMemo(
    () => computeCoordinateBounds(target, obstacles, config.allowNegative),
    [target, obstacles, config.allowNegative]
  );

  const defaultStart = bounds.minX < 0 || bounds.minY < 0 ? 0 : 1;
  const [coordX, setCoordX] = useState<number>(defaultStart);
  const [coordY, setCoordY] = useState<number>(defaultStart);
  const [snapPreview, setSnapPreview] = useState<{ x: number; y: number } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPortraitStage, setIsPortraitStage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 520 : false
  );

  const canvasWidth = 460;
  const canvasHeight = isPortraitStage ? 345 : 260;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const margin = 42;

  useEffect(() => {
    const start = bounds.minX < 0 || bounds.minY < 0 ? 0 : 1;
    setCoordX(start);
    setCoordY(start);
    setSnapPreview(null);
    setFeedback(null);
  }, [config, bounds.minX, bounds.minY]);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = readThemeColors();
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, width, height);

    const gridW = width - margin * 2;
    const gridH = height - margin * 2;
    const spanX = Math.max(1, bounds.maxX - bounds.minX);
    const spanY = Math.max(1, bounds.maxY - bounds.minY);
    const stepX = gridW / spanX;
    const stepY = gridH / spanY;

    const toPxX = (xVal: number) => margin + (xVal - bounds.minX) * stepX;
    const toPxY = (yVal: number) => height - margin - (yVal - bounds.minY) * stepY;

    const originPxX = toPxX(Math.max(bounds.minX, Math.min(bounds.maxX, 0)));
    const originPxY = toPxY(Math.max(bounds.minY, Math.min(bounds.maxY, 0)));

    const tickStrideX = spanX > 14 ? 2 : 1;
    const tickStrideY = spanY > 14 ? 2 : 1;

    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    for (let xVal = bounds.minX; xVal <= bounds.maxX; xVal += 1) {
      const px = toPxX(xVal);
      ctx.beginPath();
      ctx.moveTo(px, margin);
      ctx.lineTo(px, height - margin);
      ctx.stroke();

      if (xVal % tickStrideX === 0 && (xVal !== 0 || bounds.minX === 0)) {
        ctx.fillStyle = palette.textMuted;
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        const labelY = bounds.minY < 0 ? originPxY + 15 : height - margin + 17;
        ctx.fillText(String(xVal), px, Math.min(height - 6, labelY));
      }
    }

    for (let yVal = bounds.minY; yVal <= bounds.maxY; yVal += 1) {
      const py = toPxY(yVal);
      ctx.beginPath();
      ctx.moveTo(margin, py);
      ctx.lineTo(width - margin, py);
      ctx.stroke();

      if (yVal % tickStrideY === 0 && (yVal !== 0 || bounds.minY === 0)) {
        ctx.fillStyle = palette.textMuted;
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'right';
        const labelX = bounds.minX < 0 ? originPxX - 7 : margin - 8;
        ctx.fillText(String(yVal), Math.max(18, labelX), py + 4);
      }
    }

    ctx.strokeStyle = palette.text;
    ctx.lineWidth = 2.5;

    // OX axis along y = 0
    ctx.beginPath();
    ctx.moveTo(margin - 6, originPxY);
    ctx.lineTo(width - margin + 12, originPxY);
    ctx.stroke();
    ctx.fillStyle = palette.text;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('X', width - margin + 15, originPxY + 4);

    // OY axis along x = 0
    ctx.beginPath();
    ctx.moveTo(originPxX, height - margin + 6);
    ctx.lineTo(originPxX, margin - 12);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText('Y', originPxX, margin - 16);

    // Snap preview crosshairs when touching/hovering
    if (snapPreview && !isReadOnly) {
      const spX = toPxX(snapPreview.x);
      const spY = toPxY(snapPreview.y);
      ctx.save();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(spX, margin);
      ctx.lineTo(spX, height - margin);
      ctx.moveTo(margin, spY);
      ctx.lineTo(width - margin, spY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(spX, spY, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Obstacles
    obstacles.forEach((obs) => {
      const obsX = toPxX(obs.x);
      const obsY = toPxY(obs.y);
      drawDualCodedMarker(
        ctx,
        palette.useDualCoding ? 'triangle' : 'circle',
        obsX,
        obsY,
        8,
        palette.errText,
        palette.useDualCoding ? palette.text : undefined,
        1.5
      );
      ctx.fillStyle = palette.errText;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(obs.label, Math.min(width - 105, obsX + 11), Math.max(18, obsY - 6));
    });

    // Draw Target Location
    const targetPxX = toPxX(target.x);
    const targetPxY = toPxY(target.y);
    drawDualCodedMarker(
      ctx,
      palette.useDualCoding ? 'target' : 'circle',
      targetPxX,
      targetPxY,
      10,
      palette.okBorder,
      palette.useDualCoding ? palette.surface : undefined,
      2
    );
    ctx.fillStyle = palette.okText;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = targetPxX > width - 165 ? 'right' : 'left';
    const labelOffset = targetPxX > width - 165 ? -13 : 13;
    ctx.fillText(`🎯 ${targetLabel} (${target.x}; ${target.y})`, targetPxX + labelOffset, targetPxY + 4);

    // Draw Current Marker
    const currPxX = toPxX(coordX);
    const currPxY = toPxY(coordY);

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(originPxX, originPxY);
    ctx.lineTo(currPxX, currPxY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(vesselSymbol, currPxX, currPxY + 7);
  }, [bounds, coordX, coordY, isReadOnly, obstacles, snapPreview, target.x, target.y, targetLabel, vesselSymbol]);

  useEffect(() => {
    drawScene();
  }, [drawScene, visualThemeKey, canvasHeight]);

  const mapPointerToGrid = (clientX: number, clientY: number) => {
    if (!canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const pxX = (clientX - rect.left) * scaleX;
    const pxY = (clientY - rect.top) * scaleY;

    const gridW = canvasRef.current.width - margin * 2;
    const gridH = canvasRef.current.height - margin * 2;
    const spanX = Math.max(1, bounds.maxX - bounds.minX);
    const spanY = Math.max(1, bounds.maxY - bounds.minY);
    const snappedX = Math.round(bounds.minX + ((pxX - margin) / gridW) * spanX);
    const snappedY = Math.round(bounds.minY + ((canvasRef.current.height - margin - pxY) / gridH) * spanY);
    return {
      x: Math.max(bounds.minX, Math.min(bounds.maxX, snappedX)),
      y: Math.max(bounds.minY, Math.min(bounds.maxY, snappedY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isReadOnly) return;
    const pt = mapPointerToGrid(e.clientX, e.clientY);
    if (!pt) return;
    setCoordX(pt.x);
    setCoordY(pt.y);
    setSnapPreview(pt);
    setFeedback(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isReadOnly) return;
    const pt = mapPointerToGrid(e.clientX, e.clientY);
    if (pt) setSnapPreview(pt);
  };

  const isSuccess = Math.abs(coordX - target.x) < 0.05 && Math.abs(coordY - target.y) < 0.05;

  const handleVerify = () => {
    const hitObstacle = obstacles.find((o) => o.x === coordX && o.y === coordY);
    if (hitObstacle) {
      setFeedback(`Обережно! Точка (${coordX}; ${coordY}) містить перешкоду: ${hitObstacle.label}.`);
    } else if (isSuccess) {
      setFeedback(`Точно! Координати (${coordX}; ${coordY}) збігаються з точкою «${targetLabel}».`);
      if (onSubmitAnswer) onSubmitAnswer({ x: coordX, y: coordY });
    } else {
      setFeedback(`Поточна позиція: (${coordX}; ${coordY}). Спрямуйте до координат (${target.x}; ${target.y}).`);
    }
  };

  return (
    <div className="p-2.5 sm:p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2.5 sm:space-y-3">
      <div className="text-center space-y-0.5">
        <h4 className="text-sm font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
          🗺️ {config.title || 'Координатна сітка та прокладання маршруту'}
        </h4>
        <p className="text-xs text-[var(--text-muted)] font-medium">
          {config.instruction || `Визначте та задайте точні координати точки (${target.x}; ${target.y}) (або торкніться сітки):`}
        </p>
      </div>

      <SafeCanvasStage
        expandTitle={config.title || 'Координатна сітка'}
        onNarrowChange={setIsPortraitStage}
        mobileHint={`Обрана точка: (${coordX}; ${coordY}) · Ціль: (${target.x}; ${target.y})`}
        liveDescription={`Координатна площина від X=${bounds.minX}..${bounds.maxX}, Y=${bounds.minY}..${bounds.maxY}. Обрана точка (${coordX}; ${coordY}), ціль «${targetLabel}» на (${target.x}; ${target.y}).`}
        mobileFullHelp={
          config.instruction ||
          `Торкайтеся сітки або розгорніть полотно на весь екран кнопкою ⛶ Розгорнути, щоб точно встановити координати (${target.x}; ${target.y}).`
        }
        reserveOverlaySpace
        overlaySlot={
          feedback ? (
            <div className={`status-panel ${isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
              {feedback}
            </div>
          ) : null
        }
      >
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setSnapPreview(null)}
          className={`w-full max-w-full h-auto block bg-[var(--bg)] touch-none ${isReadOnly ? '' : 'cursor-crosshair'}`}
          aria-label="Координатна сітка"
        />
      </SafeCanvasStage>

      {!isReadOnly && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
            <PrecisionRangeControl
              label="Координата X"
              value={coordX}
              min={bounds.minX}
              max={bounds.maxX}
              step={1}
              fineStep={0.5}
              allowDecimals
              disabled={isReadOnly}
              onChange={(val) => {
                setCoordX(val);
                setFeedback(null);
              }}
              compact
            />

            <PrecisionRangeControl
              label="Координата Y"
              value={coordY}
              min={bounds.minY}
              max={bounds.maxY}
              step={1}
              fineStep={0.5}
              allowDecimals
              disabled={isReadOnly}
              onChange={(val) => {
                setCoordY(val);
                setFeedback(null);
              }}
              compact
            />
          </div>

          <button
            type="button"
            onClick={handleVerify}
            className="btn btn-primary w-full text-xs font-bold py-2.5"
          >
            Підтвердити координати ({coordX}; {coordY})
          </button>
        </div>
      )}
    </div>
  );
};
