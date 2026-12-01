import { StoryBlock } from '../../../core/contracts/campaign.contract';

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

export function isInteractiveTaskBlockType(blockType?: string): boolean {
  return Boolean(blockType && PRACTICE_TASK_BLOCK_TYPES.has(blockType));
}

export function isTheoryOrFactBlockType(blockType?: string): boolean {
  return blockType === 'block_theory_rule' || blockType === 'block_anchor_fact';
}

export function isSupportedStepBlockType(blockType?: string): boolean {
  return Boolean(blockType && SUPPORTED_STEP_BLOCK_TYPES.has(blockType));
}

export function extractStepLabel(step: StoryBlock | Record<string, any>): string {
  return String(
    (step as any).title ||
      (step as any).headline ||
      (step as any).question ||
      (step as any).speaker ||
      ''
  );
}

export function resolveMicroAnchorLabel(
  activeStep: StoryBlock | Record<string, any>,
  nearestTheoryStep?: StoryBlock | Record<string, any> | null,
  questTitle?: string
): string {
  return String(
    (activeStep as any).formulaText ||
      (nearestTheoryStep as any)?.formulaText ||
      (activeStep as any).title ||
      (activeStep as any).question ||
      (activeStep as any).instruction ||
      questTitle ||
      'Поточне завдання'
  );
}

export function extractAnchorFactSummary(step: any): string {
  return (
    step.contentSummary ||
    step.factText ||
    step.text ||
    step.content ||
    step.description ||
    step.summary ||
    step.ruleSummary ||
    ''
  );
}

export function extractTheoryRuleSummary(step: any): string {
  return (
    step.ruleSummary ||
    step.summary ||
    step.rule ||
    step.theory ||
    step.theoryText ||
    step.explanation ||
    step.definition ||
    step.text ||
    step.content ||
    step.contentSummary ||
    step.description ||
    ''
  );
}

export function extractFallbackBodyText(step: any): string {
  return (
    step.ruleSummary ||
    step.contentSummary ||
    step.text ||
    step.content ||
    step.description ||
    step.instruction ||
    step.notebookPrompt ||
    step.title ||
    'Матеріал етапу'
  );
}
