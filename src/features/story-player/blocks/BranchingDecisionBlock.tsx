import React, { useEffect, useMemo, useState } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { ResolvedBlockContext } from './blockProps';
import {
  BranchConsequenceMap,
  BranchHistoryEntry,
  formatMetricEffects,
  resolveMetricLabel,
} from './BranchConsequenceMap';

interface BranchingDecisionBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

export const BranchingDecisionBlock: React.FC<BranchingDecisionBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  const choices: Array<{
    id: string;
    label: string;
    nextStepId?: string;
    outcomeText: string;
    isOptimal?: boolean;
    effects?: Record<string, number>;
  }> = Array.isArray(s.choices) ? s.choices : [];

  const historyKey = `branchHistory_${ctx.questId}`;
  const metricsKey = `branchMetrics_${ctx.questId}`;

  const currentHistory: BranchHistoryEntry[] = Array.isArray(ctx.sandboxState?.[historyKey])
    ? ctx.sandboxState[historyKey]
    : [];
  const currentMetrics: Record<string, number> = useMemo(() => {
    const stored = ctx.sandboxState?.[metricsKey];
    if (stored && typeof stored === 'object') return stored;
    if (s.initialMetrics && typeof s.initialMetrics === 'object') return s.initialMetrics;
    return { trust: 50, safety: 60, time: 100 };
  }, [ctx.sandboxState, metricsKey, s.initialMetrics]);

  // Seed initial metrics once for the quest if missing
  useEffect(() => {
    if (!ctx.previewMode && !ctx.sandboxState?.[metricsKey]) {
      const seed =
        s.initialMetrics && typeof s.initialMetrics === 'object'
          ? s.initialMetrics
          : { trust: 50, safety: 60, time: 100 };
      ctx.onUpdateSandboxState(metricsKey, seed);
    }
  }, [ctx.previewMode, ctx.sandboxState, metricsKey, s.initialMetrics, ctx.onUpdateSandboxState]);

  const existingDecision = currentHistory.find((entry) => entry.blockId === ctx.blockId);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(
    existingDecision?.chosenId || null
  );

  const selectedChoice = choices.find((c) => c.id === selectedChoiceId) || null;
  const metricLabels: Record<string, string> | undefined = s.metricLabels;

  const handleSelectChoice = (choice: typeof choices[number]) => {
    if (ctx.previewMode) return;
    setSelectedChoiceId(choice.id);

    const effects = choice.effects || {};
    const prevEntryIdx = currentHistory.findIndex((h) => h.blockId === ctx.blockId);
    const prevEffects = prevEntryIdx !== -1 ? currentHistory[prevEntryIdx].effects : {};

    // Revert previous choice at this step (if re-clicked before advancing), then apply new effects
    const nextMetrics: Record<string, number> = { ...currentMetrics };
    for (const [k, delta] of Object.entries(prevEffects)) {
      nextMetrics[k] = (nextMetrics[k] ?? 50) - Number(delta);
    }
    for (const [k, delta] of Object.entries(effects)) {
      nextMetrics[k] = Math.max(0, Math.min(200, (nextMetrics[k] ?? 50) + Number(delta)));
    }

    const entry: BranchHistoryEntry = {
      blockId: ctx.blockId,
      stepTitle: s.title || `Етап ${ctx.stepIndex + 1}`,
      chosenId: choice.id,
      chosenLabel: choice.label,
      outcomeText: choice.outcomeText || 'Рішення зафіксовано.',
      isOptimal: choice.isOptimal,
      effects,
      nextStepId: choice.nextStepId,
      alternatives: choices
        .filter((c) => c.id !== choice.id)
        .map((c) => ({
          id: c.id,
          label: c.label,
          outcomeText: c.outcomeText || '',
          isOptimal: c.isOptimal,
          effects: c.effects,
        })),
      timestamp: Date.now(),
    };

    const nextHistory =
      prevEntryIdx !== -1
        ? currentHistory.map((h, i) => (i === prevEntryIdx ? entry : h))
        : [...currentHistory, entry];

    ctx.onUpdateSandboxState(metricsKey, nextMetrics);
    ctx.onUpdateSandboxState(historyKey, nextHistory);

    if (choice.isOptimal === false) {
      ctx.onPlayError();
    } else {
      ctx.onPlaySuccess();
    }
  };

  const handleContinueBranch = () => {
    if (ctx.previewMode || !selectedChoice) return;
    ctx.onCorrectAttempt(ctx.blockId);
    ctx.onAddResilienceXp(selectedChoice.isOptimal ? 30 : 20);
    ctx.onAddTraitPoints('criticalThinking', selectedChoice.isOptimal ? 20 : 10);
    ctx.onCompleteTask(
      ctx.blockId,
      s.reward || { wood: 30, stone: 15, energy: 20 },
      s.title || s.scenarioPrompt,
      { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
    );
    ctx.onBranchAdvance(selectedChoice.nextStepId);
  };

  return (
    <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-xs font-extrabold text-[var(--color-primary-dark)] uppercase tracking-wide">
            🔀 {s.situationTag || 'Симуляція рішень'}
          </span>
        </div>
        {!ctx.previewMode && (
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <ReadAloudBar
              sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
              text={[
                s.title,
                s.scenarioPrompt,
                choices.length > 0
                  ? `Варіанти рішення: ${choices.map((c, idx) => `${idx + 1}. ${c.label}`).join('. ')}`
                  : '',
              ]
                .filter(Boolean)
                .join('. ')}
            />
            {ctx.nearestTheoryStepIndex !== null && (
              <Button type="button" variant="outline" size="sm" onClick={ctx.onStepJumpTheory}>
                📖 Теорія (0 ₴)
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => ctx.onStepHint()}>
              💡 Підказка
            </Button>
          </div>
        )}
      </div>

      {s.title && (
        <h3 className="text-base sm:text-lg font-extrabold text-[var(--color-text)]">{s.title}</h3>
      )}

      {/* Live scenario metrics strip */}
      {Object.keys(currentMetrics).length > 0 && (
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          aria-label="Поточні показники симуляції"
        >
          {Object.entries(currentMetrics).map(([k, val]) => {
            const resolved = resolveMetricLabel(k, metricLabels);
            const delta = selectedChoice?.effects?.[k] || 0;
            return (
              <div
                key={k}
                className="px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-xs"
              >
                <div className="text-[11px] font-bold text-[var(--text-muted)]">
                  {resolved.icon} {resolved.label}
                </div>
                <div className="font-mono font-extrabold text-sm tabular-nums text-[var(--text)] flex items-center gap-1.5">
                  <span>{val}</span>
                  {delta !== 0 && (
                    <span
                      className={`text-[11px] ${
                        delta > 0 ? 'text-[var(--ok-text)]' : 'text-[var(--color-warning-text)]'
                      }`}
                    >
                      ({delta > 0 ? `+${delta}` : delta})
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Situation prompt */}
      <div className="reading-focus-item p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[15px] leading-relaxed text-[var(--text)]">
        <RichBlockText
          text={s.scenarioPrompt}
          vars={ctx.resolvedVars}
          activeLens={ctx.activeLens}
        />
      </div>

      {/* Choice Buttons (No-drag, accessible 48px+ touch target) */}
      <div className="space-y-2" role="group" aria-label="Варіанти рішення">
        {choices.map((choice, idx) => {
          const isPicked = selectedChoiceId === choice.id;
          return (
            <button
              key={choice.id}
              type="button"
              disabled={ctx.previewMode}
              onClick={() => handleSelectChoice(choice)}
              className={`w-full min-h-[48px] text-left p-3.5 rounded-[var(--radius-sm)] border-2 transition-all cursor-pointer flex flex-col gap-1 ${
                isPicked
                  ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)] shadow-xs'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
              }`}
            >
              <span className="text-xs sm:text-sm font-extrabold">
                {idx + 1}. {choice.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Immediate Feedback + Delta + Next Branch Button */}
      {selectedChoice && (
        <div
          role="status"
          aria-live="polite"
          className={`status-panel space-y-2 ${
            selectedChoice.isOptimal === false ? 'status-panel--warning' : 'status-panel--success'
          }`}
        >
          <div className="font-extrabold text-xs sm:text-sm">
            Наслідок: «{selectedChoice.label}»
          </div>
          <p className="text-xs sm:text-sm leading-relaxed">{selectedChoice.outcomeText}</p>
          {formatMetricEffects(selectedChoice.effects, metricLabels) && (
            <div className="text-[11px] font-mono font-bold tabular-nums">
              {formatMetricEffects(selectedChoice.effects, metricLabels)}
            </div>
          )}
        </div>
      )}

      {(s.isEnding || ctx.isLast) && currentHistory.length > 0 && (
        <BranchConsequenceMap
          history={currentHistory}
          finalMetrics={currentMetrics}
          metricLabels={metricLabels}
          title={s.summaryTitle || 'Карта пройденого вибору та альтернатив'}
        />
      )}

      {!ctx.previewMode && selectedChoice && (
        <Button
          type="button"
          variant="primary"
          onClick={handleContinueBranch}
          className="w-full text-xs font-bold py-3"
        >
          {ctx.isLast || s.isEnding
            ? 'Завершити симуляцію та зафіксувати досвід 🎯'
            : selectedChoice.nextStepId
            ? 'Перейти до наступної події гілки →'
            : 'Продовжити сценарій →'}
        </Button>
      )}
    </div>
  );
};
