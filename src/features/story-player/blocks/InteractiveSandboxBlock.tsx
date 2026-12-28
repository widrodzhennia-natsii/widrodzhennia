import React, { Suspense, useMemo, useState } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import type { ReflectionSummarySpec } from '../../../core/contracts/canvasGame.contract';
import {
  EngineRole,
  EngineTopicPayload,
  EngineWrongAttemptDetails,
} from '../../../core/contracts/engine.contract';
import { canonicalizeSubjectKey } from '../../../core/pedagogy/subjectIdentity';
import { resolveDepthBehavior } from '../../../core/pedagogy/depthModeHelper';
import { resolveTypedVarsValue } from '../../../core/vars/var-engine';
import { EngineRegistry } from '../../../engines/registry';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { resolveBlockRoleTag } from './blockCapabilities';
import { ResolvedBlockContext } from './blockProps';
import { PracticalReflectionCard } from '../components/PracticalReflectionCard';
import { ExternalCanvasGameHost } from '../../../engines/external-canvas/ExternalCanvasGameHost';
import { useResolvedCanvasGame } from '../../../engines/external-canvas/useResolvedCanvasGame';
import { useFocusPaletteControl } from './useFocusPaletteControl';
import { PaletteToggleButton } from './PaletteToggleButton';
import { useSolutionLogStore } from '../../../core/state/useSolutionLogStore';
import { formatWrongAttemptLabel } from '../../../engines/shared/roundLogBuilder';

interface InteractiveSandboxBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

export const InteractiveSandboxBlock: React.FC<InteractiveSandboxBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  const EngineAdapter = EngineRegistry.getEngine(s.engineId);
  const EngineComp = EngineAdapter ? EngineAdapter.component : null;
  const { resolvedGame: externalGame, isLoading: isLoadingExternalGame } = useResolvedCanvasGame(
    s.engineId,
    ctx.subjectId || s.subjectId,
    Boolean(EngineComp)
  );
  const roleTag = resolveBlockRoleTag(step);
  const engineRole: EngineRole =
    roleTag === 'sandbox_game' ||
    EngineAdapter?.meta?.role === 'sandbox_game' ||
    externalGame?.passport.engineRole === 'sandbox_game'
      ? 'sandbox_game'
      : EngineAdapter?.meta?.role || externalGame?.passport.engineRole || 'practice_verify';

  const isExternalGame = !EngineComp && Boolean(externalGame);
  const supportsBuiltInFocusToggle = Boolean(
    EngineAdapter?.meta?.supportsFocusPaletteToggle || engineRole === 'sandbox_game'
  );
  const { effectivePaletteMode, canTogglePalette, togglePalette } = useFocusPaletteControl({
    isExternalGame,
    supportsBuiltInFocusToggle,
    yamlSandboxPalette: s.sandboxPalette,
    externalSandboxPalette: externalGame?.sandboxPalette,
    externalThemePolicy: externalGame?.themePolicy,
  });

  const depthBehavior = resolveDepthBehavior(ctx.depthMode);
  const mergedConfig = useMemo(() => {
    const rawMergedConfig = {
      ...(s.engineConfig || {}),
      ...(s.config || {}),
      ...(s.storyContext ? { storyContext: s.storyContext } : {}),
      ...(Array.isArray(s.tasks) ? { tasks: s.tasks } : {}),
      depthMode: ctx.depthMode,
      ...(s.difficultyTier ? { difficultyTier: s.difficultyTier } : {}),
      completionMode:
        s.completionMode ||
        s.config?.completionMode ||
        s.engineConfig?.completionMode ||
        depthBehavior.sandboxCompletionMode,
      ...(ctx.gradeId ? { gradeBand: ctx.gradeId } : {}),
      ...(s.reactionZones ? { reactionZones: s.reactionZones } : {}),
    };
    return resolveTypedVarsValue(rawMergedConfig, ctx.resolvedVars);
  }, [
    ctx.blockId,
    ctx.variantNonce,
    ctx.depthMode,
    ctx.resolvedVars,
    ctx.gradeId,
    s.engineConfig,
    s.config,
    s.storyContext,
    s.tasks,
    s.difficultyTier,
    s.completionMode,
    s.reactionZones,
    depthBehavior.sandboxCompletionMode,
  ]);

  const topicPayload: EngineTopicPayload = useMemo(
    () => ({
      gradeId: ctx.gradeId || 'grade_5',
      subjectKey: canonicalizeSubjectKey(ctx.subjectId || s.subjectId || 'general'),
      chapterId: ctx.questId,
      chapterTitle: ctx.questTitle || s.title || s.instruction || 'Інтерактивна тема',
      conceptId: s.conceptId,
      terms: Array.isArray(s.terms) ? s.terms : undefined,
    }),
    [ctx.gradeId, ctx.subjectId, ctx.questId, ctx.questTitle, s.subjectId, s.title, s.instruction, s.conceptId, s.terms]
  );

  const handleEngineWrongAttempt = (details: EngineWrongAttemptDetails) => {
    if (ctx.previewMode) return;
    ctx.onPlayError();
    if (details.actual !== undefined) {
      const actualLabel = formatWrongAttemptLabel(details.actual);
      if (actualLabel) {
        const draftKey = `${ctx.questId}::${ctx.blockId}::v${ctx.variantNonce}`;
        useSolutionLogStore.getState().recordWrongInput(draftKey, actualLabel);
      }
    }
    if (details.misconceptionHint) {
      ctx.onSetStepFeedback({
        stepIndex: ctx.stepIndex,
        isError: true,
        text: details.misconceptionHint,
      });
    }
    ctx.onStepWrong(details.signature || 'engine_wrong');
  };

  const isSandboxGame = engineRole === 'sandbox_game';
  const storedReflection = ctx.sandboxState?.[`reflection_${ctx.blockId}`] as
    | ReflectionSummarySpec
    | undefined;
  const [submittedReflection, setSubmittedReflection] = useState<ReflectionSummarySpec | null>(
    null
  );
  const activeReflection: ReflectionSummarySpec | undefined =
    submittedReflection || storedReflection || (s.reflectionSummary as ReflectionSummarySpec | undefined);

  const paletteToggleButton = canTogglePalette ? (
    <PaletteToggleButton
      paletteMode={effectivePaletteMode}
      isExternalGame={isExternalGame}
      onToggle={togglePalette}
    />
  ) : null;

  return (
    <div className="space-y-2">
      <div className="px-3 py-2 bg-[var(--hl-bg)] border border-[var(--hl-border)] rounded-[var(--radius-sm)] text-xs font-bold text-[var(--hl-text)] space-y-1.5 min-w-0">
        {/* Row 1: short type label + action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 uppercase tracking-wide text-[11px] font-extrabold">
            <span aria-hidden="true">{isSandboxGame ? '🕹️' : '💡'}</span>
            {isSandboxGame ? 'Інтерактивна гра' : 'Інтерактивне завдання'}
          </span>
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            {!ctx.previewMode && s.instruction && (
              <ReadAloudBar
                sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
                text={[s.title, s.instruction].filter(Boolean).join('. ')}
              />
            )}
            {EngineComp && paletteToggleButton}
            {!ctx.previewMode && ctx.nearestTheoryStepIndex !== null && (
              <Button type="button" variant="outline" size="sm" onClick={() => ctx.onStepJumpTheory()}>
                📖 Теорія (0 ₴)
              </Button>
            )}
            {!ctx.previewMode && (
              <Button type="button" variant="outline" size="sm" onClick={() => ctx.onStepHint()}>
                💡 Підказка
              </Button>
            )}
          </div>
        </div>
        {/* Row 2: full-width instruction */}
        {s.instruction && (
          <div className="w-full text-[13px] font-semibold text-[var(--text)] leading-relaxed">
            <RichBlockText text={s.instruction} vars={ctx.resolvedVars} />
          </div>
        )}
      </div>

      {!EngineComp && isLoadingExternalGame ? (
        <div className="p-4 text-center text-xs font-bold text-[var(--text-muted)]">
          Завантаження Canvas-гри…
        </div>
      ) : !EngineComp && externalGame ? (
        <ExternalCanvasGameHost
          htmlContent={externalGame.htmlContent}
          passport={externalGame.passport}
          config={mergedConfig}
          topicPayload={topicPayload}
          paletteMode={effectivePaletteMode}
          compact={Boolean(externalGame.supportsCompactCard)}
          isReadOnly={ctx.previewMode}
          resetSignal={ctx.resetSignal}
          headerActions={paletteToggleButton}
          onHintRequest={() => ctx.onStepHint()}
          onWrongAttempt={handleEngineWrongAttempt}
          onSubmitAnswer={(res) => {
            if (ctx.previewMode) return;
            const resolvedReflection =
              res?.reflectionSummary || (s.reflectionSummary as ReflectionSummarySpec | undefined);
            if (res?.reflectionSummary) {
              setSubmittedReflection(res.reflectionSummary);
              ctx.onUpdateSandboxState(`reflection_${ctx.blockId}`, res.reflectionSummary);
            }
            ctx.onPlaySuccess();
            ctx.onCorrectAttempt(ctx.blockId);
            ctx.onAddResilienceXp(15);
            ctx.onAddTraitPoints('engineering', 15);
            ctx.onAddTraitPoints('spatial', 10);
            ctx.onCompleteTask(
              ctx.blockId,
              { wood: 10, stone: 5, energy: 10 },
              s.instruction,
              { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
              {
                sourceKind: 'mini_game_round',
                promptText: s.instruction || s.title,
                score: res?.score,
                missedItems: res?.missedItems,
                roundsLog: res?.roundsLog,
                practicalTotals: res?.practicalTotals,
                reflectionSummary: resolvedReflection,
                storyContext: mergedConfig.storyContext,
              }
            );
            if (!resolvedReflection) {
              ctx.onStepAdvance();
            }
          }}
        />
      ) : !EngineComp ? (
        ctx.previewMode ? (
          <div className="p-3 bg-[var(--hl-bg)] text-[var(--hl-text)] rounded text-xs font-semibold border border-[var(--hl-border)]">
            🎮 Зовнішня гра «{s.engineId}» ще не додана в папку <code className="font-mono">games/</code> — у навчанні цей етап пропускатиметься автоматично.
          </div>
        ) : (
          <div className="p-3 bg-[var(--color-surface-subtle)] text-[var(--color-muted)] rounded text-xs border border-[var(--color-border)]">
            Переходимо до наступного етапу теми.
          </div>
        )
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
            engineRole={engineRole}
            paletteMode={effectivePaletteMode}
            resolvedVars={ctx.resolvedVars}
            topicPayload={topicPayload}
            onHintRequest={() => ctx.onStepHint()}
            onWrongAttempt={handleEngineWrongAttempt}
            onSubmitAnswer={(res) => {
              if (ctx.previewMode) return;
              const isResObj = Boolean(res && typeof res === 'object' && !Array.isArray(res));
              const resObj = isResObj ? (res as Record<string, any>) : undefined;
              const resolvedReflection =
                (resObj?.reflectionSummary as ReflectionSummarySpec | undefined) ||
                (s.reflectionSummary as ReflectionSummarySpec | undefined);
              if (resObj?.reflectionSummary) {
                setSubmittedReflection(resObj.reflectionSummary as ReflectionSummarySpec);
                ctx.onUpdateSandboxState(`reflection_${ctx.blockId}`, resObj.reflectionSummary);
              }
              ctx.onPlaySuccess();
              ctx.onCorrectAttempt(ctx.blockId);
              ctx.onAddResilienceXp(15);
              ctx.onAddTraitPoints('engineering', 15);
              ctx.onAddTraitPoints('spatial', 10);
              ctx.onCompleteTask(
                ctx.blockId,
                { wood: 10, stone: 5, energy: 10 },
                s.instruction,
                { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
                {
                  sourceKind: 'mini_game_round',
                  promptText: s.instruction || s.title,
                  score: typeof resObj?.score === 'number' ? resObj.score : undefined,
                  missedItems: Array.isArray(resObj?.missedItems) ? resObj.missedItems : undefined,
                  roundsLog: Array.isArray(resObj?.roundsLog) ? resObj.roundsLog : undefined,
                  practicalTotals:
                    resObj?.practicalTotals && typeof resObj.practicalTotals === 'object'
                      ? resObj.practicalTotals
                      : undefined,
                  reflectionSummary: resolvedReflection,
                  storyContext: mergedConfig.storyContext,
                }
              );
              if (!resolvedReflection) {
                ctx.onStepAdvance();
              }
            }}
          />
        </Suspense>
      )}

      {activeReflection && (ctx.isCompleted || submittedReflection || s.reflectionSummary) && (
        <PracticalReflectionCard
          reflection={activeReflection}
          questId={ctx.questId}
          questTitle={ctx.questTitle}
          subjectId={ctx.subjectId}
          gradeId={ctx.gradeId}
          stepIndex={ctx.stepIndex}
          isReadOnly={ctx.previewMode}
        />
      )}

      {!ctx.previewMode &&
        (!ctx.isStacked || ctx.isCurrent) &&
        !(ctx.bookPageMode && ctx.effectiveDensity === 'document' && !ctx.isLast) && (
          <Button
            type="button"
            variant={ctx.isCompleted || isSandboxGame ? 'primary' : 'outline'}
            onClick={() => {
              if (!ctx.isCompleted) {
                ctx.onPlaySuccess();
                ctx.onCorrectAttempt(ctx.blockId);
                ctx.onAddResilienceXp(15);
                ctx.onAddTraitPoints('engineering', 15);
                ctx.onAddTraitPoints('spatial', 10);
                ctx.onCompleteTask(
                  ctx.blockId,
                  s.reward || { wood: 10, stone: 5, energy: 10 },
                  s.title || s.instruction,
                  { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
                );
              }
              ctx.onStepAdvance();
            }}
            className="w-full text-xs font-extrabold py-2"
          >
            {ctx.isLast
              ? 'Завершити етап і урок 🎯'
              : ctx.isCompleted || isSandboxGame
              ? 'Продовжити квест далі →'
              : 'Завершити гру та перейти далі →'}
          </Button>
        )}
    </div>
  );
};
