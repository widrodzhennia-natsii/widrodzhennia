import React, { useEffect, useState } from 'react';
import { normalizeMathExpressionDecimals } from '../../../core/math/decimalNormalization';
import { Button } from '../../../components/ui/Button';
import type { LessonTrainerItem } from './lessonTrainerQueue';

interface CoopLessonTrainerPanelProps {
  trainerQueue: LessonTrainerItem[];
  effectiveNavigator: string;
  effectivePilot: string;
  onRecordAttempt: (params: {
    conceptId: string;
    conceptLabel: string;
    subjectId: string;
    isCorrect: boolean;
    firstTryClean: boolean;
    hintUsed: boolean;
  }) => Promise<unknown> | void;
  onRewardCollaboration: (points: number) => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const CoopLessonTrainerPanel: React.FC<CoopLessonTrainerPanelProps> = ({
  trainerQueue,
  effectiveNavigator,
  effectivePilot,
  onRecordAttempt,
  onRewardCollaboration,
  onNotify,
}) => {
  const [trainerIdx, setTrainerIdx] = useState(0);
  const [trainerTextAnswer, setTrainerTextAnswer] = useState('');
  const [trainerChoiceAnswer, setTrainerChoiceAnswer] = useState('');
  const [trainerFeedback, setTrainerFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const activeTrainerItem = trainerQueue[trainerIdx % Math.max(1, trainerQueue.length)];

  useEffect(() => {
    setTrainerTextAnswer('');
    setTrainerChoiceAnswer('');
    setTrainerFeedback(null);
  }, [trainerIdx]);

  const handleSubmitTrainer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrainerItem) return;
    const userVal =
      activeTrainerItem.kind === 'choices' ? trainerChoiceAnswer.trim() : trainerTextAnswer.trim();
    if (!userVal) return;

    const normUser = normalizeMathExpressionDecimals(userVal).toLowerCase();
    const normExpected = normalizeMathExpressionDecimals(activeTrainerItem.expectedAnswer).toLowerCase();
    const ok = normUser === normExpected;

    void onRecordAttempt({
      conceptId: activeTrainerItem.conceptId,
      conceptLabel: activeTrainerItem.conceptLabel,
      subjectId: activeTrainerItem.subjectId,
      isCorrect: ok,
      firstTryClean: ok,
      hintUsed: false,
    });

    if (ok) {
      setTrainerFeedback({
        ok: true,
        text: 'Чудова командна робота! Вектор майстерності оновлено, +4 до співпраці.',
      });
      onRewardCollaboration(4);
      onNotify('✅ Завдання тренажера виконано разом!', 'success');
    } else {
      setTrainerFeedback({
        ok: false,
        text: `Поки не збігається. Попросіть Штурмана (${effectiveNavigator}) озвучити крок №1 із картки ліворуч.`,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="font-extrabold text-sm text-[var(--primary-dark)]">
            🎯 Сімейний тренажер за програмою уроків
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Штурман ({effectiveNavigator}) бачить покроковий розбір теми, а Пілот ({effectivePilot}) вводить відповідь.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {trainerQueue.map((item, idx) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={idx === trainerIdx % Math.max(1, trainerQueue.length) ? 'accent' : 'outline'}
              onClick={() => setTrainerIdx(idx)}
            >
              #{idx + 1} · {item.masteryPct}%
            </Button>
          ))}
        </div>
      </div>

      {activeTrainerItem ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <div className="card space-y-3 bg-[var(--surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <span className="font-extrabold text-xs sm:text-sm text-[var(--primary-dark)]">
                🧭 Штурман ({effectiveNavigator}) · Опорні кроки
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] text-[var(--hl-text)] tabular-nums">
                Майстерність: {activeTrainerItem.masteryPct}%
              </span>
            </div>

            <div className="text-xs font-extrabold text-[var(--text)]">
              Тема: {activeTrainerItem.chapterTitle} ({activeTrainerItem.conceptLabel})
            </div>

            <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-[var(--text)] leading-relaxed">
              {activeTrainerItem.navigatorBreakdown.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>

            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs">
              <strong>Підказка для наведення (не читайте відповідь одразу):</strong>{' '}
              {activeTrainerItem.navigatorHint}
            </div>
          </div>

          <form
            onSubmit={handleSubmitTrainer}
            className="card space-y-3 flex flex-col justify-between bg-[var(--surface)]"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
                <span className="font-extrabold text-xs sm:text-sm text-[var(--primary-dark)]">
                  🚀 Пілот ({effectivePilot}) · Ввід рішення
                </span>
              </div>

              <p className="text-xs sm:text-sm font-bold text-[var(--text)] leading-relaxed">
                {activeTrainerItem.pilotQuestion}
              </p>

              {activeTrainerItem.kind === 'choices' && activeTrainerItem.options ? (
                <div className="grid grid-cols-1 gap-2">
                  {activeTrainerItem.options.map((opt, idx) => (
                    <Button
                      key={opt}
                      type="button"
                      size="sm"
                      variant={trainerChoiceAnswer === opt ? 'primary' : 'outline'}
                      onClick={() => setTrainerChoiceAnswer(opt)}
                      className="justify-start text-left"
                    >
                      <span className="font-mono mr-1.5">{String.fromCharCode(65 + idx)}.</span>
                      <span>{opt}</span>
                    </Button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  value={trainerTextAnswer}
                  onChange={(e) => setTrainerTextAnswer(e.target.value)}
                  placeholder="Введіть відповідь..."
                  className="input-field py-2 text-sm w-full"
                />
              )}

              {trainerFeedback && (
                <div
                  className={`status-panel text-xs ${
                    trainerFeedback.ok ? 'status-panel--success' : 'status-panel--warning'
                  }`}
                >
                  {trainerFeedback.text}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
              <Button type="submit" variant="primary" size="sm">
                ✅ Перевірити відповідь
              </Button>
              {trainerQueue.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTrainerIdx((i) => (i + 1) % trainerQueue.length)}
                >
                  Наступне завдання →
                </Button>
              )}
            </div>
          </form>
        </div>
      ) : (
        <div className="p-4 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border)] rounded-[var(--radius-sm)]">
          Поки немає завдань для тренажера — пройдіть будь-який урок, щоб сформувати персональну чергу.
        </div>
      )}
    </div>
  );
};
