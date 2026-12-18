import React from 'react';
import { Button } from '../../../components/ui/Button';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { StructuredRichFieldEditor } from '../richtext/StructuredRichFieldEditor';
import type { FocusRegisterFn } from './InteractiveSandboxEditorForm';

export {
  NotebookAndBossEditorForm,
  SomaticPauseEditorForm,
} from './NotebookAndSomaticEditorForms';

interface BasicBlockFormProps {
  block: Record<string, any>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
}

const CHARACTER_PRESETS: Array<{ speaker: string; avatar: string }> = [
  { speaker: 'Наставник', avatar: '👨‍🏫' },
  { speaker: 'Провідник', avatar: '🧭' },
  { speaker: 'Дослідниця', avatar: '🔬' },
  { speaker: 'Мудра Сова', avatar: '🦉' },
  { speaker: 'Майстер', avatar: '🛠️' },
];

export const DialogueEditorForm: React.FC<BasicBlockFormProps> = ({
  block,
  onUpdate,
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => (
  <div className="space-y-2.5">
    <div className="flex flex-wrap gap-1.5">
      {CHARACTER_PRESETS.map((preset) => (
        <button
          key={preset.speaker}
          type="button"
          onClick={() => onUpdate({ speaker: preset.speaker, avatar: preset.avatar })}
          className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
            block.speaker === preset.speaker
              ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          {preset.avatar} {preset.speaker}
        </button>
      ))}
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      <div>
        <label className="block font-bold mb-1">Ім’я персонажа</label>
        <input
          type="text"
          value={block.speaker || ''}
          onChange={(e) => onUpdate({ speaker: e.target.value })}
          className="input-field py-1 text-xs w-full"
        />
      </div>
      <div>
        <label className="block font-bold mb-1">Значок / аватар</label>
        <input
          type="text"
          value={block.avatar || '👤'}
          onChange={(e) => onUpdate({ avatar: e.target.value || '👤' })}
          className="input-field py-1 text-xs w-full"
        />
      </div>
      <div>
        <label className="block font-bold mb-1">Настрій репліки</label>
        <select
          value={block.emote || 'idea'}
          onChange={(e) => onUpdate({ emote: e.target.value })}
          className="input-field py-1 text-xs w-full"
        >
          <option value="idea">💡 Ідея / натхнення</option>
          <option value="joy">😊 Радість / підтримка</option>
          <option value="question">❓ Запитання / інтрига</option>
          <option value="sweat">😅 Складність / застереження</option>
        </select>
      </div>
    </div>

    <StructuredRichFieldEditor
      label="Текст репліки"
      value={block.text || ''}
      onChange={(nextVal) => onUpdate({ text: nextVal })}
      rows={3}
      registerFocus={registerFocus}
      subjectCategory={subjectCategory}
      subjectDomain={subjectDomain}
    />
  </div>
);

export const TheoryAndFactEditorForm: React.FC<BasicBlockFormProps> = ({
  block,
  onUpdate,
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => {
  const isTheory = block.type === 'block_theory_rule';
  const steps: string[] = Array.isArray(block.stepByStepBreakdown)
    ? block.stepByStepBreakdown
    : [];

  const updateStep = (idx: number, val: string) => {
    const next = steps.map((s, i) => (i === idx ? val : s));
    onUpdate({ stepByStepBreakdown: next });
  };

  return (
    <div className="space-y-2.5">
      <div className={isTheory ? '' : 'grid grid-cols-1 sm:grid-cols-2 gap-2'}>
        <div>
          <label className="block font-bold mb-1">Заголовок</label>
          <input
            type="text"
            value={block.title || block.headline || ''}
            onChange={(e) =>
              onUpdate(
                isTheory
                  ? { title: e.target.value }
                  : { headline: e.target.value, title: e.target.value }
              )
            }
            className="input-field py-1 text-xs w-full"
          />
        </div>
        {!isTheory && (
          <div>
            <label className="block font-bold mb-1">Мітка контексту (бірка зліва вгорі)</label>
            <input
              type="text"
              value={block.locationLabel || ''}
              onChange={(e) => onUpdate({ locationLabel: e.target.value || 'Контекст' })}
              placeholder="Довідка / Образ-якір / Історія"
              className="input-field py-1 text-xs w-full"
            />
          </div>
        )}
      </div>

      <StructuredRichFieldEditor
        label="Основне пояснення (можна додавати схеми, формули й теги)"
        value={block.ruleSummary || block.contentSummary || ''}
        onChange={(nextVal) =>
          onUpdate(isTheory ? { ruleSummary: nextVal } : { contentSummary: nextVal })
        }
        rows={4}
        registerFocus={registerFocus}
        subjectCategory={subjectCategory}
        subjectDomain={subjectDomain}
      />

      <div>
        <label className="block font-bold mb-1">Ключова формула або правило у рамці (необов’язково)</label>
        <input
          type="text"
          value={block.formulaText || ''}
          onChange={(e) => onUpdate({ formulaText: e.target.value || undefined })}
          placeholder="Наприклад: S = a · b або $a^2 + b^2 = c^2$"
          className="input-field py-1 text-xs w-full font-mono"
        />
      </div>

      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[var(--primary-dark)]">
            Покроковий розбір ({steps.length})
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onUpdate({ stepByStepBreakdown: [...steps, `Крок ${steps.length + 1}`] })}
          >
            + Додати крок
          </Button>
        </div>
        {steps.map((stepText, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            <span className="font-mono font-bold text-[var(--text-muted)] shrink-0">
              {idx + 1}.
            </span>
            <input
              type="text"
              value={stepText}
              onChange={(e) => updateStep(idx, e.target.value)}
              className="input-field py-1 text-xs flex-1 min-w-0"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const next = steps.filter((_, i) => i !== idx);
                onUpdate({ stepByStepBreakdown: next.length > 0 ? next : [] });
              }}
            >
              🗑️
            </Button>
          </div>
        ))}
      </div>

      <details className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]">
        <summary className="cursor-pointer font-bold text-[var(--text-muted)] select-none">
          💻 Приклад коду або запису (необов’язково)
        </summary>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={block.codeLanguage || ''}
            onChange={(e) => onUpdate({ codeLanguage: e.target.value || undefined })}
            placeholder="Мова (python, js, text)"
            className="input-field py-1 text-xs font-mono"
          />
          <textarea
            rows={2}
            value={block.codeSnippet || ''}
            onChange={(e) => onUpdate({ codeSnippet: e.target.value || undefined })}
            placeholder="Фрагмент коду..."
            className="input-field py-1 text-xs font-mono sm:col-span-2"
          />
        </div>
      </details>
    </div>
  );
};
