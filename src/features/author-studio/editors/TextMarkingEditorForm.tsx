import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { StructuredRichFieldEditor } from '../richtext/StructuredRichFieldEditor';
import type { FocusRegisterFn } from './InteractiveSandboxEditorForm';

interface TextMarkingEditorFormProps {
  block: Record<string, any>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
}

interface MarkingToolDef {
  id: string;
  label: string;
  preview: string;
  group: 'syntax' | 'morphology' | 'analysis';
}

const MARKING_TOOL_PRESETS: MarkingToolDef[] = [
  { id: 'subj', label: 'Підмет', preview: '───', group: 'syntax' },
  { id: 'pred', label: 'Присудок', preview: '═══', group: 'syntax' },
  { id: 'attr', label: 'Означення', preview: '〰', group: 'syntax' },
  { id: 'obj', label: 'Додаток', preview: '- - -', group: 'syntax' },
  { id: 'adv', label: 'Обставина', preview: '─·─·', group: 'syntax' },
  { id: 'ortho', label: 'Орфограма', preview: '[…]', group: 'morphology' },
  { id: 'prefix', label: 'Префікс', preview: '¬', group: 'morphology' },
  { id: 'root', label: 'Корінь', preview: '⌒', group: 'morphology' },
  { id: 'suffix', label: 'Суфікс', preview: '∧', group: 'morphology' },
  { id: 'ending', label: 'Закінчення', preview: '□', group: 'morphology' },
  { id: 'stem', label: 'Основа', preview: '⊔', group: 'morphology' },
  { id: 'key_term', label: 'Ключове слово', preview: '◆', group: 'analysis' },
  { id: 'thesis', label: 'Головна теза', preview: '★', group: 'analysis' },
  { id: 'evidence', label: 'Аргумент / доказ', preview: '📌', group: 'analysis' },
  { id: 'fact', label: 'Факт', preview: '◈', group: 'analysis' },
  { id: 'fine_print', label: 'Пастка / ризик', preview: '⚠️', group: 'analysis' },
  { id: 'rule', label: 'Правило', preview: '⚖️', group: 'analysis' },
];

const KNOWN_IDS = new Set(MARKING_TOOL_PRESETS.map((t) => t.id));

export const TextMarkingEditorForm: React.FC<TextMarkingEditorFormProps> = ({
  block,
  onUpdate,
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => {
  const [customToolInput, setCustomToolInput] = useState('');
  const activeTools: string[] = Array.isArray(block.availableTools)
    ? block.availableTools.map((t: any) => String(t).trim()).filter(Boolean)
    : ['subj', 'pred'];

  const toggleTool = (id: string) => {
    const exists = activeTools.includes(id);
    if (exists && activeTools.length <= 1) return;
    const next = exists ? activeTools.filter((t) => t !== id) : [...activeTools, id];
    onUpdate({ availableTools: next });
  };

  const extraTools = activeTools.filter((id) => !KNOWN_IDS.has(id));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block font-bold mb-1">Назва вправи</label>
          <input
            type="text"
            value={block.title || ''}
            onChange={(e) => onUpdate({ title: e.target.value })}
            placeholder="Наприклад: Синтаксичний або морфемний розбір"
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Режим перевірки</label>
          <select
            value={block.toleranceMode || 'exact'}
            onChange={(e) =>
              onUpdate({ toleranceMode: e.target.value === 'partial' ? 'partial' : 'exact' })
            }
            className="input-field py-1 text-xs w-full"
          >
            <option value="exact">Точний збіг усіх позначок (100%)</option>
            <option value="partial">М’яка перевірка (від 80% вірних)</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block font-bold mb-1">Завдання для учня</label>
        <input
          type="text"
          value={block.prompt || ''}
          onChange={(e) => onUpdate({ prompt: e.target.value })}
          {...registerFocus((v) => onUpdate({ prompt: v }))}
          placeholder="Напр.: Позначте підмет і присудок у реченні..."
          className="input-field py-1 text-xs w-full"
        />
      </div>

      <StructuredRichFieldEditor
        label="Речення або слово з еталонними мітками (виділіть слово, щоб позначити роль)"
        value={block.sentence || ''}
        onChange={(nextVal) => onUpdate({ sentence: nextVal })}
        contextMode="text_marking"
        availableMarkingTools={activeTools}
        rows={2}
        placeholder="Наприклад: Козаки впевнено тримали оборону."
        registerFocus={registerFocus}
        subjectCategory={subjectCategory}
        subjectDomain={subjectDomain}
      />

      <div className="space-y-2 p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]">
        <div className="font-bold text-[var(--primary-dark)]">
          Олівці та інструменти учня ({activeTools.length} обрано)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MARKING_TOOL_PRESETS.map((tool) => {
            const isOn = activeTools.includes(tool.id);
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => toggleTool(tool.id)}
                className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                  isOn
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {tool.group === 'syntax' ? (
                  <span className="syntax-preview-chip" aria-hidden="true">
                    <span className={`sem-${tool.id} inline-block min-w-[22px] h-[11px]`} />
                  </span>
                ) : (
                  <span className="font-mono">{tool.preview}</span>
                )}
                <span>{tool.label}</span>
                {isOn && <span>✓</span>}
              </button>
            );
          })}
          {extraTools.map((customId) => (
            <button
              key={customId}
              type="button"
              onClick={() => toggleTool(customId)}
              className="px-2.5 py-1 rounded-[var(--radius-sm)] border bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)] text-[11px] font-bold cursor-pointer"
            >
              {customId} ✕
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          <input
            type="text"
            value={customToolInput}
            onChange={(e) => setCustomToolInput(e.target.value)}
            placeholder="Своя роль/позначка..."
            className="input-field py-1 text-xs flex-1 min-w-[140px]"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const cleaned = customToolInput.trim();
              if (!cleaned) return;
              if (!activeTools.includes(cleaned)) {
                onUpdate({ availableTools: [...activeTools, cleaned] });
              }
              setCustomToolInput('');
            }}
          >
            + Додати інструмент
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block font-bold mb-1">Пояснення після розбору</label>
          <input
            type="text"
            value={block.explanation || ''}
            onChange={(e) => onUpdate({ explanation: e.target.value || undefined })}
            placeholder="Чому саме так виділено члени речення чи частини слова..."
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Підказка учню</label>
          <input
            type="text"
            value={block.hint || ''}
            onChange={(e) => onUpdate({ hint: e.target.value || undefined })}
            placeholder="Підказка перед перевіркою..."
            className="input-field py-1 text-xs w-full"
          />
        </div>
      </div>
    </div>
  );
};
