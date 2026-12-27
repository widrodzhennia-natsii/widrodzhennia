import { create } from 'zustand';
import { readJson, removeStorageKey, writeJson } from '../storage/safeLocalStorage';
import type { ReflectionSummarySpec } from '../contracts/canvasGame.contract';
import type {
  GameRoundLogItem,
  SolutionLogEntry,
  SolutionLogSourceKind,
  SolutionStoryContext,
} from '../contracts/solutionLog.contract';
import { sanitizeReflectionSummary } from '../pedagogy/reflectionSummarySanitizer';

const SOLUTION_LOG_STORAGE_KEY = 'edu_solution_log_v1';
const CREDITED_VARIANTS_KEY = 'edu_solution_log_credited_v1';
export const MAX_SOLUTION_LOG_ENTRIES = 450;
const MAX_CREDITED_VARIANTS = 800;

function sanitizeStoryContext(ctx?: SolutionStoryContext): SolutionStoryContext | undefined {
  if (!ctx) return undefined;
  const cleanIll =
    ctx.illustration &&
    (!ctx.illustration.src || !String(ctx.illustration.src).startsWith('data:'))
      ? ctx.illustration
      : ctx.illustration
      ? { ...ctx.illustration, src: undefined }
      : undefined;

  return {
    ...(ctx.location ? { location: String(ctx.location).slice(0, 120) } : {}),
    ...(ctx.characterName ? { characterName: String(ctx.characterName).slice(0, 80) } : {}),
    ...(ctx.roleLine ? { roleLine: String(ctx.roleLine).slice(0, 220) } : {}),
    ...(ctx.illustrationRef ? { illustrationRef: String(ctx.illustrationRef).slice(0, 120) } : {}),
    ...(cleanIll ? { illustration: cleanIll } : {}),
  };
}

export function compactSolutionLogEntries(entries: SolutionLogEntry[]): SolutionLogEntry[] {
  const sorted = [...entries].sort((a, b) => b.timestamp - a.timestamp);
  const sliced = sorted.slice(0, MAX_SOLUTION_LOG_ENTRIES);
  return sliced.map((e) => ({
    ...e,
    promptText: String(e.promptText || '').slice(0, 600),
    userAnswer: String(e.userAnswer || '').slice(0, 200),
    expectedAnswer: String(e.expectedAnswer || '').slice(0, 200),
    wrongAttempts: Array.isArray(e.wrongAttempts)
      ? e.wrongAttempts.map((w) => String(w).slice(0, 120)).slice(0, 10)
      : [],
    storyContext: sanitizeStoryContext(e.storyContext),
    practicalOutcome: e.practicalOutcome ? String(e.practicalOutcome).slice(0, 180) : undefined,
    reflectionSummary: sanitizeReflectionSummary(e.reflectionSummary),
  }));
}

function loadEntriesFromStorage(): SolutionLogEntry[] {
  const parsed = readJson<unknown>(SOLUTION_LOG_STORAGE_KEY, []);
  return Array.isArray(parsed) ? compactSolutionLogEntries(parsed) : [];
}

function persistEntriesToStorage(entries: SolutionLogEntry[]): void {
  const res = writeJson(SOLUTION_LOG_STORAGE_KEY, entries);
  if (!res.ok) {
    // Fallback: compact further if storage quota is tight
    const trimmed = entries.slice(0, Math.min(180, entries.length));
    writeJson(SOLUTION_LOG_STORAGE_KEY, trimmed);
  }
}

function loadCreditedVariants(): Record<string, number> {
  const parsed = readJson<unknown>(CREDITED_VARIANTS_KEY, {});
  return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
}

function persistCreditedVariants(map: Record<string, number>): void {
  const keys = Object.keys(map);
  const trimmed =
    keys.length > MAX_CREDITED_VARIANTS
      ? Object.fromEntries(
          keys
            .sort((a, b) => (map[b] || 0) - (map[a] || 0))
            .slice(0, MAX_CREDITED_VARIANTS)
            .map((k) => [k, map[k]])
        )
      : map;
  writeJson(CREDITED_VARIANTS_KEY, trimmed);
}

export interface SolutionLogModalLaunchOptions {
  questId?: string;
  subjectId?: string;
  filterErrorsOnly?: boolean;
}

interface SolutionLogState {
  entries: SolutionLogEntry[];
  creditedVariants: Record<string, number>;
  wrongDrafts: Record<string, string[]>;
  isOpen: boolean;
  launchQuestId?: string;
  launchSubjectId?: string;
  launchErrorsOnly: boolean;

  openSolutionLog: (opts?: SolutionLogModalLaunchOptions) => void;
  closeSolutionLog: () => void;

  recordWrongInput: (draftKey: string, wrongRaw: string) => void;
  getWrongInputs: (draftKey: string) => string[];
  clearWrongInputs: (draftKey: string) => void;

  hasCreditedVariant: (variantKey: string) => boolean;
  markVariantsCredited: (variantKeys: string[]) => void;

  appendEntries: (items: Array<Omit<SolutionLogEntry, 'id' | 'timestamp'> & { timestamp?: number }>) => SolutionLogEntry[];
  clearAllLogs: () => void;
}

export function buildMiniGameRoundEntries(params: {
  gradeId: string;
  subjectId: string;
  questId: string;
  questTitle: string;
  stepId: string;
  stepIndex?: number;
  variantNonce: number;
  storyContext?: SolutionStoryContext;
  roundsLog?: GameRoundLogItem[];
  score?: number;
  missedItems?: string[];
  fallbackWrongAttempts?: string[];
  fallbackPrompt: string;
  practicalTotals?: Record<string, string | number>;
  reflectionSummary?: ReflectionSummarySpec;
}): Array<Omit<SolutionLogEntry, 'id' | 'timestamp'>> {
  const {
    gradeId,
    subjectId,
    questId,
    questTitle,
    stepId,
    stepIndex,
    variantNonce,
    storyContext,
    roundsLog,
    score,
    missedItems,
    fallbackWrongAttempts,
    fallbackPrompt,
    practicalTotals,
    reflectionSummary,
  } = params;

  const cleanReflection = sanitizeReflectionSummary(reflectionSummary);

  if (Array.isArray(roundsLog) && roundsLog.length > 0) {
    return roundsLog.map((r, idx) => ({
      gradeId,
      subjectId,
      questId,
      questTitle,
      stepId,
      stepIndex,
      variantKey: `${questId}::${stepId}::v${variantNonce}::r${r.roundIndex ?? idx}`,
      sourceKind: 'mini_game_round' as SolutionLogSourceKind,
      promptText: r.promptText || `${fallbackPrompt} (Раунд ${idx + 1})`,
      userAnswer: r.userAnswer || 'Виконано',
      wrongAttempts: Array.isArray(r.wrongAttempts) ? r.wrongAttempts.slice(0, 10) : [],
      expectedAnswer: r.expectedAnswer || r.userAnswer || '—',
      attempts: Math.max(1, r.attempts || (Array.isArray(r.wrongAttempts) ? r.wrongAttempts.length + 1 : 1)),
      firstTry: Boolean(r.firstTry),
      hintLevelUsed: r.hintUsed ? 1 : 0,
      storyContext: r.storyNote
        ? { ...storyContext, roleLine: r.storyNote }
        : storyContext,
      practicalOutcome: r.practicalOutcome,
      practicalTotals: idx === roundsLog.length - 1 ? practicalTotals : undefined,
      reflectionSummary: idx === roundsLog.length - 1 ? cleanReflection : undefined,
    }));
  }

  const wrongSet = new Set<string>();
  if (Array.isArray(missedItems)) {
    missedItems.forEach((item) => {
      const clean = String(item || '').trim();
      if (clean) wrongSet.add(clean);
    });
  }
  if (Array.isArray(fallbackWrongAttempts)) {
    fallbackWrongAttempts.forEach((item) => {
      const clean = String(item || '').trim();
      if (clean) wrongSet.add(clean);
    });
  }
  const wrongList = Array.from(wrongSet).slice(0, 10);
  const cleanFirstTry = wrongList.length === 0 && (score === undefined || score >= 95);
  return [
    {
      gradeId,
      subjectId,
      questId,
      questTitle,
      stepId,
      stepIndex,
      variantKey: `${questId}::${stepId}::v${variantNonce}`,
      sourceKind: 'mini_game_round',
      promptText: fallbackPrompt,
      userAnswer: score !== undefined ? `Результат: ${Math.round(score)}%` : 'Пройдено',
      wrongAttempts: wrongList,
      expectedAnswer: '100% точність',
      attempts: wrongList.length + 1,
      firstTry: cleanFirstTry,
      storyContext,
      practicalTotals,
      reflectionSummary: cleanReflection,
    },
  ];
}

export const useSolutionLogStore = create<SolutionLogState>((set, get) => ({
  entries: loadEntriesFromStorage(),
  creditedVariants: loadCreditedVariants(),
  wrongDrafts: {},
  isOpen: false,
  launchQuestId: undefined,
  launchSubjectId: undefined,
  launchErrorsOnly: false,

  openSolutionLog: (opts) =>
    set({
      isOpen: true,
      launchQuestId: opts?.questId,
      launchSubjectId: opts?.subjectId,
      launchErrorsOnly: Boolean(opts?.filterErrorsOnly),
    }),

  closeSolutionLog: () => set({ isOpen: false }),

  recordWrongInput: (draftKey, wrongRaw) => {
    const clean = String(wrongRaw || '').trim();
    if (!draftKey || !clean) return;
    set((state) => {
      const prev = state.wrongDrafts[draftKey] || [];
      const next = [...prev, clean.slice(0, 120)].slice(-10);
      return {
        wrongDrafts: {
          ...state.wrongDrafts,
          [draftKey]: next,
        },
      };
    });
  },

  getWrongInputs: (draftKey) => get().wrongDrafts[draftKey] || [],

  clearWrongInputs: (draftKey) =>
    set((state) => {
      if (!state.wrongDrafts[draftKey]) return state;
      const next = { ...state.wrongDrafts };
      delete next[draftKey];
      return { wrongDrafts: next };
    }),

  hasCreditedVariant: (variantKey) => Boolean(get().creditedVariants[variantKey]),

  markVariantsCredited: (variantKeys) => {
    if (!variantKeys.length) return;
    set((state) => {
      const now = Date.now();
      const next = { ...state.creditedVariants };
      variantKeys.forEach((k) => {
        if (k) next[k] = now;
      });
      persistCreditedVariants(next);
      return { creditedVariants: next };
    });
  },

  appendEntries: (items) => {
    const baseTs = Date.now();
    const created: SolutionLogEntry[] = items.map((item, idx) => ({
      ...item,
      id: `slog_${baseTs}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: item.timestamp ?? baseTs + idx,
      wrongAttempts: Array.isArray(item.wrongAttempts) ? item.wrongAttempts : [],
      attempts: Math.max(1, item.attempts || 1),
    }));

    set((state) => {
      const merged = compactSolutionLogEntries([...created, ...state.entries]);
      persistEntriesToStorage(merged);
      return { entries: merged };
    });

    return created;
  },

  clearAllLogs: () => {
    removeStorageKey(SOLUTION_LOG_STORAGE_KEY);
    removeStorageKey(CREDITED_VARIANTS_KEY);
    set({ entries: [], creditedVariants: {}, wrongDrafts: {} });
  },
}));
