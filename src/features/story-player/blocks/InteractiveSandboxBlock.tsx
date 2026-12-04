import React, { Suspense } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { resolveTypedVarsValue } from '../../../core/vars/var-engine';
import { EngineRegistry } from '../../../engines/registry';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ResolvedBlockContext } from './blockProps';

interface InteractiveSandboxBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

export const InteractiveSandboxBlock: React.FC<InteractiveSandboxBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  const EngineComp = EngineRegistry.getComponent(s.engineId);
  const rawMergedConfig = {
    ...(s.engineConfig || {}),
    ...(s.config || {}),
    ...(s.reactionZones ? { reactionZones: s.reactionZones } : {}),
  };
  const mergedConfig = resolveTypedVarsValue(rawMergedConfig, ctx.resolvedVars);

  return (
    <div className="space-y-3">
      <div className="p-3 bg-[var(--hl-bg)] border border-[var(--hl-border)] rounded-[var(--radius-sm)] text-xs font-bold text-[var(--hl-text)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-1.5 flex-prose-safe">
          <span aria-hidden="true">💡</span>
          <RichBlockText text={s.instruction} vars={ctx.resolvedVars} />
        </div>
        {!ctx.previewMode && (
          <div className="flex flex-wrap items-center gap-1.5">
            {ctx.nearestTheoryStepIndex !== null && (
              <Button type="button" variant="outline" size="sm" onClick={() => ctx.onStepJumpTheory()}>
                📖 Теорія (0 ₴)
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => ctx.onStepHint()}>
              💡 Підказка
            </Button>
          </div>
        )}
      </div>

      {!EngineComp ? (
        <div className="p-4 bg-[var(--color-guidance-bg)] text-[var(--color-guidance-text)] rounded text-xs font-bold border border-[var(--color-guidance-border)]">
          Інтерактивний рушій для цього етапу не знайдено у реєстрі.
        </div>
      ) : (
        <Suspense
          fallback={
            <div className="p-4 text-center text-xs font-bold text-[var(--text-muted)]">
              Завантаження симулятора…
            </div>
          }
        >
          <EngineComp
            config={mergedConfig}
            onSubmitAnswer={() => {
              if (ctx.previewMode) return;
              ctx.onPlaySuccess();
              ctx.onCorrectAttempt(ctx.blockId);
              ctx.onAddResilienceXp(15);
              ctx.onAddTraitPoints('engineering', 15);
              ctx.onAddTraitPoints('spatial', 10);
              ctx.onCompleteTask(
                ctx.blockId,
                { wood: 10, stone: 5, energy: 10 },
                s.instruction,
                { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
              );
              ctx.onStepAdvance();
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
