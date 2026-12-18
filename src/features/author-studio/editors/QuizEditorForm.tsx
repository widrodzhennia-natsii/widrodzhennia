import React from 'react';
import { Button } from '../../../components/ui/Button';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { StructuredRichFieldEditor } from '../richtext/StructuredRichFieldEditor';
import type { FocusRegisterFn } from './InteractiveSandboxEditorForm';

export interface QuizTheoryTarget {
  id: string;
  label: string;
}

interface QuizEditorFormProps {
  block: Record<string, any>;
  theoryTargets?: QuizTheoryTarget[];
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
}

interface NormalizedOption {
  text: string;
  isCorrect: boolean;
  feedbackSuccess?: string;
  feedbackFail?: string;
  theoryRefId?: string;
}

function normalizeQuizOptions(block: Record<string, any>): NormalizedOption[] {
  const raw = Array.isArray(block.options) ? block.options : [];
  const multi = Boolean(block.multiSelect);
  const singleIdx = typeof block.correctIndex === 'number' ? block.correctIndex : 0;
  const multiSet = new Set<number>(
    Array.isArray(block.correctIndices) ? block.correctIndices.map(Number) : []
  );

  const normalized = raw.map((opt, idx) => {
    if (typeof opt === 'string' || typeof opt === 'number') {
      const isRight = multi ? multiSet.has(idx) : idx === singleIdx;
      return { text: String(opt), isCorrect: isRight };
    }
    const obj = opt && typeof opt === 'object' ? opt : {};
    const inferredRight =
      obj.isCorrect === true ||
      (obj.isCorrect === undefined && (multi ? multiSet.has(idx) : idx === singleIdx));
    return {
      text: String(obj.text ?? obj.label ?? ''),
      isCorrect: Boolean(inferredRight),
      feedbackSuccess: obj.feedbackSuccess ? String(obj.feedbackSuccess) : undefined,
      feedbackFail: obj.feedbackFail ? String(obj.feedbackFail) : undefined,
      theoryRefId: obj.theoryRefId ? String(obj.theoryRefId) : undefined,
    };
  });

  if (normalized.length < 2) {
    while (normalized.length < 2) {
      normalized.push({
        text: normalized.length === 0 ? 'Правильний варіант' : 'Альтернативний варіант',
        isCorrect: normalized.length === 0,
      });
    }
  }
  return normalized;
}

function buildSyncedQuizPatch(
  nextOpts: NormalizedOption[],
  multiSelect: boolean
): Record<string, any> {
  const checkedIndices = nextOpts
    .map((o, i) => (o.isCorrect ? i : -1))
    .filter((i) => i >= 0);

  const safeOpts =
    checkedIndices.length > 0
      ? nextOpts
      : nextOpts.map((o, i) => ({ ...o, isCorrect: i === 0 }));

  const finalIndices = safeOpts
    .map((o, i) => (o.isCorrect ? i : -1))
    .filter((i) => i >= 0);

  const cleanedOpts = safeOpts.map((o) => {
    const entry: Record<string, any> = {
      text: o.text,
      isCorrect: o.isCorrect,
    };
    if (o.feedbackSuccess?.trim()) entry.feedbackSuccess = o.feedbackSuccess.trim();
    if (o.feedbackFail?.trim()) entry.feedbackFail = o.feedbackFail.trim();
    if (o.theoryRefId?.trim()) entry.theoryRefId = o.theoryRefId.trim();
    return entry;
  });

  return {
    options: cleanedOpts,
    multiSelect: multiSelect || finalIndices.length > 1,
    correctIndex: finalIndices[0] ?? 0,
    correctIndices: multiSelect || finalIndices.length > 1 ? finalIndices : undefined,
  };
}

export const QuizEditorForm: React.FC<QuizEditorFormProps> = ({
  block,
  theoryTargets = [],
  onUpdate,
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => {
  const options = normalizeQuizOptions(block);
  const isMultiSelect = Boolean(block.multiSelect);

  const commitOptions = (nextOpts: NormalizedOption[], nextMulti: boolean = isMultiSelect) => {
    onUpdate(buildSyncedQuizPatch(nextOpts, nextMulti));
  };

  const toggleCorrect = (idx: number) => {
    if (isMultiSelect) {
      const currentlyChecked = options.filter((o) => o.isCorrect).length;
      const next = options.map((o, i) => {
        if (i !== idx) return o;
        if (o.isCorrect && currentlyChecked <= 1) return o;
        return { ...o, isCorrect: !o.isCorrect };
      });
      commitOptions(next, true);
    } else {
      const next = options.map((o, i) => ({ ...o, isCorrect: i === idx }));
      commitOptions(next, false);
    }
  };

  const moveOption = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= options.length) return;
    const next = [...options];
    [next[idx], next[target]] = [next[target], next[idx]];
    commitOptions(next);
  };

  return (
    <div className="space-y-3">
      <StructuredRichFieldEditor
        label="Запитання тесту"
        value={block.question || ''}
        onChange={(nextVal) => onUpdate({ question: nextVal })}
        rows={2}
        placeholder="Сформулюйте запитання для учня..."
        registerFocus={registerFocus}
        subjectCategory={subjectCategory}
        subjectDomain={subjectDomain}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[var(--primary-dark)]">
          Варіанти відповідей ({options.length})
        </span>
        <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={isMultiSelect}
            onChange={(e) => {
              const checked = e.target.checked;
              if (!checked) {
                const firstIdx = Math.max(0, options.findIndex((o) => o.isCorrect));
                const next = options.map((o, i) => ({ ...o, isCorrect: i === firstIdx }));
                commitOptions(next, false);
              } else {
                commitOptions(options, true);
              }
            }}
          />
          <span>Кілька правильних відповідей</span>
        </label>
      </div>

      <div className="space-y-2">
        {options.map((opt, idx) => (
          <div
            key={idx}
            className={`p-2.5 rounded-[var(--radius-sm)] border space-y-2 ${
              opt.isCorrect
                ? 'bg-[var(--ok-bg)] border-[var(--ok-border)]'
                : 'bg-[var(--surface)] border-[var(--border)]'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer shrink-0">
                <input
                  type={isMultiSelect ? 'checkbox' : 'radio'}
                  name={`quiz_correct_${block.id || 'draft'}`}
                  checked={opt.isCorrect}
                  onChange={() => toggleCorrect(idx)}
                />
                <span>
                  {String.fromCharCode(65 + idx)}. {opt.isCorrect ? 'Правильна' : 'Варіант'}
                </span>
              </label>

              <input
                type="text"
                value={opt.text}
                onChange={(e) => {
                  const next = options.map((o, i) =>
                    i === idx ? { ...o, text: e.target.value } : o
                  );
                  commitOptions(next);
                }}
                {...registerFocus((v) => {
                  const next = options.map((o, i) => (i === idx ? { ...o, text: v } : o));
                  commitOptions(next);
                })}
                placeholder={`Текст варіанта ${idx + 1}...`}
                className="input-field py-1 text-xs flex-1 min-w-[140px]"
              />

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={idx === 0}
                  onClick={() => moveOption(idx, -1)}
                  title="Підняти вище"
                >
                  ⬆️
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={idx === options.length - 1}
                  onClick={() => moveOption(idx, 1)}
                  title="Опустити нижче"
                >
                  ⬇️
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={options.length <= 2}
                  onClick={() => {
                    const next = options.filter((_, i) => i !== idx);
                    commitOptions(next);
                  }}
                  title="Видалити варіант"
                >
                  🗑️
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <input
                type="text"
                value={opt.isCorrect ? opt.feedbackSuccess || '' : opt.feedbackFail || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const next = options.map((o, i) =>
                    i === idx
                      ? opt.isCorrect
                        ? { ...o, feedbackSuccess: val }
                        : { ...o, feedbackFail: val }
                      : o
                  );
                  commitOptions(next);
                }}
                placeholder={
                  opt.isCorrect
                    ? 'Коментар після правильного вибору (необов’язково)'
                    : 'Підказка при помилковому виборі (чому це не так)'
                }
                className="input-field py-1 text-xs w-full"
              />

              {theoryTargets.length > 0 && !opt.isCorrect && (
                <select
                  value={opt.theoryRefId || ''}
                  onChange={(e) => {
                    const val = e.target.value || undefined;
                    const next = options.map((o, i) =>
                      i === idx ? { ...o, theoryRefId: val } : o
                    );
                    commitOptions(next);
                  }}
                  className="input-field py-1 text-xs w-full"
                >
                  <option value="">Посилання на правило (якщо потрібно)…</option>
                  {theoryTargets.map((t) => (
                    <option key={t.id} value={t.id}>
                      📖 {t.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        ))}
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          commitOptions([
            ...options,
            {
              text: `Варіант ${options.length + 1}`,
              isCorrect: false,
            },
          ])
        }
      >
        + Додати варіант відповіді
      </Button>

      <div>
        <label className="block font-bold mb-1">Підсумкове пояснення правильної відповіді</label>
        <input
          type="text"
          value={block.explanation || ''}
          onChange={(e) => onUpdate({ explanation: e.target.value })}
          placeholder="Короткий висновок, який побачить учень після вірної відповіді..."
          className="input-field py-1 text-xs w-full"
        />
      </div>
    </div>
  );
};
