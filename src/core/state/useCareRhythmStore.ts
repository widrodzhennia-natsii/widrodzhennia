import { create } from 'zustand';
import type { DevelopmentalScenario } from '../contracts/developmental.schema';
import type { BruteForceReason } from '../../hooks/useAttemptTracker';
import { readJson, writeJson } from '../storage/safeLocalStorage';
import { STORAGE_KEYS } from '../storage/storageRegistry';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import {
  CARE_INACTIVITY_TIMEOUT_MS,
  CareBridgePrompt,
  CareOutcomeEvent,
  CareOutcomeKind,
  CareQueueResolution,
  CareRhythmMode,
  CareSlotKind,
  CareTriggerSource,
  DEFAULT_CARE_INTERVAL_MINUTES,
  DEFAULT_CARE_QUEUE,
  MIN_CARE_COMPLETION_SECONDS,
} from '../../features/care-rhythm/careRhythm.types';
import {
  normalizeEnabledCareSlots,
  resolveNextCareExercise,
} from '../../features/care-rhythm/careQueueResolver';
import {
  buildBoundaryBridgePrompt,
  buildMistakeBridgePrompt,
  shouldOfferMistakeCareBridge,
} from '../../features/care-rhythm/mistakeCarePolicy';

export const MAX_REWARDED_CARE_PAUSES_PER_DAY = 8;
const MAX_CARE_HISTORY_ENTRIES = 120;
const MAX_DAILY_STATS_DAYS = 30;

export interface CareHistoryEntry {
  dateKey: string;
  slotKind: CareSlotKind;
  scenarioId: string;
  source: CareTriggerSource;
  durationSec: number;
  status: CareOutcomeKind;
  rewarded: boolean;
  atMs: number;
}

export interface CareDailyStats {
  focusSeconds: number;
  completedBySlot: Record<CareSlotKind, number>;
  rewardedPauses: number;
  skippedCount: number;
  snoozedCount: number;
  earlyClosedCount: number;
  arenaSeriesCompleted: number;
}

export interface CarePeriodSummary {
  days: number;
  totalFocusSeconds: number;
  completedCount: number;
  skippedCount: number;
  snoozedCount: number;
  earlyClosedCount: number;
  rewardedPauses: number;
  arenaSeriesCompleted: number;
  bySlot: Record<CareSlotKind, number>;
  averageIntervalMinutes: number | null;
}

interface PersistedCareRhythmPrefs {
  mode: CareRhythmMode;
  intervalMinutes: number;
  enabledSlots: CareSlotKind[];
}

interface PersistedCareRhythmState {
  queueIndex: number;
  lastSlotKind: CareSlotKind | null;
  history: CareHistoryEntry[];
  dailyStats: Record<string, CareDailyStats>;
}

const DEFAULT_PREFS: PersistedCareRhythmPrefs = {
  mode: 'auto_queue',
  intervalMinutes: DEFAULT_CARE_INTERVAL_MINUTES,
  enabledSlots: [...DEFAULT_CARE_QUEUE],
};

function createEmptyDailyStats(): CareDailyStats {
  return {
    focusSeconds: 0,
    completedBySlot: {
      eye_rest: 0,
      somatic_body: 0,
      voice_speech: 0,
      breath_or_brain: 0,
    },
    rewardedPauses: 0,
    skippedCount: 0,
    snoozedCount: 0,
    earlyClosedCount: 0,
    arenaSeriesCompleted: 0,
  };
}

function getDateKey(ms: number = Date.now()): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function shouldRewardCarePause(params: {
  dailyRewardedCount: number;
  elapsedSec: number;
  scenarioDurationSec?: number;
  isEarlyClose?: boolean;
}): { rewarded: boolean; reason: 'ok' | 'too_early' | 'daily_cap' } {
  if (params.isEarlyClose) {
    return { rewarded: false, reason: 'too_early' };
  }
  const safeElapsed = Math.max(0, Math.floor(params.elapsedSec));
  const minThreshold = Math.max(
    MIN_CARE_COMPLETION_SECONDS,
    Math.min(10, Math.ceil((params.scenarioDurationSec ?? 20) * 0.6))
  );
  if (safeElapsed < minThreshold) {
    return { rewarded: false, reason: 'too_early' };
  }
  if (params.dailyRewardedCount >= MAX_REWARDED_CARE_PAUSES_PER_DAY) {
    return { rewarded: false, reason: 'daily_cap' };
  }
  return { rewarded: true, reason: 'ok' };
}

function pruneDailyStats(
  map: Record<string, CareDailyStats>
): Record<string, CareDailyStats> {
  const keys = Object.keys(map).sort().slice(-MAX_DAILY_STATS_DAYS);
  const out: Record<string, CareDailyStats> = {};
  for (const k of keys) {
    out[k] = map[k];
  }
  return out;
}

function normalizeDailyStats(raw: unknown): CareDailyStats {
  const base = createEmptyDailyStats();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<CareDailyStats>;
  const safeInt = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  const bySlot = r.completedBySlot && typeof r.completedBySlot === 'object'
    ? r.completedBySlot
    : undefined;
  return {
    focusSeconds: safeInt(r.focusSeconds),
    completedBySlot: {
      eye_rest: safeInt(bySlot?.eye_rest),
      somatic_body: safeInt(bySlot?.somatic_body),
      voice_speech: safeInt(bySlot?.voice_speech),
      breath_or_brain: safeInt(bySlot?.breath_or_brain),
    },
    rewardedPauses: safeInt(r.rewardedPauses),
    skippedCount: safeInt(r.skippedCount),
    snoozedCount: safeInt(r.snoozedCount),
    earlyClosedCount: safeInt(r.earlyClosedCount),
    arenaSeriesCompleted: safeInt(r.arenaSeriesCompleted),
  };
}

export function summarizeCareStats(
  dailyStats: Record<string, CareDailyStats>,
  days = 7,
  nowMs = Date.now()
): CarePeriodSummary {
  const cutoff = new Date(nowMs);
  cutoff.setUTCDate(cutoff.getUTCDate() - Math.max(0, days - 1));
  const cutoffKey = cutoff.toISOString().slice(0, 10);

  let totalFocusSeconds = 0;
  let completedCount = 0;
  let skippedCount = 0;
  let snoozedCount = 0;
  let earlyClosedCount = 0;
  let rewardedPauses = 0;
  let arenaSeriesCompleted = 0;
  const bySlot: Record<CareSlotKind, number> = {
    eye_rest: 0,
    somatic_body: 0,
    voice_speech: 0,
    breath_or_brain: 0,
  };

  for (const [dateKey, raw] of Object.entries(dailyStats)) {
    if (dateKey < cutoffKey) continue;
    const st = normalizeDailyStats(raw);
    totalFocusSeconds += st.focusSeconds;
    skippedCount += st.skippedCount;
    snoozedCount += st.snoozedCount;
    earlyClosedCount += st.earlyClosedCount;
    rewardedPauses += st.rewardedPauses;
    arenaSeriesCompleted += st.arenaSeriesCompleted;
    for (const slot of DEFAULT_CARE_QUEUE) {
      bySlot[slot] += st.completedBySlot[slot];
      completedCount += st.completedBySlot[slot];
    }
  }

  const averageIntervalMinutes =
    completedCount > 0 && totalFocusSeconds > 0
      ? Math.max(1, Math.round(totalFocusSeconds / 60 / completedCount))
      : null;

  return {
    days,
    totalFocusSeconds,
    completedCount,
    skippedCount,
    snoozedCount,
    earlyClosedCount,
    rewardedPauses,
    arenaSeriesCompleted,
    bySlot,
    averageIntervalMinutes,
  };
}

const DEFAULT_PERSISTED_STATE: PersistedCareRhythmState = {
  queueIndex: 0,
  lastSlotKind: null,
  history: [],
  dailyStats: {},
};

function clampIntervalMinutes(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_CARE_INTERVAL_MINUTES;
  return Math.max(1, Math.min(60, Math.round(n)));
}

function loadCarePrefs(): PersistedCareRhythmPrefs {
  const raw = readJson<Partial<PersistedCareRhythmPrefs> | null>(
    STORAGE_KEYS.CARE_RHYTHM_PREFS,
    null,
    (v): v is Partial<PersistedCareRhythmPrefs> => Boolean(v && typeof v === 'object')
  );
  if (!raw) return DEFAULT_PREFS;
  const mode: CareRhythmMode =
    raw.mode === 'off' || raw.mode === 'soft_cue' || raw.mode === 'auto_queue'
      ? raw.mode
      : DEFAULT_PREFS.mode;
  return {
    mode,
    intervalMinutes: clampIntervalMinutes(raw.intervalMinutes),
    enabledSlots: normalizeEnabledCareSlots(raw.enabledSlots),
  };
}

function saveCarePrefs(prefs: PersistedCareRhythmPrefs): void {
  writeJson(STORAGE_KEYS.CARE_RHYTHM_PREFS, prefs);
}

function loadCarePersistedState(): PersistedCareRhythmState {
  const raw = readJson<Partial<PersistedCareRhythmState> | null>(
    STORAGE_KEYS.CARE_RHYTHM_STATE,
    null,
    (v): v is Partial<PersistedCareRhythmState> => Boolean(v && typeof v === 'object')
  );
  if (!raw) return DEFAULT_PERSISTED_STATE;
  const queueIndex =
    typeof raw.queueIndex === 'number' && Number.isFinite(raw.queueIndex) && raw.queueIndex >= 0
      ? Math.floor(raw.queueIndex)
      : 0;
  const validSlots = new Set<CareSlotKind>(DEFAULT_CARE_QUEUE);
  const lastSlotKind =
    raw.lastSlotKind && validSlots.has(raw.lastSlotKind) ? raw.lastSlotKind : null;

  const history = Array.isArray(raw.history)
    ? raw.history
        .filter((h): h is CareHistoryEntry => Boolean(h && typeof h === 'object' && typeof h.dateKey === 'string'))
        .slice(-MAX_CARE_HISTORY_ENTRIES)
    : [];

  const dailyStats: Record<string, CareDailyStats> = {};
  if (raw.dailyStats && typeof raw.dailyStats === 'object') {
    for (const [k, v] of Object.entries(raw.dailyStats)) {
      if (typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k)) {
        dailyStats[k] = normalizeDailyStats(v);
      }
    }
  }

  return {
    queueIndex,
    lastSlotKind,
    history,
    dailyStats: pruneDailyStats(dailyStats),
  };
}

function saveCarePersistedState(state: PersistedCareRhythmState): void {
  writeJson(STORAGE_KEYS.CARE_RHYTHM_STATE, {
    queueIndex: state.queueIndex,
    lastSlotKind: state.lastSlotKind,
    history: state.history.slice(-MAX_CARE_HISTORY_ENTRIES),
    dailyStats: pruneDailyStats(state.dailyStats),
  });
}

function appendOutcome(prev: CareOutcomeEvent[], event: CareOutcomeEvent): CareOutcomeEvent[] {
  return [event, ...prev].slice(0, 40);
}

function appendHistoryEntry(
  prev: CareHistoryEntry[],
  entry: CareHistoryEntry
): CareHistoryEntry[] {
  return [...prev.slice(-(MAX_CARE_HISTORY_ENTRIES - 1)), entry];
}

function updateDailyStats(
  prev: Record<string, CareDailyStats>,
  dateKey: string,
  updater: (cur: CareDailyStats) => CareDailyStats
): Record<string, CareDailyStats> {
  const current = prev[dateKey] ? normalizeDailyStats(prev[dateKey]) : createEmptyDailyStats();
  return pruneDailyStats({
    ...prev,
    [dateKey]: updater(current),
  });
}

export interface FocusTickContext {
  isVisible: boolean;
  isLearningContext: boolean;
  isOtherPauseActive: boolean;
  nowMs?: number;
  deltaSec?: number;
}

export interface CompleteActiveCareResult {
  scenario: DevelopmentalScenario | null;
  outcome: CareOutcomeKind;
  slotKind: CareSlotKind | null;
  elapsedSec: number;
  rewarded: boolean;
  rewardReason: 'ok' | 'too_early' | 'daily_cap';
}

export interface CareRhythmStoreState {
  mode: CareRhythmMode;
  intervalMinutes: number;
  enabledSlots: CareSlotKind[];
  queueIndex: number;
  lastSlotKind: CareSlotKind | null;
  history: CareHistoryEntry[];
  dailyStats: Record<string, CareDailyStats>;

  activeFocusSeconds: number;
  isDue: boolean;
  isCountingFocus: boolean;
  snoozedUntilMs: number;
  lastInteractionAtMs: number;
  lastMistakeBridgeAtMs: number;
  isInputFocused: boolean;
  activeSomaticModalCount: number;

  pendingBridge: CareBridgePrompt | null;
  activeCareScenario: DevelopmentalScenario | null;
  activeCareSlotKind: CareSlotKind | null;
  activeCareSource: CareTriggerSource | null;
  activeCareNextQueueIndex: number | null;
  activeCareDurationSec: number | null;
  recentOutcomes: CareOutcomeEvent[];

  recordUserActivity: (nowMs?: number) => void;
  setInputFocused: (focused: boolean) => void;
  pushSomaticModalActive: () => void;
  popSomaticModalActive: () => void;
  tickFocusSecond: (ctx: FocusTickContext) => void;
  canPresentCareBreakNow: (opts?: {
    isBlockingModalOpen?: boolean;
    isGuidedBreakActive?: boolean;
    nowMs?: number;
  }) => boolean;
  peekNextCareExercise: (
    gradeNum?: number,
    preferredSlot?: CareSlotKind
  ) => CareQueueResolution;
  triggerDueBreakIfReady: (params: {
    gradeNum?: number;
    source: CareTriggerSource;
    preferredSlot?: CareSlotKind;
    fromTitle?: string;
    toTitle?: string;
    isBlockingModalOpen?: boolean;
    isGuidedBreakActive?: boolean;
    directLaunch?: boolean;
  }) => boolean;
  openMistakeResetBridge: (params: {
    gradeNum?: number;
    bruteForceReason: BruteForceReason;
    consecutiveErrors: number;
    isGuidedBreakActive?: boolean;
    nowMs?: number;
  }) => boolean;
  acceptPendingBridge: () => void;
  snoozePendingBridge: (minutes?: number) => void;
  openCareExerciseNow: (params: {
    gradeNum?: number;
    preferredSlot?: CareSlotKind;
    source: CareTriggerSource;
    overrideDurationSec?: number;
  }) => void;
  completeActiveCareExercise: (opts?: {
    skipped?: boolean;
    elapsedSec?: number;
    isEarlyClose?: boolean;
  }) => CompleteActiveCareResult;
  skipActiveCareExercise: (snoozeMinutes?: number, elapsedSec?: number) => void;
  markExternalCareCompleted: (params: {
    scenarioId?: string;
    slotKind?: CareSlotKind;
    source?: CareTriggerSource;
    elapsedSec?: number;
    scenarioDurationSec?: number;
    isEarlyClose?: boolean;
    nextQueueIndex?: number;
    advanceQueue?: boolean;
    resetFocusTimer?: boolean;
  }) => { rewarded: boolean; rewardReason: 'ok' | 'too_early' | 'daily_cap' };
  recordArenaSeriesCompletedInCare: (dateKey?: string) => void;
  getCareStatsSummary: (days?: number) => CarePeriodSummary;
  getDailyCareStats: (dateKey: string) => CareDailyStats;
  snoozeCareBreak: (minutes?: number) => void;
  setCarePreferences: (
    patch: Partial<{
      mode: CareRhythmMode;
      intervalMinutes: number;
      enabledSlots: CareSlotKind[];
    }>
  ) => void;
  resetFocusTimer: () => void;
}

const initialPrefs = loadCarePrefs();
const initialPersisted = loadCarePersistedState();

export const useCareRhythmStore = create<CareRhythmStoreState>((set, get) => ({
  mode: initialPrefs.mode,
  intervalMinutes: initialPrefs.intervalMinutes,
  enabledSlots: initialPrefs.enabledSlots,
  queueIndex: initialPersisted.queueIndex,
  lastSlotKind: initialPersisted.lastSlotKind,
  history: initialPersisted.history,
  dailyStats: initialPersisted.dailyStats,

  activeFocusSeconds: 0,
  isDue: false,
  isCountingFocus: false,
  snoozedUntilMs: 0,
  lastInteractionAtMs: Date.now(),
  lastMistakeBridgeAtMs: 0,
  isInputFocused: false,
  activeSomaticModalCount: 0,

  pendingBridge: null,
  activeCareScenario: null,
  activeCareSlotKind: null,
  activeCareSource: null,
  activeCareNextQueueIndex: null,
  activeCareDurationSec: null,
  recentOutcomes: [],

  recordUserActivity: (nowMs = Date.now()) => {
    set({ lastInteractionAtMs: nowMs });
  },

  setInputFocused: (focused: boolean) => {
    if (get().isInputFocused === focused) return;
    set({ isInputFocused: focused });
  },

  pushSomaticModalActive: () => {
    set((s) => ({ activeSomaticModalCount: s.activeSomaticModalCount + 1 }));
  },

  popSomaticModalActive: () => {
    set((s) => ({ activeSomaticModalCount: Math.max(0, s.activeSomaticModalCount - 1) }));
  },

  tickFocusSecond: ({
    isVisible,
    isLearningContext,
    isOtherPauseActive,
    nowMs = Date.now(),
    deltaSec = 1,
  }) => {
    const s = get();
    if (s.mode === 'off') {
      if (s.isCountingFocus) set({ isCountingFocus: false });
      return;
    }

    const isRecentlyActive = nowMs - s.lastInteractionAtMs <= CARE_INACTIVITY_TIMEOUT_MS;
    const shouldCount =
      isVisible &&
      isLearningContext &&
      !isOtherPauseActive &&
      s.activeSomaticModalCount === 0 &&
      !s.activeCareScenario &&
      !s.pendingBridge &&
      isRecentlyActive;

    if (!shouldCount) {
      if (s.isCountingFocus) set({ isCountingFocus: false });
      return;
    }

    const safeDelta = Math.max(1, Math.min(5, Math.floor(deltaSec)));
    const nextSeconds = s.activeFocusSeconds + safeDelta;
    const thresholdSec = s.intervalMinutes * 60;
    const isPastSnooze = nowMs >= s.snoozedUntilMs;
    const nextDue = s.isDue || (isPastSnooze && nextSeconds >= thresholdSec);
    const todayKey = getDateKey(nowMs);
    const nextDailyStats = updateDailyStats(s.dailyStats, todayKey, (cur) => ({
      ...cur,
      focusSeconds: cur.focusSeconds + safeDelta,
    }));

    if (nextSeconds % 15 === 0 || (nextDue && !s.isDue)) {
      saveCarePersistedState({
        queueIndex: s.queueIndex,
        lastSlotKind: s.lastSlotKind,
        history: s.history,
        dailyStats: nextDailyStats,
      });
    }

    set({
      activeFocusSeconds: nextSeconds,
      isDue: nextDue,
      isCountingFocus: true,
      dailyStats: nextDailyStats,
    });
  },

  canPresentCareBreakNow: (opts) => {
    const s = get();
    const nowMs = opts?.nowMs ?? Date.now();
    if (s.mode === 'off') return false;
    if (!s.isDue) return false;
    if (nowMs < s.snoozedUntilMs) return false;
    if (s.isInputFocused) return false;
    if (
      s.activeSomaticModalCount > 0 ||
      s.activeCareScenario !== null ||
      s.pendingBridge !== null
    ) {
      return false;
    }
    if (opts?.isBlockingModalOpen) return false;
    if (opts?.isGuidedBreakActive) return false;
    return true;
  },

  peekNextCareExercise: (gradeNum = 5, preferredSlot) => {
    const s = get();
    return resolveNextCareExercise({
      queueIndex: s.queueIndex,
      enabledSlots: s.enabledSlots,
      gradeNum,
      preferredSlot,
      lastSlotKind: s.lastSlotKind,
    });
  },

  triggerDueBreakIfReady: ({
    gradeNum = 5,
    source,
    preferredSlot,
    fromTitle,
    toTitle,
    isBlockingModalOpen = false,
    isGuidedBreakActive = false,
    directLaunch = false,
  }) => {
    const s = get();
    if (s.mode !== 'auto_queue' && source !== 'manual_banner') return false;
    if (!s.canPresentCareBreakNow({ isBlockingModalOpen, isGuidedBreakActive })) {
      return false;
    }

    const resolution = resolveNextCareExercise({
      queueIndex: s.queueIndex,
      enabledSlots: s.enabledSlots,
      gradeNum,
      preferredSlot,
      lastSlotKind: s.lastSlotKind,
    });

    if (directLaunch) {
      set({
        pendingBridge: null,
        activeCareScenario: resolution.scenario,
        activeCareSlotKind: resolution.slotKind,
        activeCareSource: source,
        activeCareNextQueueIndex: resolution.nextQueueIndex,
        activeCareDurationSec: null,
        isDue: false,
        isCountingFocus: false,
      });
      return true;
    }

    const bridge = buildBoundaryBridgePrompt(resolution, {
      fromTitle,
      toTitle,
      activeFocusSeconds: s.activeFocusSeconds,
      source,
    });

    set({
      pendingBridge: bridge,
      isDue: false,
      isCountingFocus: false,
    });
    return true;
  },

  openMistakeResetBridge: ({
    gradeNum = 5,
    bruteForceReason,
    consecutiveErrors,
    isGuidedBreakActive = false,
    nowMs = Date.now(),
  }) => {
    const s = get();
    const shouldOpen = shouldOfferMistakeCareBridge({
      mode: s.mode,
      bruteForceReason,
      consecutiveErrors,
      activeFocusSeconds: s.activeFocusSeconds,
      isGuidedBreakActive,
      hasActiveCareOrBridge:
        s.activeSomaticModalCount > 0 ||
        s.activeCareScenario !== null ||
        s.pendingBridge !== null,
      lastMistakeBridgeAtMs: s.lastMistakeBridgeAtMs,
      nowMs,
    });
    if (!shouldOpen) return false;

    const resolution = resolveNextCareExercise({
      queueIndex: s.queueIndex,
      enabledSlots: s.enabledSlots,
      gradeNum,
      lastSlotKind: s.lastSlotKind,
    });

    set({
      pendingBridge: buildMistakeBridgePrompt(resolution, bruteForceReason),
      lastMistakeBridgeAtMs: nowMs,
      isDue: false,
      isCountingFocus: false,
    });
    return true;
  },

  acceptPendingBridge: () => {
    const bridge = get().pendingBridge;
    if (!bridge) return;
    set({
      pendingBridge: null,
      activeCareScenario: bridge.scenario,
      activeCareSlotKind: bridge.slotKind,
      activeCareSource: bridge.source,
      activeCareNextQueueIndex: bridge.nextQueueIndex,
      activeCareDurationSec: bridge.overrideDurationSec ?? null,
      isDue: false,
      isCountingFocus: false,
    });
  },

  snoozePendingBridge: (minutes = 5) => {
    const s = get();
    const bridge = s.pendingBridge;
    const nowMs = Date.now();
    const dateKey = getDateKey(nowMs);
    const nextOutcomes = bridge
      ? appendOutcome(s.recentOutcomes, {
          scenarioId: bridge.scenario.id,
          slotKind: bridge.slotKind,
          source: bridge.source,
          outcome: 'snoozed',
          elapsedSec: 0,
          atMs: nowMs,
        })
      : s.recentOutcomes;
    const nextHistory = bridge
      ? appendHistoryEntry(s.history, {
          dateKey,
          slotKind: bridge.slotKind,
          scenarioId: bridge.scenario.id,
          source: bridge.source,
          durationSec: 0,
          status: 'snoozed',
          rewarded: false,
          atMs: nowMs,
        })
      : s.history;
    const nextDailyStats = bridge
      ? updateDailyStats(s.dailyStats, dateKey, (cur) => ({
          ...cur,
          snoozedCount: cur.snoozedCount + 1,
        }))
      : s.dailyStats;

    if (bridge) {
      saveCarePersistedState({
        queueIndex: s.queueIndex,
        lastSlotKind: s.lastSlotKind,
        history: nextHistory,
        dailyStats: nextDailyStats,
      });
    }

    set({
      pendingBridge: null,
      isDue: false,
      snoozedUntilMs: nowMs + Math.max(1, minutes) * 60_000,
      recentOutcomes: nextOutcomes,
      history: nextHistory,
      dailyStats: nextDailyStats,
    });
  },

  openCareExerciseNow: ({ gradeNum = 5, preferredSlot, source, overrideDurationSec }) => {
    const s = get();
    if (s.activeCareScenario !== null) return;
    const resolution = resolveNextCareExercise({
      queueIndex: s.queueIndex,
      enabledSlots: s.enabledSlots,
      gradeNum,
      preferredSlot,
      lastSlotKind: s.lastSlotKind,
    });

    set({
      pendingBridge: null,
      activeCareScenario: resolution.scenario,
      activeCareSlotKind: resolution.slotKind,
      activeCareSource: source,
      activeCareNextQueueIndex: resolution.nextQueueIndex,
      activeCareDurationSec: overrideDurationSec ?? null,
      isDue: false,
      isCountingFocus: false,
    });
  },

  completeActiveCareExercise: (opts) => {
    const s = get();
    const completedScenario = s.activeCareScenario;
    const slotKind = s.activeCareSlotKind;
    const resolvedSlot: CareSlotKind = slotKind ?? 'breath_or_brain';
    const source = s.activeCareSource ?? 'manual_banner';
    const elapsedSec = Math.max(0, Math.floor(opts?.elapsedSec ?? 0));
    if (!completedScenario) {
      return {
        scenario: null,
        outcome: 'skipped',
        slotKind: null,
        elapsedSec: 0,
        rewarded: false,
        rewardReason: 'too_early',
      };
    }

    const nowMs = Date.now();
    const dateKey = getDateKey(nowMs);
    const isTooEarly =
      Boolean(opts?.isEarlyClose) ||
      (opts?.elapsedSec !== undefined && elapsedSec < MIN_CARE_COMPLETION_SECONDS);

    if (opts?.skipped || isTooEarly) {
      const outcome: CareOutcomeKind = isTooEarly ? 'early_closed' : 'skipped';
      const nextHistory = appendHistoryEntry(s.history, {
        dateKey,
        slotKind: resolvedSlot,
        scenarioId: completedScenario.id,
        source,
        durationSec: elapsedSec,
        status: outcome,
        rewarded: false,
        atMs: nowMs,
      });
      const nextDailyStats = updateDailyStats(s.dailyStats, dateKey, (cur) => ({
        ...cur,
        earlyClosedCount: cur.earlyClosedCount + (outcome === 'early_closed' ? 1 : 0),
        skippedCount: cur.skippedCount + (outcome === 'skipped' ? 1 : 0),
      }));
      saveCarePersistedState({
        queueIndex: s.queueIndex,
        lastSlotKind: s.lastSlotKind,
        history: nextHistory,
        dailyStats: nextDailyStats,
      });
      set({
        activeCareScenario: null,
        activeCareSlotKind: null,
        activeCareSource: null,
        activeCareNextQueueIndex: null,
        activeCareDurationSec: null,
        isDue: false,
        snoozedUntilMs: nowMs + 5 * 60_000,
        recentOutcomes: appendOutcome(s.recentOutcomes, {
          scenarioId: completedScenario.id,
          slotKind: resolvedSlot,
          source,
          outcome,
          elapsedSec,
          atMs: nowMs,
        }),
        history: nextHistory,
        dailyStats: nextDailyStats,
      });
      return {
        scenario: completedScenario,
        outcome,
        slotKind,
        elapsedSec,
        rewarded: false,
        rewardReason: 'too_early',
      };
    }

    const todayRewarded = s.dailyStats[dateKey]?.rewardedPauses ?? 0;
    const rewardCheck = shouldRewardCarePause({
      dailyRewardedCount: todayRewarded,
      elapsedSec: opts?.elapsedSec !== undefined ? elapsedSec : completedScenario.durationSec ?? 20,
      scenarioDurationSec: s.activeCareDurationSec ?? completedScenario.durationSec ?? 20,
      isEarlyClose: false,
    });

    DevelopmentalContentService.recordRecentScenarioId(completedScenario.id);

    const nextIndex = s.activeCareNextQueueIndex ?? (s.queueIndex + 1) % s.enabledSlots.length;
    const nextLastSlot = slotKind ?? s.lastSlotKind;
    const nextHistory = appendHistoryEntry(s.history, {
      dateKey,
      slotKind: resolvedSlot,
      scenarioId: completedScenario.id,
      source,
      durationSec: elapsedSec,
      status: 'completed',
      rewarded: rewardCheck.rewarded,
      atMs: nowMs,
    });
    const nextDailyStats = updateDailyStats(s.dailyStats, dateKey, (cur) => ({
      ...cur,
      completedBySlot: {
        ...cur.completedBySlot,
        [resolvedSlot]: cur.completedBySlot[resolvedSlot] + 1,
      },
      rewardedPauses: cur.rewardedPauses + (rewardCheck.rewarded ? 1 : 0),
    }));
    saveCarePersistedState({
      queueIndex: nextIndex,
      lastSlotKind: nextLastSlot,
      history: nextHistory,
      dailyStats: nextDailyStats,
    });

    set({
      queueIndex: nextIndex,
      lastSlotKind: nextLastSlot,
      activeFocusSeconds: 0,
      isDue: false,
      snoozedUntilMs: 0,
      activeCareScenario: null,
      activeCareSlotKind: null,
      activeCareSource: null,
      activeCareNextQueueIndex: null,
      activeCareDurationSec: null,
      recentOutcomes: appendOutcome(s.recentOutcomes, {
        scenarioId: completedScenario.id,
        slotKind: resolvedSlot,
        source,
        outcome: 'completed',
        elapsedSec,
        atMs: nowMs,
      }),
      history: nextHistory,
      dailyStats: nextDailyStats,
    });
    return {
      scenario: completedScenario,
      outcome: 'completed',
      slotKind,
      elapsedSec,
      rewarded: rewardCheck.rewarded,
      rewardReason: rewardCheck.reason,
    };
  },

  skipActiveCareExercise: (snoozeMinutes = 5, elapsedSec = 0) => {
    const s = get();
    const nowMs = Date.now();
    const dateKey = getDateKey(nowMs);
    const active = s.activeCareScenario;
    const slotKind: CareSlotKind = s.activeCareSlotKind ?? 'breath_or_brain';
    const source = s.activeCareSource ?? 'manual_banner';
    const safeElapsed = Math.max(0, Math.floor(elapsedSec));

    const nextOutcomes = active
      ? appendOutcome(s.recentOutcomes, {
          scenarioId: active.id,
          slotKind,
          source,
          outcome: 'skipped',
          elapsedSec: safeElapsed,
          atMs: nowMs,
        })
      : s.recentOutcomes;
    const nextHistory = active
      ? appendHistoryEntry(s.history, {
          dateKey,
          slotKind,
          scenarioId: active.id,
          source,
          durationSec: safeElapsed,
          status: 'skipped',
          rewarded: false,
          atMs: nowMs,
        })
      : s.history;
    const nextDailyStats = active
      ? updateDailyStats(s.dailyStats, dateKey, (cur) => ({
          ...cur,
          skippedCount: cur.skippedCount + 1,
        }))
      : s.dailyStats;

    if (active) {
      saveCarePersistedState({
        queueIndex: s.queueIndex,
        lastSlotKind: s.lastSlotKind,
        history: nextHistory,
        dailyStats: nextDailyStats,
      });
    }

    set({
      activeCareScenario: null,
      activeCareSlotKind: null,
      activeCareSource: null,
      activeCareNextQueueIndex: null,
      activeCareDurationSec: null,
      isDue: false,
      snoozedUntilMs: nowMs + Math.max(1, snoozeMinutes) * 60_000,
      recentOutcomes: nextOutcomes,
      history: nextHistory,
      dailyStats: nextDailyStats,
    });
  },

  markExternalCareCompleted: ({
    scenarioId,
    slotKind,
    source = 'guided_schedule',
    elapsedSec = 0,
    scenarioDurationSec = 20,
    isEarlyClose = false,
    nextQueueIndex,
    advanceQueue = true,
    resetFocusTimer = true,
  }) => {
    const s = get();
    const nowMs = Date.now();
    const dateKey = getDateKey(nowMs);
    const resolvedSlot: CareSlotKind = slotKind ?? 'breath_or_brain';
    const safeElapsed = Math.max(0, Math.floor(elapsedSec));
    const outcome: CareOutcomeKind = isEarlyClose
      ? 'early_closed'
      : advanceQueue
      ? 'completed'
      : 'skipped';

    const todayRewarded = s.dailyStats[dateKey]?.rewardedPauses ?? 0;
    const rewardCheck =
      outcome === 'completed'
        ? shouldRewardCarePause({
            dailyRewardedCount: todayRewarded,
            elapsedSec: safeElapsed > 0 ? safeElapsed : scenarioDurationSec,
            scenarioDurationSec,
            isEarlyClose: false,
          })
        : { rewarded: false as const, reason: 'too_early' as const };

    const nextOutcomes = scenarioId
      ? appendOutcome(s.recentOutcomes, {
          scenarioId,
          slotKind: resolvedSlot,
          source,
          outcome,
          elapsedSec: safeElapsed,
          atMs: nowMs,
        })
      : s.recentOutcomes;

    const nextHistory = scenarioId
      ? appendHistoryEntry(s.history, {
          dateKey,
          slotKind: resolvedSlot,
          scenarioId,
          source,
          durationSec: safeElapsed,
          status: outcome,
          rewarded: rewardCheck.rewarded,
          atMs: nowMs,
        })
      : s.history;

    const nextDailyStats = updateDailyStats(s.dailyStats, dateKey, (cur) => ({
      ...cur,
      completedBySlot:
        outcome === 'completed'
          ? {
              ...cur.completedBySlot,
              [resolvedSlot]: cur.completedBySlot[resolvedSlot] + 1,
            }
          : cur.completedBySlot,
      rewardedPauses: cur.rewardedPauses + (rewardCheck.rewarded ? 1 : 0),
      earlyClosedCount: cur.earlyClosedCount + (outcome === 'early_closed' ? 1 : 0),
      skippedCount: cur.skippedCount + (outcome === 'skipped' ? 1 : 0),
    }));

    if (isEarlyClose) {
      saveCarePersistedState({
        queueIndex: s.queueIndex,
        lastSlotKind: s.lastSlotKind,
        history: nextHistory,
        dailyStats: nextDailyStats,
      });
      set({
        recentOutcomes: nextOutcomes,
        history: nextHistory,
        dailyStats: nextDailyStats,
      });
      return { rewarded: false, rewardReason: 'too_early' };
    }

    if (scenarioId && advanceQueue) {
      DevelopmentalContentService.recordRecentScenarioId(scenarioId);
    }

    let nextIdx = s.queueIndex;
    let nextLast = s.lastSlotKind;
    if (advanceQueue) {
      if (typeof nextQueueIndex === 'number' && Number.isFinite(nextQueueIndex)) {
        nextIdx = nextQueueIndex;
      } else {
        const activeSlots = normalizeEnabledCareSlots(s.enabledSlots);
        const pos = slotKind ? activeSlots.indexOf(slotKind) : s.queueIndex;
        nextIdx = ((pos >= 0 ? pos : s.queueIndex) + 1) % activeSlots.length;
      }
      if (slotKind) {
        nextLast = slotKind;
      }
    }

    saveCarePersistedState({
      queueIndex: nextIdx,
      lastSlotKind: nextLast,
      history: nextHistory,
      dailyStats: nextDailyStats,
    });

    set({
      queueIndex: nextIdx,
      lastSlotKind: nextLast,
      recentOutcomes: nextOutcomes,
      history: nextHistory,
      dailyStats: nextDailyStats,
      ...(resetFocusTimer
        ? {
            activeFocusSeconds: 0,
            isDue: false,
            snoozedUntilMs: 0,
          }
        : {}),
    });

    return { rewarded: rewardCheck.rewarded, rewardReason: rewardCheck.reason };
  },

  recordArenaSeriesCompletedInCare: (dateKey = getDateKey()) => {
    const s = get();
    const nextDailyStats = updateDailyStats(s.dailyStats, dateKey, (cur) => ({
      ...cur,
      arenaSeriesCompleted: cur.arenaSeriesCompleted + 1,
    }));
    saveCarePersistedState({
      queueIndex: s.queueIndex,
      lastSlotKind: s.lastSlotKind,
      history: s.history,
      dailyStats: nextDailyStats,
    });
    set({ dailyStats: nextDailyStats });
  },

  getCareStatsSummary: (days = 7) => summarizeCareStats(get().dailyStats, days),

  getDailyCareStats: (dateKey: string) =>
    get().dailyStats[dateKey]
      ? normalizeDailyStats(get().dailyStats[dateKey])
      : createEmptyDailyStats(),

  snoozeCareBreak: (minutes = 5) => {
    set({
      isDue: false,
      snoozedUntilMs: Date.now() + Math.max(1, minutes) * 60_000,
    });
  },

  setCarePreferences: (patch) => {
    const s = get();
    const nextPrefs: PersistedCareRhythmPrefs = {
      mode: patch.mode ?? s.mode,
      intervalMinutes:
        patch.intervalMinutes !== undefined
          ? clampIntervalMinutes(patch.intervalMinutes)
          : s.intervalMinutes,
      enabledSlots:
        patch.enabledSlots !== undefined
          ? normalizeEnabledCareSlots(patch.enabledSlots)
          : s.enabledSlots,
    };
    saveCarePrefs(nextPrefs);
    set(nextPrefs);
  },

  resetFocusTimer: () => {
    set({
      activeFocusSeconds: 0,
      isDue: false,
      snoozedUntilMs: 0,
    });
  },
}));
