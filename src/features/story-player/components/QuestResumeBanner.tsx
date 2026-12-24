import React from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { getStepProgressStatus } from '../../../core/state/questResumeHelpers';
import { extractStepLabel } from '../blocks/blockCapabilities';
import { stripInlineMarkup } from '../../../core/utils/stripInlineMarkup';

interface QuestResumeBannerProps {
  questId: string;
  steps: StoryBlock[];
  currentStepIndex: number;
  completedBlockIds: string[];
  deferredBlockIds: string[];
  launchMeta: {
    questId: string;
    wasResumed: boolean;
    isReviewOfCompleted: boolean;
    savedStepIndex: number;
  } | null;
  onResumeToStep: (stepIndex: number) => void;
  onRestartQuest: () => void;
  onStartRandomVariant: () => void;
  onDismissBanner: () => void;
  onJumpToStep: (stepIndex: number) => void;
}

export const QuestResumeBanner: React.FC<QuestResumeBannerProps> = ({
  questId,
  steps,
  currentStepIndex,
  completedBlockIds,
  deferredBlockIds,
  launchMeta,
  onResumeToStep,
  onRestartQuest,
  onStartRandomVariant,
  onDismissBanner,
  onJumpToStep,
}) => {
  const totalSteps = steps.length;
  const showLaunchNotice = Boolean(
    launchMeta &&
      launchMeta.questId === questId &&
      (launchMeta.wasResumed || launchMeta.isReviewOfCompleted)
  );

  const savedStepNumber = launchMeta
    ? Math.min(totalSteps, Math.max(1, launchMeta.savedStepIndex + 1))
    : 1;

  return (
    <div className="space-y-2 comfort-no-print">
      {showLaunchNotice && launchMeta && (
        <div
          role="region"
          aria-label="Стан відновлення теми"
          className="px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex-prose-safe font-bold">
            {launchMeta.wasResumed ? (
              <>
                <span>
                  📍 Зупинились на кроці {savedStepNumber} із {totalSteps}
                </span>
                {deferredBlockIds.length > 0 && (
                  <span className="ml-1.5 text-[var(--warn-text)]">
                    · ⏳ відкладено: {deferredBlockIds.length}
                  </span>
                )}
              </>
            ) : (
              <>
                <span>✓ Тему вже пройдено — перегляд із 1-го кроку</span>
                {deferredBlockIds.length > 0 && (
                  <span className="ml-1.5 text-[var(--warn-text)]">
                    · ⏳ відкладено: {deferredBlockIds.length}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            {launchMeta.wasResumed ? (
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onResumeToStep(launchMeta.savedStepIndex);
                    onDismissBanner();
                  }}
                >
                  Продовжити
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRestartQuest}
                >
                  Почати спочатку
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onJumpToStep(0);
                    onDismissBanner();
                  }}
                >
                  Переглянути з 1-го кроку
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onStartRandomVariant}
                >
                  🎲 Випадковий новий варіант
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {totalSteps > 1 && (
        <nav
          aria-label="Кроки теми та статус виконання"
          className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] min-w-0 max-w-full"
        >
          <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1">
            Кроки:
          </span>
          {steps.map((step, idx) => {
            const bId = step.id || `step_${idx}`;
            const status = getStepProgressStatus({
              blockId: bId,
              stepIndex: idx,
              currentStepIndex,
              completedBlockIds,
              deferredBlockIds,
            });
            const isCurrent = idx === currentStepIndex;
            const labelText = stripInlineMarkup(extractStepLabel(step)) || `Крок ${idx + 1}`;
            const statusDesc =
              status === 'completed'
                ? 'пройдено'
                : status === 'deferred'
                ? 'відкладено'
                : isCurrent
                ? 'поточний'
                : 'ще не пройдено';

            const stateClass =
              status === 'completed'
                ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                : status === 'deferred'
                ? 'bg-[var(--warn-bg)] border-[var(--warn-border)] text-[var(--warn-text)]'
                : isCurrent
                ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]';

            return (
              <button
                key={`${bId}_${idx}`}
                type="button"
                onClick={() => onJumpToStep(idx)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Крок ${idx + 1} (${statusDesc}): ${labelText}`}
                title={`${idx + 1}. ${labelText} (${statusDesc})`}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold tabular-nums transition-colors cursor-pointer min-h-[30px] ${stateClass} ${
                  isCurrent ? 'ring-2 ring-[var(--accent)]' : ''
                }`}
              >
                <span>{idx + 1}</span>
                {status === 'completed' && <span aria-hidden="true">✓</span>}
                {status === 'deferred' && <span aria-hidden="true">⏳</span>}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};
