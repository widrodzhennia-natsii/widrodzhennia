import React, { useState, useEffect, useRef, useCallback } from 'react';
import { EngineProps } from '../adapter';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { createCanvasHatchPattern, readThemeColors } from '../../utils/themeColors';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';

export interface FractionSlicerConfig {
  targetNumerator?: number;
  targetDenominator?: number;
  itemType?: 'wooden_beam' | 'bread_loaf' | 'bar';
  instruction?: string;
  customSuccessText?: string;
}

function getWorkingBeamRect(width: number, isPortrait: boolean) {
  const beamX = isPortrait ? 24 : 40;
  const beamWidth = width - beamX * 2;
  const beamY = isPortrait ? 132 : 36;
  const beamHeight = isPortrait ? 104 : 88;
  return { beamX, beamY, beamWidth, beamHeight };
}

export const FractionSlicerEngine: React.FC<EngineProps<FractionSlicerConfig>> = ({
  config,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const targetNumRaw = Number(config.targetNumerator);
  const targetDenRaw = Number(config.targetDenominator);
  const targetNum =
    config.targetNumerator !== undefined && Number.isFinite(targetNumRaw) ? targetNumRaw : 3;
  const targetDen =
    config.targetDenominator !== undefined && Number.isFinite(targetDenRaw) && targetDenRaw >= 1
      ? targetDenRaw
      : 4;

  const [denominator, setDenominator] = useState<number>(targetDen);
  const [selectedSlices, setSelectedSlices] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPortraitStage, setIsPortraitStage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 520 : false
  );

  const canvasWidth = 480;
  const canvasHeight = isPortraitStage ? 268 : 160;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setDenominator(targetDen);
    setSelectedSlices([]);
    setFeedback(null);
  }, [config, targetDen]);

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

    const { beamX, beamY, beamWidth, beamHeight } = getWorkingBeamRect(width, isPortraitStage);

    // Portrait stacked reference bar above working bar for 1:1 visual comparison without cramped row
    if (isPortraitStage) {
      const refY = 34;
      const refH = 54;
      ctx.fillStyle = palette.textMuted;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Еталон (${targetNum}/${targetDen}):`, beamX, 22);

      ctx.fillStyle = palette.surfaceAlt;
      ctx.fillRect(beamX, refY, beamWidth, refH);
      ctx.strokeStyle = palette.borderHover;
      ctx.lineWidth = 2;
      ctx.strokeRect(beamX, refY, beamWidth, refH);

      const refSliceW = beamWidth / targetDen;
      const refFill = createCanvasHatchPattern(ctx, palette.borderHover, palette.hlBg, 10, 1.5);
      for (let i = 0; i < targetDen; i++) {
        const sx = beamX + i * refSliceW;
        if (i < targetNum) {
          ctx.fillStyle = refFill;
          ctx.fillRect(sx + 2, refY + 2, refSliceW - 4, refH - 4);
        }
        if (i > 0) {
          ctx.strokeStyle = palette.borderHover;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(sx, refY);
          ctx.lineTo(sx, refY + refH);
          ctx.stroke();
        }
      }

      ctx.fillStyle = palette.primaryDark;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Робоча смуга (торкніться часток):`, beamX, 118);
    }

    ctx.fillStyle = palette.surfaceAlt;
    ctx.fillRect(beamX, beamY, beamWidth, beamHeight);
    ctx.strokeStyle = palette.text;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(beamX, beamY, beamWidth, beamHeight);

    const sliceWidth = beamWidth / denominator;
    const selectedFill =
      palette.isMono || palette.useDualCoding
        ? createCanvasHatchPattern(
            ctx,
            palette.isMono ? palette.accentText : palette.okBorder,
            palette.isMono ? palette.accent : palette.okBg,
            8,
            2
          )
        : createCanvasHatchPattern(ctx, palette.okBorder, palette.okBg, 10, 2);

    for (let i = 0; i < denominator; i++) {
      const sliceX = beamX + i * sliceWidth;
      const isSelected = selectedSlices.includes(i);

      if (isSelected) {
        ctx.fillStyle = selectedFill;
        ctx.fillRect(sliceX + 2, beamY + 2, sliceWidth - 4, beamHeight - 4);
        if (palette.useDualCoding) {
          ctx.strokeStyle = palette.isMono ? palette.accentText : palette.okText;
          ctx.lineWidth = 2;
          ctx.strokeRect(sliceX + 3, beamY + 3, sliceWidth - 6, beamHeight - 6);
        }
      } else {
        ctx.fillStyle = palette.surface;
        ctx.fillRect(sliceX + 2, beamY + 2, sliceWidth - 4, beamHeight - 4);
      }

      if (i > 0) {
        ctx.strokeStyle = palette.borderHover;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sliceX, beamY);
        ctx.lineTo(sliceX, beamY + beamHeight);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (isSelected && (palette.isMono || palette.useDualCoding)) {
        const pillW = Math.min(sliceWidth - 6, 48);
        ctx.fillStyle = palette.isMono ? palette.accent : palette.okText;
        ctx.fillRect(sliceX + sliceWidth / 2 - pillW / 2, beamY + beamHeight / 2 - 11, pillW, 22);
        ctx.fillStyle = palette.isMono ? palette.accentText : palette.surface;
      } else {
        ctx.fillStyle = isSelected ? palette.okText : palette.text;
      }
      ctx.font = isPortraitStage ? 'bold 13px sans-serif' : 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      const label =
        isSelected && palette.useDualCoding && sliceWidth >= 50
          ? `✓ 1/${denominator}`
          : `1/${denominator}`;
      ctx.fillText(label, sliceX + sliceWidth / 2, beamY + beamHeight / 2 + 5);
    }
  }, [denominator, isPortraitStage, selectedSlices, targetDen, targetNum]);

  useEffect(() => {
    drawScene();
  }, [drawScene, visualThemeKey]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isReadOnly) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    const { beamX, beamY, beamWidth, beamHeight } = getWorkingBeamRect(
      canvas.width,
      isPortraitStage
    );

    if (
      clickX >= beamX &&
      clickX <= beamX + beamWidth &&
      clickY >= beamY &&
      clickY <= beamY + beamHeight
    ) {
      const sliceWidth = beamWidth / denominator;
      const sliceIdx = Math.floor((clickX - beamX) / sliceWidth);

      if (sliceIdx >= 0 && sliceIdx < denominator) {
        if (selectedSlices.includes(sliceIdx)) {
          setSelectedSlices((prev) => prev.filter((i) => i !== sliceIdx));
        } else {
          setSelectedSlices((prev) => [...prev, sliceIdx]);
        }
        setFeedback(null);
      }
    }
  };

  const currentNum = selectedSlices.length;
  const isEquivalent = currentNum > 0 && currentNum / denominator === targetNum / targetDen;
  const isCorrect = (currentNum === targetNum && denominator === targetDen) || isEquivalent;

  const handleVerify = () => {
    if (isCorrect) {
      setFeedback(
        config.customSuccessText ||
          `Чудово! Дріб ${currentNum}/${denominator} відповідає цільовому значенню ${targetNum}/${targetDen}!`
      );
      if (onSubmitAnswer) onSubmitAnswer(`${currentNum}/${denominator}`);
    } else {
      setFeedback(`Поточний дріб: ${currentNum}/${denominator}. Потрібно утворити дріб ${targetNum}/${targetDen}!`);
    }
  };

  return (
    <div className="p-2.5 sm:p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2.5 sm:space-y-3">
      <div className="text-center space-y-0.5">
        <h4 className="text-sm font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
          🧩 Інтерактивний тренажер звичайних дробів
        </h4>
        <p className="text-xs text-[var(--text-muted)] font-medium">
          {config.instruction || `Утворіть дріб ${targetNum}/${targetDen} шляхом нарізання та натискання на частки:`}
        </p>
      </div>

      <SafeCanvasStage
        expandTitle="Тренажер звичайних дробів"
        onNarrowChange={setIsPortraitStage}
        mobileHint={`Дріб: ${currentNum}/${denominator} · Ціль: ${targetNum}/${targetDen}`}
        liveDescription={`Складено дріб ${currentNum} з ${denominator} рівних часток. Цільове значення: ${targetNum}/${targetDen}.`}
        mobileFullHelp={
          config.instruction ||
          `Змінюйте знаменник (кількість часток) кнопками +/− і торкайтеся часток смуги, щоб утворити дріб ${targetNum}/${targetDen}.`
        }
        reserveOverlaySpace
        overlaySlot={
          feedback ? (
            <div className={`status-panel ${isCorrect ? 'status-panel--success' : 'status-panel--warning'}`}>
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
          onPointerDown={handleCanvasPointerDown}
          className="w-full max-w-full h-auto block bg-[var(--bg)] cursor-pointer touch-none"
          aria-label="Полотно дробів"
        />
      </SafeCanvasStage>

      {!isReadOnly && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 bg-[var(--surface-alt)] rounded-[var(--radius-sm)] border border-[var(--border)] text-xs font-bold">
            <div className="flex items-center gap-2">
              <span>Кількість часток (Знаменник D):</span>
              <button
                type="button"
                onClick={() => { setDenominator((prev) => Math.max(2, prev - 1)); setSelectedSlices([]); setFeedback(null); }}
                className="btn btn-outline w-9 h-9 sm:w-8 sm:h-8 p-0 text-sm font-bold"
                aria-label="Зменшити знаменник"
              >
                -
              </button>
              <span className="font-mono text-sm text-[var(--primary-dark)]">{denominator}</span>
              <button
                type="button"
                onClick={() => { setDenominator((prev) => Math.min(12, prev + 1)); setSelectedSlices([]); setFeedback(null); }}
                className="btn btn-outline w-9 h-9 sm:w-8 sm:h-8 p-0 text-sm font-bold"
                aria-label="Збільшити знаменник"
              >
                +
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span>Обрано часток (Чисельник N):</span>
              <span className="font-mono text-base text-[var(--ok-text)] font-extrabold">{currentNum}</span>
            </div>
          </div>

          <div className="status-panel status-panel--success text-center">
            Поточний утворений дріб: <span className="font-mono text-sm font-extrabold">{currentNum} / {denominator}</span>
            {isEquivalent && (
              <span className="ml-2 font-mono">
                (Еквівалентно {targetNum}/{targetDen} ✨)
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleVerify}
            className="btn btn-primary w-full text-xs font-bold py-2.5"
          >
            Підтвердити дріб
          </button>
        </div>
      )}
    </div>
  );
};
