import { create } from 'zustand';
import {
  db,
  StoredConceptMastery,
  StoredMisconceptionRecord,
} from '../storage/db';
import {
  computeNextMasteryScore,
} from '../pedagogy/conceptMasteryEngine';
import { canonicalizeSubjectRef } from '../pedagogy/subjectIdentity';
import {
  INITIAL_HYDRATION,
  createHydrationError,
  type HydrationStatus,
} from '../storage/hydrationState';

interface MasteryStoreState {
  conceptMastery: Record<string, StoredConceptMastery>;
  misconceptions: StoredMisconceptionRecord[];
  hydrated: boolean;
  hydrationStatus: HydrationStatus;
  hydrationError: string | null;
  hydrateMastery: () => Promise<void>;
  retryHydration: () => Promise<void>;
  recordConceptAttempt: (params: {
    conceptId: string;
    conceptLabel: string;
    subjectId: string;
    gradeId?: string;
    isCorrect: boolean;
    firstTryClean: boolean;
    hintUsed: boolean;
    responseMs?: number;
  }) => Promise<StoredConceptMastery>;
  seedDiagnosticMastery: (
    entries: Array<{
      conceptId: string;
      conceptLabel: string;
      subjectId: string;
      isCorrect: boolean;
    }>
  ) => Promise<void>;
  recordMisconceptionHit: (params: {
    misconceptionTag: string;
    title: string;
    explanation: string;
    subjectId: string;
    gradeId?: string;
    conceptId?: string;
    sampleWrongAnswer?: string;
  }) => Promise<StoredMisconceptionRecord>;
  toggleMisconceptionResolved: (id: string) => Promise<void>;
}

export const useMasteryStore = create<MasteryStoreState>((set, get) => ({
  conceptMastery: {},
  misconceptions: [],
  hydrated: false,
  hydrationStatus: INITIAL_HYDRATION.status,
  hydrationError: INITIAL_HYDRATION.error,

  hydrateMastery: async () => {
    const status = get().hydrationStatus;
    if (status === 'ready' || status === 'loading') return;
    set({ hydrationStatus: 'loading', hydrationError: null });
    try {
      const [masteryRows, miscRows] = await Promise.all([
        db.getAllConceptMastery(),
        db.getAllMisconceptionLogs(),
      ]);
      const masteryMap: Record<string, StoredConceptMastery> = {};
      masteryRows.forEach((row) => {
        masteryMap[row.conceptId] = row;
      });
      set({
        conceptMastery: masteryMap,
        misconceptions: miscRows,
        hydrated: true,
        hydrationStatus: 'ready',
        hydrationError: null,
      });
    } catch (err) {
      set({
        hydrated: false,
        hydrationStatus: 'error',
        hydrationError: createHydrationError(
          err,
          'Не вдалося завантажити дані прогресу з локального сховища.'
        ),
      });
    }
  },

  retryHydration: async () => {
    set({ hydrated: false, hydrationStatus: 'idle', hydrationError: null });
    await get().hydrateMastery();
  },

  recordConceptAttempt: async (params) => {
    if (get().hydrationStatus === 'idle') {
      await get().hydrateMastery();
    }
    const prev = get().conceptMastery[params.conceptId];
    const now = Date.now();
    const nextScore = computeNextMasteryScore({
      prevScore: prev?.masteryScore,
      isCorrect: params.isCorrect,
      firstTryClean: params.firstTryClean,
      hintUsed: params.hintUsed,
      responseMs: params.responseMs,
    });

    const attemptsCount = (prev?.attemptsCount || 0) + 1;
    const prevAvg = prev?.avgResponseMs || 0;
    const sampleMs = Math.max(500, Math.min(300_000, params.responseMs || 15_000));
    const avgResponseMs =
      prev && prev.attemptsCount > 0
        ? Math.round((prevAvg * prev.attemptsCount + sampleMs) / attemptsCount)
        : Math.round(sampleMs);

    const ref = canonicalizeSubjectRef(params.subjectId, params.gradeId);
    const updated: StoredConceptMastery = {
      conceptId: params.conceptId,
      conceptLabel: params.conceptLabel || prev?.conceptLabel || params.conceptId,
      subjectId: ref.subjectKey,
      gradeId: ref.gradeId ?? prev?.gradeId,
      masteryScore: nextScore,
      attemptsCount,
      firstTrySuccessCount:
        (prev?.firstTrySuccessCount || 0) + (params.isCorrect && params.firstTryClean ? 1 : 0),
      hintsUsedCount: (prev?.hintsUsedCount || 0) + (params.hintUsed ? 1 : 0),
      avgResponseMs,
      lastPracticedAt: now,
    };

    set((state) => ({
      conceptMastery: {
        ...state.conceptMastery,
        [updated.conceptId]: updated,
      },
    }));

    try {
      await db.upsertConceptMastery(updated);
    } catch {
      // Non-blocking IndexedDB fallback
    }
    return updated;
  },

  seedDiagnosticMastery: async (entries) => {
    if (get().hydrationStatus === 'idle') {
      await get().hydrateMastery();
    }
    const now = Date.now();
    const updates: Record<string, StoredConceptMastery> = {};

    for (const entry of entries) {
      const prev = get().conceptMastery[entry.conceptId];
      const diagScore = entry.isCorrect
        ? Math.max(prev?.masteryScore ?? 0, 0.86)
        : Math.min(prev?.masteryScore ?? 0.25, 0.25);

      const ref = canonicalizeSubjectRef(entry.subjectId);
      const record: StoredConceptMastery = {
        conceptId: entry.conceptId,
        conceptLabel: entry.conceptLabel,
        subjectId: ref.subjectKey,
        gradeId: ref.gradeId ?? prev?.gradeId,
        masteryScore: diagScore,
        attemptsCount: (prev?.attemptsCount || 0) + 1,
        firstTrySuccessCount: (prev?.firstTrySuccessCount || 0) + (entry.isCorrect ? 1 : 0),
        hintsUsedCount: prev?.hintsUsedCount || 0,
        avgResponseMs: prev?.avgResponseMs || 12_000,
        lastPracticedAt: now,
      };
      updates[entry.conceptId] = record;
      try {
        await db.upsertConceptMastery(record);
      } catch {
        // Safe fallback
      }
    }

    set((state) => ({
      conceptMastery: {
        ...state.conceptMastery,
        ...updates,
      },
    }));
  },

  recordMisconceptionHit: async (params) => {
    if (get().hydrationStatus === 'idle') {
      await get().hydrateMastery();
    }
    const ref = canonicalizeSubjectRef(params.subjectId, params.gradeId);
    const id = `${ref.subjectKey}::${params.misconceptionTag}`;
    const existing = get().misconceptions.find((m) => m.id === id);
    const updated: StoredMisconceptionRecord = {
      id,
      misconceptionTag: params.misconceptionTag,
      title: params.title,
      explanation: params.explanation,
      subjectId: ref.subjectKey,
      gradeId: ref.gradeId ?? existing?.gradeId,
      conceptId: params.conceptId || existing?.conceptId,
      occurrences: (existing?.occurrences || 0) + 1,
      resolved: false,
      lastSeenAt: Date.now(),
      sampleWrongAnswer: params.sampleWrongAnswer || existing?.sampleWrongAnswer,
    };

    set((state) => ({
      misconceptions: [
        updated,
        ...state.misconceptions.filter((m) => m.id !== id),
      ],
    }));

    try {
      await db.upsertMisconceptionLog(updated);
    } catch {
      // Safe fallback
    }
    return updated;
  },

  toggleMisconceptionResolved: async (id) => {
    const target = get().misconceptions.find((m) => m.id === id);
    if (!target) return;
    const updated: StoredMisconceptionRecord = {
      ...target,
      resolved: !target.resolved,
    };
    set((state) => ({
      misconceptions: state.misconceptions.map((m) => (m.id === id ? updated : m)),
    }));
    try {
      await db.upsertMisconceptionLog(updated);
    } catch {
      // Safe fallback
    }
  },
}));
