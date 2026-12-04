import React from 'react';
import { Button } from '../../../components/ui/Button';
import {
  DialogueEditorForm,
  NotebookAndBossEditorForm,
  QuizEditorForm,
  SomaticPauseEditorForm,
  TextMarkingEditorForm,
  TheoryAndFactEditorForm,
} from './BasicBlockEditorForms';
import { FocusRegisterFn, InteractiveSandboxEditorForm } from './InteractiveSandboxEditorForm';
import {
  BiasDetectorEditorForm,
  BranchingDecisionEditorForm,
  ClozeFillEditorForm,
  MatchingPairsEditorForm,
  OrderingSequenceEditorForm,
} from './InteractiveTaskEditorForms';

interface BlockPropertyEditorSwitchProps {
  block: Record<string, any>;
  selectedBlockIdx: number;
  totalBlocks: number;
  resolvedPreviewVars: Record<string, any>;
  onUpdateBlock: (patch: Record<string, any>) => void;
  onMoveBlockUp: () => void;
  onDeleteBlock: () => void;
  onRegenerateVars: () => void;
  registerFocus: FocusRegisterFn;
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

export const BlockPropertyEditorSwitch: React.FC<BlockPropertyEditorSwitchProps> = ({
  block,
  selectedBlockIdx,
  totalBlocks,
  resolvedPreviewVars,
  onUpdateBlock,
  onMoveBlockUp,
  onDeleteBlock,
  onRegenerateVars,
  registerFocus,
  onNotify,
}) => {
  return (
    <div className="p-3.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-extrabold text-[var(--primary-dark)]">
          Редагування блоку #{selectedBlockIdx + 1} ({block.type})
        </span>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={selectedBlockIdx === 0}
            onClick={onMoveBlockUp}
          >
            ⬆️
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={totalBlocks <= 1}
            onClick={onDeleteBlock}
          >
            🗑️
          </Button>
        </div>
      </div>

      {block.type === 'block_dialogue' && (
        <DialogueEditorForm block={block} onUpdate={onUpdateBlock} registerFocus={registerFocus} />
      )}

      {(block.type === 'block_theory_rule' || block.type === 'block_anchor_fact') && (
        <TheoryAndFactEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
        />
      )}

      {block.type === 'block_text_marking' && (
        <TextMarkingEditorForm block={block} onUpdate={onUpdateBlock} registerFocus={registerFocus} />
      )}

      {(block.type === 'block_notebook_task' || block.type === 'block_boss_challenge') && (
        <NotebookAndBossEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
        />
      )}

      {block.type === 'block_recognition_quiz' && (
        <QuizEditorForm block={block} onUpdate={onUpdateBlock} registerFocus={registerFocus} />
      )}

      {block.type === 'block_interactive_sandbox' && (
        <InteractiveSandboxEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
          onNotify={onNotify}
        />
      )}

      {block.type === 'block_somatic_pause' && (
        <SomaticPauseEditorForm block={block} onUpdate={onUpdateBlock} />
      )}

      {block.type === 'block_cloze_fill' && (
        <ClozeFillEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
        />
      )}

      {block.type === 'block_matching_pairs' && (
        <MatchingPairsEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
        />
      )}

      {block.type === 'block_ordering_sequence' && (
        <OrderingSequenceEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
        />
      )}

      {block.type === 'block_bias_detector' && (
        <BiasDetectorEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
        />
      )}

      {block.type === 'block_branching_decision' && (
        <BranchingDecisionEditorForm
          block={block}
          onUpdate={onUpdateBlock}
          registerFocus={registerFocus}
        />
      )}

      <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[var(--primary-dark)]">🎲 Змінні блоку (vars)</span>
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const nextVars = {
                  ...(block.vars || {}),
                  a: 'randInt(3, 12)',
                  b: 'randInt(4, 9)',
                };
                onUpdateBlock({ vars: nextVars });
              }}
            >
              + Приклад vars
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onRegenerateVars}>
              🔄 Перегенерувати
            </Button>
          </div>
        </div>
        {block.vars && (
          <div className="p-2 bg-[var(--surface)] border border-[var(--border)] rounded font-mono text-[11px] tabular-nums">
            Тест-значення: {JSON.stringify(resolvedPreviewVars)}
          </div>
        )}
      </div>

      <details className="pt-2 border-t border-[var(--border)]">
        <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
          🧠 Педагогіка та ZPD
          {block.conceptId ? ` · ${block.conceptId}` : ''}
          {block.difficultyTier
            ? ` · ${
                block.difficultyTier === 'scaffold'
                  ? 'Підтримка'
                  : block.difficultyTier === 'extension'
                  ? 'Поглиблений'
                  : 'Базовий'
              }`
            : ''}
        </summary>
        <div className="mt-2.5 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                ID поняття (conceptId)
              </label>
              <input
                type="text"
                value={block.conceptId || ''}
                onChange={(e) =>
                  onUpdateBlock({ conceptId: e.target.value.trim() || undefined })
                }
                placeholder="math.fractions.add"
                className="input-field py-1.5 text-xs w-full font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Назва поняття (conceptLabel)
              </label>
              <input
                type="text"
                value={block.conceptLabel || ''}
                onChange={(e) =>
                  onUpdateBlock({ conceptLabel: e.target.value || undefined })
                }
                placeholder="Додавання дробів"
                className="input-field py-1.5 text-xs w-full"
              />
            </div>
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Рівень складності (difficultyTier)
              </label>
              <select
                value={block.difficultyTier || ''}
                onChange={(e) =>
                  onUpdateBlock({
                    difficultyTier: e.target.value
                      ? (e.target.value as 'scaffold' | 'core' | 'extension')
                      : undefined,
                  })
                }
                className="input-field py-1.5 text-xs w-full"
              >
                <option value="">За замовчуванням (core)</option>
                <option value="scaffold">scaffold (Підтримка)</option>
                <option value="core">core (Базовий)</option>
                <option value="extension">extension (Поглиблений)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[var(--text-muted)]">
                Типові хибні відповіді / омани (diagnosticTraps)
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const traps = Array.isArray(block.diagnosticTraps)
                    ? [...block.diagnosticTraps]
                    : [];
                  traps.push({
                    matchAnswer: '',
                    misconceptionTag: 'common_error',
                    diagnosticFeedback: 'Перевірте правило ще раз.',
                  });
                  onUpdateBlock({ diagnosticTraps: traps });
                }}
              >
                + Додати оману
              </Button>
            </div>

            {Array.isArray(block.diagnosticTraps) && block.diagnosticTraps.length > 0 && (
              <div className="space-y-2">
                {block.diagnosticTraps.map((trap: Record<string, any>, trapIdx: number) => (
                  <div
                    key={trapIdx}
                    className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-1.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={trap.matchAnswer ?? ''}
                        onChange={(e) => {
                          const next = [...block.diagnosticTraps];
                          next[trapIdx] = {
                            ...next[trapIdx],
                            matchAnswer: e.target.value || undefined,
                          };
                          onUpdateBlock({ diagnosticTraps: next });
                        }}
                        placeholder="Відповідь-пастка (напр. 2/6)"
                        className="input-field py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={trap.misconceptionTag || ''}
                        onChange={(e) => {
                          const next = [...block.diagnosticTraps];
                          next[trapIdx] = { ...next[trapIdx], misconceptionTag: e.target.value };
                          onUpdateBlock({ diagnosticTraps: next });
                        }}
                        placeholder="Тег омани (denominator_add)"
                        className="input-field py-1 text-xs font-mono"
                      />
                      <div className="flex gap-1">
                        <input
                          type="number"
                          min={0}
                          value={trap.optionIndex ?? ''}
                          onChange={(e) => {
                            const next = [...block.diagnosticTraps];
                            const v = e.target.value;
                            next[trapIdx] = {
                              ...next[trapIdx],
                              optionIndex: v === '' ? undefined : Number(v),
                            };
                            onUpdateBlock({ diagnosticTraps: next });
                          }}
                          placeholder="№ опції"
                          className="input-field py-1 text-xs w-full"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const next = block.diagnosticTraps.filter(
                              (_: any, idx: number) => idx !== trapIdx
                            );
                            onUpdateBlock({
                              diagnosticTraps: next.length > 0 ? next : undefined,
                            });
                          }}
                        >
                          ✕
                        </Button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={trap.diagnosticFeedback || ''}
                      onChange={(e) => {
                        const next = [...block.diagnosticTraps];
                        next[trapIdx] = { ...next[trapIdx], diagnosticFeedback: e.target.value };
                        onUpdateBlock({ diagnosticTraps: next });
                      }}
                      placeholder="Діагностична підказка учню, якщо обрано цю пастку"
                      className="input-field py-1 text-xs w-full"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </details>
    </div>
  );
};
