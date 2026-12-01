import React from 'react';
import { FocusRegisterFn } from './InteractiveSandboxEditorForm';

interface InteractiveTaskFormProps {
  block: Record<string, any>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
}

export const ClozeFillEditorForm: React.FC<InteractiveTaskFormProps> = ({
  block,
  onUpdate,
  registerFocus,
}) => (
  <div className="space-y-2">
    <div>
      <label className="block font-bold mb-1">Заголовок</label>
      <input
        type="text"
        value={block.title || ''}
        onChange={(e) => onUpdate({ title: e.target.value })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
    <div>
      <label className="block font-bold mb-1">Умова</label>
      <input
        type="text"
        value={block.prompt || ''}
        onChange={(e) => onUpdate({ prompt: e.target.value })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
    <div>
      <label className="block font-bold mb-1">Шаблон із пропусками [[gap:відповідь]]</label>
      <textarea
        rows={3}
        value={block.templateText || ''}
        onChange={(e) => onUpdate({ templateText: e.target.value })}
        {...registerFocus((v) => onUpdate({ templateText: v }))}
        className="input-field text-xs w-full font-mono"
      />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div>
        <label className="block font-bold mb-1">Режим вводу</label>
        <select
          value={block.inputMode || 'hybrid'}
          onChange={(e) => onUpdate({ inputMode: e.target.value })}
          className="input-field py-1 text-xs w-full"
        >
          <option value="hybrid">Гібридний (кліки + текст)</option>
          <option value="bank">Лише банк слів</option>
          <option value="typing">Лише ручний ввід</option>
        </select>
      </div>
      <div>
        <label className="block font-bold mb-1">Зайві слова (через кому)</label>
        <input
          type="text"
          value={(block.distractors || []).join(', ')}
          onChange={(e) =>
            onUpdate({
              distractors: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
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
  const pairs: Array<{ id?: string; left: string; right: string }> = Array.isArray(block.pairs)
    ? block.pairs
    : [];

  return (
    <div className="space-y-2">
      <div>
        <label className="block font-bold mb-1">Заголовок</label>
        <input
          type="text"
          value={block.title || ''}
          onChange={(e) => onUpdate({ title: e.target.value })}
          className="input-field py-1 text-xs w-full"
        />
      </div>
      <div>
        <label className="block font-bold mb-1">Пари (формат «Ліве = Праве», по одній на рядок)</label>
        <textarea
          rows={4}
          value={pairs.map((p) => `${p.left} = ${p.right}`).join('\n')}
          onChange={(e) => {
            const parsed = e.target.value
              .split(/\r?\n/)
              .map((line, idx) => {
                const eq = line.indexOf('=');
                if (eq === -1) return null;
                return {
                  id: `pair_${idx}`,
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
    </div>
  );
};

export const OrderingSequenceEditorForm: React.FC<InteractiveTaskFormProps> = ({
  block,
  onUpdate,
}) => (
  <div className="space-y-2">
    <div>
      <label className="block font-bold mb-1">Заголовок</label>
      <input
        type="text"
        value={block.title || ''}
        onChange={(e) => onUpdate({ title: e.target.value })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
    <div>
      <label className="block font-bold mb-1">Орієнтир напрямку (необов’язково)</label>
      <input
        type="text"
        value={block.directionLabel || ''}
        onChange={(e) => onUpdate({ directionLabel: e.target.value })}
        placeholder="Наприклад: від першого кроку до фіналу"
        className="input-field py-1 text-xs w-full"
      />
    </div>
    <div>
      <label className="block font-bold mb-1">Елементи у правильному порядку (по 1 на рядок)</label>
      <textarea
        rows={4}
        value={(block.items || []).join('\n')}
        onChange={(e) =>
          onUpdate({
            items: e.target.value
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean),
          })
        }
        className="input-field text-xs w-full font-mono"
      />
    </div>
  </div>
);

export const BiasDetectorEditorForm: React.FC<InteractiveTaskFormProps> = ({
  block,
  onUpdate,
  registerFocus,
}) => (
  <div className="space-y-2">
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
      <label className="block font-bold mb-1">Кейс / Заголовок новини</label>
      <input
        type="text"
        value={block.headline || ''}
        onChange={(e) => onUpdate({ headline: e.target.value })}
        className="input-field py-1 text-xs w-full"
      />
    </div>
    <div>
      <label className="block font-bold mb-1">Текст твердження</label>
      <textarea
        rows={3}
        value={block.claimText || ''}
        onChange={(e) => onUpdate({ claimText: e.target.value })}
        {...registerFocus((v) => onUpdate({ claimText: v }))}
        className="input-field text-xs w-full"
      />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div>
        <label className="block font-bold mb-1">Варіанти ознак (через кому)</label>
        <input
          type="text"
          value={(block.biasOptions || []).join(', ')}
          onChange={(e) =>
            onUpdate({
              biasOptions: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          className="input-field py-1 text-xs w-full"
        />
      </div>
      <div>
        <label className="block font-bold mb-1">Очікувані маніпуляції (через кому)</label>
        <input
          type="text"
          value={(block.expectedBiases || []).join(', ')}
          onChange={(e) =>
            onUpdate({
              expectedBiases: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          className="input-field py-1 text-xs w-full"
        />
      </div>
    </div>
  </div>
);

export const BranchingDecisionEditorForm: React.FC<InteractiveTaskFormProps> = ({
  block,
  onUpdate,
  registerFocus,
}) => {
  const choices: any[] = Array.isArray(block.choices) ? block.choices : [];
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block font-bold mb-1">Заголовок ситуації</label>
          <input
            type="text"
            value={block.title || ''}
            onChange={(e) => onUpdate({ title: e.target.value })}
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Тег сфери</label>
          <input
            type="text"
            value={block.situationTag || ''}
            onChange={(e) => onUpdate({ situationTag: e.target.value })}
            placeholder="Кібергігієна / Безпека / Право"
            className="input-field py-1 text-xs w-full"
          />
        </div>
      </div>
      <div>
        <label className="block font-bold mb-1">Опис ситуації</label>
        <textarea
          rows={3}
          value={block.scenarioPrompt || ''}
          onChange={(e) => onUpdate({ scenarioPrompt: e.target.value })}
          {...registerFocus((v) => onUpdate({ scenarioPrompt: v }))}
          className="input-field text-xs w-full"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block font-bold">Варіанти вибору (label | outcomeText | nextStepId)</label>
        <textarea
          rows={4}
          value={choices
            .map((c) => `${c.label || ''} | ${c.outcomeText || ''} | ${c.nextStepId || ''}`)
            .join('\n')}
          onChange={(e) => {
            const parsed = e.target.value
              .split(/\r?\n/)
              .map((line, idx) => {
                const parts = line.split('|').map((p) => p.trim());
                if (!parts[0]) return null;
                return {
                  id: choices[idx]?.id || `choice_${idx + 1}`,
                  label: parts[0],
                  outcomeText: parts[1] || 'Рішення зафіксовано.',
                  nextStepId: parts[2] || undefined,
                  isOptimal: choices[idx]?.isOptimal,
                  effects: choices[idx]?.effects,
                };
              })
              .filter(Boolean);
            onUpdate({ choices: parsed });
          }}
          className="input-field text-xs w-full font-mono"
        />
      </div>
      <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
        <input
          type="checkbox"
          checked={Boolean(block.isEnding)}
          onChange={(e) => onUpdate({ isEnding: e.target.checked })}
        />
        <span>Показувати карту наслідків на цьому кроці</span>
      </label>
    </div>
  );
};
