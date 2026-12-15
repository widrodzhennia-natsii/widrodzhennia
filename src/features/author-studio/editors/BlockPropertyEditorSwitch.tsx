import React from 'react';
import { Button } from '../../../components/ui/Button';
import { EngineRegistry } from '../../../engines/registry';
import { BLOCK_ROLE_LABELS, resolveBlockRoleTag } from '../../story-player/blocks/blockCapabilities';
import { isBlockOverloadedForAutoMicro } from '../../../core/pedagogy/microFeedExtractor';
import { BlockRoleTag } from '../../../core/contracts/campaign.contract';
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
  draftBlocks?: Array<Record<string, any>>;
  gradeId?: string;
  subjectCategory?: string;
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
  draftBlocks = [],
  gradeId,
  subjectCategory,
  onUpdateBlock,
  onMoveBlockUp,
  onDeleteBlock,
  onRegenerateVars,
  registerFocus,
  onNotify,
}) => {
  const effectiveRole = resolveBlockRoleTag(block);
  const theoryTargets = draftBlocks.filter(
    (b) =>
      b &&
      b !== block &&
      (b.type === 'block_theory_rule' || b.type === 'block_anchor_fact') &&
      b.id
  );
  const allBlockIds = new Set(draftBlocks.map((b) => b?.id).filter(Boolean));
  const hasBrokenTheoryRef = Boolean(block.theoryRefId && !allBlockIds.has(block.theoryRefId));
  const gradeNumMatch = String(gradeId || '').match(/\d+/);
  const gradeNum = gradeNumMatch ? Number(gradeNumMatch[0]) : 5;
  const recommendedEngines = subjectCategory
    ? EngineRegistry.getEnginesBySubjectAndGrade(subjectCategory, gradeNum).slice(0, 6)
    : [];
  const isSandboxGame =
    effectiveRole === 'sandbox_game' ||
    block.blockRoleTag === 'sandbox_game' ||
    block.engineId === 'sandbox-game-bridge';
  const isOverloaded = isBlockOverloadedForAutoMicro(block);
  const microSummaryLen = String(block.microSummary || '').trim().length;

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

      <details className="pt-2 border-t border-[var(--border)]">
        <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
          🏷️ Роль блока, мікрострічка й адаптивність · {BLOCK_ROLE_LABELS[effectiveRole]}
          {block.microEligible === false
            ? ' · Лише повний урок'
            : block.microEligible === true
            ? ' · У мікрострічці'
            : ''}
        </summary>
        <div className="mt-2.5 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Роль блока (blockRoleTag)
              </label>
              <select
                value={block.blockRoleTag || ''}
                onChange={(e) => {
                  const val = e.target.value as BlockRoleTag | '';
                  onUpdateBlock({ blockRoleTag: val || undefined });
                }}
                className="input-field py-1.5 text-xs w-full"
              >
                <option value="">Автоматично ({BLOCK_ROLE_LABELS[effectiveRole]})</option>
                <option value="theory">theory · Чиста теорія</option>
                <option value="practice_task">practice_task · Робоча вправа</option>
                <option value="engine_module">engine_module · Вбудований канвас-рушій</option>
                <option value="sandbox_game">sandbox_game · Зовнішня/спеціальна гра</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Участь у мікрострічці (microEligible)
              </label>
              <select
                value={
                  block.microEligible === true
                    ? 'true'
                    : block.microEligible === false
                    ? 'false'
                    : 'auto'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateBlock({
                    microEligible: val === 'true' ? true : val === 'false' ? false : undefined,
                  });
                }}
                className="input-field py-1.5 text-xs w-full"
              >
                <option value="auto">Авто (за бюджетом 1–2 тези)</option>
                <option value="true">Завжди включати (true)</option>
                <option value="false">Лише для повного уроку (false)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="font-bold text-[var(--text-muted)]">
                  Теза подвійного призначення (microSummary)
                </label>
                <span
                  className={`font-mono text-[10px] ${
                    microSummaryLen > 150 ? 'text-[var(--err-text)] font-bold' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {microSummaryLen}/150 · 1–2 тези
                </span>
              </div>
              <input
                type="text"
                value={block.microSummary || ''}
                onChange={(e) =>
                  onUpdateBlock({ microSummary: e.target.value || undefined })
                }
                {...registerFocus((v) => onUpdateBlock({ microSummary: v || undefined }))}
                placeholder="В уроці — згортка підтеми; у стрічці — картка повторення..."
                className="input-field py-1.5 text-xs w-full"
              />
            </div>

            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Асоціативний гачок підтеми (associativeHook)
              </label>
              <input
                type="text"
                value={block.associativeHook || ''}
                onChange={(e) =>
                  onUpdateBlock({ associativeHook: e.target.value || undefined })
                }
                {...registerFocus((v) => onUpdateBlock({ associativeHook: v || undefined }))}
                placeholder="Образ входу в підтему й якір для асоціативного дерева..."
                className="input-field py-1.5 text-xs w-full"
              />
            </div>
          </div>

          {isOverloaded && (
            <div className="status-panel status-panel--warning text-[11px]">
              ⚠️ Блок містить багато тексту/схем для однієї авто-картки. Заповніть стислий{' '}
              <code className="code-inline">microSummary</code> (до 150 симв.) або оберіть «Лише для повного уроку».
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Посилання на теорію (theoryRefId)
              </label>
              <div className="flex gap-1.5">
                {theoryTargets.length > 0 && (
                  <select
                    value={theoryTargets.some((t) => t.id === block.theoryRefId) ? block.theoryRefId : ''}
                    onChange={(e) =>
                      onUpdateBlock({ theoryRefId: e.target.value || undefined })
                    }
                    className="input-field py-1.5 text-xs flex-1 min-w-0"
                  >
                    <option value="">— Обрати блок теорії —</option>
                    {theoryTargets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.id} ({t.title || t.headline || t.type})
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  value={block.theoryRefId || ''}
                  onChange={(e) =>
                    onUpdateBlock({ theoryRefId: e.target.value.trim() || undefined })
                  }
                  placeholder="id блока теорії..."
                  className="input-field py-1.5 text-xs font-mono flex-1 min-w-0"
                />
              </div>
              {hasBrokenTheoryRef && (
                <div className="mt-1 text-[11px] font-bold text-[var(--err-text)]">
                  ✕ Посилання «{block.theoryRefId}» не знайдено серед блоків цього уроку.
                </div>
              )}
            </div>

            {isSandboxGame && (
              <div>
                <label className="block font-bold text-[var(--text-muted)] mb-1">
                  Палітра та тема гри (sandboxPalette)
                </label>
                <select
                  value={block.sandboxPalette || 'combine_theme'}
                  onChange={(e) =>
                    onUpdateBlock({
                      sandboxPalette: e.target.value as 'combine_theme' | 'game_native',
                    })
                  }
                  className="input-field py-1.5 text-xs w-full"
                >
                  <option value="combine_theme">Палітра комбайна (щадна для очей)</option>
                  <option value="game_native">Власна палітра гри</option>
                </select>
              </div>
            )}
          </div>

          {recommendedEngines.length > 0 && (
            <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-1">
              <div className="text-[11px] font-bold text-[var(--text-muted)]">
                🧩 Рекомендовані рушії для {gradeNum} кл. ({subjectCategory}):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recommendedEngines.map((eng) => (
                  <button
                    key={eng.engineId}
                    type="button"
                    onClick={() => {
                      if (
                        block.type === 'block_interactive_sandbox' ||
                        block.type === 'sandbox'
                      ) {
                        onUpdateBlock({ engineId: eng.engineId });
                        onNotify(`Обрано рушій «${eng.title}».`, 'info');
                      } else {
                        navigator.clipboard?.writeText(eng.engineId);
                        onNotify(`ID рушія «${eng.engineId}» скопійовано.`, 'info');
                      }
                    }}
                    className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                      block.engineId === eng.engineId
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
                    }`}
                  >
                    {eng.engineId}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </details>
    </div>
  );
};
