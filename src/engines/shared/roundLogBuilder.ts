import type { GameRoundLogItem } from '../../core/contracts/solutionLog.contract';

export const MAX_WRONG_ATTEMPTS_PER_ROUND = 10;

export interface RoundAccumulatorRecord {
  roundId: string;
  roundIndex: number;
  promptText: string;
  expectedAnswer: string;
  lastChosenAnswer?: string;
  wrongAttempts: string[];
  attemptsCount: number;
  hintUsed: boolean;
  practicalOutcome?: string;
  storyNote?: string;
}

export interface RoundLogInputSpec {
  roundId: string;
  roundIndex: number;
  promptText: string;
  expectedAnswer: string;
  fallbackUserAnswer?: string;
  practicalOutcome?: string;
  storyNote?: string;
}

export interface RoundLogAccumulator {
  recordWrong: (params: {
    roundId: string;
    roundIndex: number;
    promptText: string;
    expectedAnswer: string;
    wrongAnswer: string;
    hintUsed?: boolean;
    practicalOutcome?: string;
  }) => void;
  recordCorrect: (params: {
    roundId: string;
    roundIndex: number;
    promptText: string;
    expectedAnswer: string;
    chosenAnswer: string;
    hintUsed?: boolean;
    practicalOutcome?: string;
    storyNote?: string;
  }) => void;
  markHintUsed: (roundId: string) => void;
  markSeriesRestarted: () => void;
  hasSeriesRestarted: () => boolean;
  getWrongCount: (roundId: string) => number;
  buildRoundsLog: (specs: RoundLogInputSpec[]) => GameRoundLogItem[];
}

export function formatWrongAttemptLabel(actual: unknown): string {
  if (actual === undefined || actual === null) return '';
  if (typeof actual === 'string') return actual.trim().slice(0, 120);
  if (typeof actual === 'number' || typeof actual === 'boolean') return String(actual);
  if (Array.isArray(actual)) {
    return actual
      .slice(0, 6)
      .map((item) => formatWrongAttemptLabel(item))
      .filter(Boolean)
      .join(', ')
      .slice(0, 120);
  }
  if (typeof actual === 'object') {
    const rec = actual as Record<string, unknown>;
    if (typeof rec.x === 'number' && typeof rec.y === 'number') {
      return `(${rec.x}; ${rec.y})`;
    }
    if (typeof rec.text === 'string') {
      return rec.text.slice(0, 120);
    }
    if (typeof rec.id === 'string' && typeof rec.basket === 'string') {
      return `${rec.id} → ${rec.basket}`;
    }
    if (typeof rec.currentState === 'string' && typeof rec.tempC === 'number') {
      return `${rec.currentState} (${rec.tempC} °C)`;
    }
    if (typeof rec.century === 'number') {
      return `${rec.century} ст. ${rec.era === 'bc' ? 'до н. е.' : 'н. е.'}`;
    }
    try {
      return JSON.stringify(actual).slice(0, 120);
    } catch {
      return '';
    }
  }
  return '';
}

export function createRoundLogAccumulator(): RoundLogAccumulator {
  const records = new Map<string, RoundAccumulatorRecord>();
  let seriesRestarted = false;

  const ensureRecord = (
    roundId: string,
    roundIndex: number,
    promptText: string,
    expectedAnswer: string
  ): RoundAccumulatorRecord => {
    const existing = records.get(roundId);
    if (existing) {
      if (promptText) existing.promptText = promptText;
      if (expectedAnswer) existing.expectedAnswer = expectedAnswer;
      return existing;
    }
    const created: RoundAccumulatorRecord = {
      roundId,
      roundIndex,
      promptText,
      expectedAnswer,
      wrongAttempts: [],
      attemptsCount: 0,
      hintUsed: false,
    };
    records.set(roundId, created);
    return created;
  };

  return {
    recordWrong({
      roundId,
      roundIndex,
      promptText,
      expectedAnswer,
      wrongAnswer,
      hintUsed,
      practicalOutcome,
    }) {
      const rec = ensureRecord(roundId, roundIndex, promptText, expectedAnswer);
      const label = String(wrongAnswer || '').trim().slice(0, 120);
      if (label && rec.wrongAttempts.length < MAX_WRONG_ATTEMPTS_PER_ROUND) {
        rec.wrongAttempts.push(label);
      }
      rec.attemptsCount += 1;
      if (hintUsed) rec.hintUsed = true;
      if (practicalOutcome) rec.practicalOutcome = practicalOutcome;
    },

    recordCorrect({
      roundId,
      roundIndex,
      promptText,
      expectedAnswer,
      chosenAnswer,
      hintUsed,
      practicalOutcome,
      storyNote,
    }) {
      const rec = ensureRecord(roundId, roundIndex, promptText, expectedAnswer);
      rec.lastChosenAnswer = String(chosenAnswer || expectedAnswer || 'Виконано').slice(0, 160);
      rec.attemptsCount += 1;
      if (hintUsed) rec.hintUsed = true;
      if (practicalOutcome) rec.practicalOutcome = practicalOutcome;
      if (storyNote) rec.storyNote = storyNote;
    },

    markHintUsed(roundId) {
      const rec = records.get(roundId);
      if (rec) rec.hintUsed = true;
    },

    markSeriesRestarted() {
      seriesRestarted = true;
    },

    hasSeriesRestarted() {
      return seriesRestarted;
    },

    getWrongCount(roundId) {
      return records.get(roundId)?.wrongAttempts.length ?? 0;
    },

    buildRoundsLog(specs) {
      return specs.map((spec) => {
        const rec = records.get(spec.roundId);
        const wrongAttempts = rec
          ? rec.wrongAttempts.slice(0, MAX_WRONG_ATTEMPTS_PER_ROUND)
          : [];
        const attempts = Math.max(wrongAttempts.length + 1, rec?.attemptsCount ?? 1);
        const storyNote =
          spec.storyNote ||
          rec?.storyNote ||
          (seriesRestarted ? 'Успішно після повернення серії на початок' : undefined);

        return {
          roundIndex: spec.roundIndex,
          promptText: (spec.promptText || rec?.promptText || `Раунд ${spec.roundIndex + 1}`).slice(0, 300),
          userAnswer: (
            rec?.lastChosenAnswer ||
            spec.fallbackUserAnswer ||
            spec.expectedAnswer ||
            'Виконано'
          ).slice(0, 160),
          expectedAnswer: (spec.expectedAnswer || rec?.expectedAnswer || '—').slice(0, 160),
          wrongAttempts,
          attempts,
          firstTry: wrongAttempts.length === 0,
          hintUsed: Boolean(rec?.hintUsed),
          practicalOutcome: spec.practicalOutcome || rec?.practicalOutcome,
          storyNote,
        };
      });
    },
  };
}
