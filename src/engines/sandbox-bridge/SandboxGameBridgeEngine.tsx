import React, { useEffect, useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';

export interface SandboxGameRound {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  hint?: string;
}

export interface SandboxGameBridgeConfig {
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

export const SandboxGameBridgeEngine: React.FC<EngineProps<SandboxGameBridgeConfig>> = ({
  config,
  topicPayload,
  paletteMode = 'combine_theme',
  onWrongAttempt,
  onSubmitAnswer,
  onStateChange,
  isReadOnly = false,
}) => {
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
        const opts = Array.isArray(it.options) && it.options.length >= 2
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
  }, [config.rounds, config.items, topicPayload?.chapterTitle, topicPayload?.subjectKey]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setMissedIds([]);
    setFeedback(null);
    setIsFinished(false);
  }, [config, topicPayload?.chapterId]);

  useEffect(() => {
    onStateChange?.({ roundIdx, totalRounds: rounds.length, score, streak, isFinished });
  }, [roundIdx, rounds.length, score, streak, isFinished, onStateChange]);

  const activeRound = rounds[roundIdx];
  const useNativePalette = paletteMode === 'native_game';

  const handleChooseOption = (optIdx: number) => {
    if (isReadOnly || isFinished || !activeRound) return;
    if (optIdx === activeRound.correctIndex) {
      const nextStreak = streak + 1;
      const points = 10 + (nextStreak > 1 ? 5 : 0);
      const nextScore = score + points;
      setScore(nextScore);
      setStreak(nextStreak);

      if (roundIdx + 1 >= rounds.length) {
        setIsFinished(true);
        setFeedback(
          `🏆 Рейд завершено! Рахунок: ${nextScore} очок (серія ×${nextStreak}). Тему «${
            topicPayload?.chapterTitle || config.gameTitle || 'уроку'
          }» закріплено!`
        );
        onSubmitAnswer?.({
          score: nextScore,
          completed: true,
          missedItems: missedIds,
        });
      } else {
        setRoundIdx((i) => i + 1);
        setFeedback(`✅ Влучно! +${points} очок · Серія ×${nextStreak}. Наступний раунд →`);
      }
    } else {
      setStreak(0);
      setMissedIds((prev) => (prev.includes(activeRound.id) ? prev : [...prev, activeRound.id]));
      const hintText = activeRound.hint || 'Перевірте ключове правило теми й спробуйте ще раз.';
      setFeedback(`⚠️ Майже! ${hintText}`);
      onWrongAttempt?.({
        signature: `sandbox_${activeRound.id}_opt_${optIdx}`,
        expected: activeRound.options[activeRound.correctIndex],
        actual: activeRound.options[optIdx],
        misconceptionHint: hintText,
      });
    }
  };

  const handleRestart = () => {
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setMissedIds([]);
    setFeedback(null);
    setIsFinished(false);
  };

  return (
    <div
      className={`p-3 sm:p-4 rounded-[var(--radius-md)] border-2 space-y-3 transition-colors ${
        useNativePalette
          ? 'bg-slate-900 text-slate-100 border-indigo-400'
          : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)]'
      }`}
      data-palette-mode={paletteMode}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-current/15">
        <div className="space-y-0.5 min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wide flex items-center gap-1.5">
            <span aria-hidden="true">🕹️</span>
            <span>{config.gameTitle || topicPayload?.chapterTitle || 'Тематична міні-гра'}</span>
          </div>
          <p className="text-[11px] opacity-80">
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
            className={`p-3 rounded-[var(--radius-sm)] border text-sm font-bold leading-snug ${
              useNativePalette
                ? 'bg-slate-800 border-indigo-500/50 text-white'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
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
                className={`px-3 py-2.5 rounded-[var(--radius-sm)] border-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                  useNativePalette
                    ? 'bg-slate-800 hover:bg-indigo-600 border-indigo-400/40 text-slate-100'
                    : 'bg-[var(--surface-alt)] hover:bg-[var(--hl-bg)] border-[var(--border)] hover:border-[var(--accent)] text-[var(--text)]'
                }`}
              >
                <span className="font-mono opacity-75 mr-1.5">{idx + 1}.</span>
                {opt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[var(--radius-sm)] border border-current/20">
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
