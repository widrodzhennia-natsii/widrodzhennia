import React, { useState, useEffect, useRef, useMemo } from 'react';
import { EngineProps } from '../adapter';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { drawDualCodedMarker, readThemeColors } from '../../utils/themeColors';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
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
  const target = config.targetPoint || { x: 6, y: 4 };
  const vesselSymbol = config.vesselSymbol || '📍';
  const targetLabel = config.targetLabel || 'Пункт призначення';
  const obstacles = useMemo(
    () =>
      config.obstacles || [
        { x: 2, y: 3, label: '⚠️ Перешкода A' },
        { x: 5, y: 8, label: '⚠️ Перешкода B' },
      ],
    [config.obstacles]
  );

  const bounds = useMemo(
    () => computeCoordinateBounds(target, obstacles, config.allowNegative),
    [target, obstacles, config.allowNegative]
  );

  const defaultStart = bounds.minX < 0 || bounds.minY < 0 ? 0 : 1;
  const [coordX, setCoordX] = useState<number>(defaultStart);
  const [coordY, setCoordY] = useState<number>(defaultStart);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const start = bounds.minX < 0 || bounds.minY < 0 ? 0 : 1;
    setCoordX(start);
    setCoordY(start);
    setFeedback(null);
  }, [config, bounds.minX, bounds.minY]);

  const margin = 40;

  const drawScene = () => {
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
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        const labelY = bounds.minY < 0 ? originPxY + 13 : height - margin + 15;
        ctx.fillText(String(xVal), px, Math.min(height - 8, labelY));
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
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'right';
        const labelX = bounds.minX < 0 ? originPxX - 6 : margin - 8;
        ctx.fillText(String(yVal), Math.max(16, labelX), py + 4);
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
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('X', width - margin + 16, originPxY + 4);

    // OY axis along x = 0
    ctx.beginPath();
    ctx.moveTo(originPxX, height - margin + 6);
    ctx.lineTo(originPxX, margin - 12);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText('Y', originPxX, margin - 16);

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
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(obs.label, Math.min(width - 95, obsX + 11), Math.max(18, obsY - 5));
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
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = targetPxX > width - 150 ? 'right' : 'left';
    const labelOffset = targetPxX > width - 150 ? -13 : 13;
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
  };

  useEffect(() => {
    drawScene();
  }, [coordX, coordY, target.x, target.y, vesselSymbol, targetLabel, visualThemeKey, bounds]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isReadOnly || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const pxX = (e.clientX - rect.left) * scaleX;
    const pxY = (e.clientY - rect.top) * scaleY;

    const gridW = canvasRef.current.width - margin * 2;
    const gridH = canvasRef.current.height - margin * 2;
    const spanX = Math.max(1, bounds.maxX - bounds.minX);
    const spanY = Math.max(1, bounds.maxY - bounds.minY);
    const snappedX = Math.round(bounds.minX + ((pxX - margin) / gridW) * spanX);
    const snappedY = Math.round(bounds.minY + ((canvasRef.current.height - margin - pxY) / gridH) * spanY);

    setCoordX(Math.max(bounds.minX, Math.min(bounds.maxX, snappedX)));
    setCoordY(Math.max(bounds.minY, Math.min(bounds.maxY, snappedY)));
    setFeedback(null);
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
    <div className="p-5 bg-[var(--surface)] border-2 border-[var(--border)] rounded-[var(--radius-md)] space-y-4 shadow-card">
      <div className="text-center space-y-1">
        <h4 className="text-sm font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
          🗺️ {config.title || 'Координатна сітка та прокладання маршруту'}
        </h4>
        <p className="text-xs text-[var(--text-muted)] font-medium">
          {config.instruction || `Визначте та задайте точні координати точки (${target.x}; ${target.y}) (або натисніть прямо на сітку):`}
        </p>
      </div>

      <div className="bg-[var(--bg)] rounded-[var(--radius-md)] border border-[var(--border)] p-2 flex justify-center">
        <canvas
          ref={canvasRef}
          width={460}
          height={260}
          onClick={handleCanvasClick}
          className={`w-full max-w-full h-auto aspect-[23/13] bg-[var(--surface)] rounded border border-[var(--border)] ${isReadOnly ? '' : 'cursor-crosshair'}`}
        />
      </div>

      {!isReadOnly && (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-[var(--bg)] rounded border border-[var(--border)]">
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

          {feedback && (
            <div className={`status-panel ${isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
              {feedback}
            </div>
          )}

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
