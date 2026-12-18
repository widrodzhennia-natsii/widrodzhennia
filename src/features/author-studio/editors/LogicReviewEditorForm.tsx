import React from 'react';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { StructuredRichFieldEditor } from '../richtext/StructuredRichFieldEditor';
import type { FocusRegisterFn } from './InteractiveSandboxEditorForm';

interface LogicReviewEditorFormProps {
  block: Record<string, any>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
}

type VerdictId = 'already_solved' | 'error_found' | 'missing_data';

const VERDICT_META: Array<{ id: VerdictId; shortTitle: string; defaultLabel: string }> = [
  {
    id: 'error_found',
    shortTitle: '⚠️ У твердженні або розв’язанні є помилка',
    defaultLabel: '⚠️ У твердженні або записі є помилка / суперечність',
  },
  {
    id: 'already_solved',
    shortTitle: '✅ Дані точні, відповідь уже правильна',
    defaultLabel: '✅ Дані точні — запитувана відповідь уже готова (без обчислень)',
  },
  {
    id: 'missing_data',
    shortTitle: '❓ Даних недостатньо для перевірки',
    defaultLabel: '❓ Даних недостатньо — визначити значення неможливо',
  },
];

export const LogicReviewEditorForm: React.FC<LogicReviewEditorFormProps> = ({
  block,
  onUpdate,
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => {
  const scenarioText = block.scenarioPrompt ?? block.prompt ?? '';
  const expectedVerdict: VerdictId =
    block.expectedVerdict === 'already_solved' ||
    block.expectedVerdict === 'missing_data' ||
    block.expectedVerdict === 'error_found'
      ? block.expectedVerdict
      : 'error_found';

  const currentOptions: Array<{ id: VerdictId; label: string }> =
    Array.isArray(block.verdictOptions) && block.verdictOptions.length > 0
      ? block.verdictOptions
      : VERDICT_META.map((m) => ({ id: m.id, label: m.defaultLabel }));

  const getOptionLabel = (id: VerdictId): string => {
    const found = currentOptions.find((o) => o.id === id);
    if (found?.label) return found.label;
    return VERDICT_META.find((m) => m.id === id)?.defaultLabel || '';
  };

  const updateVerdictLabel = (id: VerdictId, nextLabel: string) => {
    const updated = VERDICT_META.map((m) => ({
      id: m.id,
      label: m.id === id ? nextLabel : getOptionLabel(m.id),
    }));
    onUpdate({ verdictOptions: updated });
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block font-bold mb-1">Заголовок завдання</label>
        <input
          type="text"
          value={block.title || ''}
          onChange={(e) => onUpdate({ title: e.target.value })}
          placeholder="Наприклад: Перевірка запису учня / Аудит розв’язання"
          className="input-field py-1 text-xs w-full"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block font-bold mb-1">Хто чи що стверджує (плашка над умовою)</label>
          <input
            type="text"
            value={block.claimedLabel || ''}
            onChange={(e) => onUpdate({ claimedLabel: e.target.value || undefined })}
            placeholder="Напр.: Запис у зошиті / Заява новини"
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Заявлене твердження або число</label>
          <input
            type="text"
            value={block.claimedValue ?? ''}
            onChange={(e) => onUpdate({ claimedValue: e.target.value || undefined })}
            placeholder="Напр.: P = 24 см або 3·(4+2) = 14"
            className="input-field py-1 text-xs w-full"
          />
        </div>
      </div>

      <StructuredRichFieldEditor
        label="Опис ситуації та завдання для перевірки"
        value={scenarioText}
        onChange={(nextVal) => onUpdate({ scenarioPrompt: nextVal })}
        rows={3}
        placeholder="Опишіть крок або твердження, яке учень має критично перевірити..."
        registerFocus={registerFocus}
        subjectCategory={subjectCategory}
        subjectDomain={subjectDomain}
      />

      <div className="space-y-1.5">
        <label className="block font-bold text-[var(--primary-dark)]">
          Який висновок є правильним?
        </label>
        <select
          value={expectedVerdict}
          onChange={(e) => onUpdate({ expectedVerdict: e.target.value as VerdictId })}
          className="input-field py-1.5 text-xs w-full font-bold"
        >
          {VERDICT_META.map((m) => (
            <option key={m.id} value={m.id}>
              {m.shortTitle}
            </option>
          ))}
        </select>
      </div>

      <details className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
        <summary className="cursor-pointer text-xs font-bold text-[var(--primary-dark)] select-none">
          ✏️ Налаштувати текст 3 кнопок-висновків для учня
        </summary>
        <div className="mt-2 space-y-2">
          {VERDICT_META.map((m) => (
            <div key={m.id}>
              <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">
                {m.shortTitle}
              </label>
              <input
                type="text"
                value={getOptionLabel(m.id)}
                onChange={(e) => updateVerdictLabel(m.id, e.target.value)}
                className="input-field py-1 text-xs w-full"
              />
            </div>
          ))}
        </div>
      </details>

      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
        <div className="text-xs font-bold text-[var(--primary-dark)]">
          🎯 Уточнювальна відповідь після виявлення помилки (необов’язково)
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">
            Запитання після правильного висновку
          </label>
          <input
            type="text"
            value={block.followUpQuestion || ''}
            onChange={(e) => onUpdate({ followUpQuestion: e.target.value || undefined })}
            placeholder="Напр.: Вкажіть правильне значення:"
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">
              Правильна відповідь
            </label>
            <input
              type="text"
              value={block.followUpAnswer ?? ''}
              onChange={(e) => onUpdate({ followUpAnswer: e.target.value || undefined })}
              placeholder="Напр.: 18 або 2*(a+b)"
              className="input-field py-1 text-xs w-full font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">
              Одиниця виміру
            </label>
            <input
              type="text"
              value={block.followUpUnit || ''}
              onChange={(e) => onUpdate({ followUpUnit: e.target.value || undefined })}
              placeholder="см, грн, %..."
              className="input-field py-1 text-xs w-full"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block font-bold mb-1">Пояснення правильного висновку</label>
          <input
            type="text"
            value={block.explanation || ''}
            onChange={(e) => onUpdate({ explanation: e.target.value })}
            placeholder="Чому саме такий висновок правильний..."
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Підказка учню</label>
          <input
            type="text"
            value={block.hint || ''}
            onChange={(e) => onUpdate({ hint: e.target.value || undefined })}
            placeholder="На що звернути увагу при перевірці..."
            className="input-field py-1 text-xs w-full"
          />
        </div>
      </div>
    </div>
  );
};
