import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Button } from '../../components/ui/Button';
import {
  loadViewDraft,
  saveViewDraft,
  useScrollPositionMemory,
} from '../../core/storage/viewDraftPersistence';
import { RichBlockText } from '../../components/ui/RichBlockText';
import { MathExpressionInput } from '../../components/learning/MathExpressionInput';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useMasteryStore } from '../../core/state/useMasteryStore';
import { diagnoseTaskMisconception } from '../../core/pedagogy/conceptMasteryEngine';
import { autoEnrollFsrsFromTaskErrors } from '../../core/pedagogy/autoFsrsService';
import { BlockRoleTag } from '../../core/contracts/campaign.contract';
import { BLOCK_ROLE_LABELS } from '../story-player/blocks/blockCapabilities';
import { areMathAnswersEquivalent } from '../../core/math/mathEquivalence';
import { BankExercise, DifficultyFilter } from './parametricTemplates';
import { extractQuestionBankData } from './bankExtraction';
import { BankPrintSheet } from './BankPrintSheet';
import {
  DiagnosticCheckInPanel,
  InterleavingPracticePanel,
  MisconceptionBankPanel,
} from './InterleavedAndDiagnosticPanel';

export interface QuestionBankFilter {
  subjectId?: string;
  reverseMode?: boolean;
}

type BankMode = 'bank' | 'interleaving' | 'checkin' | 'misconceptions';

interface QuestionBankViewProps {
  selectedGradeId: string;
  selectedSubjectId: string;
  onBackToSubject: () => void;
  onSelectSubject?: (subjectId: string) => void;
  onJumpToChapter?: (chapterIndex: number) => void;
}

export const QuestionBankView: React.FC<QuestionBankViewProps> = ({
  selectedGradeId,
  selectedSubjectId,
  onBackToSubject,
  onSelectSubject,
  onJumpToChapter,
}) => {
  const profile = useProfileStore((s) => s.profile);
  const { misconceptions, hydrateMastery, recordConceptAttempt, recordMisconceptionHit } =
    useMasteryStore();
  const contentVersion = useSyncExternalStore(
    ContentLoaderService.subscribeContentVersion,
    ContentLoaderService.getContentVersion
  );
  void contentVersion;

  useEffect(() => {
    void ContentLoaderService.loadGradeContent(selectedGradeId || 'grade_5');
  }, [selectedGradeId]);

  const grades = ContentLoaderService.getGrades();
  const currentGrade = grades.find((g) => g.id === selectedGradeId) || grades[4] || grades[0];
  const subjects = currentGrade?.subjects || [];
  const activeSubject =
    ContentLoaderService.getSubjectById(selectedSubjectId, selectedGradeId) || subjects[0];

  const qbankDraftKey = `nush_qbank_filters_v1_${selectedGradeId}_${activeSubject?.id || selectedSubjectId}`;
  const [savedQbank] = useState(() =>
    loadViewDraft<{
      bankMode: BankMode;
      chapterFilter: string;
      difficultyFilter: DifficultyFilter;
      roleFilter: 'all' | BlockRoleTag;
    }>(qbankDraftKey, 1, {
      bankMode: 'bank',
      chapterFilter: 'all',
      difficultyFilter: 'all',
      roleFilter: 'all',
    }).value
  );

  const [bankMode, setBankMode] = useState<BankMode>(savedQbank.bankMode);
  const [chapterFilter, setChapterFilter] = useState<string>(savedQbank.chapterFilter);
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>(
    savedQbank.difficultyFilter
  );
  const [roleFilter, setRoleFilter] = useState<'all' | BlockRoleTag>(savedQbank.roleFilter);
  const [reverseMode, setReverseMode] = useState<boolean>(false);
  const [variantNonce, setVariantNonce] = useState<number>(0);
  const [showPrintSheet, setShowPrintSheet] = useState<boolean>(false);
  const [includeAnswersInPrint, setIncludeAnswersInPrint] = useState<boolean>(false);

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [checkedStatus, setCheckedStatus] = useState<Record<string, 'correct' | 'wrong'>>({});
  const [wrongCounts, setWrongCounts] = useState<Record<string, number>>({});
  const [diagnosticNotes, setDiagnosticNotes] = useState<Record<string, string>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});

  useScrollPositionMemory(`nush_qbank_scroll_v1_${selectedGradeId}_${activeSubject?.id || selectedSubjectId}`);

  useEffect(() => {
    saveViewDraft(qbankDraftKey, 1, {
      bankMode,
      chapterFilter,
      difficultyFilter,
      roleFilter,
    });
  }, [qbankDraftKey, bankMode, chapterFilter, difficultyFilter, roleFilter]);

  useEffect(() => {
    void hydrateMastery();
  }, [hydrateMastery]);

  const profileSeed = String((profile as any).profileSeed || profile.id);
  const activeCategory = (activeSubject?.subjectCategory || activeSubject?.id || '').toLowerCase();
  const chapterIdsOrder = useMemo(
    () =>
      activeSubject
        ? ContentLoaderService.getChaptersForSubject(activeSubject.id, selectedGradeId).map((c) => c.id)
        : [],
    [activeSubject, selectedGradeId]
  );
  const unresolvedMisconceptionsCount = misconceptions.filter((m) => !m.resolved).length;

  const { exercises, theoryRules } = useMemo(
    () =>
      extractQuestionBankData({
        activeSubject,
        selectedGradeId,
        profileSeed,
        variantNonce,
        activeCategory,
      }),
    [activeSubject, selectedGradeId, profileSeed, variantNonce, activeCategory]
  );

  const chaptersForFilter = useMemo(() => {
    const map = new Map<string, string>();
    exercises.forEach((ex) => {
      if (!map.has(ex.chapterId)) map.set(ex.chapterId, ex.chapterTitle);
    });
    return Array.from(map.entries());
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      if (chapterFilter !== 'all' && ex.chapterId !== chapterFilter) return false;
      if (difficultyFilter !== 'all' && ex.difficulty !== difficultyFilter) return false;
      if (roleFilter !== 'all' && (ex.blockRoleTag || 'practice_task') !== roleFilter) return false;
      return true;
    });
  }, [exercises, chapterFilter, difficultyFilter, roleFilter]);

  const handleCheckNumeric = (ex: BankExercise) => {
    const expected = reverseMode && ex.inverseAnswer ? ex.inverseAnswer : ex.answer || '';
    const activeUnit = reverseMode && ex.inverseAnswer ? ex.inverseUnit || ex.unit : ex.unit;
    const actual = (drafts[ex.id] || '').trim();
    const isRight = actual !== '' && areMathAnswersEquivalent(actual, expected, undefined, activeUnit);
    setCheckedStatus((prev) => ({ ...prev, [ex.id]: isRight ? 'correct' : 'wrong' }));

    const conceptId = ex.conceptId || `${activeCategory || 'subj'}.${ex.id}`;
    const conceptLabel = ex.conceptLabel || ex.title;
    void recordConceptAttempt({
      conceptId,
      conceptLabel,
      subjectId: activeSubject?.id || activeCategory,
      isCorrect: isRight,
      firstTryClean: isRight && !checkedStatus[ex.id] && !revealedHints[ex.id],
      hintUsed: Boolean(revealedHints[ex.id]),
    });

    if (!isRight) {
      const nextWrong = (wrongCounts[ex.id] || 0) + 1;
      setWrongCounts((prev) => ({ ...prev, [ex.id]: nextWrong }));
      if (nextWrong >= 2) {
        void autoEnrollFsrsFromTaskErrors({
          questId: ex.chapterId,
          subjectId: activeSubject?.id || activeCategory,
          gradeId: selectedGradeId,
          step: ex,
          errorCount: nextWrong,
          questTitle: ex.chapterTitle,
        });
      }
      const diag = diagnoseTaskMisconception({
        step: ex,
        submittedRaw: actual,
        expectedAnswer: expected,
      });
      if (diag) {
        setDiagnosticNotes((prev) => ({
          ...prev,
          [ex.id]: `🔎 ${diag.title}: ${diag.explanation}`,
        }));
        void recordMisconceptionHit({
          misconceptionTag: diag.misconceptionTag,
          title: diag.title,
          explanation: diag.explanation,
          subjectId: activeSubject?.id || activeCategory,
          conceptId,
          sampleWrongAnswer: actual,
        });
      } else {
        setDiagnosticNotes((prev) => {
          const next = { ...prev };
          delete next[ex.id];
          return next;
        });
      }
    }
  };

  return (
    <div className="space-y-4 max-w-[1020px] mx-auto py-2">
      {/* Top Toolbar (Hidden in Print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 p-3.5 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onBackToSubject}>
            ← Назад до предмета
          </Button>
          <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
          <h1 className="text-sm sm:text-base font-extrabold text-[var(--primary-dark)]">
            🧠 Банк задач і генератор варіантів
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setVariantNonce((n) => n + 1);
              setDrafts({});
              setCheckedStatus({});
            }}
            title="Згенерувати новий числовий варіант для задач"
          >
            🎲 Новий варіант чисел
          </Button>
          <Button
            type="button"
            variant={showPrintSheet ? 'accent' : 'primary'}
            size="sm"
            onClick={() => setShowPrintSheet((prev) => !prev)}
          >
            {showPrintSheet ? '← До тренажера' : '🖨️ Ч/Б шпаргалка (А4)'}
          </Button>
        </div>
      </div>

      {/* Mode Switcher: Standard Bank / Interleaving / Entry Check-In / Misconception Bank */}
      <div className="no-print flex flex-wrap items-center gap-1.5 p-1.5 rounded-[var(--radius-md)] bg-[var(--surface-alt)] border border-[var(--border)] text-xs font-extrabold">
        <button
          type="button"
          onClick={() => setBankMode('bank')}
          className={`px-3 py-1.5 rounded-[var(--radius-sm)] cursor-pointer transition-colors ${
            bankMode === 'bank'
              ? 'bg-[var(--accent)] text-[var(--accent-text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          📚 Банк задач ({exercises.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setShowPrintSheet(false);
            setBankMode('interleaving');
          }}
          className={`px-3 py-1.5 rounded-[var(--radius-sm)] cursor-pointer transition-colors ${
            bankMode === 'interleaving'
              ? 'bg-[var(--accent)] text-[var(--accent-text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          🔀 Змішана практика (Interleaving)
        </button>
        <button
          type="button"
          onClick={() => {
            setShowPrintSheet(false);
            setBankMode('checkin');
          }}
          className={`px-3 py-1.5 rounded-[var(--radius-sm)] cursor-pointer transition-colors ${
            bankMode === 'checkin'
              ? 'bg-[var(--accent)] text-[var(--accent-text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          🩺 Вхідний Check-In
        </button>
        <button
          type="button"
          onClick={() => {
            setShowPrintSheet(false);
            setBankMode('misconceptions');
          }}
          className={`px-3 py-1.5 rounded-[var(--radius-sm)] cursor-pointer transition-colors ${
            bankMode === 'misconceptions'
              ? 'bg-[var(--accent)] text-[var(--accent-text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          ⚠️ Журнал оман
          {unresolvedMisconceptionsCount > 0 ? ` (${unresolvedMisconceptionsCount})` : ''}
        </button>
      </div>

      {/* Filters Bar (Hidden in Print) */}
      <div className="no-print p-3.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-md)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <label className="block space-y-1 text-xs font-bold">
          <span className="text-[11px] text-[var(--text-muted)] uppercase">Предмет</span>
          <select
            value={activeSubject?.id || ''}
            onChange={(e) => {
              setChapterFilter('all');
              if (onSelectSubject) onSelectSubject(e.target.value);
            }}
            className="input-field py-2 px-2.5 text-xs"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.iconName} {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs font-bold">
          <span className="text-[11px] text-[var(--text-muted)] uppercase">Тема</span>
          <select
            value={chapterFilter}
            onChange={(e) => setChapterFilter(e.target.value)}
            className="input-field py-2 px-2.5 text-xs"
          >
            <option value="all">Усі теми ({exercises.length})</option>
            {chaptersForFilter.map(([cId, cTitle]) => (
              <option key={cId} value={cId}>
                {cTitle}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs font-bold">
          <span className="text-[11px] text-[var(--text-muted)] uppercase">Складність</span>
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value as DifficultyFilter)}
            className="input-field py-2 px-2.5 text-xs"
          >
            <option value="all">Усі рівні</option>
            <option value="warmup">Розминка</option>
            <option value="core">Базова</option>
            <option value="advanced">Поглиблена / Логіка</option>
          </select>
        </label>

        <label className="block space-y-1 text-xs font-bold">
          <span className="text-[11px] text-[var(--text-muted)] uppercase">Роль блока</span>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | BlockRoleTag)}
            className="input-field py-2 px-2.5 text-xs"
          >
            <option value="all">Усі ролі</option>
            <option value="practice_task">{BLOCK_ROLE_LABELS.practice_task}</option>
            <option value="theory">{BLOCK_ROLE_LABELS.theory} ({theoryRules.length})</option>
            <option value="engine_module">{BLOCK_ROLE_LABELS.engine_module}</option>
            <option value="sandbox_game">{BLOCK_ROLE_LABELS.sandbox_game}</option>
          </select>
        </label>

        <div className="flex flex-col justify-end">
          <button
            type="button"
            onClick={() => {
              setReverseMode((prev) => !prev);
              setDrafts({});
              setCheckedStatus({});
            }}
            aria-pressed={reverseMode}
            className={`px-3 py-2 rounded-[var(--radius-sm)] border text-xs font-extrabold cursor-pointer transition-colors ${
              reverseMode
                ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
            }`}
          >
            {reverseMode ? '🔄 Обернені задачі: УВІМК' : '➡️ Режим: Прямі задачі'}
          </button>
        </div>
      </div>

      {showPrintSheet ? (
        <BankPrintSheet
          subjectName={activeSubject?.name || 'Предмет'}
          gradeName={currentGrade?.name || '5 клас'}
          variantNonce={variantNonce}
          reverseMode={reverseMode}
          includeAnswersInPrint={includeAnswersInPrint}
          theoryRules={theoryRules}
          filteredExercises={filteredExercises}
          onToggleIncludeAnswers={() => setIncludeAnswersInPrint((v) => !v)}
        />
      ) : bankMode === 'interleaving' ? (
        <InterleavingPracticePanel
          exercises={exercises}
          theoryRules={theoryRules}
          subjectId={activeSubject?.id || activeCategory}
          reverseMode={reverseMode}
        />
      ) : bankMode === 'checkin' ? (
        <DiagnosticCheckInPanel
          exercises={exercises}
          subjectId={activeSubject?.id || activeCategory}
          chapterIdsOrder={chapterIdsOrder}
          onJumpToChapter={onJumpToChapter}
        />
      ) : bankMode === 'misconceptions' ? (
        <MisconceptionBankPanel />
      ) : (
        <div className="space-y-3">
          {roleFilter === 'theory' ? (
            theoryRules.length === 0 ? (
              <div className="p-6 text-center rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)] font-semibold">
                Для вибраного предмета ще немає окремих блоків теорії.
              </div>
            ) : (
              theoryRules.map((rule, idx) => (
                <div
                  key={rule.id}
                  className="p-4 sm:p-5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] shadow-card space-y-2"
                >
                  <div className="text-[11px] font-extrabold text-[var(--text-muted)]">
                    <span className="font-mono text-[var(--primary-dark)]">#{idx + 1}</span>
                    {' · '}
                    <span>{rule.chapterTitle}</span>
                    {' · '}
                    <span>{BLOCK_ROLE_LABELS.theory}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--text)]">
                    {rule.title}
                  </h3>
                  {rule.formula && (
                    <div className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] font-mono text-xs font-bold text-[var(--primary-dark)] inline-block whitespace-pre-line">
                      <RichBlockText text={rule.formula} />
                    </div>
                  )}
                  {rule.summary && (
                    <div className="text-xs sm:text-sm text-[var(--text)] leading-relaxed">
                      <RichBlockText text={rule.summary} />
                    </div>
                  )}
                </div>
              ))
            )
          ) : filteredExercises.length === 0 ? (
            <div className="p-6 text-center rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)] font-semibold">
              Для вибраного фільтра задачі відсутні. Спробуйте обрати «Усі теми» або інший предмет.
            </div>
          ) : (
            filteredExercises.map((ex, idx) => {
              const isInverseShown = Boolean(reverseMode && ex.inversePrompt);
              const promptText = isInverseShown ? ex.inversePrompt! : ex.prompt;
              const activeUnit = isInverseShown ? ex.inverseUnit || ex.unit : ex.unit;
              const activeHint = isInverseShown ? ex.inverseHint || ex.hint : ex.hint;
              const status = checkedStatus[ex.id];
              const isHintShown = Boolean(revealedHints[ex.id]);

              return (
                <div
                  key={ex.id}
                  className="p-4 sm:p-5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--border)] shadow-card space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold text-[var(--text-muted)]">
                      <span className="font-mono text-[var(--primary-dark)]">#{idx + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ex.chapterTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {ex.difficulty === 'warmup'
                          ? 'Розминка'
                          : ex.difficulty === 'advanced'
                          ? 'Поглиблена'
                          : 'Базова'}
                      </span>
                      {isInverseShown && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--hl-text)]">🔄 Обернена логіка</span>
                        </>
                      )}
                    </div>

                    {activeHint && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setRevealedHints((prev) => ({ ...prev, [ex.id]: !prev[ex.id] }))
                        }
                      >
                        {isHintShown ? 'Сховати підказку' : '💡 Підказка'}
                      </Button>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--text)]">{ex.title}</h3>

                  {ex.formulaText && (
                    <div className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] font-mono text-xs font-bold text-[var(--primary-dark)] inline-block whitespace-pre-line">
                      <RichBlockText text={ex.formulaText} />
                    </div>
                  )}

                  <div className="text-xs sm:text-sm font-medium text-[var(--text)] leading-relaxed">
                    <RichBlockText text={promptText} interactiveWidgets={true} />
                  </div>

                  {isHintShown && activeHint && (
                    <div className="status-panel status-panel--neutral text-xs">
                      💡 <RichBlockText text={activeHint} />
                    </div>
                  )}

                  {ex.kind === 'numeric' ? (
                    <div className="flex flex-col sm:flex-row sm:items-start gap-2 pt-1">
                      <MathExpressionInput
                        value={drafts[ex.id] || ''}
                        unit={activeUnit}
                        onChange={(next) => {
                          setDrafts((prev) => ({ ...prev, [ex.id]: next }));
                          if (checkedStatus[ex.id]) {
                            setCheckedStatus((prev) => {
                              const nextStatus = { ...prev };
                              delete nextStatus[ex.id];
                              return nextStatus;
                            });
                          }
                        }}
                        onEnter={() => handleCheckNumeric(ex)}
                        placeholder="Введіть відповідь..."
                        ariaLabel={`Відповідь до задачі ${ex.title}`}
                      />
                      <Button type="button" variant="primary" size="sm" onClick={() => handleCheckNumeric(ex)}>
                        Перевірити
                      </Button>
                    </div>
                  ) : (
                    ex.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {ex.options.map((opt, oIdx) => {
                          const chosen = drafts[ex.id] === String(oIdx);
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => {
                                setDrafts((prev) => ({ ...prev, [ex.id]: String(oIdx) }));
                                setCheckedStatus((prev) => ({
                                  ...prev,
                                  [ex.id]: opt.isCorrect ? 'correct' : 'wrong',
                                }));
                                const conceptId = ex.conceptId || `${activeCategory || 'subj'}.${ex.id}`;
                                const conceptLabel = ex.conceptLabel || ex.title;
                                void recordConceptAttempt({
                                  conceptId,
                                  conceptLabel,
                                  subjectId: activeSubject?.id || activeCategory,
                                  isCorrect: Boolean(opt.isCorrect),
                                  firstTryClean: Boolean(opt.isCorrect) && !checkedStatus[ex.id],
                                  hintUsed: Boolean(revealedHints[ex.id]),
                                });
                                if (!opt.isCorrect) {
                                  const nextWrong = (wrongCounts[ex.id] || 0) + 1;
                                  setWrongCounts((prev) => ({ ...prev, [ex.id]: nextWrong }));
                                  if (nextWrong >= 2) {
                                    void autoEnrollFsrsFromTaskErrors({
                                      questId: ex.chapterId,
                                      subjectId: activeSubject?.id || activeCategory,
                                      gradeId: selectedGradeId,
                                      step: ex,
                                      errorCount: nextWrong,
                                      questTitle: ex.chapterTitle,
                                    });
                                  }
                                  const diag = diagnoseTaskMisconception({
                                    step: ex,
                                    selectedOptionIndex: oIdx,
                                  });
                                  if (diag) {
                                    setDiagnosticNotes((prev) => ({
                                      ...prev,
                                      [ex.id]: `🔎 ${diag.title}: ${diag.explanation}`,
                                    }));
                                    void recordMisconceptionHit({
                                      misconceptionTag: diag.misconceptionTag,
                                      title: diag.title,
                                      explanation: diag.explanation,
                                      subjectId: activeSubject?.id || activeCategory,
                                      conceptId,
                                      sampleWrongAnswer: opt.text,
                                    });
                                  }
                                }
                              }}
                              className={`p-2.5 text-left rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer transition-colors ${
                                chosen
                                  ? opt.isCorrect
                                    ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                                    : 'bg-[var(--err-bg)] border-[var(--err-border)] text-[var(--err-text)]'
                                  : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                              }`}
                            >
                              <span className="font-mono mr-1.5">{String.fromCharCode(65 + oIdx)}.</span>
                              <RichBlockText text={opt.text} />
                            </button>
                          );
                        })}
                      </div>
                    )
                  )}

                  {status === 'correct' && (
                    <div className="status-panel status-panel--success text-xs font-bold">
                      ✅ Точно! Розв’язання правильне.
                    </div>
                  )}
                  {status === 'wrong' && (
                    <div className="status-panel status-panel--warning text-xs font-bold">
                      {diagnosticNotes[ex.id] ||
                        '⚠️ Спробуйте ще раз або відкрийте підказку зверху.'}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
