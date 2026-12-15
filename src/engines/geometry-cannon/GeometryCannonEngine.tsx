import React, { useState, useEffect, useRef, useCallback } from 'react';
import { EngineProps } from '../adapter';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { createCanvasHatchPattern, drawDualCodedMarker, readThemeColors } from '../../utils/themeColors';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';

export interface GeometryCannonConfig {
  title?: string;
  targetDistance?: number;
  targetDistanceMeters?: number;
  targetLabel?: string;
  launcherLabel?: string;
  correctAngle?: number;
  tolerance?: number;
  toleranceMeters?: number;
  instruction?: string;
  successMessage?: string;
}

export const GeometryCannonEngine: React.FC<EngineProps<GeometryCannonConfig>> = ({
  config,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const distanceMeters = config.targetDistanceMeters ?? config.targetDistance ?? 450;
  const targetAngle =
    config.correctAngle ??
    Math.min(75, Math.max(15, Math.round(15 + ((distanceMeters - 200) / 400) * 35)));
  const tolerance = config.tolerance ?? Math.max(3, Math.round((config.toleranceMeters ?? 35) / 8));
  const targetLabel = config.targetLabel || `Ціль (${distanceMeters}м)`;
  const launcherLabel = config.launcherLabel || 'Позиція';

  const [angle, setAngle] = useState<number>(30);
  const [isFiring, setIsFiring] = useState<boolean>(false);
  const [hitResult, setHitResult] = useState<string | null>(null);
  const [isHitSuccess, setIsHitSuccess] = useState<boolean>(false);
  const [isPortraitStage, setIsPortraitStage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 520 : false
  );

  const canvasWidth = 520;
  const canvasHeight = isPortraitStage ? 340 : 180;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    setAngle(30);
    setHitResult(null);
    setIsHitSuccess(false);
    setIsFiring(false);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [config]);

  const drawScene = useCallback(
    (currentAngle: number, shellProgress: number | null = null) => {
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

      // Coordinate grid background
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Target zone on the right (hatched pattern for mono distinction)
      ctx.fillStyle = createCanvasHatchPattern(ctx, palette.borderHover, palette.surfaceAlt, 10, 1);
      ctx.fillRect(width - 132, 0, 132, height);
      ctx.fillStyle = palette.text;
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('Зона цілі', width - 102, 24);

      const targetX = width - 142;
      const targetY = height - 42;
      drawDualCodedMarker(
        ctx,
        palette.useDualCoding ? 'target' : 'circle',
        targetX,
        targetY,
        9,
        palette.errText,
        palette.useDualCoding ? palette.surface : undefined,
        2
      );
      ctx.fillStyle = palette.text;
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`🎯 ${targetLabel}`, targetX - 58, targetY - 16);

      // Launcher base on the left
      const cannonX = 50;
      const cannonY = height - 30;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(18, height - 62, 68, 62);
      ctx.fillStyle = palette.accentText;
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(launcherLabel, 24, height - 34);

      // Barrel rotated by angle
      const barrelLen = 34;
      const rad = (currentAngle * Math.PI) / 180;
      const muzzleX = cannonX + Math.cos(rad) * barrelLen;
      const muzzleY = cannonY - Math.sin(rad) * barrelLen;

      ctx.save();
      ctx.translate(cannonX, cannonY);
      ctx.rotate(-rad);
      ctx.fillStyle = palette.text;
      ctx.fillRect(0, -6, barrelLen, 12);
      ctx.restore();

      if (shellProgress !== null) {
        const targetRad = (targetAngle * Math.PI) / 180;
        const isDirectMatch = Math.abs(currentAngle - targetAngle) <= tolerance;
        let endX: number;
        if (isDirectMatch) {
          endX = targetX;
        } else if (currentAngle < targetAngle) {
          const ratio = Math.max(0.12, Math.sin(2 * rad) / Math.max(0.2, Math.sin(2 * targetRad)));
          endX = Math.max(muzzleX + 8, cannonX + (targetX - cannonX) * Math.min(0.88, ratio));
        } else {
          endX = Math.min(width - 20, targetX + (currentAngle - targetAngle) * 2.4);
        }
        const endY = targetY;
        const peakHeight = Math.max(28, Math.sin(rad) * (height * 0.54));

        const evalArc = (p: number) => ({
          x: muzzleX + (endX - muzzleX) * p,
          y: muzzleY + (endY - muzzleY) * p - 4 * peakHeight * p * (1 - p),
        });

        ctx.strokeStyle = palette.hlBorder;
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(muzzleX, muzzleY);

        const steps = Math.max(1, Math.round(shellProgress * 24));
        for (let s = 1; s <= steps; s++) {
          const pt = evalArc((s / steps) * shellProgress);
          ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        const tip = evalArc(shellProgress);
        drawDualCodedMarker(
          ctx,
          palette.useDualCoding ? 'diamond' : 'circle',
          tip.x,
          tip.y,
          5.5,
          isDirectMatch && shellProgress >= 0.98 ? palette.okBorder : palette.text,
          palette.useDualCoding ? palette.surface : undefined,
          1.5
        );
      }
    },
    [launcherLabel, targetAngle, targetLabel, tolerance]
  );

  useEffect(() => {
    drawScene(angle, null);
  }, [angle, visualThemeKey, canvasHeight, drawScene]);

  const handleFire = () => {
    if (isReadOnly || isFiring) return;
    setIsFiring(true);
    setHitResult(null);
    setIsHitSuccess(false);

    if (angle >= 85) {
      let progress = 0;
      intervalRef.current = window.setInterval(() => {
        progress += 0.05;
        drawScene(angle, progress);
        if (progress >= 1) {
          if (intervalRef.current) window.clearInterval(intervalRef.current);
          setIsFiring(false);
          setHitResult('Кут близький до 90°: траєкторія спрямована майже вертикально вгору — дальність нульова.');
        }
      }, 40);
      return;
    }

    const diff = Math.abs(angle - targetAngle);
    const isSuccess = diff <= tolerance;

    let progress = 0;
    intervalRef.current = window.setInterval(() => {
      progress += 0.06;
      drawScene(angle, progress);

      if (progress >= 1) {
        if (intervalRef.current) window.clearInterval(intervalRef.current);
        setIsFiring(false);

        if (isSuccess) {
          setIsHitSuccess(true);
          setHitResult(
            config.successMessage ||
              `Точне геометричне влучання! Обраний кут ${angle}° забезпечує потрібну дальність.`
          );
          if (onSubmitAnswer) onSubmitAnswer(angle);
        } else if (angle < targetAngle) {
          setHitResult(`Недоліт (кут ${angle}°). Кут занадто низький — траєкторія завершилась перед ціллю.`);
        } else {
          setHitResult(`Переліт (кут ${angle}°). Кут занадто великий відносно оптимального кута (${targetAngle}°).`);
        }
      }
    }, 45);
  };

  return (
    <div className="p-2.5 sm:p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2.5 sm:space-y-3">
      <div className="text-center space-y-0.5">
        <h4 className="text-sm font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
          📐 {config.title || 'Геометричний розрахунок кута траєкторії'}
        </h4>
        <p className="text-xs text-[var(--text-muted)] font-medium">
          {config.instruction || `Налаштуйте кут для ураження цілі на відстані ${distanceMeters} м (орієнтир: ${targetAngle}°):`}
        </p>
      </div>

      <SafeCanvasStage
        expandTitle={config.title || 'Геометричний розрахунок кута траєкторії'}
        isIdleSleeping={!isFiring}
        onNarrowChange={setIsPortraitStage}
        mobileHint={`Кут: ${angle}° · Дальність: ${distanceMeters} м`}
        liveDescription={`Геометрична балістика: обраний кут ${angle} градусів, цільова відстань ${distanceMeters} метрів.${hitResult ? ` Результат: ${hitResult}` : ''}`}
        mobileFullHelp={
          config.instruction ||
          `Оберіть кут запуску (${angle}°) за допомогою повзунка або кнопок ±5°, щоб влучити у ціль на відстані ${distanceMeters} м.`
        }
        reserveOverlaySpace
        overlaySlot={
          hitResult ? (
            <div className={`status-panel ${isHitSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
              {hitResult}
            </div>
          ) : null
        }
      >
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
          className="w-full max-w-full h-auto block bg-[var(--bg)] touch-none"
          aria-label="Сцена геометричного запуску"
        />
      </SafeCanvasStage>

      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[var(--surface-alt)] rounded-[var(--radius-sm)] border border-[var(--border)] text-xs font-mono font-bold">
        <span>Встановлений кут: <strong className="text-[var(--primary-dark)] text-sm">{angle}°</strong></span>
        <span>Дальність: <strong>{distanceMeters} м</strong></span>
      </div>

      {!isReadOnly && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <button
              type="button"
              disabled={isFiring}
              onClick={() => { setAngle((prev) => Math.max(0, prev - 5)); setHitResult(null); }}
              className="btn btn-outline px-3 py-1.5 text-xs font-bold"
            >
              − 5°
            </button>

            <div className="flex-1 min-w-[min(200px,100%)]">
              <PrecisionRangeControl
                ariaLabel="Кут траєкторії"
                value={angle}
                min={0}
                max={90}
                step={1}
                fineStep={1}
                allowDecimals
                unit="°"
                disabled={isFiring}
                onChange={(val) => {
                  setAngle(val);
                  setHitResult(null);
                }}
              />
            </div>

            <button
              type="button"
              disabled={isFiring}
              onClick={() => { setAngle((prev) => Math.min(90, prev + 5)); setHitResult(null); }}
              className="btn btn-outline px-3 py-1.5 text-xs font-bold"
            >
              + 5°
            </button>
          </div>

          <button
            type="button"
            disabled={isFiring}
            onClick={handleFire}
            className="btn btn-primary w-full text-xs font-bold py-3"
          >
            {isFiring ? '⏳ Розрахунок траєкторії...' : '🚀 Запустити перевірку кута'}
          </button>
        </div>
      )}
    </div>
  );
};
