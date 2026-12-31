import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { StoryBlock } from '../../../core/contracts/campaign.contract';
import {
  dismissExternalGameDiscovery,
  getNewlyAvailableExternalGamesForQuest,
  syncKnownExternalGamesBaseline,
} from '../../../core/ingestion/externalGameDiscoveryTracker';
import {
  getCanvasGamesAvailabilityRevision,
  subscribeCanvasGamesAvailability,
} from '../../../core/ingestion/bundledCanvasGamesIndex';

interface UseExternalGameDiscoveryParams {
  questId: string;
  subjectId: string;
  steps: StoryBlock[];
  activeSteps: StoryBlock[];
  completedQuestIds: string[];
  completedTaskIds: string[];
}

export function useExternalGameDiscovery({
  questId,
  subjectId,
  steps,
  activeSteps,
  completedQuestIds,
  completedTaskIds,
}: UseExternalGameDiscoveryParams) {
  const [discoveryDismissTick, setDiscoveryDismissTick] = useState(0);
  const availabilityRevision = useSyncExternalStore(
    subscribeCanvasGamesAvailability,
    getCanvasGamesAvailabilityRevision,
    getCanvasGamesAvailabilityRevision
  );

  useEffect(() => {
    syncKnownExternalGamesBaseline();
  }, [availabilityRevision]);

  const newlyAvailableExternalGames = useMemo(() => {
    void availabilityRevision;
    void discoveryDismissTick;
    return getNewlyAvailableExternalGamesForQuest({
      questId,
      subjectId,
      steps,
      activeSteps,
      completedQuestIds,
      completedTaskIds,
    });
  }, [
    questId,
    subjectId,
    steps,
    activeSteps,
    completedQuestIds,
    completedTaskIds,
    availabilityRevision,
    discoveryDismissTick,
  ]);

  const handleDismissExternalGameDiscovery = (engineId: string) => {
    dismissExternalGameDiscovery(questId, engineId);
    setDiscoveryDismissTick((t) => t + 1);
  };

  return { newlyAvailableExternalGames, handleDismissExternalGameDiscovery };
}
