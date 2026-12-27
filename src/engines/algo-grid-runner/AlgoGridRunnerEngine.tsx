import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { CanvasStageShell } from '../../components/canvas/CanvasStageShell';
import { Button } from '../../components/ui/Button';
import { drawDualCodedMarker, LiveThemePalette } from '../../utils/themeColors';
import { stableConfigSignature } from '../shared/errorProgressPolicy';

export type AlgoCommandId = 'forward' | 'turn_left' | 'turn_right' | 'repeat2_forward' | 'if_wall_turn_right';
export type AlgoDirection = 0 | 1 | 2 | 3; // 0: right(E), 1: down(S), 2: left(W), 3: up(N)

export interface AlgoGridCell {
  x: number;
  y: number;
}

export interface AlgoGridRunnerConfig {
  cols?: number;
  rows?: number;
  start?: { x: number; y: number; dir?: AlgoDirection };
  target?: AlgoGridCell;
  walls?: AlgoGridCell[];
  maxCommands?: number;
  instruction?: string;
}

interface CommandMeta {
  id: AlgoCommandId;
  label: string;
  shortLabel: string;
}

const COMMAND_PALETTE: CommandMeta[] = [
  { id: 'forward', label: 'Вперед (1 крок)', shortLabel: '↑ Вперед' },
  { id: 'turn_left', label: 'Поворот ліворуч', shortLabel: '↺ Ліворуч' },
  { id: 'turn_right', label: 'Поворот праворуч', shortLabel: '↻ Праворуч' },
  { id: 'repeat2_forward', label: 'Цикл 2× [Вперед]', shortLabel: '🔁 2× Вперед' },
  { id: 'if_wall_turn_right', label: 'Якщо стіна → Праворуч', shortLabel: '🔀 Стіна→↻' },
];

const DEFAULT_WALLS: AlgoGridCell[] = [
  { x: 2, y: 0 },
  { x: 2, y: 1 },
  { x: 2, y: 2 },
  { x: 4, y: 2 },
  { x: 4, y: 3 },
];

function dirDelta(dir: AlgoDirection): { dx: number; dy: number } {
  if (dir === 0) return { dx: 1, dy: 0 };
  if (dir === 1) return { dx: 0, dy: 1 };
  if (dir === 2) return { dx: -1, dy: 0 };
  return { dx: 0, dy: -1 };
}

export interface AlgoSimulationOutcome {
  trace: Array<{ x: number; y: number; dir: AlgoDirection }>;
  hitWall: boolean;
  reachedTarget: boolean;
  finalPos: { x: number; y: number; dir: AlgoDirection };
}

export function simulateAlgoProgram(
  commands: AlgoCommandId[],
  cols: number,
  rows: number,
  start: { x: number; y: number; dir: AlgoDirection },
  target: AlgoGridCell,
  walls: AlgoGridCell[]
): AlgoSimulationOutcome {
  const wallSet = new Set(walls.map((w) => `${w.x},${w.y}`));
  let cur = { x: start.x, y: start.y, dir: start.dir };
  const trace = [{ ...cur }];

  const isBlocked = (nx: number, ny: number) =>
    nx < 0 || nx >= cols || ny < 0 || ny >= rows || wallSet.has(`${nx},${ny}`);

  const stepForward = (): boolean => {
    const { dx, dy } = dirDelta(cur.dir);
    const nx = cur.x + dx;
    const ny = cur.y + dy;
    if (isBlocked(nx, ny)) {
      return false;
    }
    cur = { ...cur, x: nx, y: ny };
    trace.push({ ...cur });
    return true;
  };

  for (const cmd of commands) {
    if (cmd === 'forward') {
      if (!stepForward()) {
        return { trace, hitWall: true, reachedTarget: false, finalPos: cur };
      }
    } else if (cmd === 'repeat2_forward') {
      for (let k = 0; k < 2; k++) {
        if (!stepForward()) {
          return { trace, hitWall: true, reachedTarget: false, finalPos: cur };
        }
      }
    } else if (cmd === 'turn_left') {
      cur = { ...cur, dir: (((cur.dir + 3) % 4) as AlgoDirection) };
      trace.push({ ...cur });
    } else if (cmd === 'turn_right') {
      cur = { ...cur, dir: (((cur.dir + 1) % 4) as AlgoDirection) };
      trace.push({ ...cur });
    } else if (cmd === 'if_wall_turn_right') {
      const { dx, dy } = dirDelta(cur.dir);
      if (isBlocked(cur.x + dx, cur.y + dy)) {
        cur = { ...cur, dir: (((cur.dir + 1) % 4) as AlgoDirection) };
        trace.push({ ...cur });
      }
    }
  }

  const reachedTarget = cur.x === target.x && cur.y === target.y;
  return { trace, hitWall: false, reachedTarget, finalPos: cur };
}

export const AlgoGridRunnerEngine: React.FC<EngineProps<AlgoGridRunnerConfig>> = ({
  config,
  topicPayload,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  onHintRequest,
  isReadOnly = false,
}) => {
  const configSignature = useMemo(
    () =>
      stableConfigSignature({
        cols: config.cols,
        rows: config.rows,
        start: config.start,
        target: config.target,
        walls: config.walls,
        maxCommands: config.maxCommands,
        instruction: config.instruction,
        chapterId: topicPayload?.chapterId,
      }),
    [
      config.cols,
      config.rows,
      config.start,
      config.target,
      config.walls,
      config.maxCommands,
      config.instruction,
      topicPayload?.chapterId,
    ]
  );

  const cols = Math.max(4, Math.min(8, config.cols ?? 6));
  const rows = Math.max(3, Math.min(6, config.rows ?? 5));
  const start = useMemo(
    () => ({ x: config.start?.x ?? 0, y: config.start?.y ?? 2, dir: (config.start?.dir ?? 0) as AlgoDirection }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configSignature]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const target = useMemo(() => config.target || { x: 4, y: 1 }, [configSignature]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const walls = useMemo(() => (Array.isArray(config.walls) ? config.walls : DEFAULT_WALLS), [configSignature]);
  const maxCommands = Math.max(4, Math.min(18, config.maxCommands ?? 12));

  const [program, setProgram] = useState<AlgoCommandId[]>([]);
  const [traceIdx, setTraceIdx] = useState<number>(0);
  const [activeTrace, setActiveTrace] = useState<Array<{ x: number; y: number; dir: AlgoDirection }>>([start]);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setProgram([]);
    setActiveTrace([start]);
    setTraceIdx(0);
    setIsRunning(false);
    setFeedback(null);
    setIsSuccess(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configSignature]);

  useEffect(() => {
    onStateChange?.({
      program,
      stepCount: program.length,
      currentBot: activeTrace[Math.min(traceIdx, activeTrace.length - 1)] || start,
    });
  }, [program, activeTrace, traceIdx, start, onStateChange]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const currentBot = activeTrace[Math.min(traceIdx, activeTrace.length - 1)] || start;

  const drawGrid = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, palette: LiveThemePalette) => {
      ctx.fillStyle = palette.surface;
      ctx.fillRect(0, 0, w, h);

      const pad = 16;
      const cellW = (w - pad * 2) / cols;
      const cellH = (h - pad * 2) / rows;
      const wallSet = new Set(walls.map((wl) => `${wl.x},${wl.y}`));

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = pad + c * cellW;
          const cy = pad + r * cellH;
          const isWall = wallSet.has(`${c},${r}`);
          const isTarget = c === target.x && r === target.y;
          const isStart = c === start.x && r === start.y;

          ctx.fillStyle = isWall
            ? palette.primaryDark
            : isTarget
            ? palette.okBg
            : isStart
            ? palette.hlBg
            : palette.surfaceAlt;
          ctx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
          ctx.strokeStyle = isTarget ? palette.okBorder : palette.border;
          ctx.lineWidth = isTarget ? 2 : 1;
          ctx.strokeRect(cx + 2, cy + 2, cellW - 4, cellH - 4);

          if (isWall) {
            ctx.fillStyle = palette.surface;
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('СТІНА', cx + cellW / 2, cy + cellH / 2 + 4);
          } else if (isTarget) {
            drawDualCodedMarker(ctx, 'target', cx + cellW / 2, cy + cellH / 2, 10, palette.okText, palette.surface, 2);
          }
        }
      }

      // Trace path dots
      if (traceIdx > 0) {
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        for (let i = 0; i <= traceIdx && i < activeTrace.length; i++) {
          const pt = activeTrace[i];
          const px = pad + pt.x * cellW + cellW / 2;
          const py = pad + pt.y * cellH + cellH / 2;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw Robot with directional arrow
      const bx = pad + currentBot.x * cellW + cellW / 2;
      const by = pad + currentBot.y * cellH + cellH / 2;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate((currentBot.dir * Math.PI) / 2);

      ctx.fillStyle = palette.accent;
      ctx.strokeStyle = palette.surface;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-11, -11);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-11, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
    [cols, rows, walls, target, start, traceIdx, activeTrace, currentBot]
  );

  const evaluateResult = (outcome: AlgoSimulationOutcome) => {
    if (outcome.hitWall) {
      setIsSuccess(false);
      const hint = 'Робот врізався у перешкоду або межу поля — додайте поворот ліворуч/праворуч або блок «Якщо стіна → Праворуч».';
      setFeedback(`🚧 Зіткнення зі стіною на клітинці (${outcome.finalPos.x}; ${outcome.finalPos.y})! ${hint}`);
      onWrongAttempt?.({
        signature: 'algo_wall_collision',
        expected: target,
        actual: outcome.finalPos,
        misconceptionHint: hint,
      });
      return;
    }

    if (outcome.reachedTarget) {
      setIsSuccess(true);
      setFeedback(`✅ Алгоритм безпомилково привів виконавця до цілі за ${program.length} блок(ів)!`);
      onSubmitAnswer?.({ program, steps: program.length, finalPos: outcome.finalPos });
    } else {
      setIsSuccess(false);
      const hint = `Робот зупинився на (${outcome.finalPos.x}; ${outcome.finalPos.y}), а ціль — у (${target.x}; ${target.y}).`;
      setFeedback(`🧭 Виконавець не дійшов до цілі. ${hint}`);
      onWrongAttempt?.({
        signature: 'algo_wrong_cell',
        expected: target,
        actual: outcome.finalPos,
        misconceptionHint: hint,
      });
    }
  };

  const handleRunOrVerify = (animate: boolean) => {
    if (program.length === 0) {
      setIsSuccess(false);
      setFeedback('🧩 Спочатку додайте хоча б одну команду в програму виконавця.');
      onWrongAttempt?.({
        signature: 'algo_empty_program',
        expected: 'non-empty program',
        actual: [],
        misconceptionHint: 'Зберіть послідовність кроків та поворотів з палітри команд нижче.',
      });
      return;
    }

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);

    const outcome = simulateAlgoProgram(program, cols, rows, start, target, walls);
    setActiveTrace(outcome.trace);

    if (!animate || typeof window === 'undefined') {
      setTraceIdx(outcome.trace.length - 1);
      setIsRunning(false);
      evaluateResult(outcome);
      return;
    }

    setIsRunning(true);
    setTraceIdx(0);
    setFeedback(null);

    const stepTick = (idx: number) => {
      setTraceIdx(idx);
      if (idx >= outcome.trace.length - 1) {
        setIsRunning(false);
        evaluateResult(outcome);
        return;
      }
      timerRef.current = window.setTimeout(() => stepTick(idx + 1), 210);
    };
    timerRef.current = window.setTimeout(() => stepTick(1), 180);
  };

  const handleReset = () => {
    if (isReadOnly) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setProgram([]);
    setActiveTrace([start]);
    setTraceIdx(0);
    setIsRunning(false);
    setFeedback(null);
    setIsSuccess(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        <span>
          {config.instruction ||
            `🤖 Складіть візуальний алгоритм із команд, циклів і умови, щоб провести робота до цілі (${target.x}; ${target.y}).`}
        </span>
        {onHintRequest && (
          <Button type="button" size="sm" variant="outline" onClick={onHintRequest}>
            💡 Підказка
          </Button>
        )}
      </div>

      <CanvasStageShell
        logicalWidth={540}
        logicalHeight={245}
        portraitLogicalHeight={320}
        onDraw={drawGrid}
        mobileHint={`Блоків: ${program.length}/${maxCommands}`}
        liveDescription={`Лабіринт ${cols} на ${rows}. Позиція виконавця: (${currentBot.x}, ${currentBot.y}).`}
        onReset={handleReset}
        onVerify={() => handleRunOrVerify(false)}
        verifyLabel="✓ Перевірити програму"
        isReadOnly={isReadOnly}
        footerLeft={
          <span>
            Старт ({start.x};{start.y}) → Ціль ({target.x};{target.y}) · Стрілка показує напрям руху
          </span>
        }
      />

      {!isReadOnly && (
        <div className="space-y-2.5 p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--primary-dark)]">Палітра команд ({program.length}/{maxCommands}):</span>
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={isRunning || program.length === 0}
              onClick={() => handleRunOrVerify(true)}
            >
              ▶ Запустити анімацію
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {COMMAND_PALETTE.map((cmd) => (
              <Button
                key={cmd.id}
                type="button"
                size="sm"
                variant="outline"
                disabled={isRunning || program.length >= maxCommands}
                onClick={() => {
                  setProgram((prev) => [...prev, cmd.id]);
                  setFeedback(null);
                  setIsSuccess(false);
                }}
              >
                + {cmd.label}
              </Button>
            ))}
          </div>

          <div className="min-h-[42px] p-2 rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap gap-1.5 items-center">
            {program.length === 0 ? (
              <span className="text-xs text-[var(--text-muted)]">Черга алгоритмів порожня — натисніть на блоки вище.</span>
            ) : (
              program.map((cmdId, idx) => {
                const meta = COMMAND_PALETTE.find((c) => c.id === cmdId);
                return (
                  <button
                    key={`${cmdId}-${idx}`}
                    type="button"
                    disabled={isRunning}
                    onClick={() => {
                      setProgram((prev) => prev.filter((_, i) => i !== idx));
                      setFeedback(null);
                    }}
                    className="px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--hl-bg)] text-[var(--primary-dark)] text-xs font-bold cursor-pointer hover:opacity-80"
                    title="Натисніть, щоб прибрати блок"
                  >
                    {idx + 1}. {meta?.shortLabel || cmdId} ✕
                  </button>
                );
              })
            )}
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
