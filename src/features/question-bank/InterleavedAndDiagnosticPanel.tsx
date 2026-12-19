import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { RichBlockText } from '../../components/ui/RichBlockText';
import { MathExpressionInput } from '../../components/learning/MathExpressionInput';
import { areMathAnswersEquivalent } from '../../core/math/mathEquivalence';
import { diagnoseTaskMisconception } from '../../core/pedagogy/conceptMasteryEngine';
import { useMasteryStore } from '../../core/state/useMasteryStore';
import {
  resolveDisplayHeadline,
  resolveDisplaySubjectTitle,
} from '../../core/pedagogy/microFeedDisplayLabels';
import { BankExercise, BankTheoryRule } from './parametricTemplates';
import { splitFormulaSegments } from '../../core/utils/formatMathAndNewlines';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';

interface InterleavingPracticePanelProps {
  exercises: BankExercise[];
  theoryRules: BankTheoryRule[];
  subjectId: string;
  reverseMode: boolean;
}

function pickInterleavedSet(exercises: BankExercise[], seedOffset: number): BankExercise[] {
  if (exercises.length <= 6) return exercises;
  const byChapter = new Map<string, BankExercise[]>();
  exercises.forEach((ex) => {
    const key = ex.chapterId || ex.chapterTitle;
    const list = byChapter.get(key) || [];
    list.push(ex);
    byChapter.set(key, list);
  });

  const groups = Array.from(byChapter.values());
  const picked: BankExercise[] = [];
  let round = 0;

  while (picked.length < 6 && round < 4) {
    for (let g = 0; g < groups.length && picked.length < 6; g++) {
      const group = groups[(g + seedOffset) % groups.length];
      const item = group[(round + seedOffset) % group.length];
      if (item && !picked.some((p) => p.id === item.id)) {
        picked.push(item);
      }
    }
    round += 1;
  }
  return picked;
}

function buildMethodChoices(
  target: BankExercise,
  allExercises: BankExercise[],
  theoryRules: BankTheoryRule[]
): Array<{ label: string; isCorrect: boolean }> {
  const matchingRule = theoryRules.find(
    (r) => r.chapterTitle === target.chapterTitle && r.formula
  );
  const firstFormulaPart = target.formulaText
    ? stripInlineMarkup(splitFormulaSegments(target.formulaText)[0] || '')
    : '';
  const correctLabel = firstFormulaPart
    ? `${target.chapterTitle} (${firstFormulaPart})`
    : matchingRule?.formula
    ? `${target.chapterTitle} (${stripInlineMarkup(matchingRule.formula)})`
    : target.chapterTitle;

  const distractors: string[] = [];
  const otherChapters = Array.from(
    new Set(allExercises.map((e) => e.chapterTitle).filter((c) => c !== target.chapterTitle))
  );
  otherChapters.slice(0, 2).forEach((ch) => {
    const altRule = theoryRules.find((r) => r.chapterTitle === ch && r.formula);
    distractors.push(altRule?.formula ? `${ch} (${altRule.formula})` : ch);
  });

  if (distractors.length < 2) {
    const genericFallbacks = [
      'Комбіноване правило іншого розділу',
      'Оцінка ймовірності або середніх величин',
    ];
    for (const fb of genericFallbacks) {
      if (distractors.length >= 2) break;
      if (fb !== correctLabel) distractors.push(fb);
    }
  }

  const all = [
    { label: correctLabel, isCorrect: true },
    ...distractors.slice(0, 2).map((label) => ({ label, isCorrect: false })),
  ];
  // Deterministic shuffle based on exercise id length
  const shift = target.id.length % all.length;
  return [...all.slice(shift), ...all.slice(0, shift)];
}

export const InterleavingPracticePanel: React.FC<InterleavingPracticePanelProps> = ({
  exercises,
  theoryRules,
  subjectId,
  reverseMode,
}) => {
  const [mixRound, setMixRound] = useState(0);
  const [methodUnlocked, setMethodUnlocked] = useState<Record<string, boolean>>({});
  const [methodFeedback, setMethodFeedback] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [results, setResults] = useState<
    Record<string, { status: 'correct' | 'wrong'; message: string }>
  >({});

  const { recordConceptAttempt, recordMisconceptionHit } = useMasteryStore();

  const interleaved = useMemo(
    () => pickInterleavedSet(exercises, mixRound),
    [exercises, mixRound]
  );

  const distinctTopicCount = useMemo(
    () => new Set(interleaved.map((e) => e.chapterTitle)).size,
    [interleaved]
  );

  const checkExercise = (ex: BankExercise, chosenOptionIdx?: number) => {
    const conceptId = ex.conceptId || `${subjectId}.${ex.id}`;
    const conceptLabel = ex.conceptLabel || ex.title;

    if (ex.kind === 'quiz' && ex.options && chosenOptionIdx !== undefined) {
      const opt = ex.options[chosenOptionIdx];
      const isCorrect = Boolean(opt?.isCorrect);
      setDrafts((prev) => ({ ...prev, [ex.id]: String(chosenOptionIdx) }));
      if (isCorrect) {
        setResults((prev) => ({
          ...prev,
          [ex.id]: { status: 'correct', message: '✅ Вірно! Навичку зафіксовано у профілі майстерності.' },
        }));
        void recordConceptAttempt({
          conceptId,
          conceptLabel,
          subjectId,
          isCorrect: true,
          firstTryClean: !results[ex.id],
          hintUsed: false,
        });
      } else {
        const diag = diagnoseTaskMisconception({
          step: { ...ex, options: ex.options },
          selectedOptionIndex: chosenOptionIdx,
        });
        const msg = diag
          ? `🔎 ${diag.title}: ${diag.explanation}`
          : '⚠️ Перевірте умову та обраний метод.';
        setResults((prev) => ({ ...prev, [ex.id]: { status: 'wrong', message: msg } }));
        void recordConceptAttempt({
          conceptId,
          conceptLabel,
          subjectId,
          isCorrect: false,
          firstTryClean: false,
          hintUsed: false,
        });
        if (diag) {
          void recordMisconceptionHit({
            misconceptionTag: diag.misconceptionTag,
            title: diag.title,
            explanation: diag.explanation,
            subjectId,
            conceptId,
            sampleWrongAnswer: diag.sampleWrongAnswer,
          });
        }
      }
      return;
    }

    const expected = reverseMode && ex.inverseAnswer ? ex.inverseAnswer : ex.answer || '';
    const activeUnit = reverseMode && ex.inverseAnswer ? ex.inverseUnit || ex.unit : ex.unit;
    const actual = (drafts[ex.id] || '').trim();
    const isCorrect =
      actual !== '' && areMathAnswersEquivalent(actual, expected, undefined, activeUnit);

    if (isCorrect) {
      setResults((prev) => ({
        ...prev,
        [ex.id]: { status: 'correct', message: '✅ Точно! Навичку зафіксовано у профілі майстерності.' },
      }));
      void recordConceptAttempt({
        conceptId,
        conceptLabel,
        subjectId,
        isCorrect: true,
        firstTryClean: !results[ex.id],
        hintUsed: false,
      });
    } else {
      const diag = diagnoseTaskMisconception({
        step: ex,
        submittedRaw: actual,
        expectedAnswer: expected,
      });
      const msg = diag
        ? `🔎 ${diag.title}: ${diag.explanation}`
        : '⚠️ Значення не збігається. Перевірте формулу та обчислення.';
      setResults((prev) => ({ ...prev, [ex.id]: { status: 'wrong', message: msg } }));
      void recordConceptAttempt({
        conceptId,
        conceptLabel,
        subjectId,
        isCorrect: false,
        firstTryClean: false,
        hintUsed: false,
      });
      if (diag) {
        void recordMisconceptionHit({
          misconceptionTag: diag.misconceptionTag,
          title: diag.title,
          explanation: diag.explanation,
          subjectId,
          conceptId,
          sampleWrongAnswer: actual,
        });
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--hl-bg)] border border-[var(--hl-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="space-y-0.5 flex-prose-safe">
          <div className="font-extrabold text-[var(--hl-text)]">
            🔀 Змішана практика (Interleaving) · {interleaved.length} задач із {distinctTopicCount} тем
          </div>
          <p className="text-[var(--text)] opacity-90">
            Спершу розпізнайте потрібне правило або тему, а потім розв’яжіть задачу — це тренує гнучкий вибір методу.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setMixRound((r) => r + 1);
            setMethodUnlocked({});
            setMethodFeedback({});
            setDrafts({});
            setResults({});
          }}
        >
          🔀 Інша мікс-підбірка
        </Button>
      </div>

      {interleaved.length === 0 ? (
        <div className="p-6 text-center rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
          Для цього предмета ще недостатньо завдань для змішаного набору.
        </div>
      ) : (
        interleaved.map((ex, idx) => {
          const isUnlocked = Boolean(methodUnlocked[ex.id]);
          const methodChoices = buildMethodChoices(ex, exercises, theoryRules);
          const isInverse = Boolean(reverseMode && ex.inversePrompt);
          const promptText = isInverse ? ex.inversePrompt! : ex.prompt;
          const activeUnit = isInverse ? ex.inverseUnit || ex.unit : ex.unit;
          const res = results[ex.id];

          return (
            <div
              key={`${mixRound}_${ex.id}`}
              className="p-4 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] shadow-card space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--text-muted)]">
                <span>
                  Мікс-задача #{idx + 1} · {isUnlocked ? ex.chapterTitle : 'Визначте метод до підказки'}
                </span>
                <span>{isUnlocked ? 'Крок 2: Розв’язання' : 'Крок 1: Розпізнавання методу'}</span>
              </div>

              <div className="text-xs sm:text-sm font-semibold text-[var(--text)] leading-relaxed">
                <RichBlockText text={promptText} />
              </div>

              {!isUnlocked ? (
                <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
                  <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                    🧭 Крок 1: Яке правило чи розділ тут варто застосувати?
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {methodChoices.map((mc, mIdx) => (
                      <button
                        key={mIdx}
                        type="button"
                        onClick={() => {
                          if (mc.isCorrect) {
                            setMethodUnlocked((prev) => ({ ...prev, [ex.id]: true }));
                            setMethodFeedback((prev) => ({
                              ...prev,
                              [ex.id]: '✅ Метод обрано влучно! Тепер обчисліть або оберіть відповідь.',
                            }));
                          } else {
                            setMethodFeedback((prev) => ({
                              ...prev,
                              [ex.id]: 'Погляньте на умову й одиниці вимірювання — тут пасує інше правило.',
                            }));
                          }
                        }}
                        className="p-2 text-left rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs font-bold cursor-pointer"
                      >
                        {mc.label}
                      </button>
                    ))}
                  </div>
                  {methodFeedback[ex.id] && (
                    <div className="text-[11px] font-bold text-[var(--text-muted)]">
                      {methodFeedback[ex.id]}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {methodFeedback[ex.id] && (
                    <div className="text-[11px] font-bold text-[var(--ok-text)]">
                      {methodFeedback[ex.id]}
                    </div>
                  )}

                  {ex.kind === 'numeric' ? (
                    <div className="flex flex-col sm:flex-row sm:items-start gap-2">
                      <MathExpressionInput
                        value={drafts[ex.id] || ''}
                        unit={activeUnit}
                        onChange={(next) =>
                          setDrafts((prev) => ({ ...prev, [ex.id]: next }))
                        }
                        onEnter={() => checkExercise(ex)}
                        placeholder="Введіть відповідь..."
                        ariaLabel={`Відповідь до задачі ${ex.title}`}
                      />
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => checkExercise(ex)}
                      >
                        Перевірити
                      </Button>
                    </div>
                  ) : (
                    ex.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ex.options.map((opt, oIdx) => {
                          const chosen = drafts[ex.id] === String(oIdx);
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => checkExercise(ex, oIdx)}
                              className={`p-2.5 text-left rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer ${
                                chosen
                                  ? opt.isCorrect
                                    ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                                    : 'bg-[var(--err-bg)] border-[var(--err-border)] text-[var(--err-text)]'
                                  : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                              }`}
                            >
                              <span className="font-mono mr-1.5">
                                {String.fromCharCode(65 + oIdx)}.
                              </span>
                              <RichBlockText text={opt.text} />
                            </button>
                          );
                        })}
                      </div>
                    )
                  )}

                  {res && (
                    <div
                      className={`status-panel text-xs font-bold ${
                        res.status === 'correct'
                          ? 'status-panel--success'
                          : 'status-panel--warning'
                      }`}
                    >
                      {res.message}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};

interface DiagnosticCheckInPanelProps {
  exercises: BankExercise[];
  subjectId: string;
  chapterIdsOrder: string[];
  onJumpToChapter?: (chapterIndex: number) => void;
}

interface DiagnosticAnswerRecord {
  exercise: BankExercise;
  isCorrect: boolean;
  skipped: boolean;
}

export const DiagnosticCheckInPanel: React.FC<DiagnosticCheckInPanelProps> = ({
  exercises,
  subjectId,
  chapterIdsOrder,
  onJumpToChapter,
}) => {
  const { seedDiagnosticMastery, recordMisconceptionHit } = useMasteryStore();

  const diagnosticItems = useMemo(() => {
    const picked: BankExercise[] = [];
    const seenChapters = new Set<string>();
    for (const ex of exercises) {
      if (ex.chapterId === 'parametric_generator') continue;
      if (!seenChapters.has(ex.chapterId)) {
        seenChapters.add(ex.chapterId);
        picked.push(ex);
      }
      if (picked.length >= 7) break;
    }
    if (picked.length < 5) {
      for (const ex of exercises) {
        if (!picked.some((p) => p.id === ex.id)) {
          picked.push(ex);
        }
        if (picked.length >= 6) break;
      }
    }
    return picked;
  }, [exercises]);

  const [stepIdx, setStepIdx] = useState(0);
  const [numericDraft, setNumericDraft] = useState('');
  const [records, setRecords] = useState<DiagnosticAnswerRecord[]>([]);
  const [finished, setFinished] = useState(false);

  const resetCheckIn = () => {
    setStepIdx(0);
    setNumericDraft('');
    setRecords([]);
    setFinished(false);
  };

  if (diagnosticItems.length === 0) {
    return (
      <div className="p-6 text-center rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)]">
        Для вхідного сканера прогалин у цьому предметі ще немає доступних перевірочних завдань.
      </div>
    );
  }

  const recordOutcome = (isCorrect: boolean, skipped: boolean, submittedRaw?: string, optIdx?: number) => {
    const current = diagnosticItems[stepIdx];
    const nextRecords = [...records, { exercise: current, isCorrect, skipped }];
    setRecords(nextRecords);
    setNumericDraft('');

    if (!isCorrect && !skipped) {
      const diag = diagnoseTaskMisconception({
        step: current,
        submittedRaw,
        selectedOptionIndex: optIdx,
        expectedAnswer: current.answer,
      });
      if (diag) {
        void recordMisconceptionHit({
          misconceptionTag: diag.misconceptionTag,
          title: diag.title,
          explanation: diag.explanation,
          subjectId,
          conceptId: current.conceptId,
          sampleWrongAnswer: submittedRaw,
        });
      }
    }

    if (stepIdx + 1 >= diagnosticItems.length) {
      setFinished(true);
      void seedDiagnosticMastery(
        nextRecords.map((r) => ({
          conceptId: r.exercise.conceptId || `${subjectId}.${r.exercise.id}`,
          conceptLabel: r.exercise.conceptLabel || r.exercise.title,
          subjectId,
          isCorrect: r.isCorrect,
        }))
      );
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  if (finished) {
    const mastered = records.filter((r) => r.isCorrect);
    const focusGaps = records.filter((r) => !r.isCorrect);

    return (
      <div className="p-4 sm:p-5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--primary-dark)]">
              🗺️ Персональна карта старту (Check-In завершено)
            </h3>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              Опановано: {mastered.length} з {records.length} · Профіль майстерності оновлено офлайн
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={resetCheckIn}>
            🔄 Пройти ще раз
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok-text)] space-y-2">
            <div className="text-xs font-extrabold">
              ✅ Опановані теми (повторити за бажанням)
            </div>
            {mastered.length === 0 ? (
              <p className="text-xs opacity-85">
                Поки не зафіксовано впевнених тем — почнемо послідовно з першого фокусу!
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {mastered.map((m) => (
                  <li key={m.exercise.id} className="font-bold">
                    ✓ {m.exercise.chapterTitle} — {m.exercise.title}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--text)] space-y-2">
            <div className="text-xs font-extrabold text-[var(--hl-text)]">
              🎯 Рекомендований фокус (виявлені прогалини)
            </div>
            {focusGaps.length === 0 ? (
              <p className="text-xs font-semibold">
                Усі діагностичні теми опановані впевнено! Можете одразу переходити до поглиблених задач.
              </p>
            ) : (
              <div className="space-y-2">
                {focusGaps.map((g) => {
                  const chIdx = chapterIdsOrder.indexOf(g.exercise.chapterId);
                  return (
                    <div
                      key={g.exercise.id}
                      className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex-prose-safe">
                        <div className="font-extrabold truncate">{g.exercise.chapterTitle}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {g.skipped ? 'Позначено для вивчення' : 'Потребує тренування'}
                        </div>
                      </div>
                      {onJumpToChapter && chIdx !== -1 && (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => onJumpToChapter(chIdx)}
                        >
                          Відкрити тему →
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const current = diagnosticItems[stepIdx];

  return (
    <div className="p-4 sm:p-5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] shadow-card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-extrabold text-[var(--primary-dark)]">
          🩺 Вхідний діагностичний Check-In ({stepIdx + 1}/{diagnosticItems.length})
        </span>
        <span className="text-[var(--text-muted)] font-semibold">{current.chapterTitle}</span>
      </div>

      <p className="text-[11px] text-[var(--text-muted)]">
        Коротка перевірка (3–5 хв), щоб пропустити вже відоме й сфокусуватися саме на важливих прогалинах.
      </p>

      <div className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-3">
        <div className="text-xs sm:text-sm font-bold text-[var(--text)] leading-relaxed">
          <RichBlockText text={current.prompt} />
        </div>

        {current.kind === 'numeric' ? (
          <div className="flex flex-col sm:flex-row sm:items-start gap-2">
            <MathExpressionInput
              value={numericDraft}
              unit={current.unit}
              onChange={(next) => setNumericDraft(next)}
              onEnter={() => {
                const ok =
                  numericDraft.trim() !== '' &&
                  areMathAnswersEquivalent(numericDraft, current.answer || '', undefined, current.unit);
                recordOutcome(ok, false, numericDraft);
              }}
              placeholder="Ваша відповідь..."
              ariaLabel="Відповідь на діагностичне завдання"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                const ok =
                  numericDraft.trim() !== '' &&
                  areMathAnswersEquivalent(numericDraft, current.answer || '', undefined, current.unit);
                recordOutcome(ok, false, numericDraft);
              }}
            >
              Відповісти →
            </Button>
          </div>
        ) : (
          current.options && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {current.options.map((opt, oIdx) => (
                <button
                  key={oIdx}
                  type="button"
                  onClick={() => recordOutcome(Boolean(opt.isCorrect), false, opt.text, oIdx)}
                  className="p-2.5 text-left rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs font-bold cursor-pointer"
                >
                  <span className="font-mono mr-1.5">{String.fromCharCode(65 + oIdx)}.</span>
                  <RichBlockText text={opt.text} />
                </button>
              ))}
            </div>
          )
        )}
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => recordOutcome(false, true)}
        >
          Поки не знаю / пропустити до фокусу →
        </Button>
      </div>
    </div>
  );
};

export const MisconceptionBankPanel: React.FC = () => {
  const { misconceptions, hydrateMastery, toggleMisconceptionResolved } = useMasteryStore();
  const [filter, setFilter] = useState<'active' | 'resolved' | 'all'>('active');

  useEffect(() => {
    void hydrateMastery();
  }, [hydrateMastery]);

  const filtered = useMemo(() => {
    return misconceptions.filter((m) => {
      if (filter === 'active') return !m.resolved;
      if (filter === 'resolved') return m.resolved;
      return true;
    });
  }, [misconceptions, filter]);

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--surface-alt)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <h3 className="font-extrabold text-[var(--primary-dark)]">
            ⚠️ Персональна шпаргалка уважності (Журнал оман)
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            Типові пастки мислення, зафіксовані під час розв’язання вправ, із точними поясненнями.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => setFilter('active')}
            className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
              filter === 'active'
                ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            До уваги
          </button>
          <button
            type="button"
            onClick={() => setFilter('resolved')}
            className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
              filter === 'resolved'
                ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Розібрані
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
              filter === 'all'
                ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Усі ({misconceptions.length})
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6 text-center rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)] font-semibold">
          {filter === 'active'
            ? 'Активних повторюваних оман поки немає — чудова уважність!'
            : 'Журнал оман у цьому фільтрі порожній.'}
        </div>
      ) : (
        filtered.map((item) => (
          <div
            key={item.id}
            className={`p-3.5 rounded-[var(--radius-md)] border space-y-2 ${
              item.resolved
                ? 'bg-[var(--surface-alt)] border-[var(--border)] opacity-80'
                : 'bg-[var(--surface)] border-[var(--color-warning-border)] shadow-card'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5 flex-prose-safe">
                <div className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
                  {resolveDisplaySubjectTitle(item.subjectId)} · Повторюваність: {item.occurrences}×
                  {item.sampleWrongAnswer ? ` · Приклад: «${item.sampleWrongAnswer}»` : ''}
                </div>
                <h4 className="text-xs sm:text-sm font-extrabold text-[var(--text)]">
                  {resolveDisplayHeadline(item.title, 'Типова помилка в завданні')}
                </h4>
              </div>
              <Button
                type="button"
                variant={item.resolved ? 'outline' : 'primary'}
                size="sm"
                onClick={() => void toggleMisconceptionResolved(item.id)}
              >
                {item.resolved ? 'Повернути до уваги' : '✓ Розібрано'}
              </Button>
            </div>
            <p className="text-xs text-[var(--text)] leading-relaxed">{item.explanation}</p>
          </div>
        ))
      )}
    </div>
  );
};
