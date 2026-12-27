import type { ErrorResetPolicy } from '../shared/errorProgressPolicy';
import type { RoundLogAccumulator } from '../shared/roundLogBuilder';
import type { GameRoundLogItem } from '../../core/contracts/solutionLog.contract';

export interface SorterBasketSpec {
  id: string;
  label: string;
  symbol?: string;
}

export interface SorterItemSpec {
  id: string;
  text: string;
  targetBasketId?: string;
}

export interface SorterProtocolStepSpec {
  id: string;
  text: string;
  hint?: string;
}

export function deterministicShuffleItems<T extends { id: string }>(arr: T[], seedStr: string): T[] {
  if (arr.length <= 1) return [...arr];
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const nextRand = () => {
    hash = (hash + 0x6d2b79f5) | 0;
    let t = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const isAlreadySolved = copy.every((item, idx) => item.id === arr[idx].id);
  if (isAlreadySolved && copy.length >= 2) {
    [copy[0], copy[copy.length - 1]] = [copy[copy.length - 1], copy[0]];
  }
  return copy;
}

export interface BasketsVerifyOutcome {
  status: 'incomplete' | 'correct' | 'wrong';
  nextAssignments: Record<string, string | null>;
  nextMismatchedIds: string[];
  clearSelection: boolean;
  feedback: string;
  wrongItems: SorterItemSpec[];
  unassignedCount: number;
}

export function evaluateBasketsVerification(
  assignments: Record<string, string | null>,
  basketItems: SorterItemSpec[],
  errorPolicy: ErrorResetPolicy
): BasketsVerifyOutcome {
  const unassigned = basketItems.filter((it) => !assignments[it.id]);
  if (unassigned.length > 0) {
    return {
      status: 'incomplete',
      nextAssignments: assignments,
      nextMismatchedIds: [],
      clearSelection: false,
      feedback: `💡 Спочатку розподіліть усі картки по категоріях (залишилось: ${unassigned.length}).`,
      wrongItems: [],
      unassignedCount: unassigned.length,
    };
  }

  const wrong = basketItems.filter((it) => assignments[it.id] !== it.targetBasketId);
  if (wrong.length === 0) {
    return {
      status: 'correct',
      nextAssignments: assignments,
      nextMismatchedIds: [],
      clearSelection: false,
      feedback: `🎯 Бездоганно! Усі ${basketItems.length} карток розподілено правильно.`,
      wrongItems: [],
      unassignedCount: 0,
    };
  }

  const correctCount = basketItems.length - wrong.length;
  const wrongIdSet = new Set(wrong.map((w) => w.id));

  if (errorPolicy === 'restart_sequence_on_error') {
    const emptyMap: Record<string, string | null> = {};
    basketItems.forEach((it) => {
      emptyMap[it.id] = null;
    });
    return {
      status: 'wrong',
      nextAssignments: emptyMap,
      nextMismatchedIds: [],
      clearSelection: true,
      feedback: `⚠️ Помилка на розподілі (правильно ${correctCount} з ${basketItems.length}) — у поглибленому режимі проходимо серію без збоїв із початку.`,
      wrongItems: wrong,
      unassignedCount: 0,
    };
  }

  if (errorPolicy === 'keep_progress_reset_streak') {
    const nextAssignments = { ...assignments };
    wrongIdSet.forEach((id) => {
      nextAssignments[id] = null;
    });
    return {
      status: 'wrong',
      nextAssignments,
      nextMismatchedIds: wrong.map((w) => w.id),
      clearSelection: true,
      feedback: `⚠️ Вірні картки збережено (${correctCount} з ${basketItems.length}), а помилкові повернено до списку для виправлення.`,
      wrongItems: wrong,
      unassignedCount: 0,
    };
  }

  return {
    status: 'wrong',
    nextAssignments: assignments,
    nextMismatchedIds: wrong.map((w) => w.id),
    clearSelection: false,
    feedback: `⚠️ Правильно визначено ${correctCount} з ${basketItems.length} карток. Перегляньте картки, позначені знаком ⚠.`,
    wrongItems: wrong,
    unassignedCount: 0,
  };
}

export interface ProtocolVerifyOutcome<T extends SorterProtocolStepSpec> {
  status: 'correct' | 'wrong';
  nextOrderedSteps: T[];
  nextMismatchedIds: string[];
  clearSelection: boolean;
  feedback: string;
  wrongStepIds: string[];
}

export function evaluateProtocolVerification<T extends SorterProtocolStepSpec>(
  orderedSteps: T[],
  targetProtocolSteps: T[],
  errorPolicy: ErrorResetPolicy
): ProtocolVerifyOutcome<T> {
  const wrongStepIds: string[] = [];
  orderedSteps.forEach((st, idx) => {
    if (targetProtocolSteps[idx]?.id !== st.id) {
      wrongStepIds.push(st.id);
    }
  });

  if (wrongStepIds.length === 0) {
    return {
      status: 'correct',
      nextOrderedSteps: orderedSteps,
      nextMismatchedIds: [],
      clearSelection: false,
      feedback: `🎯 Протокол зібрано у правильній послідовності (${orderedSteps.length} кроків)!`,
      wrongStepIds: [],
    };
  }

  const rightCount = orderedSteps.length - wrongStepIds.length;
  if (errorPolicy === 'restart_sequence_on_error') {
    return {
      status: 'wrong',
      nextOrderedSteps: deterministicShuffleItems(
        targetProtocolSteps,
        targetProtocolSteps.map((s) => s.id).join('|')
      ),
      nextMismatchedIds: [],
      clearSelection: true,
      feedback: `⚠️ Помилка на позиції кроку (${rightCount} з ${orderedSteps.length} вірно) — у поглибленому режимі проходимо серію без збоїв із початку.`,
      wrongStepIds,
    };
  }

  return {
    status: 'wrong',
    nextOrderedSteps: orderedSteps,
    nextMismatchedIds: wrongStepIds,
    clearSelection: false,
    feedback: `⚠️ На правильному місці зараз ${rightCount} з ${orderedSteps.length} кроків. Використовуйте ↑ / ↓ або перетягування, щоб виправити порядок.`,
    wrongStepIds,
  };
}

export interface SorterSubmitPayload {
  completed: boolean;
  score: number;
  missedItems: string[];
  roundsLog: GameRoundLogItem[];
  practicalTotals: Record<string, string | number>;
  assignments?: Record<string, string | null>;
  orderedIds?: string[];
}

export function buildBasketsVerifyResultWithHistory(
  assignments: Record<string, string | null>,
  basketItems: SorterItemSpec[],
  baskets: SorterBasketSpec[],
  errorPolicy: ErrorResetPolicy,
  accumulator?: RoundLogAccumulator
): { outcome: BasketsVerifyOutcome; submitPayload?: SorterSubmitPayload } {
  const outcome = evaluateBasketsVerification(assignments, basketItems, errorPolicy);
  const labelFor = (basketId?: string | null) =>
    baskets.find((b) => b.id === basketId)?.label || basketId || '—';

  if (outcome.status === 'wrong') {
    if (errorPolicy === 'restart_sequence_on_error') {
      accumulator?.markSeriesRestarted();
    }
    outcome.wrongItems.forEach((w) => {
      const idx = basketItems.findIndex((it) => it.id === w.id);
      accumulator?.recordWrong({
        roundId: w.id,
        roundIndex: Math.max(0, idx),
        promptText: w.text,
        expectedAnswer: labelFor(w.targetBasketId),
        wrongAnswer: labelFor(assignments[w.id]),
      });
    });
    return { outcome };
  }

  if (outcome.status === 'correct') {
    basketItems.forEach((it, idx) => {
      accumulator?.recordCorrect({
        roundId: it.id,
        roundIndex: idx,
        promptText: it.text,
        expectedAnswer: labelFor(it.targetBasketId),
        chosenAnswer: labelFor(assignments[it.id]),
      });
    });
    const roundsLog = accumulator
      ? accumulator.buildRoundsLog(
          basketItems.map((it, idx) => ({
            roundId: it.id,
            roundIndex: idx,
            promptText: it.text,
            expectedAnswer: labelFor(it.targetBasketId),
            fallbackUserAnswer: labelFor(assignments[it.id]),
          }))
        )
      : basketItems.map((it, idx) => ({
          roundIndex: idx,
          promptText: it.text,
          userAnswer: labelFor(assignments[it.id]),
          expectedAnswer: labelFor(it.targetBasketId),
          wrongAttempts: [],
          attempts: 1,
          firstTry: true,
        }));
    const firstTryCount = roundsLog.filter((r) => r.firstTry).length;
    const totalWrong = roundsLog.reduce((sum, r) => sum + (r.wrongAttempts?.length || 0), 0);
    const score = Math.max(20, 100 - totalWrong * 10);
    const missedItems = roundsLog.filter((r) => !r.firstTry).map((r) => r.promptText);

    return {
      outcome,
      submitPayload: {
        completed: true,
        score,
        missedItems,
        roundsLog,
        practicalTotals: {
          'Карток у сортуванні': basketItems.length,
          'З першої спроби': `${firstTryCount}/${basketItems.length}`,
        },
        assignments,
      },
    };
  }

  return { outcome };
}

export function buildProtocolVerifyResultWithHistory<T extends SorterProtocolStepSpec>(
  orderedSteps: T[],
  targetProtocolSteps: T[],
  errorPolicy: ErrorResetPolicy,
  accumulator?: RoundLogAccumulator
): { outcome: ProtocolVerifyOutcome<T>; submitPayload?: SorterSubmitPayload } {
  const outcome = evaluateProtocolVerification(orderedSteps, targetProtocolSteps, errorPolicy);

  if (outcome.status === 'wrong') {
    if (errorPolicy === 'restart_sequence_on_error') {
      accumulator?.markSeriesRestarted();
    }
    targetProtocolSteps.forEach((expectedStep, idx) => {
      const placed = orderedSteps[idx];
      if (placed && placed.id !== expectedStep.id) {
        accumulator?.recordWrong({
          roundId: expectedStep.id,
          roundIndex: idx,
          promptText: `Крок ${idx + 1}: ${expectedStep.text}`,
          expectedAnswer: `Позиція ${idx + 1}: ${expectedStep.text}`,
          wrongAnswer: `Поставлено: ${placed.text}`,
        });
      }
    });
    return { outcome };
  }

  targetProtocolSteps.forEach((expectedStep, idx) => {
    const placed = orderedSteps[idx];
    accumulator?.recordCorrect({
      roundId: expectedStep.id,
      roundIndex: idx,
      promptText: `Крок ${idx + 1}: ${expectedStep.text}`,
      expectedAnswer: `Позиція ${idx + 1}: ${expectedStep.text}`,
      chosenAnswer: `Позиція ${idx + 1}: ${placed?.text || expectedStep.text}`,
    });
  });

  const roundsLog = accumulator
    ? accumulator.buildRoundsLog(
        targetProtocolSteps.map((st, idx) => ({
          roundId: st.id,
          roundIndex: idx,
          promptText: `Крок ${idx + 1}: ${st.text}`,
          expectedAnswer: `Позиція ${idx + 1}: ${st.text}`,
          fallbackUserAnswer: `Позиція ${idx + 1}: ${orderedSteps[idx]?.text || st.text}`,
        }))
      )
    : targetProtocolSteps.map((st, idx) => ({
        roundIndex: idx,
        promptText: `Крок ${idx + 1}: ${st.text}`,
        userAnswer: `Позиція ${idx + 1}: ${orderedSteps[idx]?.text || st.text}`,
        expectedAnswer: `Позиція ${idx + 1}: ${st.text}`,
        wrongAttempts: [],
        attempts: 1,
        firstTry: true,
      }));
  const firstTryCount = roundsLog.filter((r) => r.firstTry).length;
  const totalWrong = roundsLog.reduce((sum, r) => sum + (r.wrongAttempts?.length || 0), 0);
  const score = Math.max(20, 100 - totalWrong * 10);
  const missedItems = roundsLog.filter((r) => !r.firstTry).map((r) => r.promptText);

  return {
    outcome,
    submitPayload: {
      completed: true,
      score,
      missedItems,
      roundsLog,
      practicalTotals: {
        'Кроків у протоколі': targetProtocolSteps.length,
        'З першої спроби': `${firstTryCount}/${targetProtocolSteps.length}`,
      },
      orderedIds: orderedSteps.map((s) => s.id),
    },
  };
}
