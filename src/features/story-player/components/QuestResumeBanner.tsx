import React from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import type { DiscoveredExternalGameNotice } from '../../../core/ingestion/externalGameDiscoveryTracker';

interface QuestResumeBannerProps {
  questId: string;
  steps: StoryBlock[];
  currentStepIndex?: number;
  completedBlockIds?: string[];
  deferredBlockIds: string[];
  launchMeta: {
    questId: string;
    wasResumed: boolean;
    isReviewOfCompleted: boolean;
    savedStepIndex: number;
  } | null;
  newlyAvailableGames?: DiscoveredExternalGameNotice[];
  onDismissNewGame?: (engineId: string) => void;
  onResumeToStep: (stepIndex: number) => void;
  onRestartQuest: () => void;
  onStartRandomVariant: () => void;
  onDismissBanner: () => void;
  onJumpToStep: (stepIndex: number) => void;
}

export const QuestResumeBanner: React.FC<QuestResumeBannerProps> = ({
  questId,
  steps,
  deferredBlockIds,
  launchMeta,
  newlyAvailableGames = [],
  onDismissNewGame,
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
  const showNewGamesNotice = newlyAvailableGames.length > 0;

  if ((!showLaunchNotice || !launchMeta) && !showNewGamesNotice) {
    return null;
  }

  const savedStepNumber = launchMeta
    ? Math.min(totalSteps, Math.max(1, launchMeta.savedStepIndex + 1))
    : 1;

  return (
    <div className="space-y-1.5 comfort-no-print">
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

      {showNewGamesNotice &&
        newlyAvailableGames.map((game) => (
          <div
            key={`${game.questId}::${game.engineId}`}
            role="region"
            aria-label="Нова міні-гра у пройденій темі"
            className="px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)] flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex-prose-safe font-bold">
              🎮 У цій темі з’явилася нова міні-гра: «{game.title}» (крок {game.stepIndex + 1} із {totalSteps}).
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  onJumpToStep(game.stepIndex);
                }}
              >
                Перейти до міні-гри →
              </Button>
              {onDismissNewGame && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onDismissNewGame(game.engineId)}
                >
                  Пізніше
                </Button>
              )}
            </div>
          </div>
        ))}
    </div>
  );
};
