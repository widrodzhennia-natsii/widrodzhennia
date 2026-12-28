import { useMemo, useCallback, useEffect, useSyncExternalStore } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import {
  getCanvasGamesAvailabilityRevision,
  hydrateImportedCanvasGamesRegistry,
  subscribeCanvasGamesAvailability,
} from '../../../core/ingestion/bundledCanvasGamesIndex';
import {
  CANONICAL_BLOCK_TYPES,
  isInteractiveTaskBlockType,
  isTheoryOrFactBlockType,
  isUnresolvedExternalGameStep,
} from '../blocks/blockCapabilities';

export function usePracticeTaskFilter(
  steps: StoryBlock[],
  isPracticeModeOnly: boolean,
  subjectId?: string
) {
  const availabilityRevision = useSyncExternalStore(
    subscribeCanvasGamesAvailability,
    getCanvasGamesAvailabilityRevision,
    getCanvasGamesAvailabilityRevision
  );

  useEffect(() => {
    if (typeof indexedDB !== 'undefined') {
      void hydrateImportedCanvasGamesRegistry();
    }
  }, []);

  const activePipelineSteps = useMemo(() => {
    void availabilityRevision;
    const rawList = steps || [];
    const normalizedSteps: StoryBlock[] = [];
    rawList.forEach((step, idx) => {
      if (!step || typeof step !== 'object') return;
      if (CANONICAL_BLOCK_TYPES.has(step.type)) {
        normalizedSteps.push(step);
      } else {
        const mapped = YamlCurriculumParser.mapObjectBlocks(step, idx);
        if (mapped.length > 0) {
          normalizedSteps.push(...mapped);
        } else {
          normalizedSteps.push(step);
        }
      }
    });

    const availableSteps = normalizedSteps.filter(
      (s) => !isUnresolvedExternalGameStep(s, subjectId)
    );

    if (!isPracticeModeOnly) return availableSteps;
    const practiceOnly = availableSteps.filter((s) => isInteractiveTaskBlockType(s.type));
    return practiceOnly.length > 0 ? practiceOnly : availableSteps;
  }, [steps, isPracticeModeOnly, subjectId, availabilityRevision]);

  const findNearestTheoryIndex = useCallback(
    (fromIndex: number): number | null => {
      for (let i = fromIndex - 1; i >= 0; i--) {
        if (isTheoryOrFactBlockType(activePipelineSteps[i]?.type)) return i;
      }
      for (let i = 0; i < activePipelineSteps.length; i++) {
        if (i !== fromIndex && isTheoryOrFactBlockType(activePipelineSteps[i]?.type)) return i;
      }
      return null;
    },
    [activePipelineSteps]
  );

  return { activePipelineSteps, findNearestTheoryIndex };
}
