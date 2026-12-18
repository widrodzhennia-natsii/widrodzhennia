import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { StructuredRichFieldEditor } from '../richtext/StructuredRichFieldEditor';
import type { FocusRegisterFn } from './InteractiveSandboxEditorForm';

export {
  OrderingSequenceEditorForm,
  BiasDetectorEditorForm,
} from './OrderingAndBiasEditorForms';

interface InteractiveTaskFormProps {
  block: Record<string, any>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
}

export const ClozeFillEditorForm: React.FC<InteractiveTaskFormProps> = ({
  block,
  onUpdate,
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => (
  <div className="space-y-2.5">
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
      <label className="block font-bold mb-1">Коротка інструкція учню</label>
      <input
        type="text"
        value={block.prompt || ''}
        onChange={(e) => onUpdate({ prompt: e.target.value })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
    <StructuredRichFieldEditor
      label="Текст із пропусками (виділіть слово в тексті, щоб зробити пропуском)"
      value={block.templateText || ''}
      onChange={(nextVal) => onUpdate({ templateText: nextVal })}
      contextMode="cloze"
      rows={3}
      registerFocus={registerFocus}
      subjectCategory={subjectCategory}
      subjectDomain={subjectDomain}
    />
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div>
        <label className="block font-bold mb-1">Як учень заповнює пропуски</label>
        <select
          value={block.inputMode || 'hybrid'}
          onChange={(e) => onUpdate({ inputMode: e.target.value })}
          className="input-field py-1 text-xs w-full"
        >
          <option value="hybrid">Обидва способи (підказки + ввід із клавіатури)</option>
          <option value="bank">Лише вибір зі списку слів</option>
          <option value="typing">Лише самостійний ввід тексту</option>
        </select>
      </div>
      <div>
        <label className="block font-bold mb-1">Зайві слова-пастки (через кому)</label>
        <input
          type="text"
          value={(block.distractors || []).join(', ')}
          onChange={(e) =>
            onUpdate({
              distractors: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
            })
          }
          placeholder="Слова, які плутають і не підходять..."
          className="input-field py-1 text-xs w-full"
        />
      </div>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div>
        <label className="block font-bold mb-1">Пояснення після виконання</label>
        <input
          type="text"
          value={block.explanation || ''}
          onChange={(e) => onUpdate({ explanation: e.target.value || undefined })}
          className="input-field py-1 text-xs w-full"
        />
      </div>
      <div>
        <label className="block font-bold mb-1">Підказка учню</label>
        <input
          type="text"
          value={block.hint || ''}
          onChange={(e) => onUpdate({ hint: e.target.value || undefined })}
          className="input-field py-1 text-xs w-full"
        />
      </div>
    </div>
  </div>
);

export const MatchingPairsEditorForm: React.FC<InteractiveTaskFormProps> = ({
  block,
  onUpdate,
}) => {
  const [bulkMode, setBulkMode] = useState(false);
  const pairs: Array<{ id?: string; left: string; right: string }> = Array.isArray(block.pairs)
    ? block.pairs
    : [];

  const updatePair = (idx: number, patch: Partial<{ left: string; right: string }>) => {
    const next = pairs.map((p, i) =>
      i === idx ? { id: p.id || `pair_${i}`, ...p, ...patch } : p
    );
    onUpdate({ pairs: next });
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
          <label className="block font-bold mb-1">Інструкція</label>
          <input
            type="text"
            value={block.prompt || ''}
            onChange={(e) => onUpdate({ prompt: e.target.value })}
            className="input-field py-1 text-xs w-full"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[var(--primary-dark)]">
          Пари відповідностей ({pairs.length})
        </span>
        <Button type="button" variant="outline" size="sm" onClick={() => setBulkMode((v) => !v)}>
          {bulkMode ? '🗂️ Картками' : '📋 Вставити списком'}
        </Button>
      </div>

      {bulkMode ? (
        <div>
          <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">
            По одній парі на рядок у форматі «Ліве = Праве»
          </label>
          <textarea
            rows={5}
            value={pairs.map((p) => `${p.left} = ${p.right}`).join('\n')}
            onChange={(e) => {
              const parsed = e.target.value
                .split(/\r?\n/)
                .map((line, idx) => {
                  const eq = line.indexOf('=');
                  if (eq === -1) return null;
                  return {
                    id: pairs[idx]?.id || `pair_${idx}`,
                    left: line.slice(0, eq).trim(),
                    right: line.slice(eq + 1).trim(),
                  };
                })
                .filter(Boolean);
              onUpdate({ pairs: parsed });
            }}
            className="input-field text-xs w-full font-mono"
          />
        </div>
      ) : (
        <div className="space-y-1.5">
          {pairs.map((pair, idx) => (
            <div
              key={pair.id || idx}
              className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto] gap-1.5 items-center p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]"
            >
              <input
                type="text"
                value={pair.left || ''}
                onChange={(e) => updatePair(idx, { left: e.target.value })}
                placeholder={`Ліва картка ${idx + 1}`}
                className="input-field py-1 text-xs w-full"
              />
              <span className="text-center font-bold text-[var(--text-muted)]">↔</span>
              <input
                type="text"
                value={pair.right || ''}
                onChange={(e) => updatePair(idx, { right: e.target.value })}
                placeholder={`Права картка ${idx + 1}`}
                className="input-field py-1 text-xs w-full"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pairs.length <= 2}
                onClick={() => onUpdate({ pairs: pairs.filter((_, i) => i !== idx) })}
                title="Видалити пару"
              >
                🗑️
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onUpdate({
                pairs: [
                  ...pairs,
                  {
                    id: `pair_${pairs.length + 1}`,
                    left: `Поняття ${pairs.length + 1}`,
                    right: `Відповідник ${pairs.length + 1}`,
                  },
                ],
              })
            }
          >
            + Додати пару
          </Button>
        </div>
      )}
    </div>
  );
};
