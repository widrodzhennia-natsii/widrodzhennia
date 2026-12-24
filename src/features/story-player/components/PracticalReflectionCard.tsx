import React, { useMemo, useState } from 'react';
import type {
  ReflectionLinkedLifeSkill,
  ReflectionSummarySpec,
} from '../../../core/contracts/canvasGame.contract';
import { Button } from '../../../components/ui/Button';
import { useNotebookStore } from '../../notebook/useNotebookStore';
import { useFeedbackStore } from '../../../core/state/useFeedbackStore';
import { evaluateAnswerWithFormat } from '../../../core/math/answerFormatEvaluator';

const LIFE_SKILL_LABELS: Record<ReflectionLinkedLifeSkill, string> = {
  financial_literacy: '💰 Економічна грамотність',
  ecology: '🌱 Екологічне мислення',
  safety: '🛡️ Безпечні рішення',
  critical_thinking: '🧠 Критичне мислення',
  daily_life: '🏡 Практика щодня',
};

export interface PracticalReflectionCardProps {
  reflection: ReflectionSummarySpec;
  questId: string;
  questTitle?: string;
  subjectId?: string;
  subjectTitle?: string;
  gradeId?: string;
  stepIndex?: number;
  isReadOnly?: boolean;
  onSaveThoughtOverride?: (payload: {
    text: string;
    noteType: 'conclusion';
    contextRef: {
      gradeId?: string;
      subjectId?: string;
      subjectTitle?: string;
      chapterId?: string;
      lessonId?: string;
      lessonTitle?: string;
      stepIndex?: number;
    };
  }) => Promise<unknown> | void;
}

export const PracticalReflectionCard: React.FC<PracticalReflectionCardProps> = ({
  reflection,
  questId,
  questTitle,
  subjectId,
  subjectTitle,
  gradeId,
  stepIndex,
  isReadOnly = false,
  onSaveThoughtOverride,
}) => {
  const { summaryTable, bonusQuestion, thinkPrompt, needVsWantComparison } = reflection;

  const [bonusInput, setBonusInput] = useState('');
  const [bonusResult, setBonusResult] = useState<'idle' | 'ok' | 'hint'>('idle');
  const [showDiscussionHint, setShowDiscussionHint] = useState(false);

  const defaultNoteText = useMemo(() => {
    if (!thinkPrompt) return '';
    if (thinkPrompt.noteTemplate && thinkPrompt.noteTemplate.trim()) {
      return thinkPrompt.noteTemplate.trim();
    }
    return `Роздум: ${thinkPrompt.question}\nМоя думка: `;
  }, [thinkPrompt]);

  const [noteDraft, setNoteDraft] = useState(defaultNoteText);
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (!summaryTable && !bonusQuestion && !thinkPrompt && !needVsWantComparison) {
    return null;
  }

  const handleCheckBonus = () => {
    if (!bonusQuestion) return;
    if (bonusQuestion.expectedAnswer === undefined || bonusQuestion.expectedAnswer === null) {
      setBonusResult('ok');
      return;
    }
    const evaluated = evaluateAnswerWithFormat(bonusInput, bonusQuestion.expectedAnswer, {
      unit: bonusQuestion.unit,
      unitPolicy: 'optional_strip',
    });
    setBonusResult(evaluated.isCorrect ? 'ok' : 'hint');
  };

  const handleSaveThought = async () => {
    if (isReadOnly || isSaving) return;
    const textToSave = (noteDraft || defaultNoteText).trim();
    if (!textToSave) return;
    setIsSaving(true);
    try {
      const payload = {
        text: textToSave,
        noteType: 'conclusion' as const,
        contextRef: {
          gradeId,
          subjectId,
          subjectTitle,
          chapterId: questId,
          lessonId: questId,
          lessonTitle: questTitle,
          stepIndex,
        },
      };
      if (onSaveThoughtOverride) {
        await onSaveThoughtOverride(payload);
      } else {
        await useNotebookStore.getState().addNote(payload);
        useFeedbackStore
          .getState()
          .notify('✍️ Думку збережено у ваш Записник з прив’язкою до теми', 'success');
      }
      setSavedNotice(true);
      setNoteEditorOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      aria-label="Практичний підсумок та рефлексія"
      className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3 text-xs text-[var(--text)] min-w-0 max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[11px] font-extrabold text-[var(--primary-dark)]">
          <span aria-hidden="true">📊</span>
          Практичний підсумок
        </span>
        {thinkPrompt?.linkedLifeSkill && (
          <span className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-[11px] font-bold">
            {LIFE_SKILL_LABELS[thinkPrompt.linkedLifeSkill]}
          </span>
        )}
      </div>

      {summaryTable && (
        <div className="space-y-1.5 min-w-0">
          <h4 className="text-[13px] font-extrabold text-[var(--primary-dark)]">
            {summaryTable.title}
          </h4>
          <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border)]">
            <table className="w-full border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="bg-[var(--surface-alt)] border-b border-[var(--border)] text-[var(--primary-dark)]">
                  {summaryTable.columns.map((col, idx) => (
                    <th key={idx} className="px-2.5 py-1.5 font-extrabold whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summaryTable.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="border-b border-[var(--border)] last:border-b-0 bg-[var(--surface)]"
                  >
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-2.5 py-1.5 font-semibold">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {summaryTable.totalsRow && summaryTable.totalsRow.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-[var(--border)] bg-[var(--hl-bg)] text-[var(--hl-text)] font-extrabold">
                    {summaryTable.totalsRow.map((cell, cIdx) => (
                      <td key={cIdx} className="px-2.5 py-1.5 whitespace-nowrap">
                        {cell}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {needVsWantComparison && (
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2 min-w-0">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--primary-dark)]">
            🧭 Потрібно vs Хочу (фінансова пауза)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)] space-y-1">
              <div className="font-extrabold">✓ Потрібно для справи</div>
              {needVsWantComparison.needItems.length > 0 ? (
                <ul className="list-disc pl-4 space-y-0.5 font-semibold">
                  {needVsWantComparison.needItems.map((it, idx) => (
                    <li key={idx}>{it}</li>
                  ))}
                </ul>
              ) : (
                <p className="opacity-80">—</p>
              )}
            </div>
            <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] space-y-1">
              <div className="font-extrabold">✨ Хочу (емоційна покупка)</div>
              {needVsWantComparison.wantItems.length > 0 ? (
                <ul className="list-disc pl-4 space-y-0.5 font-semibold">
                  {needVsWantComparison.wantItems.map((it, idx) => (
                    <li key={idx}>{it}</li>
                  ))}
                </ul>
              ) : (
                <p className="opacity-80">—</p>
              )}
            </div>
          </div>
          {(needVsWantComparison.takeaway || needVsWantComparison.potentialReserveAmount !== undefined) && (
            <p className="text-[11px] font-semibold text-[var(--text-muted)] leading-snug">
              {needVsWantComparison.takeaway}
              {needVsWantComparison.potentialReserveAmount !== undefined && (
                <span className="ml-1 font-extrabold text-[var(--primary-dark)] tabular-nums">
                  (Резерв: {needVsWantComparison.potentialReserveAmount}{' '}
                  {needVsWantComparison.unit || 'грн'})
                </span>
              )}
            </p>
          )}
        </div>
      )}

      {bonusQuestion && (
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2 min-w-0">
          <div className="font-bold text-[var(--text)] leading-snug">
            🔎 Підсумковий міні-челендж (необов’язково): {bonusQuestion.prompt}
          </div>
          {!isReadOnly && (
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <input
                type="text"
                inputMode="decimal"
                value={bonusInput}
                onChange={(e) => {
                  setBonusInput(e.target.value);
                  if (bonusResult !== 'idle') setBonusResult('idle');
                }}
                placeholder="Введіть підсумок…"
                aria-label="Відповідь на підсумковий міні-челендж"
                className="flex-1 min-w-[140px] min-h-[36px] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] font-bold tabular-nums"
              />
              {bonusQuestion.unit && (
                <span className="font-bold text-[var(--text-muted)]">{bonusQuestion.unit}</span>
              )}
              <Button type="button" variant="outline" size="sm" onClick={handleCheckBonus}>
                Перевірити
              </Button>
            </div>
          )}
          {bonusResult === 'ok' && (
            <div className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)] font-bold">
              ✓ Точно! Загальний результат пораховано правильно.
            </div>
          )}
          {bonusResult === 'hint' && (
            <div className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] font-semibold">
              Підказка: подивіться на рядок «Разом» у таблиці вище — це число вже там ({bonusQuestion.expectedAnswer}
              {bonusQuestion.unit ? ` ${bonusQuestion.unit}` : ''}).
            </div>
          )}
        </div>
      )}

      {thinkPrompt && (
        <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <span className="text-[11px] font-extrabold uppercase tracking-wide">
              💭 Питання на подумати (не оцінюється)
            </span>
          </div>
          <p className="text-[13px] font-bold text-[var(--text)] leading-relaxed">
            {thinkPrompt.question}
          </p>

          {noteEditorOpen && !isReadOnly && (
            <div className="space-y-2 pt-1">
              <textarea
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                rows={3}
                aria-label="Текст нотатки для роздуму"
                className="w-full p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-xs font-medium leading-relaxed"
                placeholder="Запишіть власну думку своїми словами…"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isSaving || !noteDraft.trim()}
                  onClick={() => void handleSaveThought()}
                >
                  {isSaving ? 'Зберігається…' : '✓ Зберегти запис'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setNoteEditorOpen(false)}
                >
                  Скасувати
                </Button>
              </div>
            </div>
          )}

          {!isReadOnly && (
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {!noteEditorOpen && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setNoteEditorOpen(true)}
                >
                  ✍️ Записати думку в нотатки
                </Button>
              )}
              {thinkPrompt.discussionHint && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-expanded={showDiscussionHint}
                  onClick={() => setShowDiscussionHint((v) => !v)}
                >
                  {showDiscussionHint ? '▴ Сховати підказку для розмови' : '💬 Обговорити'}
                </Button>
              )}
              {savedNotice && (
                <span className="px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)] text-[11px] font-extrabold">
                  ✓ Збережено в нотатках
                </span>
              )}
            </div>
          )}

          {showDiscussionHint && thinkPrompt.discussionHint && (
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] font-medium leading-relaxed">
              <div className="text-[11px] font-extrabold text-[var(--primary-dark)] mb-1">
                Ідея для бесіди з батьками, учителем чи друзями:
              </div>
              {thinkPrompt.discussionHint}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
