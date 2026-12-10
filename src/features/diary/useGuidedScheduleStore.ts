import { create } from 'zustand';
import { StoredStudyScheduleBlock } from '../../core/storage/db';
import { useDiaryStore } from './useDiaryStore';

export type GuidedPhase = 'idle' | 'warmup' | 'lesson' | 'break' | 'map_hop' | 'day_summary';
export type GuidedBreakMode = 'auto' | 'somatic' | 'minigame' | 'none';

export interface GuidedSessionOptions {
  enableWarmup: boolean;
  breakMode: GuidedBreakMode;
  enableMapHop: boolean;
}

export interface GuidedSlotSnapshot {
  blockId: string;
  dayOfWeek: number;
  gradeId: string;
  subjectId: string;
  subjectTitle: string;
  lessonId?: string;
  lessonTitle?: string;
  chapterIndex?: number;
  durationMin: number;
  breakAfterMin: number;
  blockKind: 'lesson' | 'fsrs_review';
  somaticActivity?: StoredStudyScheduleBlock['somaticActivity'];
  somaticScenarioId?: string;
  somaticLabel?: string;
  completed?: boolean;
}

export interface GuidedScheduleSessionState {
  phase: GuidedPhase;
  dayOfWeek: number;
  slots: GuidedSlotSnapshot[];
  currentSlotIndex: number;
  options: GuidedSessionOptions;
  isPaused: boolean;
  lessonElapsedSec: number;
  lessonExtraMinutes: number;
  softTimeoutDismissed: boolean;
  totalStudySeconds: number;
  totalBreaksTaken: number;
  completedSlotsCount: number;
  startedAtMs: number;
}

export const GUIDED_SESSION_STORAGE_KEY = 'nush_guided_schedule_session_v1';

export const DEFAULT_GUIDED_OPTIONS: GuidedSessionOptions = {
  enableWarmup: true,
  breakMode: 'auto',
  enableMapHop: true,
};

export function createGuidedQueue(blocks: StoredStudyScheduleBlock[]): GuidedSlotSnapshot[] {
  const ordered = [...blocks].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const pending = ordered.filter((b) => b.status !== 'completed');
  const source = pending.length > 0 ? pending : ordered;
  return source.map((b) => ({
    blockId: b.id,
    dayOfWeek: b.dayOfWeek,
    gradeId: b.gradeId,
    subjectId: b.subjectId,
    subjectTitle: b.subjectTitle,
    lessonId: b.lessonId,
    lessonTitle: b.lessonTitle,
    chapterIndex: b.chapterIndex,
    durationMin: Math.max(5, b.durationMin || 20),
    breakAfterMin: Math.max(1, b.breakAfterMin || 5),
    blockKind: b.blockKind || 'lesson',
    somaticActivity: b.somaticActivity,
    somaticScenarioId: b.somaticScenarioId,
    somaticLabel: b.somaticLabel,
    completed: b.status === 'completed',
  }));
}

export function resolveInitialPhase(options: GuidedSessionOptions): GuidedPhase {
  return options.enableWarmup ? 'warmup' : 'lesson';
}

export function resolveBreakKindForSlot(
  breakMode: GuidedBreakMode,
  slotIndex: number
): 'somatic' | 'minigame' | 'none' {
  if (breakMode === 'none') return 'none';
  if (breakMode === 'somatic') return 'somatic';
  if (breakMode === 'minigame') return 'minigame';
  return slotIndex % 2 === 0 ? 'somatic' : 'minigame';
}

export function computeNextPhaseAfterLesson(state: Pick<GuidedScheduleSessionState, 'slots' | 'currentSlotIndex' | 'options'>): {
  phase: GuidedPhase;
  nextSlotIndex: number;
} {
  const hasMoreSlots = state.currentSlotIndex + 1 < state.slots.length;
  const breakKind = resolveBreakKindForSlot(state.options.breakMode, state.currentSlotIndex);
  if (breakKind !== 'none' && (hasMoreSlots || state.slots[state.currentSlotIndex]?.breakAfterMin > 0)) {
    return { phase: 'break', nextSlotIndex: state.currentSlotIndex };
  }
  if (hasMoreSlots) {
    return state.options.enableMapHop
      ? { phase: 'map_hop', nextSlotIndex: state.currentSlotIndex }
      : { phase: resolveInitialPhase(state.options), nextSlotIndex: state.currentSlotIndex + 1 };
  }
  return { phase: 'day_summary', nextSlotIndex: state.currentSlotIndex };
}

export function computeNextPhaseAfterBreak(state: Pick<GuidedScheduleSessionState, 'slots' | 'currentSlotIndex' | 'options'>): {
  phase: GuidedPhase;
  nextSlotIndex: number;
} {
  const hasMoreSlots = state.currentSlotIndex + 1 < state.slots.length;
  if (!hasMoreSlots) {
    return { phase: 'day_summary', nextSlotIndex: state.currentSlotIndex };
  }
  if (state.options.enableMapHop) {
    return { phase: 'map_hop', nextSlotIndex: state.currentSlotIndex };
  }
  return {
    phase: resolveInitialPhase(state.options),
    nextSlotIndex: state.currentSlotIndex + 1,
  };
}

export function computeNextPhaseAfterMapHop(state: Pick<GuidedScheduleSessionState, 'slots' | 'currentSlotIndex' | 'options'>): {
  phase: GuidedPhase;
  nextSlotIndex: number;
} {
  const nextIdx = state.currentSlotIndex + 1;
  if (nextIdx >= state.slots.length) {
    return { phase: 'day_summary', nextSlotIndex: state.currentSlotIndex };
  }
  return {
    phase: resolveInitialPhase(state.options),
    nextSlotIndex: nextIdx,
  };
}

const INITIAL_SESSION_STATE: GuidedScheduleSessionState = {
  phase: 'idle',
  dayOfWeek: 1,
  slots: [],
  currentSlotIndex: 0,
  options: DEFAULT_GUIDED_OPTIONS,
  isPaused: false,
  lessonElapsedSec: 0,
  lessonExtraMinutes: 0,
  softTimeoutDismissed: false,
  totalStudySeconds: 0,
  totalBreaksTaken: 0,
  completedSlotsCount: 0,
  startedAtMs: 0,
};

function loadPersistedGuidedSession(): GuidedScheduleSessionState {
  if (typeof localStorage === 'undefined') return INITIAL_SESSION_STATE;
  try {
    const raw = localStorage.getItem(GUIDED_SESSION_STORAGE_KEY);
    if (!raw) return INITIAL_SESSION_STATE;
    const parsed = JSON.parse(raw) as Partial<GuidedScheduleSessionState>;
    if (!parsed || parsed.phase === 'idle' || !Array.isArray(parsed.slots) || parsed.slots.length === 0) {
      return INITIAL_SESSION_STATE;
    }
    return {
      ...INITIAL_SESSION_STATE,
      ...parsed,
      options: {
        ...DEFAULT_GUIDED_OPTIONS,
        ...(parsed.options || {}),
      },
      // Always resume paused after a page reload so user stays in control
      isPaused: parsed.phase === 'lesson' ? true : false,
    };
  } catch {
    return INITIAL_SESSION_STATE;
  }
}

function saveGuidedSession(state: GuidedScheduleSessionState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (state.phase === 'idle') {
      localStorage.removeItem(GUIDED_SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(GUIDED_SESSION_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore quota errors
  }
}

interface GuidedScheduleActions {
  startGuidedDay: (params: {
    dayOfWeek: number;
    blocks: StoredStudyScheduleBlock[];
    options?: Partial<GuidedSessionOptions>;
  }) => boolean;
  updateDefaultOptions: (patch: Partial<GuidedSessionOptions>) => void;
  advanceFromWarmup: () => void;
  completeCurrentLesson: (markBlockDone?: boolean) => void;
  extendSlotTime: (extraMin?: number) => void;
  dismissTimeoutBanner: () => void;
  completeBreak: (skipped?: boolean) => void;
  completeMapHop: () => void;
  togglePause: () => void;
  setPaused: (paused: boolean) => void;
  tickLessonSecond: () => void;
  stopGuidedDay: () => void;
  finishDaySummary: () => void;
}

export type GuidedScheduleStore = GuidedScheduleSessionState & GuidedScheduleActions;

function extractSessionData(s: GuidedScheduleStore): GuidedScheduleSessionState {
  return {
    phase: s.phase,
    dayOfWeek: s.dayOfWeek,
    slots: s.slots,
    currentSlotIndex: s.currentSlotIndex,
    options: s.options,
    isPaused: s.isPaused,
    lessonElapsedSec: s.lessonElapsedSec,
    lessonExtraMinutes: s.lessonExtraMinutes,
    softTimeoutDismissed: s.softTimeoutDismissed,
    totalStudySeconds: s.totalStudySeconds,
    totalBreaksTaken: s.totalBreaksTaken,
    completedSlotsCount: s.completedSlotsCount,
    startedAtMs: s.startedAtMs,
  };
}

export const useGuidedScheduleStore = create<GuidedScheduleStore>((set, get) => ({
  ...loadPersistedGuidedSession(),

  updateDefaultOptions: (patch) => {
    set((s) => {
      const next = {
        ...extractSessionData(s),
        options: { ...s.options, ...patch },
      };
      saveGuidedSession(next);
      return next;
    });
  },

  startGuidedDay: ({ dayOfWeek, blocks, options }) => {
    const queue = createGuidedQueue(blocks);
    if (queue.length === 0) return false;
    const resolvedOptions: GuidedSessionOptions = {
      ...get().options,
      ...(options || {}),
    };
    const next: GuidedScheduleSessionState = {
      phase: resolveInitialPhase(resolvedOptions),
      dayOfWeek,
      slots: queue,
      currentSlotIndex: 0,
      options: resolvedOptions,
      isPaused: false,
      lessonElapsedSec: 0,
      lessonExtraMinutes: 0,
      softTimeoutDismissed: false,
      totalStudySeconds: 0,
      totalBreaksTaken: 0,
      completedSlotsCount: 0,
      startedAtMs: Date.now(),
    };
    saveGuidedSession(next);
    set(next);
    return true;
  },

  advanceFromWarmup: () => {
    set((s) => {
      if (s.phase !== 'warmup') return s;
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        phase: 'lesson',
        isPaused: false,
        lessonElapsedSec: 0,
        lessonExtraMinutes: 0,
        softTimeoutDismissed: false,
      };
      saveGuidedSession(next);
      return next;
    });
  },

  completeCurrentLesson: (markBlockDone = true) => {
    const cur = get();
    if (cur.phase !== 'lesson') return;
    const activeSlot = cur.slots[cur.currentSlotIndex];
    if (markBlockDone && activeSlot) {
      void useDiaryStore.getState().updateScheduleStatus(activeSlot.blockId, 'completed');
    }

    const updatedSlots = cur.slots.map((slot, idx) =>
      idx === cur.currentSlotIndex ? { ...slot, completed: markBlockDone ? true : slot.completed } : slot
    );
    const { phase, nextSlotIndex } = computeNextPhaseAfterLesson({
      slots: updatedSlots,
      currentSlotIndex: cur.currentSlotIndex,
      options: cur.options,
    });

    const next: GuidedScheduleSessionState = {
      ...extractSessionData(cur),
      slots: updatedSlots,
      phase,
      currentSlotIndex: nextSlotIndex,
      isPaused: false,
      completedSlotsCount: cur.completedSlotsCount + (markBlockDone ? 1 : 0),
      lessonElapsedSec: 0,
      lessonExtraMinutes: 0,
      softTimeoutDismissed: false,
    };
    saveGuidedSession(next);
    set(next);
  },

  extendSlotTime: (extraMin = 5) => {
    set((s) => {
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        lessonExtraMinutes: s.lessonExtraMinutes + Math.max(1, extraMin),
        softTimeoutDismissed: true,
        isPaused: false,
      };
      saveGuidedSession(next);
      return next;
    });
  },

  dismissTimeoutBanner: () => {
    set((s) => {
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        softTimeoutDismissed: true,
      };
      saveGuidedSession(next);
      return next;
    });
  },

  completeBreak: (skipped = false) => {
    set((s) => {
      if (s.phase !== 'break') return s;
      const { phase, nextSlotIndex } = computeNextPhaseAfterBreak({
        slots: s.slots,
        currentSlotIndex: s.currentSlotIndex,
        options: s.options,
      });
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        phase,
        currentSlotIndex: nextSlotIndex,
        isPaused: false,
        lessonElapsedSec: 0,
        lessonExtraMinutes: 0,
        softTimeoutDismissed: false,
        totalBreaksTaken: s.totalBreaksTaken + (skipped ? 0 : 1),
      };
      saveGuidedSession(next);
      return next;
    });
  },

  completeMapHop: () => {
    set((s) => {
      if (s.phase !== 'map_hop') return s;
      const { phase, nextSlotIndex } = computeNextPhaseAfterMapHop({
        slots: s.slots,
        currentSlotIndex: s.currentSlotIndex,
        options: s.options,
      });
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        phase,
        currentSlotIndex: nextSlotIndex,
        isPaused: false,
        lessonElapsedSec: 0,
        lessonExtraMinutes: 0,
        softTimeoutDismissed: false,
      };
      saveGuidedSession(next);
      return next;
    });
  },

  togglePause: () => {
    set((s) => {
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        isPaused: !s.isPaused,
      };
      saveGuidedSession(next);
      return next;
    });
  },

  setPaused: (paused) => {
    set((s) => {
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        isPaused: paused,
      };
      saveGuidedSession(next);
      return next;
    });
  },

  tickLessonSecond: () => {
    set((s) => {
      if (s.phase !== 'lesson' || s.isPaused) return s;
      const nextSec = s.lessonElapsedSec + 1;
      const nextTotal = s.totalStudySeconds + 1;
      // Persist every 15s to avoid excessive localStorage writes
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        lessonElapsedSec: nextSec,
        totalStudySeconds: nextTotal,
      };
      if (nextSec % 15 === 0) {
        saveGuidedSession(next);
      }
      return next;
    });
  },

  stopGuidedDay: () => {
    saveGuidedSession(INITIAL_SESSION_STATE);
    set(INITIAL_SESSION_STATE);
  },

  finishDaySummary: () => {
    saveGuidedSession(INITIAL_SESSION_STATE);
    set(INITIAL_SESSION_STATE);
  },
}));
