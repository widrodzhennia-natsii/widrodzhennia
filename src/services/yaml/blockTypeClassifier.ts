export const CONTAINER_TYPES = new Set([
  'section',
  'stage',
  'step',
  'slide',
  'scene',
  'phase',
  'part',
  'module',
  'unit',
  'group',
  'chapter',
]);

export const COMPOSITE_KEY_TYPE_MAP: Array<[string, string]> = [
  ['dialogue', 'block_dialogue'],
  ['narration', 'block_dialogue'],
  ['fact', 'block_anchor_fact'],
  ['anchor_fact', 'block_anchor_fact'],
  ['anchorFact', 'block_anchor_fact'],
  ['context', 'block_anchor_fact'],
  ['theory', 'block_theory_rule'],
  ['rule', 'block_theory_rule'],
  ['theory_rule', 'block_theory_rule'],
  ['theoryRule', 'block_theory_rule'],
  ['sandbox', 'block_interactive_sandbox'],
  ['interactive_engine', 'block_interactive_sandbox'],
  ['engine', 'block_interactive_sandbox'],
  ['quiz', 'block_recognition_quiz'],
  ['notebook', 'block_notebook_task'],
  ['task', 'block_notebook_task'],
  ['practice', 'block_notebook_task'],
  ['boss', 'block_boss_challenge'],
  ['challenge', 'block_boss_challenge'],
  ['pause', 'block_somatic_pause'],
  ['somatic_pause', 'block_somatic_pause'],
  ['cloze', 'block_cloze_fill'],
  ['matching', 'block_matching_pairs'],
  ['ordering', 'block_ordering_sequence'],
  ['bias', 'block_bias_detector'],
  ['bias_detector', 'block_bias_detector'],
  ['branching', 'block_branching_decision'],
];

export function normalizeBlockType(rawInput: unknown): string {
  const raw =
    rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput)
      ? (rawInput as Record<string, unknown>)
      : {};
  const rawType = String(raw.type || raw.blockType || raw.kind || '').trim().toLowerCase();
  if (rawType) {
    if (
      rawType === 'block_dialogue' ||
      rawType === 'dialogue' ||
      rawType === 'dialog' ||
      rawType === 'speech' ||
      rawType === 'narration' ||
      rawType === 'npc' ||
      rawType.includes('dialogue') ||
      rawType === 'діалог' ||
      rawType === 'репліка' ||
      rawType === 'оповідь'
    ) {
      return 'block_dialogue';
    }
    if (
      rawType === 'block_anchor_fact' ||
      rawType === 'fact' ||
      rawType === 'anchor_fact' ||
      rawType === 'context' ||
      rawType === 'historical_context' ||
      rawType === 'history' ||
      rawType === 'info' ||
      rawType === 'callout' ||
      rawType === 'note' ||
      rawType.includes('fact') ||
      rawType.includes('context') ||
      rawType === 'факт' ||
      rawType === 'контекст' ||
      rawType === 'довідка' ||
      rawType === 'історія' ||
      rawType.includes('історич')
    ) {
      return 'block_anchor_fact';
    }
    if (
      rawType === 'block_theory_rule' ||
      rawType === 'theory' ||
      rawType === 'rule' ||
      rawType === 'concept' ||
      rawType === 'formula' ||
      rawType === 'definition' ||
      rawType === 'explanation' ||
      rawType === 'summary' ||
      rawType === 'code' ||
      rawType === 'code_example' ||
      rawType === 'tags' ||
      rawType.includes('theory') ||
      rawType.includes('rule') ||
      rawType === 'теорія' ||
      rawType === 'правило' ||
      rawType === 'конспект' ||
      rawType === 'пояснення'
    ) {
      return 'block_theory_rule';
    }
    if (
      rawType === 'block_interactive_sandbox' ||
      rawType === 'sandbox' ||
      rawType === 'interactive_engine' ||
      rawType === 'engine' ||
      rawType === 'simulator' ||
      rawType === 'simulation' ||
      rawType === 'lab' ||
      rawType === 'experiment' ||
      rawType.includes('sandbox') ||
      rawType.includes('engine') ||
      rawType.includes('simulat') ||
      rawType === 'пісочниця' ||
      rawType === 'симулятор' ||
      rawType === 'рушій' ||
      rawType === 'моделювання'
    ) {
      return 'block_interactive_sandbox';
    }
    if (
      rawType === 'block_recognition_quiz' ||
      rawType === 'quiz' ||
      rawType === 'question' ||
      rawType === 'mcq' ||
      rawType === 'multiple_choice' ||
      rawType === 'choice' ||
      rawType === 'test' ||
      rawType === 'recognition' ||
      rawType.includes('quiz') ||
      rawType === 'тест' ||
      rawType === 'вікторина' ||
      rawType === 'опитування' ||
      rawType === 'питання'
    ) {
      return 'block_recognition_quiz';
    }
    if (
      rawType === 'block_notebook_task' ||
      rawType === 'blueprint_task' ||
      rawType === 'notebook' ||
      rawType === 'task' ||
      rawType === 'practice' ||
      rawType === 'exercise' ||
      rawType === 'calculation' ||
      rawType === 'manual' ||
      rawType === 'problem' ||
      rawType.includes('blueprint') ||
      rawType.includes('notebook') ||
      rawType.includes('task') ||
      rawType === 'зошит' ||
      rawType === 'завдання' ||
      rawType === 'вправа' ||
      rawType === 'задача' ||
      rawType === 'практика'
    ) {
      return 'block_notebook_task';
    }
    if (
      rawType === 'block_boss_challenge' ||
      rawType === 'boss' ||
      rawType === 'challenge' ||
      rawType === 'boss_challenge' ||
      rawType === 'final' ||
      rawType === 'exam' ||
      rawType === 'control' ||
      rawType.includes('boss') ||
      rawType.includes('challenge') ||
      rawType === 'виклик' ||
      rawType === 'самостійна' ||
      rawType === 'контрольна'
    ) {
      return 'block_boss_challenge';
    }
    if (
      rawType === 'block_somatic_pause' ||
      rawType === 'somatic_break' ||
      rawType === 'somatic' ||
      rawType === 'pause' ||
      rawType === 'break' ||
      rawType === 'warmup' ||
      rawType === 'rest' ||
      rawType.includes('somatic') ||
      rawType.includes('pause') ||
      rawType === 'пауза' ||
      rawType === 'розминка' ||
      rawType === 'відпочинок'
    ) {
      return 'block_somatic_pause';
    }
    if (
      rawType === 'block_text_marking' ||
      rawType === 'text_marking' ||
      rawType === 'marking' ||
      rawType === 'розмітка' ||
      rawType === 'розбір'
    ) {
      return 'block_text_marking';
    }
    if (
      rawType === 'block_logic_review' ||
      rawType === 'logic_review' ||
      rawType === 'blueprint_audit' ||
      rawType === 'critical_check' ||
      rawType === 'логіка' ||
      rawType === 'перевірка'
    ) {
      return 'block_logic_review';
    }
    if (
      rawType === 'block_cloze_fill' ||
      rawType === 'cloze' ||
      rawType === 'cloze_fill' ||
      rawType === 'fill_blanks' ||
      rawType === 'fill_in_blanks' ||
      rawType === 'пропуски'
    ) {
      return 'block_cloze_fill';
    }
    if (
      rawType === 'block_matching_pairs' ||
      rawType === 'matching_pairs' ||
      rawType === 'matching' ||
      rawType === 'pairs' ||
      rawType === 'відповідність' ||
      rawType === 'пари'
    ) {
      return 'block_matching_pairs';
    }
    if (
      rawType === 'block_ordering_sequence' ||
      rawType === 'ordering_sequence' ||
      rawType === 'ordering' ||
      rawType === 'sequence' ||
      rawType === 'порядок' ||
      rawType === 'послідовність'
    ) {
      return 'block_ordering_sequence';
    }
    if (
      rawType === 'block_bias_detector' ||
      rawType === 'bias_detector' ||
      rawType === 'bias' ||
      rawType === 'media_literacy' ||
      rawType === 'manipulator' ||
      rawType === 'маніпуляція' ||
      rawType === 'детектор_маніпуляцій'
    ) {
      return 'block_bias_detector';
    }
    if (
      rawType === 'block_branching_decision' ||
      rawType === 'branching_decision' ||
      rawType === 'branching' ||
      rawType === 'decision_tree' ||
      rawType === 'choice_branch' ||
      rawType === 'розвилка' ||
      rawType === 'рішення'
    ) {
      return 'block_branching_decision';
    }
    return rawType;
  }

  if (Array.isArray(raw.expectedBiases) || Array.isArray(raw.biasOptions) || (raw.claimText && Array.isArray(raw.values))) {
    return 'block_bias_detector';
  }
  if (
    Array.isArray(raw.choices) &&
    raw.choices.some((c: unknown) => {
      if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
      const choice = c as Record<string, unknown>;
      return Boolean(choice.nextStepId || choice.effects || choice.outcomeText);
    })
  ) {
    return 'block_branching_decision';
  }
  if (raw.templateText && String(raw.templateText).includes('[[gap:')) return 'block_cloze_fill';
  if (Array.isArray(raw.pairs) && raw.pairs.length >= 2) return 'block_matching_pairs';
  if (Array.isArray(raw.items) && raw.items.length >= 2 && !raw.baskets && !raw.engineId) return 'block_ordering_sequence';
  if (raw.expectedVerdict || raw.scenarioPrompt) return 'block_logic_review';
  if (raw.sentence && Array.isArray(raw.availableTools)) return 'block_text_marking';
  if (Array.isArray(raw.options || raw.choices || raw.answers || raw.variants)) return 'block_recognition_quiz';
  if (raw.engineId || raw.engine || raw.simulator) return 'block_interactive_sandbox';
  if (
    raw.blueprintId ||
    raw.blueprintRef ||
    (raw.blueprint && typeof raw.blueprint === 'object' && !Array.isArray(raw.blueprint)) ||
    raw.notebookPrompt ||
    raw.notebook_prompt ||
    raw.expectedValue !== undefined
  ) {
    return 'block_notebook_task';
  }
  if (
    raw.ruleSummary ||
    raw.rule_summary ||
    raw.theory ||
    raw.theoryText ||
    raw.rule ||
    raw.concept ||
    raw.definition ||
    raw.formulaText ||
    raw.formula ||
    raw.stepByStepBreakdown ||
    raw.steps ||
    raw.code ||
    raw.codeSnippet ||
    raw.codeExample
  ) {
    return 'block_theory_rule';
  }
  if (raw.headline || raw.contentSummary || raw.content_summary || raw.factText || raw.fact || raw.year !== undefined) {
    return 'block_anchor_fact';
  }
  if (raw.speaker || raw.character || raw.message || raw.speech) {
    return 'block_dialogue';
  }
  return 'block_anchor_fact';
}
