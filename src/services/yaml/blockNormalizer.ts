import { StoryBlock } from '../../core/contracts/campaign.contract';
import { LessonDefaults } from './yamlTypes';
import { COMPOSITE_KEY_TYPE_MAP, CONTAINER_TYPES, normalizeBlockType } from './blockTypeClassifier';
import {
  extractCodeSnippet,
  extractRawBlocksArray,
  extractStepsArray,
  firstNonEmptyText,
  parseHintsArray,
} from './yamlFieldExtractors';
import { BlockSharedMeta, mapNarrativeOrFallbackBlock } from './blockNarrativeMapper';
import { mapTaskOrInteractiveBlock } from './blockTaskMapper';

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

export function mapObjectBlock(
  rawInput: any,
  index: number,
  defaults: LessonDefaults = {}
): StoryBlock | null {
  if (!rawInput || typeof rawInput !== 'object') return null;
  const raw =
    rawInput.data && typeof rawInput.data === 'object' && !Array.isArray(rawInput.data)
      ? { ...rawInput, ...rawInput.data }
      : rawInput.payload && typeof rawInput.payload === 'object' && !Array.isArray(rawInput.payload)
      ? { ...rawInput, ...rawInput.payload }
      : rawInput;

  const blockType = normalizeBlockType(raw);
  const { codeSnippet, codeLanguage } = extractCodeSnippet(raw);
  const meta: BlockSharedMeta = {
    blockId: String(raw.id || `b_${index}_${++autoBlockSeq}`),
    hints: parseHintsArray(raw.hints),
    copilotAdvice: raw.copilotAdvice || raw.copilotHint || raw.advice || undefined,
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
    mapped.taskPool = raw.taskPool.filter((item: any) => item && typeof item === 'object');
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
      .filter((t: any) => t && typeof t === 'object' && t.misconceptionTag && t.diagnosticFeedback)
      .map((t: any) => ({
        matchAnswer: t.matchAnswer !== undefined ? t.matchAnswer : undefined,
        optionIndex: t.optionIndex !== undefined ? Number(t.optionIndex) : undefined,
        misconceptionTag: String(t.misconceptionTag).trim(),
        misconceptionTitle: t.misconceptionTitle ? String(t.misconceptionTitle).trim() : undefined,
        diagnosticFeedback: String(t.diagnosticFeedback).trim(),
      }));
    if (traps.length > 0) mapped.diagnosticTraps = traps;
  }

  if (typeof raw.nextBlockId === 'string' && raw.nextBlockId.trim()) {
    mapped.nextBlockId = raw.nextBlockId.trim();
  }
  if (
    raw.graphPosition &&
    typeof raw.graphPosition === 'object' &&
    typeof raw.graphPosition.x === 'number' &&
    typeof raw.graphPosition.y === 'number' &&
    Number.isFinite(raw.graphPosition.x) &&
    Number.isFinite(raw.graphPosition.y)
  ) {
    mapped.graphPosition = { x: raw.graphPosition.x, y: raw.graphPosition.y };
  }

  if (raw.difficultyProfiles && typeof raw.difficultyProfiles === 'object' && !Array.isArray(raw.difficultyProfiles)) {
    mapped.difficultyProfiles = raw.difficultyProfiles;
  }
  if (raw.generatorSpecs && typeof raw.generatorSpecs === 'object' && !Array.isArray(raw.generatorSpecs)) {
    mapped.generatorSpecs = raw.generatorSpecs;
  }
  if (Array.isArray(raw.inverseVariants) && raw.inverseVariants.length > 0) {
    mapped.inverseVariants = raw.inverseVariants.filter(
      (v: any) => v && typeof v === 'object' && v.targetVar && v.promptTemplate && v.answerFormula
    );
  }
  if (Array.isArray(raw.distractorSpecs) && raw.distractorSpecs.length > 0) {
    mapped.distractorSpecs = raw.distractorSpecs.filter(
      (d: any) => d && typeof d === 'object' && d.misconceptionTag && d.feedback
    );
  }
  if (raw.domainGenerator && typeof raw.domainGenerator === 'object' && raw.domainGenerator.kind) {
    mapped.domainGenerator = raw.domainGenerator;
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
  const mergedVars = {
    ...(defaults.vars && typeof defaults.vars === 'object' ? defaults.vars : {}),
    ...(raw.vars && typeof raw.vars === 'object' && !Array.isArray(raw.vars) ? raw.vars : {}),
  };
  if (Object.keys(mergedVars).length > 0) {
    mapped.vars = mergedVars;
  }

  return mapped;
}

export function mapObjectBlocks(
  rawInput: any,
  index: number,
  defaults: LessonDefaults = {}
): StoryBlock[] {
  if (!rawInput || typeof rawInput !== 'object') return [];

  const childArray = extractRawBlocksArray(rawInput);
  const rawTypeLower = String(rawInput.type || rawInput.blockType || rawInput.kind || '').trim().toLowerCase();
  const isContainerType = !rawTypeLower || CONTAINER_TYPES.has(rawTypeLower);

  if (childArray.length > 0 && isContainerType && !Array.isArray(rawInput.options)) {
    const results: StoryBlock[] = [];
    const childDefaults: LessonDefaults = {
      ...defaults,
      speaker: rawInput.speaker ? String(rawInput.speaker) : defaults.speaker,
      speakerAvatar: rawInput.speakerAvatar ? String(rawInput.speakerAvatar) : defaults.speakerAvatar,
    };
    childArray.forEach((child: any, cIdx: number) => {
      results.push(...mapObjectBlocks(child, index * 20 + cIdx, childDefaults));
    });
    if (results.length > 0) return results;
  }

  if (isContainerType) {
    const compositeEntries: Array<{ key: string; forcedType: string; val: any }> = [];
    for (const [k, forcedType] of COMPOSITE_KEY_TYPE_MAP) {
      const sub = rawInput[k];
      if (sub && typeof sub === 'object' && !Array.isArray(sub)) {
        compositeEntries.push({ key: k, forcedType, val: sub });
      } else if (typeof sub === 'string' && sub.trim()) {
        compositeEntries.push({ key: k, forcedType, val: { text: sub.trim() } });
      }
    }

    if (compositeEntries.length > 0) {
      const results: StoryBlock[] = [];
      compositeEntries.forEach((entry, subIdx) => {
        const mergedObj = {
          id: rawInput.id ? `${rawInput.id}_${entry.key}` : undefined,
          title: rawInput.title,
          copilotAdvice: rawInput.copilotAdvice,
          vars: {
            ...(defaults.vars || {}),
            ...(rawInput.vars && typeof rawInput.vars === 'object' ? rawInput.vars : {}),
            ...(entry.val.vars && typeof entry.val.vars === 'object' ? entry.val.vars : {}),
          },
          type: entry.val.type || entry.forcedType,
          ...entry.val,
        };
        const mapped = mapObjectBlock(mergedObj, index * 10 + subIdx, defaults);
        if (mapped) {
          if (Object.keys(mergedObj.vars).length > 0) mapped.vars = mergedObj.vars;
          results.push(mapped);
        }
      });
      return results;
    }
  }

  const single = mapObjectBlock(rawInput, index, defaults);
  if (single) {
    const mergedVars = {
      ...(defaults.vars || {}),
      ...(rawInput.vars && typeof rawInput.vars === 'object' ? rawInput.vars : {}),
    };
    if (Object.keys(mergedVars).length > 0) single.vars = mergedVars;
    return [single];
  }
  return [];
}
