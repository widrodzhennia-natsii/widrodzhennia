import React from 'react';
import { Button } from '../../components/ui/Button';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';
import { BankExercise, BankTheoryRule } from './parametricTemplates';

interface BankPrintSheetProps {
  subjectName: string;
  gradeName: string;
  variantNonce: number;
  reverseMode: boolean;
  includeAnswersInPrint: boolean;
  theoryRules: BankTheoryRule[];
  filteredExercises: BankExercise[];
  onToggleIncludeAnswers: () => void;
}

export const BankPrintSheet: React.FC<BankPrintSheetProps> = ({
  subjectName,
  gradeName,
  variantNonce,
  reverseMode,
  includeAnswersInPrint,
  theoryRules,
  filteredExercises,
  onToggleIncludeAnswers,
}) => {
  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 p-3 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-xs font-bold">
        <span>
          📄 Попередній перегляд аркуша А4. Під час друку інтерфейс автоматично перейде в економний Ч/Б режим.
        </span>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeAnswersInPrint}
              onChange={onToggleIncludeAnswers}
              className="accent-[var(--accent)] w-4 h-4"
            />
            <span>Додати ключі відповідей внизу</span>
          </label>
          <Button type="button" variant="primary" size="sm" onClick={() => window.print()}>
            🖨️ Друкувати А4 (Ч/Б)
          </Button>
        </div>
      </div>

      <article className="a4-print-sheet p-6 sm:p-8 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-5 text-[var(--text)]">
        <header className="border-b-2 border-[var(--border-hover)] pb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold">Шпаргалка та тренувальний лист: {subjectName}</h2>
            <p className="text-xs text-[var(--text-muted)]">
              {gradeName} · Варіант #{variantNonce + 1} ·{' '}
              {reverseMode ? 'Обернені формули та задачі' : 'Базові задачі'}
            </p>
          </div>
          <span className="text-xs font-mono font-bold">Офлайн-аркуш А4</span>
        </header>

        {theoryRules.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wide border-b border-[var(--border)] pb-1">
              1. Ключові правила та формули
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {theoryRules.slice(0, 6).map((r) => (
                <div
                  key={r.id}
                  className="p-2.5 border border-[var(--border)] rounded-[var(--radius-sm)] space-y-1 break-inside-avoid"
                >
                  <div className="text-xs font-extrabold">{stripInlineMarkup(r.title)}</div>
                  {r.formula && (
                    <div className="font-mono text-xs font-extrabold py-1 px-2 border border-[var(--border)] rounded whitespace-pre-line">
                      {stripInlineMarkup(r.formula)}
                    </div>
                  )}
                  {r.summary && (
                    <p className="text-[11px] leading-snug whitespace-pre-line">
                      {stripInlineMarkup(r.summary)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wide border-b border-[var(--border)] pb-1">
            2. Тренувальні вправи ({filteredExercises.length})
          </h3>
          <ol className="space-y-2.5 pl-4 list-decimal">
            {filteredExercises.map((ex) => {
              const activePrompt = reverseMode && ex.inversePrompt ? ex.inversePrompt : ex.prompt;
              return (
                <li key={ex.id} className="text-xs leading-relaxed break-inside-avoid">
                  <span className="font-extrabold">{ex.title}.</span>{' '}
                  <span>{stripInlineMarkup(activePrompt)}</span>
                  {ex.kind === 'quiz' && ex.options && (
                    <div className="grid grid-cols-2 gap-1 mt-1 pl-2 text-[11px]">
                      {ex.options.map((o, idx) => (
                        <div key={idx}>
                          {String.fromCharCode(65 + idx)}) {stripInlineMarkup(o.text)}
                        </div>
                      ))}
                    </div>
                  )}
                  {ex.kind === 'numeric' && (
                    <div className="mt-1 font-mono text-[11px]">
                      Відповідь: ____________________ {ex.unit || ''}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        {includeAnswersInPrint && (
          <footer className="pt-3 border-t border-dashed border-[var(--border-hover)] text-[11px] space-y-1">
            <div className="font-extrabold uppercase">Ключі для самоперевірки:</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono">
              {filteredExercises.map((ex, idx) => {
                const ans =
                  ex.kind === 'numeric'
                    ? `${reverseMode && ex.inverseAnswer ? ex.inverseAnswer : ex.answer || ''} ${
                        ex.unit || ''
                      }`.trim()
                    : ex.options
                        ?.map((o, oIdx) => (o.isCorrect ? String.fromCharCode(65 + oIdx) : null))
                        .filter(Boolean)
                        .join(', ') || '';
                return (
                  <span key={ex.id}>
                    {idx + 1}) {ans}
                  </span>
                );
              })}
            </div>
          </footer>
        )}
      </article>
    </div>
  );
};
