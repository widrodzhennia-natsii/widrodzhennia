import type { QuestResumeRecord } from '../contracts/profile.contract';
import type { DifficultyTier } from '../contracts/campaign.contract';
import { isInteractiveTaskBlockType } from '../../features/story-player/blocks/blockCapabilities';

export type QuestResumeMode = 'auto' | 'restart' | 'resume';

export type StepProgressStatus = 'completed' | 'deferred' | 'current' | 'upcoming';

export function normalizeStringIdArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
      }
    }
  }
  return out;
}

export function normalizeQuestProgressMap(
  raw: unknown
): Record<string, QuestResumeRecord> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const out: Record<string, QuestResumeRecord> = {};
  for (const [questId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!questId || !value || typeof value !== 'object' || Array.isArray(value)) {
      continue;
    }
    const rec = value as Record<string, unknown>;
    const rawStep = Number(rec.lastStepIndex);
    const lastStepIndex = Number.isFinite(rawStep) ? Math.max(0, Math.floor(rawStep)) : 0;
    const completedBlockIds = normalizeStringIdArray(rec.completedBlockIds);
    const completedSet = new Set(completedBlockIds);
    const deferredBlockIds = normalizeStringIdArray(rec.deferredBlockIds).filter(
      (id) => !completedSet.has(id)
    );
    const rawUpdated = Number(rec.updatedAt);
    const updatedAt = Number.isFinite(rawUpdated) && rawUpdated > 0 ? rawUpdated : Date.now();

    out[questId] = {
      lastStepIndex,
      completedBlockIds,
      deferredBlockIds,
      updatedAt,
    };
  }
  return out;
}

export interface QuestLaunchResolution {
  stepIndex: number;
  completedBlockIds: string[];
  deferredBlockIds: string[];
  wasResumed: boolean;
  isReviewOfCompleted: boolean;
  savedStepIndex: number;
}

export function resolveQuestLaunchState(params: {
  questId: string;
  totalSteps: number;
  resumeMode?: QuestResumeMode;
  record?: QuestResumeRecord | null;
  isQuestCompleted?: boolean;
}): QuestLaunchResolution {
  const {
    totalSteps,
    resumeMode = 'auto',
    record,
    isQuestCompleted = false,
  } = params;

  const maxIdx = Math.max(0, totalSteps - 1);

  if (resumeMode === 'restart' || !record) {
    return {
      stepIndex: 0,
      completedBlockIds: [],
      deferredBlockIds: [],
      wasResumed: false,
      isReviewOfCompleted: resumeMode !== 'restart' && isQuestCompleted,
      savedStepIndex: 0,
    };
  }

  const clampedSavedIndex = Math.min(Math.max(0, record.lastStepIndex), maxIdx);
  const completedBlockIds = [...record.completedBlockIds];
  const deferredBlockIds = [...record.deferredBlockIds];
  const hasMeaningfulProgress =
    clampedSavedIndex > 0 || completedBlockIds.length > 0 || deferredBlockIds.length > 0;

  if (resumeMode === 'resume') {
    return {
      stepIndex: clampedSavedIndex,
      completedBlockIds,
      deferredBlockIds,
      wasResumed: hasMeaningfulProgress,
      isReviewOfCompleted: isQuestCompleted,
      savedStepIndex: clampedSavedIndex,
    };
  }

  if (isQuestCompleted) {
    return {
      stepIndex: 0,
      completedBlockIds,
      deferredBlockIds,
      wasResumed: false,
      isReviewOfCompleted: true,
      savedStepIndex: clampedSavedIndex,
    };
  }

  if (hasMeaningfulProgress) {
    return {
      stepIndex: clampedSavedIndex,
      completedBlockIds,
      deferredBlockIds,
      wasResumed: true,
      isReviewOfCompleted: false,
      savedStepIndex: clampedSavedIndex,
    };
  }

  return {
    stepIndex: 0,
    completedBlockIds: [],
    deferredBlockIds: [],
    wasResumed: false,
    isReviewOfCompleted: false,
    savedStepIndex: 0,
  };
}

export function canDeferStep(params: {
  blockType?: string;
  recommendedTier?: DifficultyTier;
  isCompleted?: boolean;
  previewMode?: boolean;
  attemptErrorsCount?: number;
}): boolean {
  const {
    blockType,
    recommendedTier = 'core',
    isCompleted = false,
    previewMode = false,
    attemptErrorsCount = 0,
  } = params;

  if (previewMode || isCompleted) return false;
  if (!isInteractiveTaskBlockType(blockType)) return false;

  if (recommendedTier === 'scaffold' && attemptErrorsCount < 1) {
    return false;
  }

  return true;
}

export function getStepProgressStatus(params: {
  blockId: string;
  stepIndex: number;
  currentStepIndex: number;
  completedBlockIds: string[];
  deferredBlockIds: string[];
}): StepProgressStatus {
  const { blockId, stepIndex, currentStepIndex, completedBlockIds, deferredBlockIds } = params;
  if (completedBlockIds.includes(blockId)) return 'completed';
  if (deferredBlockIds.includes(blockId)) return 'deferred';
  if (stepIndex === currentStepIndex) return 'current';
  return 'upcoming';
}
