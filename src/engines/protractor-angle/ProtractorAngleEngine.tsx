import React, { useState, useEffect, useCallback } from 'react';
import { EngineProps } from '../adapter';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { useSurfacePointerDrag } from '../../hooks/useSurfacePointerDrag';
import { createCanvasHatchPattern, drawDualCodedMarker, readThemeColors } from '../../utils/themeColors';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';

export interface ProtractorAngleConfig {
  targetAngle?: number;
  toleranceDegrees?: number;
  mode?: 'measure' | 'build';
  instruction?: string;
  angleCategory?: 'acute' | 'right' | 'obtuse' | 'straight';
}

export const ProtractorAngleEngine: React.FC<EngineProps<ProtractorAngleConfig>> = ({
  config,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const targetAngleRaw = Number(config.targetAngle);
  const toleranceRaw = Number(config.toleranceDegrees);
  const targetAngle =
    config.targetAngle !== undefined && Number.isFinite(targetAngleRaw) ? targetAngleRaw : 60;
  const tolerance =
    config.toleranceDegrees !== undefined && Number.isFinite(toleranceRaw) ? toleranceRaw : 3;

  const [angle, setAngle] = useState<number>(30);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPortraitStage, setIsPortraitStage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 520 : false
  );

  const canvasWidth = 480;
  const canvasHeight = isPortraitStage ? 310 : 200;
  const originX = 240;
  const originY = canvasHeight - (isPortraitStage ? 42 : 30);
  const arcRadius = isPortraitStage ? 185 : 130;
  const rayLength = isPortraitStage ? 205 : 160;

  useEffect(() => {
    setAngle(30);
    setFeedback(null);
  }, [config]);

  const { surfaceRef: canvasRef, bindPointerDrag } = useSurfacePointerDrag<HTMLCanvasElement>({
    viewWidth: canvasWidth,
    viewHeight: canvasHeight,
    disabled: isReadOnly,
    onPoint: ({ x, y }) => {
      const raw = 180 - (Math.atan2(originY - y, x - originX) * 180) / Math.PI;
      const nextAngle = Math.round(Math.max(0, Math.min(180, y > originY ? (x >= originX ? 180 : 0) : raw)));
      setAngle(nextAngle);
      setFeedback(null);
    },
  });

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

    // 1. Protractor Arc
    ctx.save();
    ctx.beginPath();
    ctx.arc(originX, originY, arcRadius, Math.PI, 0);
    ctx.fillStyle = palette.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = palette.borderHover;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Ticks every 10 deg
    for (let deg = 0; deg <= 180; deg += 10) {
      const rad = ((180 - deg) * Math.PI) / 180;
      const innerR = arcRadius - 12;
      const x1 = originX + Math.cos(rad) * innerR;
      const y1 = originY - Math.sin(rad) * innerR;
      const x2 = originX + Math.cos(rad) * arcRadius;
      const y2 = originY - Math.sin(rad) * arcRadius;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = palette.textMuted;
      ctx.lineWidth = deg % 30 === 0 ? 2 : 1;
      ctx.stroke();

      if (deg % 30 === 0) {
        const textR = arcRadius - 28;
        const textX = originX + Math.cos(rad) * textR;
        const textY = originY - Math.sin(rad) * textR;
        ctx.fillStyle = palette.text;
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${deg}°`, textX, textY + 4);
      }
    }
    ctx.restore();

    // 2. Hatched Sector Fill for current angle
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.arc(originX, originY, arcRadius - 12, Math.PI, Math.PI - (angle * Math.PI) / 180, true);
    ctx.closePath();
    ctx.fillStyle = createCanvasHatchPattern(ctx, palette.okBorder, palette.okBg, 8, 1.5);
    ctx.fill();
    if (palette.useDualCoding) {
      ctx.strokeStyle = palette.okBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    // 3. Base Ray OA
    ctx.strokeStyle = palette.text;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(originX + rayLength, originY);
    ctx.stroke();

    ctx.fillStyle = palette.text;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('A', originX + rayLength + 8, originY + 4);

    // 4. Rotated Ray OB with generous touch grip halo
    const radB = Math.PI - (angle * Math.PI) / 180;
    const endX = originX + Math.cos(radB) * rayLength;
    const endY = originY - Math.sin(radB) * rayLength;

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    if (!isReadOnly) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(endX, endY, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawDualCodedMarker(
      ctx,
      palette.useDualCoding ? 'diamond' : 'circle',
      endX,
      endY,
      7,
      palette.accent,
      palette.surface,
      2
    );

    ctx.fillStyle = palette.accent;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('B', endX + Math.cos(radB) * 16, endY - Math.sin(radB) * 16);

    // Vertex O
    drawDualCodedMarker(
      ctx,
      palette.useDualCoding ? 'square' : 'circle',
      originX,
      originY,
      5.5,
      palette.errText,
      palette.useDualCoding ? palette.surface : undefined,
      1.5
    );
    ctx.fillStyle = palette.text;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('O (Вершина)', originX, originY + 20);
  }, [angle, arcRadius, canvasRef, isReadOnly, originX, originY, rayLength]);

  useEffect(() => {
    drawScene();
  }, [drawScene, visualThemeKey, canvasHeight]);

  const getAngleTypeLabel = (a: number) => {
    if (a < 90) return 'Гострий кут (<90°)';
    if (a === 90) return 'Прямий кут (=90°)';
    if (a < 180) return 'Тупий кут (>90°)';
    return 'Розгорнутий кут (=180°)';
  };

  const isSuccess = Math.abs(angle - targetAngle) <= tolerance;

  const handleVerify = () => {
    if (isSuccess) {
      setFeedback(`🎯 Чудово! Кут ∠AOB дорівнює ${angle}° (${getAngleTypeLabel(angle)}). Точне вимірювання!`);
      if (onSubmitAnswer) onSubmitAnswer();
    } else if (angle < targetAngle) {
      setFeedback(`📉 Кут ${angle}° занадто малий. Збільште кут повороту променя OB (ціль: ${targetAngle}°)!`);
    } else {
      setFeedback(`📈 Кут ${angle}° занадто великий. Зменште кут повороту променя OB (ціль: ${targetAngle}°)!`);
    }
  };

  return (
    <div className="p-2.5 sm:p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2.5 sm:space-y-3">
      <div className="text-center space-y-0.5">
        <h4 className="text-sm font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
          📐 Інтерактивний транспортир та кутомір
        </h4>
        <p className="text-xs text-[var(--text-muted)] font-medium">
          {config.instruction || `Побудуйте або виміряйте кут ∠AOB (${targetAngle}°)`}
          {!isReadOnly && (
            <span className="font-semibold text-[var(--primary-dark)]">
              {' · ✋ тягніть промінь OB прямо по транспортирі'}
            </span>
          )}
        </p>
      </div>

      <SafeCanvasStage
        expandTitle="Інтерактивний транспортир"
        onNarrowChange={setIsPortraitStage}
        mobileHint={`Кут ∠AOB: ${angle}° · ${getAngleTypeLabel(angle)}`}
        liveDescription={`Інтерактивний транспортир: промінь OB повернуто на ${angle} градусів (${getAngleTypeLabel(angle)}). Цільовий кут: ${targetAngle} градусів.`}
        mobileFullHelp={
          config.instruction ||
          `Перетягуйте ручку на кінці променя OB прямо по шкалі транспортира або підлаштуйте точний градус повзунком.`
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
          className={`w-full max-w-full h-auto block bg-[var(--bg)] select-none ${
            isReadOnly ? '' : 'cursor-crosshair touch-none'
          }`}
          aria-label="Інтерактивний транспортир"
          {...bindPointerDrag}
        />
      </SafeCanvasStage>

      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[var(--surface-alt)] rounded-[var(--radius-sm)] border border-[var(--border)] text-xs font-bold font-mono">
        <span>Поточний кут ∠AOB: <strong className="text-[var(--primary-dark)] text-sm">{angle}°</strong></span>
        <span>Тип кута: <strong className="text-[var(--ok-text)]">{getAngleTypeLabel(angle)}</strong></span>
      </div>

      {!isReadOnly && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <button
              type="button"
              onClick={() => { setAngle((prev) => Math.max(0, prev - 5)); setFeedback(null); }}
              className="btn btn-outline px-3 py-1.5 text-xs font-bold"
            >
              − 5°
            </button>

            <div className="flex-1 min-w-[min(200px,100%)]">
              <PrecisionRangeControl
                ariaLabel="Кут ∠AOB"
                value={angle}
                min={0}
                max={180}
                step={1}
                fineStep={1}
                allowDecimals
                unit="°"
                disabled={isReadOnly}
                onChange={(val) => {
                  setAngle(val);
                  setFeedback(null);
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => { setAngle((prev) => Math.min(180, prev + 5)); setFeedback(null); }}
              className="btn btn-outline px-3 py-1.5 text-xs font-bold"
            >
              + 5°
            </button>
          </div>

          <button
            type="button"
            onClick={handleVerify}
            className="btn btn-primary w-full text-xs font-bold py-2.5"
          >
            Підтвердити вимірювання кута 📐
          </button>
        </div>
      )}
    </div>
  );
};
