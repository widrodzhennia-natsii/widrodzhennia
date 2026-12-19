import React, { useEffect, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { createCanvasHatchPattern, drawDualCodedMarker, readThemeColors } from '../../utils/themeColors';

export interface GeoboardPoint {
  x: number;
  y: number;
}

export interface GeoboardAreaLabConfig {
  cols?: number;
  rows?: number;
  unitLabel?: string;
  targetArea?: number;
  targetPerimeter?: number;
  initialVertices?: GeoboardPoint[];
  instruction?: string;
}

const PRESET_SHAPES: Array<{ id: string; label: string; points: GeoboardPoint[] }> = [
  {
    id: 'rect4x3',
    label: 'Прямокутник 4×3',
    points: [
      { x: 1, y: 1 },
      { x: 5, y: 1 },
      { x: 5, y: 4 },
      { x: 1, y: 4 },
    ],
  },
  {
    id: 'triangle',
    label: 'Трикутник',
    points: [
      { x: 1, y: 4 },
      { x: 7, y: 4 },
      { x: 4, y: 1 },
    ],
  },
  {
    id: 'l_shape',
    label: 'Г-фігура',
    points: [
      { x: 1, y: 1 },
      { x: 4, y: 1 },
      { x: 4, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 4 },
      { x: 1, y: 4 },
    ],
  },
];

const computeShoelaceArea = (pts: GeoboardPoint[]): number => {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const next = pts[(i + 1) % pts.length];
    sum += pts[i].x * next.y - next.x * pts[i].y;
  }
  return Math.abs(sum) / 2;
};

const computePerimeter = (pts: GeoboardPoint[]): number => {
  if (pts.length < 2) return 0;
  const count = pts.length === 2 ? 1 : pts.length;
  let total = 0;
  for (let i = 0; i < count; i++) {
    const next = pts[(i + 1) % pts.length];
    const dx = next.x - pts[i].x;
    const dy = next.y - pts[i].y;
    total += Math.hypot(dx, dy);
  }
  return total;
};

export const GeoboardAreaLabEngine: React.FC<EngineProps<GeoboardAreaLabConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const colsRaw = Number(config.cols);
  const rowsRaw = Number(config.rows);
  const targetAreaRaw = Number(config.targetArea);
  const targetPerimRaw = Number(config.targetPerimeter);
  const cols = Math.min(10, Math.max(5, Number.isFinite(colsRaw) ? colsRaw : 8));
  const rows = Math.min(8, Math.max(4, Number.isFinite(rowsRaw) ? rowsRaw : 6));
  const unitLabel = config.unitLabel || 'см';
  const targetArea =
    config.targetArea !== undefined && Number.isFinite(targetAreaRaw) ? targetAreaRaw : 12;
  const targetPerimeter =
    config.targetPerimeter !== undefined && Number.isFinite(targetPerimRaw)
      ? targetPerimRaw
      : undefined;

  const [vertices, setVertices] = useState<GeoboardPoint[]>(
    config.initialVertices && config.initialVertices.length > 0
      ? config.initialVertices
      : PRESET_SHAPES[0].points
  );
  const [cursorX, setCursorX] = useState(1);
  const [cursorY, setCursorY] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPortraitStage, setIsPortraitStage] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setVertices(
      config.initialVertices && config.initialVertices.length > 0
        ? config.initialVertices
        : PRESET_SHAPES[0].points
    );
    setFeedback(null);
    setIsSuccess(false);
  }, [config]);

  const area = computeShoelaceArea(vertices);
  const perimeter = computePerimeter(vertices);

  useEffect(() => {
    onStateChange?.({ vertices, area, perimeter: Number(perimeter.toFixed(2)) });
  }, [vertices, area, perimeter, onStateChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = readThemeColors();
    const w = canvas.width;
    const h = canvas.height;
    const padX = 36;
    const padY = 28;
    const stepX = (w - padX * 2) / (cols - 1);
    const stepY = (h - padY * 2) / (rows - 1);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, w, h);

    // Grid lines (1x1 unit squares)
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    for (let cx = 0; cx < cols; cx++) {
      const px = padX + cx * stepX;
      ctx.beginPath();
      ctx.moveTo(px, padY);
      ctx.lineTo(px, h - padY);
      ctx.stroke();

      ctx.fillStyle = palette.textMuted;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(cx), px, h - 8);
    }
    for (let cy = 0; cy < rows; cy++) {
      const py = padY + cy * stepY;
      ctx.beginPath();
      ctx.moveTo(padX, py);
      ctx.lineTo(w - padX, py);
      ctx.stroke();

      ctx.fillStyle = palette.textMuted;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(cy), padX - 10, py + 4);
    }

    // Polygon fill + rubber-band outline
    if (vertices.length >= 2) {
      ctx.beginPath();
      vertices.forEach((pt, idx) => {
        const px = padX + pt.x * stepX;
        const py = padY + pt.y * stepY;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      if (vertices.length >= 3) {
        ctx.closePath();
        ctx.fillStyle = palette.useDualCoding
          ? createCanvasHatchPattern(ctx, palette.accent, palette.hlBg, 10, 1.5)
          : palette.hlBg;
        ctx.fill();
      }
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Peg dots
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const px = padX + cx * stepX;
        const py = padY + cy * stepY;
        const vertexIndex = vertices.findIndex((v) => v.x === cx && v.y === cy);
        if (vertexIndex === 0) {
          drawDualCodedMarker(ctx, 'target', px, py, 7, palette.okBorder, palette.surface, 2);
        } else if (vertexIndex > 0) {
          drawDualCodedMarker(
            ctx,
            palette.useDualCoding ? 'diamond' : 'circle',
            px,
            py,
            6,
            palette.accent,
            palette.surface,
            1.5
          );
        } else {
          drawDualCodedMarker(ctx, 'circle', px, py, 3.2, palette.borderHover);
        }
      }
    }
  }, [vertices, cols, rows, visualThemeKey, isPortraitStage]);

  const addVertex = (pt: GeoboardPoint) => {
    if (isReadOnly) return;
    setFeedback(null);
    setIsSuccess(false);
    setVertices((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.x === pt.x && last.y === pt.y) return prev;
      return [...prev, pt];
    });
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isReadOnly || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    const padX = 36;
    const padY = 28;
    const stepX = (canvasRef.current.width - padX * 2) / (cols - 1);
    const stepY = (canvasRef.current.height - padY * 2) / (rows - 1);

    const gridX = Math.min(cols - 1, Math.max(0, Math.round((clickX - padX) / stepX)));
    const gridY = Math.min(rows - 1, Math.max(0, Math.round((clickY - padY) / stepY)));
    addVertex({ x: gridX, y: gridY });
  };

  const handleVerify = () => {
    if (vertices.length < 3) {
      setIsSuccess(false);
      const hint = 'Позначте принаймні 3 вершини на дошці, щоб утворився замкнений багатокутник.';
      setFeedback(`📐 ${hint}`);
      onWrongAttempt?.({ signature: 'geoboard_too_few_vertices', expected: '>=3', actual: vertices.length, misconceptionHint: hint });
      return;
    }
    const areaOk = Math.abs(area - targetArea) < 0.05;
    const perimeterOk =
      targetPerimeter === undefined || Math.abs(perimeter - targetPerimeter) < 0.15;

    if (areaOk && perimeterOk) {
      setIsSuccess(true);
      setFeedback(
        `✅ Точно! Побудована фігура має площу S = ${area} ${unitLabel}² та периметр P ≈ ${Number(perimeter.toFixed(2))} ${unitLabel}.`
      );
      onSubmitAnswer?.({ vertices, area, perimeter: Number(perimeter.toFixed(2)) });
    } else {
      setIsSuccess(false);
      const hint = `Поточна площа S = ${area} ${unitLabel}² (потрібно ${targetArea} ${unitLabel}²)${
        targetPerimeter !== undefined
          ? `, периметр P ≈ ${Number(perimeter.toFixed(2))} ${unitLabel} (потрібно ${targetPerimeter})`
          : ''
      }. Спробуйте пересунути або додати вершини.`;
      setFeedback(`📏 ${hint}`);
      onWrongAttempt?.({
        signature: 'geoboard_area_perimeter_mismatch',
        expected: { targetArea, targetPerimeter },
        actual: { area, perimeter: Number(perimeter.toFixed(2)) },
        misconceptionHint: hint,
      });
    }
  };

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          `📐 Клацайте на кілочки геоборда, щоб натягнути «гумку» і побудувати фігуру площею S = ${targetArea} ${unitLabel}²${
            targetPerimeter !== undefined ? ` та периметром P = ${targetPerimeter} ${unitLabel}` : ''
          }.`}
      </div>

      <SafeCanvasStage
        onNarrowChange={setIsPortraitStage}
        mobileHint={`S = ${area} ${unitLabel}² · P ≈ ${Number(perimeter.toFixed(2))} ${unitLabel}`}
        liveDescription={`Геоборд: побудовано багатокутник із ${vertices.length} вершин. Площа S = ${area} ${unitLabel}² (ціль ${targetArea}), периметр P ≈ ${Number(perimeter.toFixed(2))} ${unitLabel}.`}
        mobileFullHelp="Натискайте на сітку кілочків або використовуйте координатні кнопки нижче, щоб побудувати замкнений багатокутник. Площа обчислюється автоматично за кількістю одиничних квадратів і формулою площі."
      >
        <canvas
          ref={canvasRef}
          width={480}
          height={isPortraitStage ? 330 : 270}
          onClick={handleCanvasClick}
          className="w-full max-w-full h-auto block cursor-crosshair touch-none bg-[var(--surface)]"
          aria-label="Інтерактивна дошка-геоборд"
        />
      </SafeCanvasStage>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-bold">
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
          Площа (S): <span className="font-mono text-[var(--primary-dark)]">{area} {unitLabel}²</span>
        </div>
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
          Периметр (P): <span className="font-mono text-[var(--primary-dark)]">{Number(perimeter.toFixed(2))} {unitLabel}</span>
        </div>
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] col-span-2 sm:col-span-1">
          Вершин: <span className="font-mono text-[var(--primary-dark)]">{vertices.length}</span>
        </div>
      </div>

      {!isReadOnly && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            <span className="text-xs font-bold text-[var(--text-muted)]">Приклади:</span>
            {PRESET_SHAPES.map((shape) => (
              <Button
                key={shape.id}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setVertices(shape.points);
                  setFeedback(null);
                  setIsSuccess(false);
                }}
              >
                {shape.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)]">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold min-w-0">
              <span>Точка ({cursorX}; {cursorY}):</span>
              <Button type="button" size="sm" variant="outline" onClick={() => setCursorX((x) => Math.max(0, x - 1))}>X-</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setCursorX((x) => Math.min(cols - 1, x + 1))}>X+</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setCursorY((y) => Math.max(0, y - 1))}>Y-</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setCursorY((y) => Math.min(rows - 1, y + 1))}>Y+</Button>
              <Button type="button" size="sm" variant="primary" onClick={() => addVertex({ x: cursorX, y: cursorY })}>+ Вершина</Button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={vertices.length === 0}
                onClick={() => setVertices((prev) => prev.slice(0, -1))}
              >
                ↩ Назад
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setVertices([]);
                  setFeedback(null);
                  setIsSuccess(false);
                }}
              >
                🗑 Очистити
              </Button>
              <Button type="button" size="md" variant="accent" onClick={handleVerify}>
                ✓ Перевірити площу
              </Button>
            </div>
          </div>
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
