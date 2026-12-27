import { useShallow } from 'zustand/react/shallow';
import type { BruteForceReason } from '../../hooks/useAttemptTracker';
import { useCareRhythmStore } from '../../core/state/useCareRhythmStore';
import { extractGradeNumber } from '../../services/content/contentPathRouter';
import { useGuidedScheduleStore } from '../diary/useGuidedScheduleStore';
import { resolveNextCareExercise } from './careQueueResolver';
import { CARE_SLOT_META } from './careRhythm.types';

export function getStepTitle(step: unknown): string | undefined {
  const raw = step as { title?: string; headline?: string } | undefined;
  const t = raw?.title || raw?.headline;
  return typeof t === 'string' && t.trim() ? t.trim() : undefined;
}

export function triggerCareBoundaryIfIdle(
  currentGrade?: unknown,
  context?: { fromTitle?: string; toTitle?: string }
): void {
  if (useGuidedScheduleStore.getState().phase !== 'idle') return;
  const gNum = extractGradeNumber(String(currentGrade || 'grade_5'));
  useCareRhythmStore.getState().triggerDueBreakIfReady({
    gradeNum: gNum,
    source: 'timer_step_boundary',
    fromTitle: context?.fromTitle,
    toTitle: context?.toTitle,
  });
}

export function triggerMistakeCareBridge(
  currentGrade: unknown,
  bruteForceReason: BruteForceReason,
  consecutiveErrors: number
): void {
  const gNum = extractGradeNumber(String(currentGrade || 'grade_5'));
  useCareRhythmStore.getState().openMistakeResetBridge({
    gradeNum: gNum,
    bruteForceReason,
    consecutiveErrors,
    isGuidedBreakActive: useGuidedScheduleStore.getState().phase === 'break',
  });
}

export function resolveHintCareMeta(currentGrade: unknown) {
  const gNum = extractGradeNumber(String(currentGrade || 'grade_5'));
  const care = useCareRhythmStore.getState();
  const nextCare = care.peekNextCareExercise(gNum);
  return {
    careExerciseTitle: nextCare.scenario.title,
    careExerciseDurationSec: nextCare.scenario.durationSec ?? 20,
    resolveScenario: () =>
      resolveNextCareExercise({
        queueIndex: useCareRhythmStore.getState().queueIndex,
        enabledSlots: useCareRhythmStore.getState().enabledSlots,
        gradeNum: gNum,
        lastSlotKind: useCareRhythmStore.getState().lastSlotKind,
      }).scenario,
  };
}

export function useQuestCareBarOffer(gradeNum: number) {
  const {
    careMode,
    careIsDue,
    queueIndex,
    enabledSlots,
    lastSlotKind,
    openCareExerciseNow,
  } = useCareRhythmStore(
    useShallow((s) => ({
      careMode: s.mode,
      careIsDue: s.isDue,
      queueIndex: s.queueIndex,
      enabledSlots: s.enabledSlots,
      lastSlotKind: s.lastSlotKind,
      openCareExerciseNow: s.openCareExerciseNow,
    }))
  );

  const nextCare = resolveNextCareExercise({
    queueIndex,
    enabledSlots,
    gradeNum,
    lastSlotKind,
  });
  const slotMeta = CARE_SLOT_META[nextCare.slotKind];

  return {
    careMode,
    careIsDue,
    carePromptText: careIsDue
      ? `🌿 Час для розвантаження: ${slotMeta.icon} ${nextCare.scenario.title}`
      : `🌿 Наступне розвантаження: ${slotMeta.icon} ${nextCare.scenario.title}`,
    careActionLabel: `🌿 Пауза (${nextCare.scenario.durationSec ?? 25} с)`,
    openCareNow: () => openCareExerciseNow({ gradeNum, source: 'manual_banner' }),
  };
}
