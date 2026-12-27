import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import {
  type ErrorPolicyConfigLike,
  resolveErrorResetPolicy,
  stableConfigSignature,
} from '../shared/errorProgressPolicy';
import {
  createRoundLogAccumulator,
  type RoundLogAccumulator,
} from '../shared/roundLogBuilder';
import type { GameRoundLogItem } from '../../core/contracts/solutionLog.contract';

export interface SandboxGameRound {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  hint?: string;
}

export interface SandboxGameBridgeConfig extends ErrorPolicyConfigLike {
  gameTitle?: string;
  instruction?: string;
  rounds?: SandboxGameRound[];
  items?: Array<{
    id?: string;
    prompt?: string;
    question?: string;
    options?: string[];
    correctIndex?: number;
    answer?: string;
    hint?: string;
  }>;
  targetScorePct?: number;
}

function buildFallbackRounds(chapterTitle: string, subjectKey: string): SandboxGameRound[] {
  if (subjectKey === 'math') {
    return [
      {
        id: 'sg_m1',
        prompt: 'Знайдіть значення виразу: 25% від 80 = ?',
        options: ['15', '20', '25', '40'],
        correctIndex: 1,
        hint: '25% — це чверть числа (поділіть 80 на 4).',
      },
      {
        id: 'sg_m2',
        prompt: 'Якщо швидкість 60 км/год, скільки км пройде тіло за 2,5 год?',
        options: ['120 км', '150 км', '180 км', '135 км'],
        correctIndex: 1,
        hint: 'S = v · t = 60 · 2,5.',
      },
      {
        id: 'sg_m3',
        prompt: 'Периметр квадрата зі стороною 9 см дорівнює:',
        options: ['18 см', '27 см', '36 см', '81 см'],
        correctIndex: 2,
        hint: 'У квадрата 4 рівні сторони: P = 4 · a.',
      },
    ];
  }
  if (subjectKey === 'ukrainian' || subjectKey === 'literature') {
    return [
      {
        id: 'sg_u1',
        prompt: 'У якому слові на місці пропуску пишеться «е» (перевіряємо наголосом)?',
        options: ['з..мля', 'к..лимок', 'т..хий', 'ч..тати'],
        correctIndex: 0,
        hint: 'Доберіть перевірне слово з наголошеним звуком: зе́млі.',
      },
      {
        id: 'sg_u2',
        prompt: 'Який художній засіб у вислові «золота осінь»?',
        options: ['Епітет', 'Порівняння', 'Дієслово', 'Діалог'],
        correctIndex: 0,
        hint: 'Образне, художнє означення предмета називається епітетом.',
      },
      {
        id: 'sg_u3',
        prompt: 'Яким знаком відокремлюємо однорідні члени без сполучника?',
        options: ['Комою', 'Знаком питання', 'Дефісом', 'Крапкою в середині'],
        correctIndex: 0,
        hint: 'Між однорідними членами без сполучників ставимо кому.',
      },
    ];
  }
  return [
    {
      id: 'sg_g1',
      prompt: `Тема «${chapterTitle}»: оберіть правильну стратегію роботи з матеріалом`,
      options: [
        'Перевіряти факт та умову задачі перед висновком',
        'Обирати перший-ліпший варіант навмання',
        'Пропускати одиниці вимірювання',
        'Ігнорувати підказки та теорію',
      ],
      correctIndex: 0,
      hint: 'Уважна перевірка умови й фактів гарантує точний результат.',
    },
    {
      id: 'sg_g2',
      prompt: 'Що допомагає краще закріпити нове поняття у грі?',
      options: [
        'Пояснити правило своїми словами на прикладі',
        'Запам’ятати лише колір кнопки',
        'Не читати запитання до кінця',
        'Натискати варіанти по черзі без перевірки',
      ],
      correctIndex: 0,
      hint: 'Осмислений приклад закріплює навичку надовго.',
    },
  ];
}

export interface SandboxPlayState {
  roundIdx: number;
  score: number;
  streak: number;
  missedIds: string[];
  isFinished: boolean;
}

export interface SandboxChoiceResult {
  nextState: SandboxPlayState;
  isCorrect: boolean;
  isCompleted: boolean;
  feedback: string;
  hintText?: string;
  roundsLog?: GameRoundLogItem[];
  practicalTotals?: Record<string, string | number>;
}

export function evaluateSandboxRoundChoice(
  state: SandboxPlayState,
  rounds: SandboxGameRound[],
  optIdx: number,
  errorPolicy: ReturnType<typeof resolveErrorResetPolicy>,
  topicLabel: string,
  accumulator?: RoundLogAccumulator
): SandboxChoiceResult {
  const activeRound = rounds[state.roundIdx];
  if (!activeRound || state.isFinished) {
    return { nextState: state, isCorrect: false, isCompleted: state.isFinished, feedback: '' };
  }

  const expectedLabel = activeRound.options[activeRound.correctIndex] || '—';
  const chosenLabel = activeRound.options[optIdx] || String(optIdx);

  if (optIdx === activeRound.correctIndex) {
    const nextStreak = state.streak + 1;
    const points = 10 + (nextStreak > 1 ? 5 : 0);
    const nextScore = state.score + points;

    accumulator?.recordCorrect({
      roundId: activeRound.id,
      roundIndex: state.roundIdx,
      promptText: activeRound.prompt,
      expectedAnswer: expectedLabel,
      chosenAnswer: chosenLabel,
    });

    if (state.roundIdx + 1 >= rounds.length) {
      const roundsLog = accumulator?.buildRoundsLog(
        rounds.map((r, idx) => ({
          roundId: r.id,
          roundIndex: idx,
          promptText: r.prompt,
          expectedAnswer: r.options[r.correctIndex] || '—',
          fallbackUserAnswer: idx === state.roundIdx ? chosenLabel : r.options[r.correctIndex],
        }))
      );
      const firstTryCount = roundsLog ? roundsLog.filter((r) => r.firstTry).length : rounds.length;
      const practicalTotals: Record<string, string | number> = {
        'Питань у серії': rounds.length,
        'З першої спроби': `${firstTryCount}/${rounds.length}`,
        'Набрано очок': nextScore,
      };

      return {
        nextState: {
          roundIdx: state.roundIdx,
          score: nextScore,
          streak: nextStreak,
          missedIds: state.missedIds,
          isFinished: true,
        },
        isCorrect: true,
        isCompleted: true,
        feedback: `🏆 Рейд завершено! Рахунок: ${nextScore} очок (серія ×${nextStreak}). Тему «${topicLabel}» закріплено!`,
        roundsLog,
        practicalTotals,
      };
    }

    return {
      nextState: {
        roundIdx: state.roundIdx + 1,
        score: nextScore,
        streak: nextStreak,
        missedIds: state.missedIds,
        isFinished: false,
      },
      isCorrect: true,
      isCompleted: false,
      feedback: `✅ Влучно! +${points} очок · Серія ×${nextStreak}. Наступний раунд →`,
    };
  }

  accumulator?.recordWrong({
    roundId: activeRound.id,
    roundIndex: state.roundIdx,
    promptText: activeRound.prompt,
    expectedAnswer: expectedLabel,
    wrongAnswer: chosenLabel,
  });

  const nextMissedIds = state.missedIds.includes(activeRound.id)
    ? state.missedIds
    : [...state.missedIds, activeRound.id];
  const hintText = activeRound.hint || 'Перевірте ключове правило теми й спробуйте ще раз.';

  if (errorPolicy === 'restart_sequence_on_error') {
    accumulator?.markSeriesRestarted();
    const failedStep = state.roundIdx + 1;
    const resetMessage = `Помилка на кроці ${failedStep} — у поглибленому режимі проходимо серію без збоїв із початку. ${hintText}`;
    return {
      nextState: {
        roundIdx: 0,
        score: 0,
        streak: 0,
        missedIds: nextMissedIds,
        isFinished: false,
      },
      isCorrect: false,
      isCompleted: false,
      feedback: `⚠️ ${resetMessage}`,
      hintText: resetMessage,
    };
  }

  return {
    nextState: {
      roundIdx: state.roundIdx,
      score: state.score,
      streak: errorPolicy === 'keep_progress_reset_streak' ? 0 : state.streak,
      missedIds: nextMissedIds,
      isFinished: false,
    },
    isCorrect: false,
    isCompleted: false,
    feedback: `⚠️ Майже! ${hintText}`,
    hintText,
  };
}

export const SandboxGameBridgeEngine: React.FC<EngineProps<SandboxGameBridgeConfig>> = ({
  config,
  topicPayload,
  paletteMode = 'combine_theme',
  onWrongAttempt,
  onSubmitAnswer,
  onStateChange,
  isReadOnly = false,
}) => {
  const configSignature = useMemo(
    () =>
      stableConfigSignature({
        gameTitle: config.gameTitle,
        instruction: config.instruction,
        rounds: config.rounds,
        items: config.items,
        targetScorePct: config.targetScorePct,
        chapterId: topicPayload?.chapterId,
        subjectKey: topicPayload?.subjectKey,
      }),
    [
      config.gameTitle,
      config.instruction,
      config.rounds,
      config.items,
      config.targetScorePct,
      topicPayload?.chapterId,
      topicPayload?.subjectKey,
    ]
  );

  const errorPolicy = resolveErrorResetPolicy(config);

  const rounds = useMemo<SandboxGameRound[]>(() => {
    if (Array.isArray(config.rounds) && config.rounds.length > 0) {
      return config.rounds.map((r, idx) => ({
        id: r.id || `r_${idx}`,
        prompt: r.prompt,
        options: Array.isArray(r.options) ? r.options : [],
        correctIndex: typeof r.correctIndex === 'number' ? r.correctIndex : 0,
        hint: r.hint,
      }));
    }
    if (Array.isArray(config.items) && config.items.length > 0) {
      return config.items.map((it, idx) => {
        const opts =
          Array.isArray(it.options) && it.options.length >= 2
            ? it.options
            : [String(it.answer || 'Правильно'), 'Помилкове твердження'];
        return {
          id: it.id || `it_${idx}`,
          prompt: it.prompt || it.question || `Раунд ${idx + 1}`,
          options: opts,
          correctIndex: typeof it.correctIndex === 'number' ? it.correctIndex : 0,
          hint: it.hint,
        };
      });
    }
    return buildFallbackRounds(
      topicPayload?.chapterTitle || 'Тематичний бліц',
      topicPayload?.subjectKey || 'general'
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configSignature, topicPayload?.chapterTitle, topicPayload?.subjectKey]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isFinished, setIsFinished] = useState(false);
  const attemptHistoryRef = useRef<RoundLogAccumulator>(createRoundLogAccumulator());

  useEffect(() => {
    attemptHistoryRef.current = createRoundLogAccumulator();
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setMissedIds([]);
    setFeedback(null);
    setIsFinished(false);
  }, [configSignature]);

  useEffect(() => {
    onStateChange?.({ roundIdx, totalRounds: rounds.length, score, streak, isFinished });
  }, [roundIdx, rounds.length, score, streak, isFinished, onStateChange]);

  const activeRound = rounds[roundIdx];
  const useNativePalette = paletteMode === 'native_game';

  const handleChooseOption = (optIdx: number) => {
    if (isReadOnly || isFinished || !activeRound) return;
    const result = evaluateSandboxRoundChoice(
      { roundIdx, score, streak, missedIds, isFinished },
      rounds,
      optIdx,
      errorPolicy,
      topicPayload?.chapterTitle || config.gameTitle || 'уроку',
      attemptHistoryRef.current
    );
    setRoundIdx(result.nextState.roundIdx);
    setScore(result.nextState.score);
    setStreak(result.nextState.streak);
    setMissedIds(result.nextState.missedIds);
    setIsFinished(result.nextState.isFinished);
    setFeedback(result.feedback);

    if (result.isCorrect) {
      if (result.isCompleted) {
        onSubmitAnswer?.({
          score: result.nextState.score,
          completed: true,
          missedItems: result.nextState.missedIds,
          roundsLog: result.roundsLog,
          practicalTotals: result.practicalTotals,
        });
      }
    } else {
      onWrongAttempt?.({
        signature: `sandbox_${activeRound.id}_opt_${optIdx}`,
        expected: activeRound.options[activeRound.correctIndex],
        actual: activeRound.options[optIdx],
        misconceptionHint: result.hintText,
      });
    }
  };

  const handleRestart = () => {
    attemptHistoryRef.current = createRoundLogAccumulator();
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setMissedIds([]);
    setFeedback(null);
    setIsFinished(false);
  };

  return (
    <div
      className={`sandbox-bridge-shell p-3 sm:p-4 rounded-[var(--radius-md)] border-2 space-y-3 transition-colors ${
        useNativePalette ? 'sandbox-bridge-shell--focus' : ''
      }`}
      data-palette-mode={paletteMode}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
        <div className="space-y-0.5 min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wide flex flex-wrap items-center gap-1.5">
            <span aria-hidden="true">{useNativePalette ? '🎯' : '🕹️'}</span>
            <span>{config.gameTitle || topicPayload?.chapterTitle || 'Тематична міні-гра'}</span>
            {useNativePalette && (
              <span className="text-[11px] font-bold normal-case opacity-85">· Фокус</span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {config.instruction ||
              'Швидкий ігровий тренажер за поточною темою. Обирайте точні відповіді для комбо-бонусів.'}
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
          <span>
            Раунд {Math.min(roundIdx + 1, rounds.length)}/{rounds.length}
          </span>
          <span>·</span>
          <span>⚡ {score} оч.</span>
          {streak > 1 && <span>· 🔥 ×{streak}</span>}
        </div>
      </div>

      {!isFinished && activeRound ? (
        <div className="space-y-2.5">
          <div
            className={`sandbox-bridge-prompt p-3 rounded-[var(--radius-sm)] border text-sm font-bold leading-snug ${
              useNativePalette ? 'sandbox-bridge-prompt--focus' : ''
            }`}
          >
            {activeRound.prompt}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeRound.options.map((opt, idx) => (
              <button
                key={`${activeRound.id}_${idx}`}
                type="button"
                disabled={isReadOnly}
                onClick={() => handleChooseOption(idx)}
                className={`sandbox-bridge-option px-3 py-2.5 rounded-[var(--radius-sm)] border-2 text-left text-xs font-bold cursor-pointer ${
                  useNativePalette ? 'sandbox-bridge-option--focus' : ''
                }`}
              >
                <span className="font-mono opacity-75 mr-1.5">{idx + 1}.</span>
                {opt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="sandbox-bridge-summary flex flex-wrap items-center justify-between gap-2 p-3 rounded-[var(--radius-sm)] border">
          <span className="text-xs font-bold">
            Зібрано {score} очок · Помилок у спробі: {missedIds.length}
          </span>
          {!isReadOnly && (
            <Button type="button" size="sm" variant="outline" onClick={handleRestart}>
              ↺ Зіграти ще раз
            </Button>
          )}
        </div>
      )}

      {feedback && (
        <div
          className={`status-panel text-xs ${
            isFinished
              ? 'status-panel--success'
              : feedback.startsWith('⚠️')
              ? 'status-panel--warning'
              : 'status-panel--neutral'
          }`}
        >
          {feedback}
        </div>
      )}
    </div>
  );
};
