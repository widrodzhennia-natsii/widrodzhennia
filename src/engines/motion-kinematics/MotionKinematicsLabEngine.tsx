import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { CanvasStageShell } from '../../components/canvas/CanvasStageShell';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { drawDualCodedMarker, LiveThemePalette } from '../../utils/themeColors';

export type KinematicsMode = 'meeting' | 'opposite' | 'catch_up';

export interface MotionKinematicsConfig {
  mode?: KinematicsMode | 'all';
  initialV1?: number;
  initialV2?: number;
  initialDistanceKm?: number;
  initialTimeH?: number;
  maxTimeH?: number;
  targetDistanceKm?: number;
  targetGapKm?: number;
  targetTimeH?: number;
  toleranceKm?: number;
  toleranceTimeH?: number;
  instruction?: string;
}

export const MotionKinematicsLabEngine: React.FC<EngineProps<MotionKinematicsConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<KinematicsMode>(lockedMode || 'meeting');

  const [v1, setV1] = useState<number>(config.initialV1 ?? 60);
  const [v2, setV2] = useState<number>(config.initialV2 ?? 40);
  const [s0, setS0] = useState<number>(config.initialDistanceKm ?? (lockedMode === 'opposite' ? 0 : 200));
  const maxTimeH = Math.max(2, Math.min(10, config.maxTimeH ?? 5));
  const [timeH, setTimeH] = useState<number>(config.initialTimeH ?? 1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const isVisibleRef = useRef<boolean>(true);
  const rafRef = useRef<number | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setV1(config.initialV1 ?? 60);
    setV2(config.initialV2 ?? 40);
    setS0(config.initialDistanceKm ?? (nextLocked === 'opposite' ? 0 : 200));
    setTimeH(config.initialTimeH ?? 1);
    setIsPlaying(false);
    setFeedback(null);
    setIsSuccess(false);
  }, [config]);

  const metrics = useMemo(() => {
    if (activeMode === 'meeting') {
      const closingSpeed = v1 + v2;
      const traveledSum = closingSpeed * timeH;
      const gap = Math.max(0, s0 - traveledSum);
      const meetTime = closingSpeed > 0 ? Number((s0 / closingSpeed).toFixed(2)) : 0;
      return {
        relSpeed: closingSpeed,
        relLabel: `v_збл = ${v1} + ${v2} = ${closingSpeed} км/год`,
        traveledA: v1 * timeH,
        traveledB: v2 * timeH,
        gap,
        meetTime,
      };
    }
    if (activeMode === 'opposite') {
      const divSpeed = v1 + v2;
      const gap = s0 + divSpeed * timeH;
      return {
        relSpeed: divSpeed,
        relLabel: `v_відд = ${v1} + ${v2} = ${divSpeed} км/год`,
        traveledA: v1 * timeH,
        traveledB: v2 * timeH,
        gap,
        meetTime: null as number | null,
      };
    }
    // catch_up: A starts at 0 with v1, B starts at s0 with v2
    const catchSpeed = v1 - v2;
    const rawGap = s0 - catchSpeed * timeH;
    const gap = Math.max(0, rawGap);
    const meetTime = catchSpeed > 0 ? Number((s0 / catchSpeed).toFixed(2)) : null;
    return {
      relSpeed: Math.abs(catchSpeed),
      relLabel:
        v1 > v2
          ? `v_збл = ${v1} − ${v2} = ${catchSpeed} км/год`
          : `v₁ ≤ v₂ (${v1} ≤ ${v2}): перше тіло не наздожене друге`,
      traveledA: v1 * timeH,
      traveledB: v2 * timeH,
      gap,
      meetTime,
    };
  }, [activeMode, v1, v2, s0, timeH]);

  useEffect(() => {
    onStateChange?.({
      mode: activeMode,
      v1,
      v2,
      s0,
      timeH,
      gapKm: Number(metrics.gap.toFixed(1)),
      relSpeed: metrics.relSpeed,
    });
  }, [activeMode, v1, v2, s0, timeH, metrics.gap, metrics.relSpeed, onStateChange]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    let lastTs = performance.now();
    const tick = (now: number) => {
      if (!isVisibleRef.current) {
        setIsPlaying(false);
        return;
      }
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      setTimeH((prev) => {
        const next = Number((prev + dt * 0.85).toFixed(2));
        if (next >= maxTimeH) {
          setIsPlaying(false);
          return maxTimeH;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, maxTimeH]);

  const drawTrack = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, palette: LiveThemePalette) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = palette.surface;
      ctx.fillRect(0, 0, w, h);

      const padX = 36;
      const trackY = Math.round(h * 0.56);
      const trackW = w - padX * 2;
      const maxKm = Math.max(250, s0 + 80, (v1 + v2) * maxTimeH);
      const toX = (km: number) => padX + Math.max(0, Math.min(1, km / maxKm)) * trackW;

      // Road bed
      ctx.fillStyle = palette.surfaceAlt;
      ctx.fillRect(padX, trackY - 12, trackW, 24);
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(padX, trackY - 12, trackW, 24);

      // Center dashed line + km ticks
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = palette.borderHover;
      ctx.beginPath();
      ctx.moveTo(padX, trackY);
      ctx.lineTo(padX + trackW, trackY);
      ctx.stroke();
      ctx.setLineDash([]);

      const tickStep = maxKm > 400 ? 100 : 50;
      ctx.fillStyle = palette.textMuted;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      for (let km = 0; km <= maxKm; km += tickStep) {
        const tx = toX(km);
        ctx.beginPath();
        ctx.moveTo(tx, trackY + 12);
        ctx.lineTo(tx, trackY + 18);
        ctx.strokeStyle = palette.textMuted;
        ctx.stroke();
        ctx.fillText(`${km}`, tx, trackY + 30);
      }

      // Compute A and B km coordinates on road
      let posAKm = 0;
      let posBKm = s0;
      if (activeMode === 'meeting') {
        posAKm = Math.min(s0, v1 * timeH);
        posBKm = Math.max(0, s0 - v2 * timeH);
        if (v1 * timeH + v2 * timeH >= s0 && metrics.meetTime !== null) {
          posAKm = v1 * metrics.meetTime;
          posBKm = posAKm;
        }
      } else if (activeMode === 'opposite') {
        const centerKm = maxKm * 0.5;
        posAKm = centerKm - s0 * 0.5 - v1 * timeH;
        posBKm = centerKm + s0 * 0.5 + v2 * timeH;
      } else {
        // catch_up
        posAKm = v1 * timeH;
        posBKm = s0 + v2 * timeH;
      }

      const xA = toX(posAKm);
      const xB = toX(posBKm);

      // Distance bracket between A and B above road
      const bracketY = trackY - 46;
      ctx.strokeStyle = palette.primaryDark;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(xA, trackY - 18);
      ctx.lineTo(xA, bracketY);
      ctx.lineTo(xB, bracketY);
      ctx.lineTo(xB, trackY - 18);
      ctx.stroke();

      ctx.fillStyle = palette.primaryDark;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Відстань S(${timeH.toFixed(1)} год) = ${Math.round(metrics.gap)} км`,
        (xA + xB) / 2,
        bracketY - 8
      );

      // Body A marker + velocity arrow
      drawDualCodedMarker(ctx, 'circle', xA, trackY, 10, palette.accent, palette.surface, 2);
      ctx.fillStyle = palette.accentText;
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('A', xA, trackY + 3.5);

      // Body B marker
      drawDualCodedMarker(ctx, 'diamond', xB, trackY, 10, palette.okBorder, palette.surface, 2);
      ctx.fillStyle = palette.surface;
      ctx.fillText('B', xB, trackY + 3.5);

      // Direction labels
      ctx.fillStyle = palette.text;
      ctx.font = 'bold 11px sans-serif';
      const dirA = activeMode === 'opposite' ? `← v₁=${v1}` : `v₁=${v1} →`;
      const dirB = activeMode === 'meeting' ? `← v₂=${v2}` : `v₂=${v2} →`;
      ctx.fillText(dirA, xA, trackY - 22);
      ctx.fillText(dirB, xB, trackY - 22);

      // Formula banner at bottom
      ctx.fillStyle = palette.textMuted;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(metrics.relLabel, w / 2, h - 14);
    },
    [activeMode, v1, v2, s0, maxTimeH, timeH, metrics]
  );

  const handleReset = () => {
    setIsPlaying(false);
    setTimeH(config.initialTimeH ?? 0);
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleVerify = () => {
    const tolKm = config.toleranceKm ?? 5;
    const tolT = config.toleranceTimeH ?? 0.25;

    let ok = true;
    let hint = '';

    if (config.targetTimeH !== undefined) {
      ok = Math.abs(timeH - config.targetTimeH) <= tolT;
      if (!ok) {
        hint = `Зараз час t = ${timeH.toFixed(1)} год, а за умовою потрібно знайти стан у момент ${config.targetTimeH} год.`;
      }
    }
    if (ok && config.targetGapKm !== undefined) {
      ok = Math.abs(metrics.gap - config.targetGapKm) <= tolKm;
      if (!ok) {
        hint = `Поточна відстань між тілами ${Math.round(metrics.gap)} км (потрібно ${config.targetGapKm} км). Перевірте швидкість зближення або час.`;
      }
    }
    if (ok && config.targetDistanceKm !== undefined) {
      const totalDist = metrics.traveledA + metrics.traveledB;
      const compareVal = activeMode === 'opposite' ? metrics.gap : totalDist;
      ok = Math.abs(compareVal - config.targetDistanceKm) <= tolKm;
      if (!ok) {
        hint = `Зараз пройдено ${Math.round(compareVal)} км, очікується ${config.targetDistanceKm} км. Скористайтеся формулою S = v · t.`;
      }
    }
    if (
      config.targetTimeH === undefined &&
      config.targetGapKm === undefined &&
      config.targetDistanceKm === undefined
    ) {
      ok = activeMode === 'opposite' ? metrics.gap > 0 : metrics.gap <= tolKm;
      if (!ok) {
        hint =
          activeMode === 'catch_up' && v1 <= v2
            ? 'Щоб тіло A наздогнало тіло B, його швидкість v₁ має бути більшою за v₂.'
            : `Тіла ще не зустрілися (залишилось ${Math.round(metrics.gap)} км). Збільште час або швидкість.`;
      }
    }

    if (ok) {
      setIsSuccess(true);
      setFeedback(
        `✅ Точно! S = ${Math.round(metrics.gap)} км при t = ${timeH.toFixed(1)} год (${metrics.relLabel}).`
      );
      onSubmitAnswer?.({ mode: activeMode, v1, v2, s0, timeH, gapKm: Math.round(metrics.gap) });
    } else {
      setIsSuccess(false);
      setFeedback(`⚠️ ${hint}`);
      onWrongAttempt?.({
        signature: `kinematics_${activeMode}_t${timeH.toFixed(1)}_g${Math.round(metrics.gap)}`,
        expected: {
          targetTimeH: config.targetTimeH,
          targetGapKm: config.targetGapKm,
          targetDistanceKm: config.targetDistanceKm,
        },
        actual: { timeH, gapKm: Math.round(metrics.gap) },
        misconceptionHint: hint,
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          '🚆 Дослідіть рух двох тіл: назустріч, у протилежні боки або навздогін за формулою S = v · t.'}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          {(
            [
              { id: 'meeting', label: '→ ← Назустріч' },
              { id: 'opposite', label: '← → У різні боки' },
              { id: 'catch_up', label: '→ → Навздогін' },
            ] as Array<{ id: KinematicsMode; label: string }>
          ).map((m) => (
            <Button
              key={m.id}
              type="button"
              size="sm"
              variant={activeMode === m.id ? 'accent' : 'outline'}
              disabled={isReadOnly}
              onClick={() => {
                setActiveMode(m.id);
                setFeedback(null);
                setIsSuccess(false);
              }}
            >
              {m.label}
            </Button>
          ))}
        </div>
      )}

      <CanvasStageShell
        logicalWidth={560}
        logicalHeight={210}
        portraitLogicalHeight={270}
        onDraw={drawTrack}
        isIdleSleeping={!isPlaying}
        onVisibilityChange={(vis) => {
          isVisibleRef.current = vis;
          if (!vis) setIsPlaying(false);
        }}
        mobileHint={`t = ${timeH.toFixed(1)} год · Відстань ${Math.round(metrics.gap)} км`}
        liveDescription={`Рух (${activeMode}): v1=${v1} км/год, v2=${v2} км/год, час ${timeH.toFixed(
          1
        )} год, поточна відстань між об’єктами ${Math.round(metrics.gap)} км.`}
        mobileFullHelp="Змінюйте швидкості v₁, v₂ та перемотуйте час t, щоб побачити, коли тіла зустрінуться або на яку відстань розійдуться."
        footerLeft={
          <span>
            {metrics.meetTime !== null
              ? `Час зустрічі: ${metrics.meetTime} год`
              : `Пройдено разом: ${Math.round(metrics.traveledA + metrics.traveledB)} км`}
          </span>
        }
        onReset={handleReset}
        onVerify={handleVerify}
        verifyLabel="✓ Перевірити рух"
        isReadOnly={isReadOnly}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <PrecisionRangeControl
          label="Швидкість v₁ (A)"
          value={v1}
          min={5}
          max={120}
          step={5}
          fineStep={1}
          unit="км/год"
          disabled={isReadOnly}
          onChange={(v) => {
            setV1(v);
            setFeedback(null);
          }}
          compact
        />
        <PrecisionRangeControl
          label="Швидкість v₂ (B)"
          value={v2}
          min={5}
          max={120}
          step={5}
          fineStep={1}
          unit="км/год"
          disabled={isReadOnly}
          onChange={(v) => {
            setV2(v);
            setFeedback(null);
          }}
          compact
        />
        <PrecisionRangeControl
          label="Час руху t"
          value={timeH}
          min={0}
          max={maxTimeH}
          step={0.5}
          fineStep={0.1}
          allowDecimals
          unit="год"
          disabled={isReadOnly}
          onChange={(v) => {
            setTimeH(v);
            setFeedback(null);
          }}
          compact
        />
      </div>

      {!isReadOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={isPlaying ? 'outline' : 'primary'}
            onClick={() => {
              if (timeH >= maxTimeH) setTimeH(0);
              setIsPlaying((p) => !p);
            }}
          >
            {isPlaying ? '⏸ Пауза' : '▶ Запустити рух'}
          </Button>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            Початкова відстань S₀ = {s0} км
          </span>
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
