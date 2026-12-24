import type { StoryBlock } from '../../../core/contracts/campaign.contract';
import { stripInlineMarkup } from '../../../core/utils/stripInlineMarkup';
import { extractStepLabel } from '../blocks/blockCapabilities';

export interface DeferredStepSummaryItem {
  stepIndex: number;
  blockId: string;
  title: string;
}

export function buildDeferredSummaryItems(
  activePipelineSteps: StoryBlock[],
  deferredBlockIds: string[],
  completedBlockIds: string[]
): DeferredStepSummaryItem[] {
  return activePipelineSteps
    .map((st, idx) => {
      const blockId = st.id || `step_${idx}`;
      return {
        stepIndex: idx,
        blockId,
        title: stripInlineMarkup(extractStepLabel(st)) || `Крок ${idx + 1}`,
      };
    })
    .filter(
      (item) => deferredBlockIds.includes(item.blockId) && !completedBlockIds.includes(item.blockId)
    );
}

export function findRemainingDeferredIndex(
  activePipelineSteps: StoryBlock[],
  currentBlockId: string,
  deferredBlockIds: string[],
  completedBlockIds: string[]
): number {
  return activePipelineSteps.findIndex((st, idx) => {
    const id = st.id || `step_${idx}`;
    return id !== currentBlockId && deferredBlockIds.includes(id) && !completedBlockIds.includes(id);
  });
}

export function resolveGraphBranchHop(params: {
  activePipelineSteps: StoryBlock[];
  stepIndex: number;
  blockId: string;
  targetStepId: string;
  transitionCounts: Record<string, number>;
}): { action: 'jump'; targetIdx: number; edgeKey: string } | { action: 'loop_exhausted' } | { action: 'none' } {
  const { activePipelineSteps, stepIndex, blockId, targetStepId, transitionCounts } = params;
  const targetIdx = activePipelineSteps.findIndex((st, idx) => (st.id || `step_${idx}`) === targetStepId);
  if (targetIdx === -1 || targetIdx === stepIndex) return { action: 'none' };
  const edgeKey = `${blockId}->${targetStepId}`;
  const seenCount = transitionCounts[edgeKey] || 0;
  const totalHops = Object.values(transitionCounts).reduce((a, b) => a + b, 0);
  if (seenCount < 1 && totalHops < Math.max(8, activePipelineSteps.length * 2)) {
    return { action: 'jump', targetIdx, edgeKey };
  }
  return { action: 'loop_exhausted' };
}

export function computeVisibleStepIndices(
  totalSteps: number,
  effectiveDensity: 'slides' | 'cascade' | 'document',
  safeIndex: number,
  computeWindow: (idx: number, total: number) => { start: number; end: number }
): number[] {
  if (totalSteps === 0) return [];
  if (effectiveDensity === 'document') {
    return Array.from({ length: totalSteps }, (_, idx) => idx);
  }
  if (effectiveDensity === 'cascade') {
    const { start, end } = computeWindow(safeIndex, totalSteps);
    const out: number[] = [];
    for (let i = start; i <= end; i++) out.push(i);
    return out;
  }
  return [safeIndex];
}

