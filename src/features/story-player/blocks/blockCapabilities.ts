import { BlockRoleTag, StoryBlock } from '../../../core/contracts/campaign.contract';

export const BLOCK_ROLE_LABELS: Record<BlockRoleTag, string> = {
  theory: 'Чиста теорія',
  practice_task: 'Робоча вправа',
  engine_module: 'Рушій комбайна',
  sandbox_game: 'Ігровий модуль',
};

export const CANONICAL_BLOCK_TYPES = new Set<string>([
  'block_dialogue',
  'block_anchor_fact',
  'block_theory_rule',
  'block_interactive_sandbox',
  'block_recognition_quiz',
  'block_notebook_task',
  'block_boss_challenge',
  'block_somatic_pause',
  'block_text_marking',
  'block_logic_review',
  'block_cloze_fill',
  'block_matching_pairs',
  'block_ordering_sequence',
  'block_bias_detector',
  'block_branching_decision',
]);

export const SUPPORTED_STEP_BLOCK_TYPES = new Set<string>([
  ...CANONICAL_BLOCK_TYPES,
  'dialogue',
  'sandbox',
  'somatic_break',
]);

export const PRACTICE_TASK_BLOCK_TYPES = new Set<string>([
  'block_recognition_quiz',
  'block_notebook_task',
  'block_boss_challenge',
  'block_interactive_sandbox',
  'sandbox',
  'block_text_marking',
  'block_logic_review',
  'block_cloze_fill',
  'block_matching_pairs',
  'block_ordering_sequence',
  'block_bias_detector',
  'block_branching_decision',
]);

type UnknownBlockRecord = Record<string, unknown>;

function asBlockRecord(block: unknown): UnknownBlockRecord {
  return block && typeof block === 'object' ? (block as UnknownBlockRecord) : {};
}

function firstStringField(record: UnknownBlockRecord, keys: string[], fallback = ''): string {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'string' && val.length > 0) return val;
    if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  }
  return fallback;
}

export function resolveBlockRoleTag(
  block: Partial<StoryBlock> | UnknownBlockRecord | null | undefined
): BlockRoleTag {
  if (!block) return 'theory';
  const rec = asBlockRecord(block);
  const explicit = rec.blockRoleTag;
  if (
    explicit === 'theory' ||
    explicit === 'practice_task' ||
    explicit === 'engine_module' ||
    explicit === 'sandbox_game'
  ) {
    return explicit;
  }

  const bType = String(rec.type || '');
  if (
    bType === 'block_theory_rule' ||
    bType === 'theory' ||
    bType === 'block_anchor_fact' ||
    bType === 'block_dialogue' ||
    bType === 'dialogue' ||
    bType === 'block_somatic_pause' ||
    bType === 'somatic_break'
  ) {
    return 'theory';
  }

  const engineId = String(rec.engineId || '').toLowerCase();
  const cfg = asBlockRecord(rec.config ?? rec.engineConfig);
  if (
    bType === 'block_interactive_sandbox' ||
    bType === 'sandbox' ||
    (bType === 'block_boss_challenge' && engineId)
  ) {
    const looksExternalGame =
      Boolean(cfg.isExternalGame || cfg.externalGameUrl || rec.sandboxPalette) ||
      engineId.includes('game') ||
      engineId.includes('arcade');
    return looksExternalGame ? 'sandbox_game' : 'engine_module';
  }

  return 'practice_task';
}

export function isInteractiveTaskBlockType(blockType?: string): boolean {
  return Boolean(blockType && PRACTICE_TASK_BLOCK_TYPES.has(blockType));
}

export function isTheoryOrFactBlockType(blockType?: string): boolean {
  return blockType === 'block_theory_rule' || blockType === 'block_anchor_fact';
}

export function isSupportedStepBlockType(blockType?: string): boolean {
  return Boolean(blockType && SUPPORTED_STEP_BLOCK_TYPES.has(blockType));
}

export function extractStepLabel(step: StoryBlock | UnknownBlockRecord): string {
  return firstStringField(asBlockRecord(step), ['title', 'headline', 'question', 'speaker']);
}

export function resolveMicroAnchorLabel(
  activeStep: StoryBlock | UnknownBlockRecord,
  nearestTheoryStep?: StoryBlock | UnknownBlockRecord | null,
  questTitle?: string
): string {
  const active = asBlockRecord(activeStep);
  const theory = asBlockRecord(nearestTheoryStep);
  return (
    firstStringField(active, ['formulaText']) ||
    firstStringField(theory, ['formulaText']) ||
    firstStringField(active, ['title', 'question', 'instruction']) ||
    questTitle ||
    'Поточне завдання'
  );
}

export function extractAnchorFactSummary(step: StoryBlock | UnknownBlockRecord | null | undefined): string {
  return firstStringField(asBlockRecord(step), [
    'contentSummary',
    'factText',
    'text',
    'content',
    'description',
    'summary',
    'ruleSummary',
  ]);
}

export function extractTheoryRuleSummary(step: StoryBlock | UnknownBlockRecord | null | undefined): string {
  return firstStringField(asBlockRecord(step), [
    'ruleSummary',
    'summary',
    'rule',
    'theory',
    'theoryText',
    'explanation',
    'definition',
    'text',
    'content',
    'contentSummary',
    'description',
  ]);
}

export function extractFallbackBodyText(step: StoryBlock | UnknownBlockRecord | null | undefined): string {
  return firstStringField(
    asBlockRecord(step),
    [
      'ruleSummary',
      'contentSummary',
      'text',
      'content',
      'description',
      'instruction',
      'notebookPrompt',
      'title',
    ],
    'Матеріал етапу'
  );
}
