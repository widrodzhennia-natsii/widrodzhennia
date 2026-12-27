import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useCareRhythmStore } from '../../core/state/useCareRhythmStore';
import { resolveNextCareExercise } from './careQueueResolver';
import { CARE_SLOT_META } from './careRhythm.types';

interface CareRhythmToolbarPillProps {
  gradeNum: number;
}

export const CareRhythmToolbarPill: React.FC<CareRhythmToolbarPillProps> = ({ gradeNum }) => {
  const {
    mode,
    isDue,
    activeFocusSeconds,
    intervalMinutes,
    queueIndex,
    enabledSlots,
    lastSlotKind,
    openCareExerciseNow,
  } = useCareRhythmStore(
    useShallow((s) => ({
      mode: s.mode,
      isDue: s.isDue,
      activeFocusSeconds: s.activeFocusSeconds,
      intervalMinutes: s.intervalMinutes,
      queueIndex: s.queueIndex,
      enabledSlots: s.enabledSlots,
      lastSlotKind: s.lastSlotKind,
      openCareExerciseNow: s.openCareExerciseNow,
    }))
  );

  if (mode === 'off') return null;

  const nextCare = resolveNextCareExercise({
    queueIndex,
    enabledSlots,
    gradeNum,
    lastSlotKind,
  });
  const slotMeta = CARE_SLOT_META[nextCare.slotKind];

  return (
    <button
      type="button"
      onClick={() => openCareExerciseNow({ gradeNum, source: 'manual_banner' })}
      className={`density-seg-btn tabular-nums ${isDue ? 'density-seg-btn--active' : ''}`}
      title={`Наступне розвантаження: ${slotMeta.label} — «${nextCare.scenario.title}». Натисніть для запуску.`}
    >
      {isDue
        ? `${slotMeta.icon} Час паузи`
        : `${slotMeta.icon} ${Math.floor(activeFocusSeconds / 60)}/${intervalMinutes} хв`}
    </button>
  );
};
