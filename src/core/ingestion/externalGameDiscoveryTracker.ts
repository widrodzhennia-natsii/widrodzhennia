import type { StoryBlock } from '../contracts/campaign.contract';
import { EngineRegistry } from '../../engines/registry';
import { readJson, writeJson } from '../storage/safeLocalStorage';
import { STORAGE_KEYS } from '../storage/storageRegistry';
import {
  getExternalCanvasGameMeta,
  isExternalCanvasGameAvailable,
  listAvailableExternalCanvasGameIds,
} from './bundledCanvasGamesIndex';

export interface SkippedExternalGameRef {
  blockId: string;
  engineId: string;
  title?: string;
}

export interface DiscoveredExternalGameNotice {
  questId: string;
  blockId: string;
  engineId: string;
  title: string;
  stepIndex: number;
}

interface DiscoveryStoreState {
  skippedByQuest: Record<string, SkippedExternalGameRef[]>;
  recentlyAddedGameIds: string[];
  knownBaselineGameIds: string[] | null;
  dismissedKeys: string[];
}

function readState(): DiscoveryStoreState {
  const parsed = readJson<Partial<DiscoveryStoreState>>(
    STORAGE_KEYS.EXTERNAL_GAME_DISCOVERY,
    {}
  );
  if (!parsed || typeof parsed !== 'object') {
    return {
      skippedByQuest: {},
      recentlyAddedGameIds: [],
      knownBaselineGameIds: null,
      dismissedKeys: [],
    };
  }
  return {
    skippedByQuest:
      parsed.skippedByQuest && typeof parsed.skippedByQuest === 'object'
        ? parsed.skippedByQuest
        : {},
    recentlyAddedGameIds: Array.isArray(parsed.recentlyAddedGameIds)
      ? parsed.recentlyAddedGameIds
      : [],
    knownBaselineGameIds: Array.isArray(parsed.knownBaselineGameIds)
      ? parsed.knownBaselineGameIds
      : null,
    dismissedKeys: Array.isArray(parsed.dismissedKeys) ? parsed.dismissedKeys : [],
  };
}

function writeState(state: DiscoveryStoreState): void {
  writeJson(STORAGE_KEYS.EXTERNAL_GAME_DISCOVERY, state);
}

function normalizeId(raw: string | undefined): string {
  return String(raw || '').trim().toLowerCase();
}

export function isStepExternalGameCandidate(step: StoryBlock | Record<string, unknown>): boolean {
  const rec = step as Record<string, unknown>;
  const engId = typeof rec.engineId === 'string' ? rec.engineId.trim() : '';
  if (!engId) return false;
  if (EngineRegistry.hasEngine(engId)) return false;
  return (
    rec.type === 'block_interactive_sandbox' ||
    rec.type === 'sandbox' ||
    rec.type === 'block_boss_challenge' ||
    rec.blockRoleTag === 'sandbox_game' ||
    rec.isExternalGame === true ||
    rec.optional === true
  );
}

/**
 * Records any external games declared in a lesson whose physical HTML files were absent
 * when the student progressed through or completed the lesson.
 */
export function recordSkippedExternalGamesForQuest(
  questId: string,
  subjectId: string | undefined,
  steps: StoryBlock[]
): void {
  if (!questId || !Array.isArray(steps) || steps.length === 0) return;

  const missingRefs: SkippedExternalGameRef[] = [];
  steps.forEach((step, idx) => {
    if (!step || typeof step !== 'object') return;
    if (!isStepExternalGameCandidate(step)) return;
    const rec = step as unknown as Record<string, unknown>;
    const engId = normalizeId(rec.engineId as string | undefined);
    if (!engId) return;
    if (!isExternalCanvasGameAvailable(engId, subjectId)) {
      missingRefs.push({
        blockId: String(rec.id || `step_${idx}`),
        engineId: engId,
        title: typeof rec.title === 'string' ? rec.title : undefined,
      });
    }
  });

  if (missingRefs.length === 0) return;

  const state = readState();
  const prev = state.skippedByQuest[questId] || [];
  const merged = [...prev];
  for (const ref of missingRefs) {
    if (!merged.some((m) => m.engineId === ref.engineId && m.blockId === ref.blockId)) {
      merged.push(ref);
    }
  }
  state.skippedByQuest[questId] = merged;
  writeState(state);
}

/**
 * Marks newly imported or newly bundled game IDs so completed lessons that reference them
 * can gently notify the student without resetting prior completion.
 */
export function markExternalGamesRecentlyAdded(engineIds: string[]): void {
  const cleanIds = engineIds.map((id) => normalizeId(id)).filter(Boolean);
  if (cleanIds.length === 0) return;
  const state = readState();
  state.recentlyAddedGameIds = Array.from(new Set([...state.recentlyAddedGameIds, ...cleanIds]));
  writeState(state);
}

/**
 * Compares currently available external games against stored baseline;
 * any newly bundled games added across app updates become discoverable in completed quests.
 */
export function syncKnownExternalGamesBaseline(): void {
  const available = listAvailableExternalCanvasGameIds();
  const state = readState();
  if (state.knownBaselineGameIds === null) {
    state.knownBaselineGameIds = available;
    writeState(state);
    return;
  }
  const prevSet = new Set(state.knownBaselineGameIds.map(normalizeId));
  const newlyDetected = available.filter((id) => !prevSet.has(normalizeId(id)));
  if (newlyDetected.length > 0) {
    state.recentlyAddedGameIds = Array.from(
      new Set([...state.recentlyAddedGameIds, ...newlyDetected])
    );
    state.knownBaselineGameIds = Array.from(new Set([...state.knownBaselineGameIds, ...available]));
    writeState(state);
  }
}

export function dismissExternalGameDiscovery(questId: string, engineId: string): void {
  const cleanEngine = normalizeId(engineId);
  if (!questId || !cleanEngine) return;
  const state = readState();
  const key = `${questId}::${cleanEngine}`;
  if (!state.dismissedKeys.includes(key)) {
    state.dismissedKeys.push(key);
    writeState(state);
  }
}

export function getNewlyAvailableExternalGamesForQuest(params: {
  questId: string;
  subjectId?: string;
  steps: StoryBlock[];
  activeSteps?: StoryBlock[];
  completedQuestIds: string[];
  completedTaskIds: string[];
}): DiscoveredExternalGameNotice[] {
  const { questId, subjectId, steps, activeSteps, completedQuestIds, completedTaskIds } = params;
  if (!questId || !completedQuestIds.includes(questId)) return [];
  if (!Array.isArray(steps) || steps.length === 0) return [];

  const state = readState();
  const skippedRefs = state.skippedByQuest[questId] || [];
  const skippedEngineSet = new Set(skippedRefs.map((r) => normalizeId(r.engineId)));
  const recentSet = new Set(state.recentlyAddedGameIds.map(normalizeId));
  const dismissedSet = new Set(state.dismissedKeys);
  const completedTaskSet = new Set(completedTaskIds);

  const stepIndexSource = activeSteps && activeSteps.length > 0 ? activeSteps : steps;
  const found: DiscoveredExternalGameNotice[] = [];

  steps.forEach((step, rawIdx) => {
    if (!step || typeof step !== 'object') return;
    if (!isStepExternalGameCandidate(step)) return;
    const rec = step as unknown as Record<string, unknown>;
    const engId = normalizeId(rec.engineId as string | undefined);
    if (!engId) return;
    if (!isExternalCanvasGameAvailable(engId, subjectId)) return;

    const blockId = String(rec.id || `step_${rawIdx}`);
    if (completedTaskSet.has(blockId)) return;
    if (dismissedSet.has(`${questId}::${engId}`)) return;

    const wasMissingWhenCompleted = skippedEngineSet.has(engId);
    const wasRecentlyAdded = recentSet.has(engId);
    if (!wasMissingWhenCompleted && !wasRecentlyAdded) return;

    const activeIdx = stepIndexSource.findIndex(
      (s, i) =>
        (s.id || `step_${i}`) === blockId ||
        String((s as unknown as Record<string, unknown>).engineId || '').trim().toLowerCase() === engId
    );
    const meta = getExternalCanvasGameMeta(engId, subjectId);
    found.push({
      questId,
      blockId,
      engineId: engId,
      title: String(rec.title || meta?.title || engId),
      stepIndex: activeIdx >= 0 ? activeIdx : rawIdx,
    });
  });

  return found;
}
