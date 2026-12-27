import {
  CalmMatchDeck,
  CalmPatternTask,
  CalmSortDeck,
  ContextualBridgePreset,
  DevelopmentalBundleData,
  DevelopmentalCategory,
  DevelopmentalGlossarySeed,
  DevelopmentalScenario,
  DictionSpeechPrompt,
  DictionTwisterItem,
  EcologySimConfig,
  LifeCaseDomain,
  LifeCaseItem,
  RewardBudgetRound,
  RewardGameMeta,
  RewardMemorySymbol,
  RewardMosaicTarget,
  VisualCaptchaPuzzle,
} from '../core/contracts/developmental.schema';
import type { CoopMission } from '../features/coop/coop.types';
import { getBundledCache } from './content/bundledContentCache';
import { YamlDevelopmentalParser } from './yaml/yamlDevelopmentalParser';
import { readJson, readRaw, writeJson, writeRaw } from '../core/storage/safeLocalStorage';
import { STORAGE_KEYS } from '../core/storage/storageRegistry';

const CUSTOM_DEVELOPMENTAL_PACKS_KEY = STORAGE_KEYS.DEVELOPMENTAL_PACKS;
const RECENT_SCENARIO_IDS_KEY = STORAGE_KEYS.RECENT_DEV_SCENARIOS;

export interface StoredDevelopmentalPack {
  packId: string;
  packTitle: string;
  packType: 'developmental' | 'life_cartridge';
  importedAt: number;
  bundle: DevelopmentalBundleData;
}

let cachedPacksRaw: string | null | undefined = undefined;
let cachedPacksList: StoredDevelopmentalPack[] = [];
let cachedMergedBundle: DevelopmentalBundleData | null = null;
let cachedMergedRef: DevelopmentalBundleData | null = null;
let cachedMergedPacksRef: StoredDevelopmentalPack[] | null = null;

function readStoredPacks(): StoredDevelopmentalPack[] {
  try {
    const raw = readRaw(CUSTOM_DEVELOPMENTAL_PACKS_KEY);
    if (cachedPacksRaw === raw) return cachedPacksList;
    cachedPacksRaw = raw;
    if (!raw) {
      cachedPacksList = [];
      return cachedPacksList;
    }
    const parsed = JSON.parse(raw);
    cachedPacksList = Array.isArray(parsed) ? parsed : [];
    return cachedPacksList;
  } catch {
    return [];
  }
}

function writeStoredPacks(packs: StoredDevelopmentalPack[]): void {
  try {
    const serialized = JSON.stringify(packs);
    const res = writeRaw(CUSTOM_DEVELOPMENTAL_PACKS_KEY, serialized);
    if (!res.ok) {
      console.error('Failed to save developmental packs:', res.reason, res.error);
      return;
    }
    cachedPacksRaw = serialized;
    cachedPacksList = packs;
    cachedMergedBundle = null;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('nush_developmental_change'));
    }
  } catch (err) {
    console.error('Failed to save developmental packs:', err);
  }
}

function readRecentScenarioIds(): string[] {
  const parsed = readJson<unknown[]>(
    RECENT_SCENARIO_IDS_KEY,
    [],
    (v): v is unknown[] => Array.isArray(v)
  );
  return parsed.map(String);
}

function getMergedBundle(): DevelopmentalBundleData {
  const { developmentalBundle } = getBundledCache();
  const customPacks = readStoredPacks();

  if (customPacks.length === 0) {
    return developmentalBundle;
  }

  if (
    cachedMergedBundle &&
    cachedMergedRef === developmentalBundle &&
    cachedMergedPacksRef === customPacks
  ) {
    return cachedMergedBundle;
  }

  const merged: DevelopmentalBundleData = {
    scenarios: [...developmentalBundle.scenarios],
    lifeCases: [...developmentalBundle.lifeCases],
    tongueTwisters: [...developmentalBundle.tongueTwisters],
    speechPrompts: [...developmentalBundle.speechPrompts],
    ecologyConfig: developmentalBundle.ecologyConfig,
    visualCaptchaPuzzles: [...developmentalBundle.visualCaptchaPuzzles],
    matchDecks: [...developmentalBundle.matchDecks],
    patternTasks: [...developmentalBundle.patternTasks],
    sortDecks: [...developmentalBundle.sortDecks],
    rewardGamesMeta: [...developmentalBundle.rewardGamesMeta],
    mosaicTargets: [...developmentalBundle.mosaicTargets],
    memorySymbols: [...developmentalBundle.memorySymbols],
    budgetRounds: [...developmentalBundle.budgetRounds],
    coopMissions: [...developmentalBundle.coopMissions],
    glossarySeeds: [...developmentalBundle.glossarySeeds],
    bridgePresets: [...developmentalBundle.bridgePresets],
  };

  customPacks.forEach((pack) => {
    const b = pack.bundle;
    if (!b) return;
    if (Array.isArray(b.scenarios)) merged.scenarios.push(...b.scenarios);
    if (Array.isArray(b.lifeCases)) merged.lifeCases.push(...b.lifeCases);
    if (Array.isArray(b.tongueTwisters)) merged.tongueTwisters.push(...b.tongueTwisters);
    if (Array.isArray(b.speechPrompts)) merged.speechPrompts.push(...b.speechPrompts);
    if (b.ecologyConfig) merged.ecologyConfig = b.ecologyConfig;
    if (Array.isArray(b.visualCaptchaPuzzles)) merged.visualCaptchaPuzzles.push(...b.visualCaptchaPuzzles);
    if (Array.isArray(b.matchDecks)) merged.matchDecks.push(...b.matchDecks);
    if (Array.isArray(b.patternTasks)) merged.patternTasks.push(...b.patternTasks);
    if (Array.isArray(b.sortDecks)) merged.sortDecks.push(...b.sortDecks);
    if (Array.isArray(b.mosaicTargets)) merged.mosaicTargets.push(...b.mosaicTargets);
    if (Array.isArray(b.memorySymbols)) merged.memorySymbols.push(...b.memorySymbols);
    if (Array.isArray(b.budgetRounds)) merged.budgetRounds.push(...b.budgetRounds);
  });

  cachedMergedRef = developmentalBundle;
  cachedMergedPacksRef = customPacks;
  cachedMergedBundle = merged;
  return merged;
}

export class DevelopmentalContentService {
  public static getScenarios(
    category?: DevelopmentalCategory | string,
    gradeNum?: number
  ): DevelopmentalScenario[] {
    const { scenarios } = getMergedBundle();
    return scenarios.filter((sc) => {
      if (category && sc.category !== category) return false;
      if (gradeNum !== undefined && Number.isFinite(gradeNum)) {
        const [minG, maxG] = sc.gradeRange || [1, 12];
        if (gradeNum < minG || gradeNum > maxG) return false;
      }
      return true;
    });
  }

  public static getScenarioById(id?: string): DevelopmentalScenario | undefined {
    if (!id) return undefined;
    const target = id.trim().toLowerCase();
    const { scenarios } = getMergedBundle();
    return scenarios.find((sc) => sc.id.toLowerCase() === target);
  }

  public static getRecentScenarioIds(): string[] {
    return readRecentScenarioIds();
  }

  public static recordRecentScenarioId(id: string): void {
    if (!id) return;
    const prev = readRecentScenarioIds().filter((x) => x !== id);
    const next = [id, ...prev].slice(0, 8);
    writeJson(RECENT_SCENARIO_IDS_KEY, next);
  }

  /**
   * Non-repeating scenario rotator filtered by category and student grade.
   */
  public static pickNextScenario(
    category?: DevelopmentalCategory | string,
    gradeNum: number = 5,
    explicitRecentIds?: string[]
  ): DevelopmentalScenario | undefined {
    let pool = this.getScenarios(category, gradeNum);
    if (pool.length === 0 && category) {
      pool = this.getScenarios(category);
    }
    if (pool.length === 0) {
      pool = this.getScenarios(undefined, gradeNum);
    }
    if (pool.length === 0) {
      pool = this.getScenarios();
    }
    if (pool.length === 0) return undefined;

    const recent = new Set(explicitRecentIds ?? readRecentScenarioIds());
    const unseen = pool.filter((sc) => !recent.has(sc.id));
    if (unseen.length > 0) {
      return unseen[0];
    }

    // All scenarios were seen recently: pick the oldest seen (least recent)
    const historyOrder = explicitRecentIds ?? readRecentScenarioIds();
    let best = pool[0];
    let bestIdx = -1;
    pool.forEach((sc) => {
      const idx = historyOrder.indexOf(sc.id);
      if (idx === -1 || idx > bestIdx) {
        bestIdx = idx;
        best = sc;
      }
    });
    return best;
  }

  /**
   * Resolves a DevelopmentalScenario from explicit scenarioId, scenarioCategory, or legacy activityId.
   */
  public static resolveForBlock(params: {
    scenarioId?: string;
    scenarioCategory?: string;
    activityId?: string;
    gradeNum?: number;
  }): DevelopmentalScenario | undefined {
    if (params.scenarioId) {
      const exact = this.getScenarioById(params.scenarioId);
      if (exact) return exact;
    }

    if (params.scenarioCategory) {
      return this.pickNextScenario(params.scenarioCategory, params.gradeNum ?? 5);
    }

    if (params.activityId) {
      const { scenarios } = getMergedBundle();
      const matching = scenarios.filter((sc) => {
        if (sc.activityId === params.activityId) {
          if (params.gradeNum !== undefined) {
            const [minG, maxG] = sc.gradeRange || [1, 12];
            return params.gradeNum >= minG && params.gradeNum <= maxG;
          }
          return true;
        }
        return false;
      });
      if (matching.length > 0) {
        const recent = new Set(readRecentScenarioIds());
        return matching.find((m) => !recent.has(m.id)) || matching[0];
      }
    }

    return undefined;
  }

  public static getLifeCases(domain: LifeCaseDomain): LifeCaseItem[] {
    const { lifeCases } = getMergedBundle();
    return lifeCases.filter((item) => item.domain === domain);
  }

  public static getEcologyConfig(): EcologySimConfig | undefined {
    return getMergedBundle().ecologyConfig;
  }

  public static getDictionDrills(): {
    tongueTwisters: DictionTwisterItem[];
    speechPrompts: DictionSpeechPrompt[];
    voiceScenarios: DevelopmentalScenario[];
  } {
    const bundle = getMergedBundle();
    return {
      tongueTwisters: bundle.tongueTwisters,
      speechPrompts: bundle.speechPrompts,
      voiceScenarios: bundle.scenarios.filter((sc) => sc.category === 'voice_and_speech'),
    };
  }

  public static getVisualCaptchaPuzzles(): VisualCaptchaPuzzle[] {
    return getMergedBundle().visualCaptchaPuzzles;
  }

  public static getCalmMiniGameDecks(): {
    matchDecks: CalmMatchDeck[];
    patternTasks: CalmPatternTask[];
    sortDecks: CalmSortDeck[];
  } {
    const bundle = getMergedBundle();
    return {
      matchDecks: bundle.matchDecks,
      patternTasks: bundle.patternTasks,
      sortDecks: bundle.sortDecks,
    };
  }

  public static getRewardMiniGameData(): {
    gamesMeta: RewardGameMeta[];
    mosaicTargets: RewardMosaicTarget[];
    memorySymbols: RewardMemorySymbol[];
    budgetRounds: RewardBudgetRound[];
  } {
    const bundle = getMergedBundle();
    return {
      gamesMeta: bundle.rewardGamesMeta,
      mosaicTargets: bundle.mosaicTargets,
      memorySymbols: bundle.memorySymbols,
      budgetRounds: bundle.budgetRounds,
    };
  }

  public static getCoopMissions(): CoopMission[] {
    return getMergedBundle().coopMissions as unknown as CoopMission[];
  }

  public static getGlossarySeeds(): DevelopmentalGlossarySeed[] {
    return getMergedBundle().glossarySeeds;
  }

  public static getBridgePresets(): ContextualBridgePreset[] {
    return getMergedBundle().bridgePresets;
  }

  public static isDevelopmentalPackYaml(rawText: string, fileName: string = ''): boolean {
    return YamlDevelopmentalParser.looksLikeDevelopmentalYaml(rawText, fileName);
  }

  public static registerCustomPack(
    rawText: string,
    fileName: string = 'custom_developmental.yaml'
  ): { packId: string; packTitle: string; itemCount: number } {
    const parsed = YamlDevelopmentalParser.parseCustomPack(rawText, fileName);
    const stored = readStoredPacks().filter((p) => p.packId !== parsed.packId);
    stored.push({
      packId: parsed.packId,
      packTitle: parsed.packTitle,
      packType: parsed.packType,
      importedAt: Date.now(),
      bundle: parsed.bundle,
    });
    writeStoredPacks(stored);
    return {
      packId: parsed.packId,
      packTitle: parsed.packTitle,
      itemCount: parsed.itemCount,
    };
  }

  public static getCustomPacksSummary(): Array<{
    packId: string;
    packTitle: string;
    packType: 'developmental' | 'life_cartridge';
    importedAt: number;
  }> {
    return readStoredPacks().map(({ packId, packTitle, packType, importedAt }) => ({
      packId,
      packTitle,
      packType,
      importedAt,
    }));
  }

  public static removeCustomPack(packId: string): boolean {
    const prev = readStoredPacks();
    const next = prev.filter((p) => p.packId !== packId);
    if (next.length === prev.length) return false;
    writeStoredPacks(next);
    return true;
  }
}
