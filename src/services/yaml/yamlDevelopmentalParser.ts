import {
  CalmMatchDeckSchema,
  CalmPatternTaskSchema,
  CalmSortDeckSchema,
  ContextualBridgePresetSchema,
  DevelopmentalBundleData,
  DevelopmentalCategory,
  DevelopmentalGlossarySeedSchema,
  DevelopmentalScenario,
  DevelopmentalScenarioSchema,
  DictionSpeechPromptSchema,
  DictionTwisterItem,
  DictionTwisterItemSchema,
  EcologySimConfigSchema,
  LifeCaseDomain,
  LifeCaseItemSchema,
  RewardBudgetRoundSchema,
  RewardGameMetaSchema,
  RewardMemorySymbolSchema,
  RewardMosaicTargetSchema,
  VisualCaptchaPuzzleSchema,
} from '../../core/contracts/developmental.schema';
import { looksLikeJson, safeLoadJson, safeLoadYaml } from './yamlSyntaxSanitizer';

export function createEmptyDevelopmentalBundle(): DevelopmentalBundleData {
  return {
    scenarios: [],
    lifeCases: [],
    tongueTwisters: [],
    speechPrompts: [],
    ecologyConfig: undefined,
    visualCaptchaPuzzles: [],
    matchDecks: [],
    patternTasks: [],
    sortDecks: [],
    rewardGamesMeta: [],
    mosaicTargets: [],
    memorySymbols: [],
    budgetRounds: [],
    coopMissions: [],
    glossarySeeds: [],
    bridgePresets: [],
  };
}

function inferCategoryFromPath(categoryKey: string, docCategory?: string): DevelopmentalCategory {
  const raw = String(docCategory || categoryKey || '').toLowerCase();
  if (raw.includes('voice') || raw.includes('speech') || raw.includes('diction')) return 'voice_and_speech';
  if (raw.includes('eye')) return 'eye_rest';
  if (raw.includes('brain')) return 'brain_break';
  if (raw.includes('life')) return 'life_case';
  return 'somatic_pause';
}

function inferDomainFromPath(categoryKey: string, docDomain?: string): LifeCaseDomain {
  const raw = String(docDomain || categoryKey || '').toLowerCase();
  if (raw.includes('valeolog')) return 'valeology';
  if (raw.includes('resilien') || raw.includes('arena')) return 'resilience';
  if (raw.includes('ecolog')) return 'ecology';
  if (raw.includes('diction')) return 'diction';
  return 'law';
}

function normalizeScenarioCandidate(raw: any, fallbackCategory: DevelopmentalCategory, fallbackId: string): DevelopmentalScenario | null {
  if (!raw || typeof raw !== 'object') return null;
  if (!raw.title && !raw.breathPhases && !raw.speechPlay && !raw.guideVoiceText) return null;

  const candidate = {
    ...raw,
    id: String(raw.id || fallbackId),
    category: raw.category || fallbackCategory,
    title: String(raw.title || 'Розвивальна вправа'),
    gradeRange: Array.isArray(raw.gradeRange) && raw.gradeRange.length === 2
      ? [Number(raw.gradeRange[0]) || 1, Number(raw.gradeRange[1]) || 12]
      : [1, 12],
  };

  const parsed = DevelopmentalScenarioSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

export class YamlDevelopmentalParser {
  public static parseIntoBundle(
    rawContent: string,
    filePath: string,
    contour: 'developmental' | 'life_cartridge',
    categoryKey: string,
    target: DevelopmentalBundleData
  ): void {
    const fileName = filePath.split('/').pop() || 'item.yaml';
    const lowerName = fileName.toLowerCase();
    const doc = safeLoadYaml(rawContent);
    if (!doc || typeof doc !== 'object') return;

    // Manifest metadata file in /content/developmental/manifest.yaml
    if (lowerName === 'manifest.yaml' || lowerName === 'manifest.yml') {
      return;
    }

    const fallbackCategory = inferCategoryFromPath(categoryKey, doc.category);
    const fallbackDomain = inferDomainFromPath(categoryKey, doc.domain);

    // 1. Scenarios array or single DevelopmentalScenario
    if (Array.isArray(doc.scenarios)) {
      doc.scenarios.forEach((item: any, idx: number) => {
        const sc = normalizeScenarioCandidate(item, fallbackCategory, `${fileName.replace(/\.ya?ml$/i, '')}_${idx + 1}`);
        if (sc) target.scenarios.push(sc);
      });
    } else if (
      doc.category ||
      doc.breathPhases ||
      doc.speechPlay ||
      (contour === 'developmental' && doc.visualMode)
    ) {
      const sc = normalizeScenarioCandidate(doc, fallbackCategory, fileName.replace(/\.ya?ml$/i, ''));
      if (sc) target.scenarios.push(sc);
    }

    // 2. Life Cartridge Cases & Challenges
    const caseCandidates = [
      ...(Array.isArray(doc.cases) ? doc.cases : []),
      ...(Array.isArray(doc.challenges) ? doc.challenges : []),
    ];
    caseCandidates.forEach((rawCase: any, idx: number) => {
      if (!rawCase || typeof rawCase !== 'object') return;
      const normalized = {
        ...rawCase,
        id: String(rawCase.id || `${fallbackDomain}_${idx + 1}`),
        domain: rawCase.domain || fallbackDomain,
        prompt: rawCase.prompt || rawCase.task || '',
        explanation: rawCase.explanation || rawCase.clue || '',
      };
      const parsed = LifeCaseItemSchema.safeParse(normalized);
      if (parsed.success) {
        target.lifeCases.push(parsed.data);
      }
    });

    // 3. Diction drills (tongueTwisters + speechPrompts)
    if (Array.isArray(doc.tongueTwisters)) {
      doc.tongueTwisters.forEach((item: any, idx: number) => {
        if (typeof item === 'string' && item.trim()) {
          const tw: DictionTwisterItem = {
            id: `tw_${fileName.replace(/\.ya?ml$/i, '')}_${idx + 1}`,
            text: item.trim(),
          };
          target.tongueTwisters.push(tw);
        } else if (item && typeof item === 'object') {
          const parsed = DictionTwisterItemSchema.safeParse({
            ...item,
            id: String(item.id || `tw_${idx + 1}`),
          });
          if (parsed.success) target.tongueTwisters.push(parsed.data);
        }
      });
    }

    if (Array.isArray(doc.speechPrompts)) {
      doc.speechPrompts.forEach((item: any, idx: number) => {
        const parsed = DictionSpeechPromptSchema.safeParse({
          ...item,
          id: String(item?.id || `speech_prompt_${idx + 1}`),
        });
        if (parsed.success) target.speechPrompts.push(parsed.data);
      });
    }

    // 4. Ecology Simulator config
    if (doc.simConfig && typeof doc.simConfig === 'object') {
      const parsed = EcologySimConfigSchema.safeParse(doc.simConfig);
      if (parsed.success) target.ecologyConfig = parsed.data;
    } else if (doc.ecologyConfig && typeof doc.ecologyConfig === 'object') {
      const parsed = EcologySimConfigSchema.safeParse(doc.ecologyConfig);
      if (parsed.success) target.ecologyConfig = parsed.data;
    }

    // 5. Visual Associative Captcha bank
    const puzzleList = Array.isArray(doc.puzzles)
      ? doc.puzzles
      : Array.isArray(doc.visualCaptchaPuzzles)
      ? doc.visualCaptchaPuzzles
      : [];
    puzzleList.forEach((rawPuzzle: any) => {
      const parsed = VisualCaptchaPuzzleSchema.safeParse(rawPuzzle);
      if (parsed.success) target.visualCaptchaPuzzles.push(parsed.data);
    });

    // 6. CalmMiniGames decks (matchDecks, patternTasks, sortDecks)
    if (Array.isArray(doc.matchDecks)) {
      doc.matchDecks.forEach((deck: any, idx: number) => {
        const candidate = Array.isArray(deck)
          ? { id: `match_deck_${idx + 1}`, pairs: deck }
          : { ...deck, id: String(deck?.id || `match_deck_${idx + 1}`) };
        const parsed = CalmMatchDeckSchema.safeParse(candidate);
        if (parsed.success) target.matchDecks.push(parsed.data);
      });
    }

    if (Array.isArray(doc.patternTasks)) {
      doc.patternTasks.forEach((task: any, idx: number) => {
        const parsed = CalmPatternTaskSchema.safeParse({
          ...task,
          id: String(task?.id || `pattern_${idx + 1}`),
        });
        if (parsed.success) target.patternTasks.push(parsed.data);
      });
    }

    if (Array.isArray(doc.sortDecks)) {
      doc.sortDecks.forEach((deck: any, idx: number) => {
        const parsed = CalmSortDeckSchema.safeParse({
          ...deck,
          id: String(deck?.id || `sort_deck_${idx + 1}`),
        });
        if (parsed.success) target.sortDecks.push(parsed.data);
      });
    }

    // 7. RewardMiniGameModal packs
    if (Array.isArray(doc.games)) {
      doc.games.forEach((g: any) => {
        const parsed = RewardGameMetaSchema.safeParse(g);
        if (parsed.success) target.rewardGamesMeta.push(parsed.data);
      });
    }
    if (Array.isArray(doc.mosaicTargets)) {
      doc.mosaicTargets.forEach((m: any) => {
        const parsed = RewardMosaicTargetSchema.safeParse(m);
        if (parsed.success) target.mosaicTargets.push(parsed.data);
      });
    }
    if (Array.isArray(doc.memorySymbols)) {
      doc.memorySymbols.forEach((m: any) => {
        const parsed = RewardMemorySymbolSchema.safeParse(m);
        if (parsed.success) target.memorySymbols.push(parsed.data);
      });
    }
    if (Array.isArray(doc.budgetRounds)) {
      doc.budgetRounds.forEach((b: any) => {
        const parsed = RewardBudgetRoundSchema.safeParse(b);
        if (parsed.success) target.budgetRounds.push(parsed.data);
      });
    }

    // 8. Shared Coop Missions, Glossary Seeds, Contextual Bridges
    if (Array.isArray(doc.missions)) {
      doc.missions.forEach((m: any) => {
        if (m && typeof m === 'object' && m.id && m.title && Array.isArray(m.steps)) {
          target.coopMissions.push(m);
        }
      });
    }

    if (Array.isArray(doc.terms)) {
      doc.terms.forEach((t: any) => {
        const parsed = DevelopmentalGlossarySeedSchema.safeParse(t);
        if (parsed.success) target.glossarySeeds.push(parsed.data);
      });
    }

    if (Array.isArray(doc.bridgePresets)) {
      doc.bridgePresets.forEach((bp: any) => {
        const parsed = ContextualBridgePresetSchema.safeParse(bp);
        if (parsed.success) target.bridgePresets.push(parsed.data);
      });
    }
  }

  public static looksLikeDevelopmentalYaml(rawText: string, fileName: string = ''): boolean {
    const lowerName = fileName.toLowerCase();
    const cleaned = String(rawText || '');

    if (looksLikeJson(cleaned)) {
      const parsed = safeLoadJson(cleaned);
      if (parsed.error || !parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
        return false;
      }
      const d = parsed.data;
      const hasLessonKeys = Boolean(
        d.blocks || d.pipeline || d.steps || d.chapters || d.lessons || d.course
      );
      if (hasLessonKeys) return false;
      if (d.packType === 'developmental' || d.packType === 'life_cartridge') return true;
      if (
        typeof d.category === 'string' &&
        /^(?:somatic_pause|somatic-pauses|voice_and_speech|voice-training|speech-development|eye_rest|brain_break|life_case)$/i.test(
          d.category
        )
      ) {
        return true;
      }
      return Boolean(
        d.breathPhases ||
          d.speechPlay ||
          d.visualCaptchaPuzzles ||
          d.matchDecks ||
          d.patternTasks ||
          d.sortDecks ||
          d.tongueTwisters ||
          d.mosaicTargets ||
          d.memorySymbols ||
          d.budgetRounds ||
          d.cases ||
          d.challenges ||
          d.scenarios
      );
    }

    if (
      /(?:^|\n)\s*packType\s*:\s*["']?(?:developmental|life_cartridge)["']?/i.test(cleaned) ||
      /(?:^|\n)\s*category\s*:\s*["']?(?:somatic_pause|voice_and_speech|eye_rest|brain_break|life_case)["']?/i.test(
        cleaned
      ) ||
      /(?:^|\n)\s*(?:breathPhases|speechPlay|visualCaptchaPuzzles|matchDecks|patternTasks|sortDecks|tongueTwisters|mosaicTargets|memorySymbols|budgetRounds)\s*:/i.test(
        cleaned
      ) ||
      (/(?:^|\n)\s*(?:cases|challenges|scenarios)\s*:/i.test(cleaned) &&
        !/(?:^|\n)\s*(?:blocks|pipeline|steps)\s*:/i.test(cleaned)) ||
      (lowerName.includes('developmental') && !/(?:^|\n)\s*(?:blocks|pipeline)\s*:/i.test(cleaned))
    ) {
      return true;
    }
    return false;
  }

  public static parseCustomPack(
    rawText: string,
    fileName: string = 'custom_developmental.yaml'
  ): {
    packId: string;
    packTitle: string;
    packType: 'developmental' | 'life_cartridge';
    bundle: DevelopmentalBundleData;
    itemCount: number;
  } {
    if (looksLikeJson(rawText)) {
      const jsonCheck = safeLoadJson(rawText);
      if (jsonCheck.error) {
        throw new Error(jsonCheck.error);
      }
    }
    const doc = safeLoadYaml(rawText);
    if (!doc || typeof doc !== 'object') {
      throw new Error('Розвивальний пакет (JSON/YAML) не містить коректного об’єкта.');
    }

    const packType: 'developmental' | 'life_cartridge' =
      doc.packType === 'life_cartridge' || doc.domain ? 'life_cartridge' : 'developmental';

    const bundle = createEmptyDevelopmentalBundle();
    this.parseIntoBundle(
      rawText,
      fileName,
      packType,
      String(doc.category || doc.domain || 'custom'),
      bundle
    );

    const itemCount =
      bundle.scenarios.length +
      bundle.lifeCases.length +
      bundle.tongueTwisters.length +
      bundle.speechPrompts.length +
      bundle.visualCaptchaPuzzles.length +
      bundle.matchDecks.length +
      bundle.patternTasks.length +
      bundle.sortDecks.length +
      bundle.mosaicTargets.length +
      bundle.memorySymbols.length +
      bundle.budgetRounds.length +
      bundle.coopMissions.length +
      bundle.glossarySeeds.length +
      bundle.bridgePresets.length;

    if (itemCount === 0) {
      throw new Error(
        'У розвивальному YAML не знайдено жодної вправи (scenarios, cases, tongueTwisters, matchDecks, puzzles тощо).'
      );
    }

    const fallbackTitle =
      bundle.scenarios[0]?.title ||
      fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ') ||
      'Розвивальний пакет';

    return {
      packId: String(doc.packId || doc.id || `dev_pack_${Date.now()}`),
      packTitle: String(doc.packTitle || doc.title || fallbackTitle),
      packType,
      bundle,
      itemCount,
    };
  }
}
