import React from 'react';
import { Button } from '../../../components/ui/Button';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { StructuredRichFieldEditor } from '../richtext/StructuredRichFieldEditor';
import type { FocusRegisterFn } from './InteractiveSandboxEditorForm';

export interface InteractiveTaskFormProps {
  block: Record<string, any>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
}

export const OrderingSequenceEditorForm: React.FC<InteractiveTaskFormProps> = ({
  block,
  onUpdate,
}) => {
  const items: string[] = Array.isArray(block.items) ? block.items : [];

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[idx], next[target]] = [next[target], next[idx]];
    onUpdate({ items: next });
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block font-bold mb-1">Заголовок завдання</label>
          <input
            type="text"
            value={block.title || ''}
            onChange={(e) => onUpdate({ title: e.target.value })}
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Підпис напрямку впорядкування</label>
          <input
            type="text"
            value={block.directionLabel || ''}
            onChange={(e) => onUpdate({ directionLabel: e.target.value || undefined })}
            placeholder="Напр.: від першого кроку до фіналу"
            className="input-field py-1 text-xs w-full"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block font-bold text-[var(--primary-dark)]">
          Кроки або події у правильному порядку ({items.length})
        </span>
        {items.map((item, idx) => (
          <div
            key={idx}
            className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]"
          >
            <span className="font-mono font-extrabold text-[var(--text-muted)] px-1">
              {idx + 1}.
            </span>
            <input
              type="text"
              value={item}
              onChange={(e) => {
                const next = items.map((it, i) => (i === idx ? e.target.value : it));
                onUpdate({ items: next });
              }}
              className="input-field py-1 text-xs flex-1 min-w-[160px]"
            />
            <div className="flex items-center gap-1">
              <Button type="button" variant="outline" size="sm" disabled={idx === 0} onClick={() => moveItem(idx, -1)}>
                ⬆️
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={idx === items.length - 1}
                onClick={() => moveItem(idx, 1)}
              >
                ⬇️
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={items.length <= 2}
                onClick={() => onUpdate({ items: items.filter((_, i) => i !== idx) })}
              >
                🗑️
              </Button>
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onUpdate({ items: [...items, `Крок ${items.length + 1}`] })}
        >
          + Додати крок
        </Button>
      </div>
    </div>
  );
};

export const BiasDetectorEditorForm: React.FC<InteractiveTaskFormProps> = ({
  block,
  onUpdate,
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => (
  <div className="space-y-2.5">
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div>
        <label className="block font-bold mb-1">Заголовок вправи</label>
        <input
          type="text"
          value={block.title || ''}
          onChange={(e) => onUpdate({ title: e.target.value })}
          className="input-field py-1 text-xs w-full"
        />
      </div>
      <div>
        <label className="block font-bold mb-1">Гучний заголовок новини / твердження</label>
        <input
          type="text"
          value={block.headline || ''}
          onChange={(e) => onUpdate({ headline: e.target.value })}
          className="input-field py-1 text-xs w-full"
        />
      </div>
    </div>
    <StructuredRichFieldEditor
      label="Детальний опис ситуації для аналізу"
      value={block.claimText || ''}
      onChange={(nextVal) => onUpdate({ claimText: nextVal })}
      rows={3}
      registerFocus={registerFocus}
      subjectCategory={subjectCategory}
      subjectDomain={subjectDomain}
    />
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div>
        <label className="block font-bold mb-1">Варіанти ознак маніпуляції (через кому)</label>
        <input
          type="text"
          value={(block.biasOptions || []).join(', ')}
          onChange={(e) =>
            onUpdate({
              biasOptions: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
            })
          }
          className="input-field py-1 text-xs w-full"
        />
      </div>
      <div>
        <label className="block font-bold mb-1">Правильні відповіді (через кому)</label>
        <input
          type="text"
          value={(block.expectedBiases || []).join(', ')}
          onChange={(e) =>
            onUpdate({
              expectedBiases: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
            })
          }
          className="input-field py-1 text-xs w-full"
        />
      </div>
    </div>
    <div>
      <label className="block font-bold mb-1">Пояснення виявленої маніпуляції</label>
      <input
        type="text"
        value={block.explanation || ''}
        onChange={(e) => onUpdate({ explanation: e.target.value || undefined })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
  </div>
);
