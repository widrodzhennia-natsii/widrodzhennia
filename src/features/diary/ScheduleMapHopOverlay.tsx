import React, { useEffect, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { GuidedSlotSnapshot } from './useGuidedScheduleStore';

interface ScheduleMapHopOverlayProps {
  isOpen: boolean;
  slots: GuidedSlotSnapshot[];
  completedIndex: number;
  nextIndex: number;
  autoAdvanceSec?: number;
  onProceedNow: () => void;
  onStopRoute: () => void;
}

export const ScheduleMapHopCard: React.FC<Omit<ScheduleMapHopOverlayProps, 'isOpen'> & {
  paused: boolean;
  progress: number;
  onTogglePause: () => void;
}> = ({
  slots,
  completedIndex,
  nextIndex,
  autoAdvanceSec = 3,
  paused,
  progress,
  onTogglePause,
  onProceedNow,
  onStopRoute,
}) => {
  const prevSlot = slots[completedIndex];
  const nextSlot = slots[nextIndex] || prevSlot;

  const nodeCount = Math.max(2, slots.length);
  const viewW = 480;
  const viewH = 140;
  const padX = 48;
  const spanX = viewW - padX * 2;
  const stepX = nodeCount > 1 ? spanX / (nodeCount - 1) : 0;

  const nodeCoords = slots.map((_, i) => ({
    x: padX + i * stepX,
    y: i % 2 === 0 ? 52 : 92,
  }));

  const fromPt = nodeCoords[completedIndex] || { x: padX, y: 70 };
  const toPt = nodeCoords[nextIndex] || fromPt;
  const travelerX = fromPt.x + (toPt.x - fromPt.x) * progress;
  const travelerY =
    fromPt.y + (toPt.y - fromPt.y) * progress - Math.sin(progress * Math.PI) * 18;

  const secondsLeft = Math.max(1, Math.ceil((1 - progress) * autoAdvanceSec));

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[var(--ok-text)]">
            ✓ Завершено: {prevSlot?.subjectTitle || 'Слот'}
          </span>
          <span className="font-mono font-bold text-[var(--text-muted)] tabular-nums">
            {paused ? 'На паузі' : `Перехід через ${secondsLeft} с`}
          </span>
        </div>
        <div className="text-sm font-extrabold text-[var(--primary-dark)]">
          ★ Наступна точка: {nextSlot?.subjectTitle}
          {nextSlot?.lessonTitle ? ` — ${nextSlot.lessonTitle}` : ''}
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">
          Орієнтовний час слота: {nextSlot?.durationMin ?? 20} хв
        </div>
      </div>

      <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-3">
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          className="w-full h-auto block"
          role="img"
          aria-label={`Маршрут дня: перехід до ${nextSlot?.subjectTitle || 'наступного уроку'}`}
        >
          {nodeCoords.map((pt, i) => {
            if (i === 0) return null;
            const prev = nodeCoords[i - 1];
            const isPastEdge = i <= nextIndex;
            return (
              <path
                key={`edge_${i}`}
                d={`M ${prev.x} ${prev.y} Q ${(prev.x + pt.x) / 2} ${
                  Math.min(prev.y, pt.y) - 18
                } ${pt.x} ${pt.y}`}
                fill="none"
                stroke={isPastEdge ? 'var(--accent)' : 'var(--border)'}
                strokeWidth={isPastEdge ? 3.5 : 2.5}
                strokeDasharray={isPastEdge ? undefined : '5 5'}
                strokeLinecap="round"
              />
            );
          })}

          {nodeCoords.map((pt, i) => {
            const slot = slots[i];
            const isDone = i <= completedIndex || Boolean(slot?.completed);
            const isTarget = i === nextIndex;
            return (
              <g key={slot?.blockId || i}>
                {isTarget && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={20}
                    fill="var(--hl-bg)"
                    stroke="var(--accent)"
                    strokeWidth={2}
                    opacity={0.7}
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={14}
                  fill={
                    isTarget
                      ? 'var(--accent)'
                      : isDone
                      ? 'var(--ok-bg)'
                      : 'var(--surface-alt)'
                  }
                  stroke={
                    isTarget
                      ? 'var(--primary-dark)'
                      : isDone
                      ? 'var(--ok-border)'
                      : 'var(--border)'
                  }
                  strokeWidth={2.5}
                />
                <text
                  x={pt.x}
                  y={pt.y + 4}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={800}
                  fill={
                    isTarget
                      ? 'var(--accent-text)'
                      : isDone
                      ? 'var(--ok-text)'
                      : 'var(--text)'
                  }
                >
                  {isTarget ? '★' : isDone ? '✓' : String(i + 1)}
                </text>
                <text
                  x={pt.x}
                  y={pt.y + 28}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  fill="var(--text-muted)"
                >
                  {(slot?.subjectTitle || '').slice(0, 14)}
                </text>
              </g>
            );
          })}

          <circle
            cx={travelerX}
            cy={travelerY}
            r={7}
            fill="var(--primary-dark)"
            stroke="var(--surface)"
            strokeWidth={2}
          />
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onStopRoute}>
          ✕ Зупинити маршрут
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onTogglePause}>
            {paused ? '▶ Продовжити відлік' : '⏸ Пауза переходу'}
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={onProceedNow}>
            ▶ Перейти одразу
          </Button>
        </div>
      </div>
    </div>
  );
};

export const ScheduleMapHopOverlay: React.FC<ScheduleMapHopOverlayProps> = ({
  isOpen,
  slots,
  completedIndex,
  nextIndex,
  autoAdvanceSec = 3,
  onProceedNow,
  onStopRoute,
}) => {
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setPaused(false);
    setProgress(0);
  }, [isOpen, completedIndex, nextIndex]);

  useEffect(() => {
    if (!isOpen || paused) return;
    const durationMs = Math.max(1200, autoAdvanceSec * 1000);
    const start = performance.now() - progress * durationMs;
    let rafId = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      setProgress(p);
      if (p >= 1) {
        onProceedNow();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, paused, autoAdvanceSec, onProceedNow]);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => setPaused(true)}
      title="🗺️ Перехід маршрутом дня"
      maxWidthClass="max-w-xl"
    >
      <ScheduleMapHopCard
        slots={slots}
        completedIndex={completedIndex}
        nextIndex={nextIndex}
        autoAdvanceSec={autoAdvanceSec}
        paused={paused}
        progress={progress}
        onTogglePause={() => setPaused((p) => !p)}
        onProceedNow={onProceedNow}
        onStopRoute={onStopRoute}
      />
    </Modal>
  );
};
