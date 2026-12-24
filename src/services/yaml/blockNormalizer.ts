import { StoryBlock } from '../../core/contracts/campaign.contract';
import { LessonDefaults } from './yamlTypes';
import { COMPOSITE_KEY_TYPE_MAP, CONTAINER_TYPES, normalizeBlockType } from './blockTypeClassifier';
import {
  asRecord,
  extractCodeSnippet,
  extractRawBlocksArray,
  extractStepsArray,
  firstNonEmptyText,
  parseHintsArray,
  UnknownRecord,
} from './yamlFieldExtractors';
import { BlockSharedMeta, mapNarrativeOrFallbackBlock } from './blockNarrativeMapper';
import { mapTaskOrInteractiveBlock } from './blockTaskMapper';
import { sanitizeReflectionSummary } from '../../core/pedagogy/reflectionSummarySanitizer';
import { normalizeKeepsakeDefinition } from '../../core/keepsakes/keepsakeParser';
import { VarDefinition } from '../../core/vars/var-engine';

const TASK_BLOCK_TYPES = new Set([
  'block_interactive_sandbox',
  'block_recognition_quiz',
  'block_notebook_task',
  'block_boss_challenge',
  'block_text_marking',
  'block_logic_review',
  'block_cloze_fill',
  'block_matching_pairs',
  'block_ordering_sequence',
  'block_bias_detector',
  'block_branching_decision',
]);

let autoBlockSeq = 0;

function asVarsMap(val: unknown): Record<string, VarDefinition> | undefined {
  const rec = asRecord(val);
  return rec ? (rec as Record<string, VarDefinition>) : undefined;
}

export function mapObjectBlock(
  rawInput: unknown,
  index: number,
  defaults: LessonDefaults = {}
): StoryBlock | null {
  const inputObj = asRecord(rawInput);
  if (!inputObj) return null;
  const dataObj = asRecord(inputObj.data);
  const payloadObj = asRecord(inputObj.payload);
  const raw: UnknownRecord = dataObj
    ? { ...inputObj, ...dataObj }
    : payloadObj
    ? { ...inputObj, ...payloadObj }
    : inputObj;

  const blockType = normalizeBlockType(raw);
  const { codeSnippet, codeLanguage } = extractCodeSnippet(raw);
  const rawAdvice = raw.copilotAdvice ?? raw.copilotHint ?? raw.advice;
  const meta: BlockSharedMeta = {
    blockId: String(raw.id || `b_${index}_${++autoBlockSeq}`),
    hints: parseHintsArray(raw.hints),
    copilotAdvice: typeof rawAdvice === 'string' && rawAdvice.trim() ? rawAdvice : undefined,
    codeSnippet,
    codeLanguage,
    formulaText:
      firstNonEmptyText(raw.formulaText, raw.formula_text, raw.formula, raw.expression, raw.equation) || undefined,
    extractedSteps: extractStepsArray(raw),
  };

  const mapped = TASK_BLOCK_TYPES.has(blockType)
    ? mapTaskOrInteractiveBlock(blockType, raw, meta)
    : mapNarrativeOrFallbackBlock(blockType, raw, meta, defaults);

  if (!mapped) return null;

  const rawRole = String(raw.blockRoleTag || raw.roleTag || '').trim().toLowerCase();
  if (
    rawRole === 'theory' ||
    rawRole === 'practice_task' ||
    rawRole === 'engine_module' ||
    rawRole === 'sandbox_game'
  ) {
    mapped.blockRoleTag = rawRole;
  }
  const rawPalette = String(raw.sandboxPalette || '').trim().toLowerCase();
  if (rawPalette === 'game_native' || rawPalette === 'combine_theme') {
    mapped.sandboxPalette = rawPalette;
  }
  if (Array.isArray(raw.taskPool) && raw.taskPool.length > 0) {
    mapped.taskPool = raw.taskPool.filter(
      (item: unknown): item is NonNullable<StoryBlock['taskPool']>[number] =>
        asRecord(item) !== null
    );
  }

  const rawTier = String(raw.difficultyTier || raw.tier || '').trim().toLowerCase();
  if (rawTier === 'scaffold' || rawTier === 'core' || rawTier === 'extension') {
    mapped.difficultyTier = rawTier;
  }
  if (raw.conceptId && typeof raw.conceptId === 'string') {
    mapped.conceptId = raw.conceptId.trim();
  }
  if (raw.conceptLabel && typeof raw.conceptLabel === 'string') {
    mapped.conceptLabel = raw.conceptLabel.trim();
  }
  if (Array.isArray(raw.diagnosticTraps) && raw.diagnosticTraps.length > 0) {
    const traps = raw.diagnosticTraps
      .map((item: unknown) => {
        const t = asRecord(item);
        if (!t || !t.misconceptionTag || !t.diagnosticFeedback) return null;
        return {
          matchAnswer:
            typeof t.matchAnswer === 'string' || typeof t.matchAnswer === 'number'
              ? t.matchAnswer
              : undefined,
          optionIndex: t.optionIndex !== undefined ? Number(t.optionIndex) : undefined,
          misconceptionTag: String(t.misconceptionTag).trim(),
          misconceptionTitle: t.misconceptionTitle ? String(t.misconceptionTitle).trim() : undefined,
          diagnosticFeedback: String(t.diagnosticFeedback).trim(),
        };
      })
      .filter((t): t is NonNullable<typeof t> => t !== null);
    if (traps.length > 0) mapped.diagnosticTraps = traps;
  }

  if (typeof raw.nextBlockId === 'string' && raw.nextBlockId.trim()) {
    mapped.nextBlockId = raw.nextBlockId.trim();
  }
  const graphPos = asRecord(raw.graphPosition);
  if (
    graphPos &&
    typeof graphPos.x === 'number' &&
    typeof graphPos.y === 'number' &&
    Number.isFinite(graphPos.x) &&
    Number.isFinite(graphPos.y)
  ) {
    mapped.graphPosition = { x: graphPos.x, y: graphPos.y };
  }

  const difficultyProfiles = asRecord(raw.difficultyProfiles);
  if (difficultyProfiles) {
    mapped.difficultyProfiles = difficultyProfiles as StoryBlock['difficultyProfiles'];
  }
  const generatorSpecs = asRecord(raw.generatorSpecs);
  if (generatorSpecs) {
    mapped.generatorSpecs = generatorSpecs as StoryBlock['generatorSpecs'];
  }
  if (Array.isArray(raw.inverseVariants) && raw.inverseVariants.length > 0) {
    mapped.inverseVariants = raw.inverseVariants.filter(
      (v: unknown): v is NonNullable<StoryBlock['inverseVariants']>[number] => {
        const rec = asRecord(v);
        return Boolean(rec && rec.targetVar && rec.promptTemplate && rec.answerFormula);
      }
    );
  }
  if (Array.isArray(raw.distractorSpecs) && raw.distractorSpecs.length > 0) {
    mapped.distractorSpecs = raw.distractorSpecs.filter(
      (d: unknown): d is NonNullable<StoryBlock['distractorSpecs']>[number] => {
        const rec = asRecord(d);
        return Boolean(rec && rec.misconceptionTag && rec.feedback);
      }
    );
  }
  const domainGenerator = asRecord(raw.domainGenerator);
  if (domainGenerator && typeof domainGenerator.kind === 'string') {
    mapped.domainGenerator = domainGenerator as unknown as NonNullable<StoryBlock['domainGenerator']>;
  }
  if (typeof raw.theoryRefId === 'string' && raw.theoryRefId.trim()) {
    mapped.theoryRefId = raw.theoryRefId.trim();
  }
  if (typeof raw.regenerateOnRetry === 'boolean') {
    mapped.regenerateOnRetry = raw.regenerateOnRetry;
  }
  if (typeof raw.microEligible === 'boolean') {
    mapped.microEligible = raw.microEligible;
  }
  if (typeof raw.associativeHook === 'string' && raw.associativeHook.trim()) {
    mapped.associativeHook = raw.associativeHook.trim();
  }
  if (typeof raw.anchorVisualHint === 'string' && raw.anchorVisualHint.trim()) {
    mapped.anchorVisualHint = raw.anchorVisualHint.trim();
  }
  if (typeof raw.microSummary === 'string' && raw.microSummary.trim()) {
    mapped.microSummary = raw.microSummary.trim();
  }
  const reflectionSummary = sanitizeReflectionSummary(raw.reflectionSummary);
  if (reflectionSummary) {
    mapped.reflectionSummary = reflectionSummary;
  }
  const mergedVars: Record<string, VarDefinition> = {
    ...(defaults.vars || {}),
    ...(asVarsMap(raw.vars) || {}),
  };
  if (Object.keys(mergedVars).length > 0) {
    mapped.vars = mergedVars;
  }
  if (typeof raw.keepsakeId === 'string' && raw.keepsakeId.trim()) {
    mapped.keepsakeId = raw.keepsakeId.trim();
  }
  const normalizedKeepsake = normalizeKeepsakeDefinition(raw.keepsake, {
    fallbackId: mapped.id ? `${mapped.id}_relic` : undefined,
  });
  if (normalizedKeepsake) {
    mapped.keepsake = normalizedKeepsake;
  }

  return mapped;
}

export function mapObjectBlocks(
  rawInput: unknown,
  index: number,
  defaults: LessonDefaults = {}
): StoryBlock[] {
  const inputObj = asRecord(rawInput);
  if (!inputObj) return [];

  const childArray = extractRawBlocksArray(inputObj);
  const rawTypeLower = String(inputObj.type || inputObj.blockType || inputObj.kind || '')
    .trim()
    .toLowerCase();
  const isContainerType = !rawTypeLower || CONTAINER_TYPES.has(rawTypeLower);

  if (childArray.length > 0 && isContainerType && !Array.isArray(inputObj.options)) {
    const results: StoryBlock[] = [];
    const childDefaults: LessonDefaults = {
      ...defaults,
      speaker: inputObj.speaker ? String(inputObj.speaker) : defaults.speaker,
      speakerAvatar: inputObj.speakerAvatar ? String(inputObj.speakerAvatar) : defaults.speakerAvatar,
    };
    childArray.forEach((child: unknown, cIdx: number) => {
      results.push(...mapObjectBlocks(child, index * 20 + cIdx, childDefaults));
    });
    if (results.length > 0) return results;
  }

  if (isContainerType) {
    const compositeEntries: Array<{ key: string; forcedType: string; val: UnknownRecord }> = [];
    for (const [k, forcedType] of COMPOSITE_KEY_TYPE_MAP) {
      const sub = inputObj[k];
      const subObj = asRecord(sub);
      if (subObj) {
        compositeEntries.push({ key: k, forcedType, val: subObj });
      } else if (typeof sub === 'string' && sub.trim()) {
        compositeEntries.push({ key: k, forcedType, val: { text: sub.trim() } });
      }
    }

    if (compositeEntries.length > 0) {
      const results: StoryBlock[] = [];
      compositeEntries.forEach((entry, subIdx) => {
        const mergedVars: Record<string, VarDefinition> = {
          ...(defaults.vars || {}),
          ...(asVarsMap(inputObj.vars) || {}),
          ...(asVarsMap(entry.val.vars) || {}),
        };
        const mergedObj: UnknownRecord = {
          id: inputObj.id ? `${inputObj.id}_${entry.key}` : undefined,
          title: inputObj.title,
          copilotAdvice: inputObj.copilotAdvice,
          type: entry.val.type || entry.forcedType,
          ...entry.val,
          vars: mergedVars,
        };
        const mapped = mapObjectBlock(mergedObj, index * 10 + subIdx, defaults);
        if (mapped) {
          if (Object.keys(mergedVars).length > 0) mapped.vars = mergedVars;
          results.push(mapped);
        }
      });
      return results;
    }
  }

  const single = mapObjectBlock(inputObj, index, defaults);
  if (single) {
    const mergedVars: Record<string, VarDefinition> = {
      ...(defaults.vars || {}),
      ...(asVarsMap(inputObj.vars) || {}),
    };
    if (Object.keys(mergedVars).length > 0) single.vars = mergedVars;
    return [single];
  }
  return [];
}
