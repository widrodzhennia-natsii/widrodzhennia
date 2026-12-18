import React from 'react';
import { Button } from '../../../components/ui/Button';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { METRIC_META, resolveMetricLabel } from '../../story-player/blocks/BranchConsequenceMap';
import { StructuredRichFieldEditor } from '../richtext/StructuredRichFieldEditor';
import type { FocusRegisterFn } from './InteractiveSandboxEditorForm';

interface BranchingDecisionEditorFormProps {
  block: Record<string, any>;
  draftBlocks?: Array<Record<string, any>>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
}

const DEFAULT_METRICS_KEYS = ['safety', 'trust', 'time'];

export const BranchingDecisionEditorForm: React.FC<BranchingDecisionEditorFormProps> = ({
  block,
  draftBlocks = [],
  onUpdate,
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => {
  const choices: Array<Record<string, any>> = Array.isArray(block.choices) ? block.choices : [];
  const initialMetrics: Record<string, number> =
    block.initialMetrics && typeof block.initialMetrics === 'object'
      ? block.initialMetrics
      : { safety: 60, trust: 50, time: 100 };

  const activeMetricKeys = Array.from(
    new Set([
      ...Object.keys(initialMetrics),
      ...choices.flatMap((c) => Object.keys(c.effects || {})),
      ...(Object.keys(initialMetrics).length === 0 ? DEFAULT_METRICS_KEYS : []),
    ])
  );

  const stepTargets = draftBlocks
    .map((b, idx) => ({ b, idx }))
    .filter(({ b }) => b && b !== block && b.id);

  const updateChoiceAt = (idx: number, patch: Record<string, any>) => {
    const next = choices.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    onUpdate({ choices: next });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block font-bold mb-1">Заголовок ситуації</label>
          <input
            type="text"
            value={block.title || ''}
            onChange={(e) => onUpdate({ title: e.target.value })}
            placeholder="Наприклад: Невідомий дзвінок або вибір стратегії"
            className="input-field py-1 text-xs w-full"
          />
        </div>
        <div>
          <label className="block font-bold mb-1">Тематична мітка</label>
          <input
            type="text"
            value={block.situationTag || ''}
            onChange={(e) => onUpdate({ situationTag: e.target.value })}
            placeholder="Кібергігієна / Безпека / Екологія"
            className="input-field py-1 text-xs w-full"
          />
        </div>
      </div>

      <StructuredRichFieldEditor
        label="Опис життєвої чи навчальної ситуації"
        value={block.scenarioPrompt || ''}
        onChange={(nextVal) => onUpdate({ scenarioPrompt: nextVal })}
        rows={3}
        placeholder="Опишіть дилему, у якій учень має ухвалити рішення..."
        registerFocus={registerFocus}
        subjectCategory={subjectCategory}
        subjectDomain={subjectDomain}
      />

      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[var(--primary-dark)]">
            Показники симуляції на старті
          </span>
          <select
            value=""
            onChange={(e) => {
              const k = e.target.value;
              if (!k) return;
              onUpdate({
                initialMetrics: { ...initialMetrics, [k]: 50 },
              });
            }}
            className="input-field py-1 text-xs"
          >
            <option value="">+ Додати показник...</option>
            {Object.entries(METRIC_META)
              .filter(([k]) => !activeMetricKeys.includes(k))
              .map(([k, meta]) => (
                <option key={k} value={k}>
                  {meta.icon} {meta.label}
                </option>
              ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {activeMetricKeys.map((k) => {
            const meta = resolveMetricLabel(k, block.metricLabels);
            return (
              <div
                key={k}
                className="flex items-center justify-between gap-1.5 p-1.5 rounded border border-[var(--border)] bg-[var(--surface-alt)]"
              >
                <span className="text-[11px] font-bold truncate">
                  {meta.icon} {meta.label}
                </span>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={initialMetrics[k] ?? 50}
                  onChange={(e) =>
                    onUpdate({
                      initialMetrics: {
                        ...initialMetrics,
                        [k]: Number(e.target.value),
                      },
                    })
                  }
                  className="input-field py-0.5 px-1.5 text-xs w-14 text-right font-mono"
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="font-bold text-[var(--primary-dark)]">
          Варіанти дій учня ({choices.length})
        </div>
        {choices.map((c, idx) => (
          <div
            key={c.id || idx}
            className={`p-2.5 rounded-[var(--radius-sm)] border space-y-2 ${
              c.isOptimal === true
                ? 'bg-[var(--ok-bg)] border-[var(--ok-border)]'
                : 'bg-[var(--surface)] border-[var(--border)]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-[var(--primary-dark)]">
                Варіант {idx + 1}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={
                    c.isOptimal === true ? 'optimal' : c.isOptimal === false ? 'risky' : 'neutral'
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    updateChoiceAt(idx, {
                      isOptimal: val === 'optimal' ? true : val === 'risky' ? false : undefined,
                    });
                  }}
                  className="input-field py-0.5 text-[11px]"
                >
                  <option value="optimal">✅ Зважене рішення</option>
                  <option value="neutral">➖ Нейтральний шлях</option>
                  <option value="risky">⚠️ Ризикований крок</option>
                </select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={choices.length <= 2}
                  onClick={() => onUpdate({ choices: choices.filter((_, i) => i !== idx) })}
                  title="Видалити варіант"
                >
                  🗑️
                </Button>
              </div>
            </div>

            <input
              type="text"
              value={c.label || ''}
              onChange={(e) => updateChoiceAt(idx, { label: e.target.value })}
              placeholder="Текст на кнопці вибору..."
              className="input-field py-1 text-xs w-full font-bold"
            />

            <textarea
              rows={2}
              value={c.outcomeText || ''}
              onChange={(e) => updateChoiceAt(idx, { outcomeText: e.target.value })}
              placeholder="Що відбудеться після цього рішення (пояснення для учня)..."
              className="input-field py-1 text-xs w-full"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeMetricKeys.map((k) => {
                  const meta = resolveMetricLabel(k, block.metricLabels);
                  const delta = c.effects?.[k] ?? 0;
                  return (
                    <label
                      key={k}
                      className="inline-flex items-center gap-1 text-[11px] font-bold bg-[var(--surface-alt)] px-1.5 py-0.5 rounded border border-[var(--border)]"
                    >
                      <span>{meta.icon}</span>
                      <input
                        type="number"
                        value={delta}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          const nextEffects = { ...(c.effects || {}) };
                          if (v === 0) delete nextEffects[k];
                          else nextEffects[k] = v;
                          updateChoiceAt(idx, {
                            effects: Object.keys(nextEffects).length > 0 ? nextEffects : undefined,
                          });
                        }}
                        className="w-12 bg-transparent text-right font-mono outline-none"
                        title={`Зміна показника «${meta.label}»`}
                      />
                    </label>
                  );
                })}
              </div>

              <select
                value={c.nextStepId || ''}
                onChange={(e) =>
                  updateChoiceAt(idx, { nextStepId: e.target.value || undefined })
                }
                className="input-field py-1 text-xs w-full"
              >
                <option value="">Далі: наступний крок за порядком</option>
                {stepTargets.map(({ b, idx: bIdx }) => (
                  <option key={b.id} value={b.id}>
                    Перейти до кроку #{bIdx + 1}: {b.title || b.headline || b.question || b.id}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onUpdate({
              choices: [
                ...choices,
                {
                  id: `choice_${choices.length + 1}`,
                  label: `Дія ${choices.length + 1}`,
                  outcomeText: 'Наслідок цього рішення...',
                  isOptimal: false,
                },
              ],
            })
          }
        >
          + Додати варіант рішення
        </Button>
      </div>

      <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
        <input
          type="checkbox"
          checked={Boolean(block.isEnding)}
          onChange={(e) => onUpdate({ isEnding: e.target.checked })}
        />
        <span>Показувати підсумкову карту пройденого вибору на цьому кроці</span>
      </label>
    </div>
  );
};
