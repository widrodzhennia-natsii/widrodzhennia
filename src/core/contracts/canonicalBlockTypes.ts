/**
 * Single source of truth for canonical story/lesson block types shared across
 * pipeline sanitization, YAML normalization, and story-player capabilities.
 */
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
