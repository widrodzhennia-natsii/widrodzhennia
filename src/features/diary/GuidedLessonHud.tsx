import React, { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/ui/Button';
import { playGuidedAlert } from './guidedScheduleAudio';
import { GuidedSlotSnapshot, useGuidedScheduleStore } from './useGuidedScheduleStore';

export function formatClockMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Isolated 1-second clock readout: only this tiny text node re-renders on each tick.
 */
const GuidedLessonClock: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lessonElapsedSec, targetSec, isOver } = useGuidedScheduleStore(
    useShallow((s) => {
      const slot = s.slots[s.currentSlotIndex];
      const target = ((slot?.durationMin ?? 20) + s.lessonExtraMinutes) * 60;
      return {
        lessonElapsedSec: s.lessonElapsedSec,
        targetSec: target,
        isOver: s.lessonElapsedSec >= target,
      };
    })
  );

  return (
    <span
      className={`font-mono font-black tabular-nums ${
        isOver ? 'text-[var(--accent)]' : 'text-[var(--primary-dark)]'
      } ${compact ? 'text-xs' : 'text-sm'}`}
    >
      {formatClockMmSs(lessonElapsedSec)}
      {!compact && ` / ${formatClockMmSs(targetSec)}`}
    </span>
  );
};

interface GuidedLessonHudProps {
  activeSlot: GuidedSlotSnapshot;
  slotIndex: number;
  totalSlots: number;
}

export const GuidedLessonHud: React.FC<GuidedLessonHudProps> = ({
  activeSlot,
  slotIndex,
  totalSlots,
}) => {
  const {
    isPaused,
    options,
    isSoftTimeout,
    togglePause,
    completeCurrentLesson,
    extendSlotTime,
    dismissTimeoutBanner,
    stopGuidedDay,
    updateDefaultOptions,
  } = useGuidedScheduleStore(
    useShallow((s) => {
      const target = ((activeSlot?.durationMin ?? 20) + s.lessonExtraMinutes) * 60;
      return {
        isPaused: s.isPaused,
        options: s.options,
        isSoftTimeout:
          s.phase === 'lesson' && s.lessonElapsedSec >= target && !s.softTimeoutDismissed,
        togglePause: s.togglePause,
        completeCurrentLesson: s.completeCurrentLesson,
        extendSlotTime: s.extendSlotTime,
        dismissTimeoutBanner: s.dismissTimeoutBanner,
        stopGuidedDay: s.stopGuidedDay,
        updateDefaultOptions: s.updateDefaultOptions,
      };
    })
  );

  const alertedSlotKeyRef = useRef<string | null>(null);
  const slotAlertKey = `${activeSlot.blockId}_${slotIndex}`;

  useEffect(() => {
    if (!isSoftTimeout) {
      if (alertedSlotKeyRef.current === slotAlertKey) {
        alertedSlotKeyRef.current = null;
      }
      return;
    }
    if (alertedSlotKeyRef.current === slotAlertKey) return;
    alertedSlotKeyRef.current = slotAlertKey;
    void playGuidedAlert('lesson_end', {
      mode: options.soundMode || 'synth',
      volume: options.soundVolume ?? 0.7,
      breakEndPhrase: options.breakEndPhrase,
    });
  }, [isSoftTimeout, slotAlertKey, options.soundMode, options.soundVolume, options.breakEndPhrase]);

  const isCollapsed = Boolean(options.hudCollapsed);
  const isTop = options.hudPosition === 'top';
  const positionClass = isTop
    ? 'fixed top-3 right-3 z-40'
    : 'fixed bottom-3 right-3 z-40';

  if (isCollapsed) {
    return (
      <div
        className={`${positionClass} flex items-center gap-1.5 rounded-full border-2 ${
          isSoftTimeout ? 'border-[var(--hl-border)] bg-[var(--hl-bg)]' : 'border-[var(--accent)] bg-[var(--surface)]'
        } shadow-lg px-2.5 py-1.5 text-xs`}
        role="region"
        aria-label="Згорнутий таймер розкладу"
      >
        <span className="text-[11px] font-extrabold text-[var(--accent)]" aria-hidden="true">
          {isSoftTimeout ? '⏰' : '🧭'}
        </span>
        <GuidedLessonClock compact />
        <button
          type="button"
          onClick={togglePause}
          className="px-1.5 py-0.5 rounded-full hover:bg-[var(--surface-alt)] text-[var(--primary-dark)] font-bold cursor-pointer"
          title={isPaused ? 'Продовжити таймер' : 'Поставити на паузу'}
          aria-label={isPaused ? 'Продовжити таймер' : 'Поставити на паузу'}
        >
          {isPaused ? '▶' : '⏸'}
        </button>
        <button
          type="button"
          onClick={() => updateDefaultOptions({ hudCollapsed: false })}
          className="px-1.5 py-0.5 rounded-full hover:bg-[var(--surface-alt)] text-[var(--primary-dark)] font-extrabold cursor-pointer"
          title="Розгорнути панель розкладу"
          aria-label="Розгорнути панель розкладу"
        >
          ▢
        </button>
      </div>
    );
  }

  return (
    <div
      className={`${positionClass} left-3 sm:left-auto sm:w-[22rem] sm:max-w-[calc(100vw-1.5rem)] rounded-[var(--radius-md)] border-2 border-[var(--accent)] bg-[var(--surface)] shadow-lg p-3 space-y-2 text-xs`}
      role="region"
      aria-label="Провідник дня за розкладом"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-extrabold text-[var(--accent)] uppercase tracking-wide">
            ▶ Маршрут · Слот {slotIndex + 1}/{totalSlots}
          </div>
          <div className="font-extrabold text-[var(--primary-dark)] break-words leading-snug">
            {activeSlot.subjectTitle}
            {activeSlot.lessonTitle ? ` — ${activeSlot.lessonTitle}` : ''}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => updateDefaultOptions({ hudPosition: isTop ? 'bottom' : 'top' })}
            className="w-6 h-6 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] hover:border-[var(--accent)] text-[var(--text-muted)] text-[11px] font-bold cursor-pointer"
            title={isTop ? 'Перенести вниз' : 'Перенести вгору'}
            aria-label={isTop ? 'Перенести таймер вниз' : 'Перенести таймер вгору'}
          >
            {isTop ? '↓' : '↑'}
          </button>
          <button
            type="button"
            onClick={() => updateDefaultOptions({ hudCollapsed: true })}
            className="w-6 h-6 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] hover:border-[var(--accent)] text-[var(--text-muted)] text-[11px] font-extrabold cursor-pointer"
            title="Згорнути в компактний чип"
            aria-label="Згорнути панель розкладу"
          >
            −
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <GuidedLessonClock />
        {isPaused && (
          <span className="text-[11px] font-bold text-[var(--text-muted)]">На паузі</span>
        )}
      </div>

      {activeSlot.blockKind === 'fsrs_review' && (
        <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[11px] text-[var(--text)]">
          🧠 Слот повторення FSRS. Перегляньте картки у Глосарії або завершіть слот, коли будете готові.
        </div>
      )}

      {isSoftTimeout && (
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] space-y-2">
          <div className="font-extrabold leading-snug">
            ⏰ Час уроку вийшов — перепочити й порухатись чи допрацювати крок?
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={() => extendSlotTime(5)}>
              +5 хв
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={dismissTimeoutBanner}>
              Ще мить
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => completeCurrentLesson(true)}
            >
              🧘 На перерву
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={togglePause}>
            {isPaused ? '▶ Далі' : '⏸ Пауза'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => completeCurrentLesson(true)}
          >
            ⏭ Завершити
          </Button>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={stopGuidedDay}>
          ✕ Стоп
        </Button>
      </div>
    </div>
  );
};
