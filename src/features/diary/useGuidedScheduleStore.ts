import { create } from 'zustand';
import { StoredStudyScheduleBlock } from '../../core/storage/db';
import { useDiaryStore } from './useDiaryStore';
import { readJson, removeStorageKey, writeJson } from '../../core/storage/safeLocalStorage';
import { STORAGE_KEYS } from '../../core/storage/storageRegistry';
import { DEFAULT_BREAK_END_PHRASE, GuidedSoundMode } from './guidedScheduleAudio';

export type GuidedPhase = 'idle' | 'warmup' | 'lesson' | 'break' | 'map_hop' | 'day_summary';
export type GuidedBreakMode = 'auto' | 'somatic' | 'minigame' | 'none';
export type GuidedHudPosition = 'bottom' | 'top';

export interface GuidedSessionOptions {
  enableWarmup: boolean;
  breakMode: GuidedBreakMode;
  enableMapHop: boolean;
  soundMode?: GuidedSoundMode;
  soundVolume?: number;
  breakEndPhrase?: string;
  customSoundFileName?: string;
  hudCollapsed?: boolean;
  hudPosition?: GuidedHudPosition;
  skipLastBreak?: boolean;
  fullBreakTimer?: boolean;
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
  totalBreakSeconds: number;
  totalBreaksTaken: number;
  completedSlotsCount: number;
  startedAtMs: number;
  lessonTickAnchorMs: number;
}

export const GUIDED_SESSION_STORAGE_KEY = STORAGE_KEYS.GUIDED_SCHEDULE_SESSION;
const GUIDED_OPTIONS_STORAGE_KEY = STORAGE_KEYS.GUIDED_SCHEDULE_OPTIONS;

export const DEFAULT_GUIDED_OPTIONS: GuidedSessionOptions = {
  enableWarmup: true,
  breakMode: 'auto',
  enableMapHop: true,
  soundMode: 'synth',
  soundVolume: 0.7,
  breakEndPhrase: DEFAULT_BREAK_END_PHRASE,
  hudCollapsed: false,
  hudPosition: 'bottom',
  skipLastBreak: false,
  fullBreakTimer: true,
};

function loadPersistedOptions(): GuidedSessionOptions {
  const saved = readJson<Partial<GuidedSessionOptions> | null>(
    GUIDED_OPTIONS_STORAGE_KEY,
    null,
    (v): v is Partial<GuidedSessionOptions> => Boolean(v && typeof v === 'object')
  );
  return {
    ...DEFAULT_GUIDED_OPTIONS,
    ...(saved || {}),
  };
}

function savePersistedOptions(options: GuidedSessionOptions): void {
  writeJson(GUIDED_OPTIONS_STORAGE_KEY, options);
}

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
  const allowLastBreak = !state.options.skipLastBreak && state.slots[state.currentSlotIndex]?.breakAfterMin > 0;
  if (breakKind !== 'none' && (hasMoreSlots || allowLastBreak)) {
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
  totalBreakSeconds: 0,
  totalBreaksTaken: 0,
  completedSlotsCount: 0,
  startedAtMs: 0,
  lessonTickAnchorMs: 0,
};

function loadPersistedGuidedSession(): GuidedScheduleSessionState {
  const persistedOptions = loadPersistedOptions();
  const parsed = readJson<Partial<GuidedScheduleSessionState> | null>(
    GUIDED_SESSION_STORAGE_KEY,
    null,
    (v): v is Partial<GuidedScheduleSessionState> => Boolean(v && typeof v === 'object')
  );
  if (!parsed || parsed.phase === 'idle' || !Array.isArray(parsed.slots) || parsed.slots.length === 0) {
    return {
      ...INITIAL_SESSION_STATE,
      options: persistedOptions,
    };
  }
  return {
    ...INITIAL_SESSION_STATE,
    ...parsed,
    options: {
      ...persistedOptions,
      ...(parsed.options || {}),
    },
    // Always resume paused after a page reload so user stays in control
    isPaused: parsed.phase === 'lesson' ? true : false,
    lessonTickAnchorMs: 0,
  };
}

function saveGuidedSession(state: GuidedScheduleSessionState): void {
  if (state.phase === 'idle') {
    removeStorageKey(GUIDED_SESSION_STORAGE_KEY);
  } else {
    writeJson(GUIDED_SESSION_STORAGE_KEY, state);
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
  completeBreak: (skipped?: boolean, elapsedBreakSec?: number) => void;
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
    totalBreakSeconds: s.totalBreakSeconds,
    totalBreaksTaken: s.totalBreaksTaken,
    completedSlotsCount: s.completedSlotsCount,
    startedAtMs: s.startedAtMs,
    lessonTickAnchorMs: s.lessonTickAnchorMs,
  };
}

export const useGuidedScheduleStore = create<GuidedScheduleStore>((set, get) => ({
  ...loadPersistedGuidedSession(),

  updateDefaultOptions: (patch) => {
    set((s) => {
      const nextOptions: GuidedSessionOptions = { ...s.options, ...patch };
      savePersistedOptions(nextOptions);
      if (s.phase === 'idle') {
        return { options: nextOptions };
      }
      const next = {
        ...extractSessionData(s),
        options: nextOptions,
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
    savePersistedOptions(resolvedOptions);
    const now = Date.now();
    const initialPhase = resolveInitialPhase(resolvedOptions);
    const next: GuidedScheduleSessionState = {
      phase: initialPhase,
      dayOfWeek,
      slots: queue,
      currentSlotIndex: 0,
      options: resolvedOptions,
      isPaused: false,
      lessonElapsedSec: 0,
      lessonExtraMinutes: 0,
      softTimeoutDismissed: false,
      totalStudySeconds: 0,
      totalBreakSeconds: 0,
      totalBreaksTaken: 0,
      completedSlotsCount: 0,
      startedAtMs: now,
      lessonTickAnchorMs: initialPhase === 'lesson' ? now : 0,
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
        lessonTickAnchorMs: Date.now(),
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
      lessonTickAnchorMs: phase === 'lesson' ? Date.now() : 0,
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
        lessonTickAnchorMs: Date.now(),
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

  completeBreak: (skipped = false, elapsedBreakSec = 0) => {
    set((s) => {
      if (s.phase !== 'break') return s;
      const { phase, nextSlotIndex } = computeNextPhaseAfterBreak({
        slots: s.slots,
        currentSlotIndex: s.currentSlotIndex,
        options: s.options,
      });
      const safeBreakSec = skipped ? 0 : Math.max(0, Math.floor(elapsedBreakSec));
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        phase,
        currentSlotIndex: nextSlotIndex,
        isPaused: false,
        lessonElapsedSec: 0,
        lessonExtraMinutes: 0,
        softTimeoutDismissed: false,
        totalBreakSeconds: s.totalBreakSeconds + safeBreakSec,
        totalBreaksTaken: s.totalBreaksTaken + (skipped ? 0 : 1),
        lessonTickAnchorMs: phase === 'lesson' ? Date.now() : 0,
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
        lessonTickAnchorMs: phase === 'lesson' ? Date.now() : 0,
      };
      saveGuidedSession(next);
      return next;
    });
  },

  togglePause: () => {
    set((s) => {
      const nextPaused = !s.isPaused;
      const next: GuidedScheduleSessionState = {
        ...extractSessionData(s),
        isPaused: nextPaused,
        lessonTickAnchorMs: nextPaused ? 0 : Date.now(),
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
        lessonTickAnchorMs: paused ? 0 : Date.now(),
      };
      saveGuidedSession(next);
      return next;
    });
  },

  tickLessonSecond: () => {
    set((s) => {
      if (s.phase !== 'lesson' || s.isPaused) return s;
      const now = Date.now();
      const rawDeltaSec =
        s.lessonTickAnchorMs > 0
          ? Math.floor((now - s.lessonTickAnchorMs) / 1000)
          : 1;
      if (rawDeltaSec <= 0) return s;
      // Clamp extreme jump (e.g. laptop slept for hours) to avoid distorted focus stats
      const deltaSec = Math.min(rawDeltaSec, 120);
      const nextSec = s.lessonElapsedSec + deltaSec;
      const nextTotal = s.totalStudySeconds + deltaSec;
      const nextAnchor = s.lessonTickAnchorMs > 0 ? s.lessonTickAnchorMs + rawDeltaSec * 1000 : now;
      const nextPatch = {
        lessonElapsedSec: nextSec,
        totalStudySeconds: nextTotal,
        lessonTickAnchorMs: nextAnchor,
      };
      // Persist only every ~30s to keep localStorage writes minimal
      if (Math.floor(nextSec / 30) !== Math.floor(s.lessonElapsedSec / 30)) {
        saveGuidedSession({ ...extractSessionData(s), ...nextPatch });
      }
      return nextPatch;
    });
  },

  stopGuidedDay: () => {
    const keepOptions = get().options;
    const resetState: GuidedScheduleSessionState = {
      ...INITIAL_SESSION_STATE,
      options: keepOptions,
    };
    saveGuidedSession(resetState);
    set(resetState);
  },

  finishDaySummary: () => {
    const keepOptions = get().options;
    const resetState: GuidedScheduleSessionState = {
      ...INITIAL_SESSION_STATE,
      options: keepOptions,
    };
    saveGuidedSession(resetState);
    set(resetState);
  },
}));
