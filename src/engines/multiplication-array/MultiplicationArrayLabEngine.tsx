import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { createCanvasHatchPattern, drawDualCodedMarker, readThemeColors } from '../../utils/themeColors';

export type MultiplicationArrayMode = 'multiply' | 'division_remainder' | 'split_area';

export interface MultiplicationArrayLabConfig {
  mode?: MultiplicationArrayMode | 'all';
  initialRows?: number;
  initialCols?: number;
  initialSplitCol?: number;
  initialDividend?: number;
  initialDivisor?: number;
  targetProduct?: number;
  targetRows?: number;
  targetCols?: number;
  targetQuotient?: number;
  targetRemainder?: number;
  targetDividend?: number;
  targetDivisor?: number;
  instruction?: string;
}

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(val)));

export const MultiplicationArrayLabEngine: React.FC<EngineProps<MultiplicationArrayLabConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;

  const [activeMode, setActiveMode] = useState<MultiplicationArrayMode>(
    lockedMode || 'multiply'
  );
  const [rows, setRows] = useState<number>(() => clamp(config.initialRows ?? 3, 1, 10));
  const [cols, setCols] = useState<number>(() => clamp(config.initialCols ?? 5, 1, 12));
  const [splitCol, setSplitCol] = useState<number>(() =>
    clamp(config.initialSplitCol ?? 3, 1, Math.max(1, (config.initialCols ?? 5) - 1))
  );
  const [dividend, setDividend] = useState<number>(() => clamp(config.initialDividend ?? 17, 2, 60));
  const [divisor, setDivisor] = useState<number>(() => clamp(config.initialDivisor ?? 5, 2, 10));
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPortraitStage, setIsPortraitStage] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    const nextRows = clamp(config.initialRows ?? 3, 1, 10);
    const nextCols = clamp(config.initialCols ?? 5, 1, 12);
    setRows(nextRows);
    setCols(nextCols);
    setSplitCol(clamp(config.initialSplitCol ?? Math.max(1, Math.floor(nextCols / 2)), 1, Math.max(1, nextCols - 1)));
    setDividend(clamp(config.initialDividend ?? 17, 2, 60));
    setDivisor(clamp(config.initialDivisor ?? 5, 2, 10));
    setFeedback(null);
    setIsSuccess(false);
  }, [config]);

  useEffect(() => {
    if (cols <= 1) {
      setSplitCol(0);
    } else if (splitCol >= cols || splitCol < 1) {
      setSplitCol(Math.max(1, Math.floor(cols / 2)));
    }
  }, [cols, splitCol]);

  const product = rows * cols;
  const quotient = Math.floor(dividend / divisor);
  const remainder = dividend % divisor;

  const leftCols = activeMode === 'split_area' ? Math.max(1, Math.min(cols - 1, splitCol)) : cols;
  const rightCols = activeMode === 'split_area' ? Math.max(0, cols - leftCols) : 0;

  useEffect(() => {
    onStateChange?.({
      activeMode,
      rows,
      cols,
      product,
      splitCol: leftCols,
      dividend,
      divisor,
      quotient,
      remainder,
    });
  }, [activeMode, rows, cols, product, leftCols, dividend, divisor, quotient, remainder, onStateChange]);

  const metrics = useMemo(() => {
    const padLeft = 42;
    const padTop = 34;
    const padRight = 24;
    const padBottom = 28;
    const w = 480;
    const h = isPortraitStage ? 330 : 270;
    const gridCols = activeMode === 'division_remainder' ? Math.max(divisor, 1) : 12;
    const gridRows =
      activeMode === 'division_remainder'
        ? Math.max(4, Math.min(9, quotient + (remainder > 0 ? 1 : 0)))
        : 10;
    const cellSize = Math.floor(
      Math.min((w - padLeft - padRight) / gridCols, (h - padTop - padBottom) / gridRows)
    );
    return { w, h, padLeft, padTop, cellSize, gridCols, gridRows };
  }, [activeMode, divisor, quotient, remainder, isPortraitStage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = readThemeColors();
    const { w, h, padLeft, padTop, cellSize } = metrics;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, w, h);

    if (activeMode === 'division_remainder') {
      const fullRows = quotient;
      const totalRowsToDraw = fullRows + (remainder > 0 ? 1 : 0);
      const startX = padLeft + Math.max(0, (w - padLeft - 24 - divisor * cellSize) / 2);

      // Column headers 1..divisor
      ctx.fillStyle = palette.textMuted;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      for (let c = 0; c < divisor; c++) {
        ctx.fillText(String(c + 1), startX + c * cellSize + cellSize / 2, padTop - 10);
      }

      // Complete groups (rows)
      const fullFill = palette.useDualCoding
        ? createCanvasHatchPattern(ctx, palette.accent, palette.hlBg, 8, 1.4)
        : palette.hlBg;

      for (let r = 0; r < fullRows; r++) {
        const y = padTop + r * cellSize;
        ctx.fillStyle = palette.textMuted;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`Гр.${r + 1}`, startX - 8, y + cellSize / 2 + 4);

        // Outer group frame
        ctx.strokeStyle = palette.okBorder;
        ctx.lineWidth = 2;
        ctx.strokeRect(startX + 1, y + 1, divisor * cellSize - 2, cellSize - 2);

        for (let c = 0; c < divisor; c++) {
          const x = startX + c * cellSize;
          ctx.fillStyle = fullFill;
          ctx.fillRect(x + 3, y + 3, cellSize - 6, cellSize - 6);
          ctx.strokeStyle = palette.accent;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(x + 3, y + 3, cellSize - 6, cellSize - 6);
          if (palette.useDualCoding) {
            drawDualCodedMarker(
              ctx,
              'circle',
              x + cellSize / 2,
              y + cellSize / 2,
              Math.min(4, cellSize * 0.16),
              palette.primaryDark
            );
          }
        }
      }

      // Remainder tiles row
      if (remainder > 0) {
        const ry = padTop + fullRows * cellSize + 6;
        ctx.fillStyle = palette.warnText;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('Ост.', startX - 8, ry + cellSize / 2 + 4);

        const remFill = palette.useDualCoding
          ? createCanvasHatchPattern(ctx, palette.warnBorder, palette.warnBg, 6, 1.2)
          : palette.warnBg;

        for (let c = 0; c < remainder; c++) {
          const x = startX + c * cellSize;
          ctx.fillStyle = remFill;
          ctx.fillRect(x + 3, ry + 3, cellSize - 6, cellSize - 6);
          ctx.setLineDash([4, 2]);
          ctx.strokeStyle = palette.warnBorder;
          ctx.lineWidth = 1.8;
          ctx.strokeRect(x + 3, ry + 3, cellSize - 6, cellSize - 6);
          ctx.setLineDash([]);
          drawDualCodedMarker(
            ctx,
            'diamond',
            x + cellSize / 2,
            ry + cellSize / 2,
            Math.min(5, cellSize * 0.2),
            palette.warnText,
            palette.surface,
            1.4
          );
        }

        // Empty slots showing how many were missing for another full group
        for (let c = remainder; c < divisor; c++) {
          const x = startX + c * cellSize;
          ctx.setLineDash([2, 3]);
          ctx.strokeStyle = palette.border;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 4, ry + 4, cellSize - 8, cellSize - 8);
          ctx.setLineDash([]);
        }
      }

      // Equation footer
      const footY = Math.min(h - 10, padTop + totalRowsToDraw * cellSize + 24);
      ctx.fillStyle = palette.primaryDark;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${dividend} ÷ ${divisor} = ${quotient} (остача ${remainder})  ·  перевірка: ${divisor} × ${quotient} + ${remainder} = ${dividend}`,
        w / 2,
        footY
      );
      return;
    }

    // Rectangular array / area split mode (10 x 12 board)
    const maxBoardCols = 12;
    const maxBoardRows = 10;

    // Background faint 12x10 clickable grid
    for (let r = 0; r < maxBoardRows; r++) {
      for (let c = 0; c < maxBoardCols; c++) {
        const x = padLeft + c * cellSize;
        const y = padTop + r * cellSize;
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(x, y, cellSize, cellSize);
      }
    }

    // Axis numbers
    ctx.fillStyle = palette.textMuted;
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    for (let c = 0; c < maxBoardCols; c++) {
      ctx.fillStyle = c < cols ? palette.primaryDark : palette.textMuted;
      ctx.fillText(String(c + 1), padLeft + c * cellSize + cellSize / 2, padTop - 8);
    }
    ctx.textAlign = 'right';
    for (let r = 0; r < maxBoardRows; r++) {
      ctx.fillStyle = r < rows ? palette.primaryDark : palette.textMuted;
      ctx.fillText(String(r + 1), padLeft - 8, padTop + r * cellSize + cellSize / 2 + 4);
    }

    const patLeft = palette.useDualCoding
      ? createCanvasHatchPattern(ctx, palette.accent, palette.hlBg, 7, 1.3)
      : palette.hlBg;
    const patRight = palette.useDualCoding
      ? createCanvasHatchPattern(ctx, palette.okBorder, palette.okBg, 10, 1.3)
      : palette.okBg;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = padLeft + c * cellSize;
        const y = padTop + r * cellSize;
        const isRightPart = activeMode === 'split_area' && c >= leftCols;

        ctx.fillStyle = isRightPart ? patRight : patLeft;
        ctx.fillRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
        ctx.strokeStyle = isRightPart ? palette.okBorder : palette.accent;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);

        if (palette.useDualCoding) {
          drawDualCodedMarker(
            ctx,
            isRightPart ? 'diamond' : 'circle',
            x + cellSize / 2,
            y + cellSize / 2,
            Math.min(3.5, cellSize * 0.16),
            isRightPart ? palette.okText : palette.primaryDark
          );
        }
      }
    }

    // Split divider line in split_area mode
    if (activeMode === 'split_area' && rightCols > 0) {
      const splitX = padLeft + leftCols * cellSize;
      ctx.strokeStyle = palette.primaryDark;
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(splitX, padTop - 4);
      ctx.lineTo(splitX, padTop + rows * cellSize + 4);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Summary on right side or bottom
    ctx.fillStyle = palette.primaryDark;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    const summaryText =
      activeMode === 'split_area' && rightCols > 0
        ? `${rows} × ${cols} = ${rows}×(${leftCols}+${rightCols}) = ${rows * leftCols} + ${rows * rightCols} = ${product}`
        : `${rows} рядів × ${cols} у ряду = ${product} (${cols} × ${rows} = ${product})`;
    ctx.fillText(summaryText, padLeft, padTop + maxBoardRows * cellSize + 19);
  }, [activeMode, rows, cols, leftCols, rightCols, product, dividend, divisor, quotient, remainder, metrics, visualThemeKey]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isReadOnly || activeMode === 'division_remainder' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    const clickedCol = Math.ceil((cx - metrics.padLeft) / metrics.cellSize);
    const clickedRow = Math.ceil((cy - metrics.padTop) / metrics.cellSize);
    if (clickedCol >= 1 && clickedCol <= 12 && clickedRow >= 1 && clickedRow <= 10) {
      setCols(clickedCol);
      setRows(clickedRow);
      setFeedback(null);
      setIsSuccess(false);
    }
  };

  const handleFlipAxes = () => {
    if (isReadOnly) return;
    const nextRows = clamp(cols, 1, 10);
    const nextCols = clamp(rows, 1, 12);
    setRows(nextRows);
    setCols(nextCols);
    setFeedback(`⇄ Переставили множники: ${rows} × ${cols} = ${cols} × ${rows} = ${product}. Добуток не змінився!`);
    setIsSuccess(false);
  };

  const handleVerify = () => {
    if (activeMode === 'division_remainder') {
      const okDividend = config.targetDividend === undefined || dividend === config.targetDividend;
      const okDivisor = config.targetDivisor === undefined || divisor === config.targetDivisor;
      const okQuotient = config.targetQuotient === undefined || quotient === config.targetQuotient;
      const okRem = config.targetRemainder === undefined || remainder === config.targetRemainder;
      if (okDividend && okDivisor && okQuotient && okRem) {
        setIsSuccess(true);
        setFeedback(`✅ Вірно! ${dividend} ÷ ${divisor} = ${quotient} (остача ${remainder}, бо ${remainder} < ${divisor}).`);
        onSubmitAnswer?.({ dividend, divisor, quotient, remainder });
      } else {
        setIsSuccess(false);
        setFeedback(
          `🔍 Зараз: ${dividend} ÷ ${divisor} = ${quotient} (ост. ${remainder}). Підберіть значення за умовою завдання.`
        );
      }
      return;
    }

    const okProd = config.targetProduct === undefined || product === config.targetProduct;
    const okRows = config.targetRows === undefined || rows === config.targetRows;
    const okCols = config.targetCols === undefined || cols === config.targetCols;

    if (okProd && okRows && okCols) {
      setIsSuccess(true);
      setFeedback(`✅ Чудово! Побудовано прямокутник ${rows} × ${cols} = ${product}.`);
      onSubmitAnswer?.({ rows, cols, product, splitCol: leftCols });
    } else {
      setIsSuccess(false);
      setFeedback(
        `📐 Зараз ${rows} × ${cols} = ${product}.${
          config.targetProduct !== undefined ? ` Потрібен добуток ${config.targetProduct}.` : ''
        }`
      );
    }
  };

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          (activeMode === 'division_remainder'
            ? '🧱 Дослідіть ділення з остачею: змінюйте ділене та дільник і дивіться, скільки повних рядів і яка остача утворюється.'
            : activeMode === 'split_area'
            ? '🧩 Розкладіть прямокутник на дві частини (розподільний закон), щоб легко множити великі числа.'
            : '🟦 Натисніть на клітинку сітки або змінюйте множники, щоб побачити добуток як прямокутний масив.')}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'multiply' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('multiply');
              setFeedback(null);
            }}
          >
            ✖️ Масив множення
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'split_area' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('split_area');
              setFeedback(null);
            }}
          >
            🧩 Розкладання площі
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'division_remainder' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('division_remainder');
              setFeedback(null);
            }}
          >
            ➗ Ділення з остачею
          </Button>
        </div>
      )}

      <SafeCanvasStage
        onNarrowChange={setIsPortraitStage}
        mobileHint={
          activeMode === 'division_remainder'
            ? `${dividend} ÷ ${divisor} = ${quotient} (ост. ${remainder})`
            : activeMode === 'split_area' && rightCols > 0
            ? `${rows} × ${cols} = ${rows * leftCols} + ${rows * rightCols} = ${product}`
            : `${rows} × ${cols} = ${product}`
        }
        liveDescription={
          activeMode === 'division_remainder'
            ? `Модель ділення з остачею: ${dividend} плиток поділено на групи по ${divisor}, отримано ${quotient} повних груп і остача ${remainder}.`
            : `Прямокутний масив плиток: ${rows} рядків по ${cols} стовпців, усього ${product} одиниць.`
        }
        mobileFullHelp="У режимі масиву натисніть на будь-яку клітинку поля 10×12 або скористайтеся кнопками «− / +», щоб побудувати прямокутник. Кнопка «Повернути на 90°» демонструє переставний закон множення."
      >
        <canvas
          ref={canvasRef}
          width={metrics.w}
          height={metrics.h}
          onClick={handleCanvasClick}
          className={`w-full max-w-full h-auto block bg-[var(--surface)] touch-none ${
            activeMode === 'division_remainder' ? 'cursor-default' : 'cursor-pointer'
          }`}
          aria-label="Інтерактивний масив множення та ділення з остачею"
        />
      </SafeCanvasStage>

      {activeMode === 'division_remainder' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>Ділене (усього плиток): <strong className="font-mono text-[var(--primary-dark)]">{dividend}</strong></span>
            {!isReadOnly && (
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                <Button type="button" size="sm" variant="outline" onClick={() => setDividend((v) => clamp(v - 5, 2, 60))}>−5</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setDividend((v) => clamp(v - 1, 2, 60))}>−1</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setDividend((v) => clamp(v + 1, 2, 60))}>+1</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setDividend((v) => clamp(v + 5, 2, 60))}>+5</Button>
              </div>
            )}
          </div>
          <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>Дільник (по скільки в групі): <strong className="font-mono text-[var(--primary-dark)]">{divisor}</strong></span>
            {!isReadOnly && (
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                <Button type="button" size="sm" variant="outline" onClick={() => setDivisor((v) => clamp(v - 1, 2, 10))}>−</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setDivisor((v) => clamp(v + 1, 2, 10))}>+</Button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>Рядів (a): <strong className="font-mono text-[var(--primary-dark)]">{rows}</strong></span>
            {!isReadOnly && (
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                <Button type="button" size="sm" variant="outline" onClick={() => setRows((v) => clamp(v - 1, 1, 10))}>−</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setRows((v) => clamp(v + 1, 1, 10))}>+</Button>
              </div>
            )}
          </div>
          <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>У кожному ряду (b): <strong className="font-mono text-[var(--primary-dark)]">{cols}</strong></span>
            {!isReadOnly && (
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                <Button type="button" size="sm" variant="outline" onClick={() => setCols((v) => clamp(v - 1, 1, 12))}>−</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setCols((v) => clamp(v + 1, 1, 12))}>+</Button>
              </div>
            )}
          </div>

          {activeMode === 'split_area' && cols > 1 && !isReadOnly && (
            <div className="sm:col-span-2 p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span>
                Розбиття ширини: <strong className="font-mono text-[var(--primary-dark)]">{cols} = {leftCols} + {rightCols}</strong>
              </span>
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                <Button type="button" size="sm" variant="outline" onClick={() => setSplitCol((v) => clamp(v - 1, 1, cols - 1))}>◀ Змістити поділ</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setSplitCol((v) => clamp(v + 1, 1, cols - 1))}>Змістити поділ ▶</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {activeMode !== 'division_remainder' ? (
              <>
                <Button type="button" size="sm" variant="outline" onClick={handleFlipAxes}>
                  ⇄ Повернути на 90° ({cols}×{rows})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRows(4);
                    setCols(7);
                    setSplitCol(5);
                    setFeedback(null);
                  }}
                >
                  Приклад 4×7
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setDividend(23);
                  setDivisor(4);
                  setFeedback(null);
                }}
              >
                Приклад 23 ÷ 4
              </Button>
            )}
          </div>

          <Button type="button" size="md" variant="accent" onClick={handleVerify}>
            ✓ Перевірити модель
          </Button>
        </div>
      )}

      {feedback && (
        <div className={`status-panel ${isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
          {feedback}
        </div>
      )}
    </div>
  );
};
