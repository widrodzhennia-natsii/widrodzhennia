import { z } from 'zod';
import {
  BlockHintSchema,
  DifficultyTierSchema,
  GraphMetaSchemaFields,
  TaskIllustrationSchema,
} from './base.schema';

export const BlockAnchorFactSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_anchor_fact'),
  year: z.union([z.number(), z.string()]).optional(),
  headline: z.string().min(1, 'Заголовок факту є обов’язковим'),
  contentSummary: z.string().min(1, 'Зміст факту є обов’язковим'),
  locationLabel: z.string().default('Контекст'),
  formulaText: z.string().optional(),
  stepByStepBreakdown: z.array(z.string()).optional(),
  codeSnippet: z.string().optional(),
  codeLanguage: z.string().optional(),
  blueprintId: z.string().optional(),
  blueprint: z.record(z.string(), z.any()).optional(),
  geometry: z.record(z.string(), z.any()).optional(),
  hints: z.array(BlockHintSchema).optional(),
  copilotAdvice: z.string().optional(),
  copilotHint: z.string().optional(),
  vars: z.record(z.string(), z.any()).optional(),
  conceptId: z.string().optional(),
  conceptLabel: z.string().optional(),
  difficultyTier: DifficultyTierSchema.optional(),
  ...GraphMetaSchemaFields,
});

export const BlockDialogueSchema = z.object({
  id: z.string().optional(),
  type: z.union([z.literal('block_dialogue'), z.literal('dialogue')]),
  speaker: z.string().min(1, 'Вкажіть персонажа'),
  avatar: z.string().default('👤'),
  emote: z.enum(['idea', 'sweat', 'question', 'joy']).catch('idea'),
  text: z.string().min(1, 'Текст репліки не може бути порожнім'),
  hints: z.array(BlockHintSchema).optional(),
  copilotAdvice: z.string().optional(),
  copilotHint: z.string().optional(),
  vars: z.record(z.string(), z.any()).optional(),
  ...GraphMetaSchemaFields,
});

export const BlockTheoryRuleSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_theory_rule'),
  title: z.string().min(1, 'Заголовок правила є обов’язковим'),
  ruleSummary: z.string().min(1, 'Опис правила є обов’язковим'),
  formulaText: z.string().optional(),
  codeSnippet: z.string().optional(),
  codeLanguage: z.string().optional(),
  stepByStepBreakdown: z.array(z.string()).default([]),
  blueprintId: z.string().optional(),
  blueprint: z.record(z.string(), z.any()).optional(),
  geometry: z.record(z.string(), z.any()).optional(),
  illustration: TaskIllustrationSchema.optional(),
  hints: z.array(BlockHintSchema).optional(),
  copilotAdvice: z.string().optional(),
  copilotHint: z.string().optional(),
  vars: z.record(z.string(), z.any()).optional(),
  conceptId: z.string().optional(),
  conceptLabel: z.string().optional(),
  difficultyTier: DifficultyTierSchema.optional(),
  ...GraphMetaSchemaFields,
});

export const BlockSomaticPauseSchema = z.object({
  id: z.string().optional(),
  type: z.union([z.literal('block_somatic_pause'), z.literal('somatic_break')]),
  activity: z
    .enum(['vocal_humming', 'double_sigh', 'eye_eight', 'muscle_squeeze', 'vowel_sound_flow'])
    .catch('double_sigh')
    .optional(),
  activityId: z
    .enum(['vocal_humming', 'double_sigh', 'eye_eight', 'muscle_squeeze', 'vowel_sound_flow'])
    .catch('double_sigh'),
  scenarioId: z.string().optional(),
  scenarioCategory: z.string().optional(),
  durationSec: z.number().positive().default(30),
  guideVoiceText: z.string().optional(),
  inhaleSec: z.number().positive().optional(),
  holdSec: z.number().nonnegative().optional(),
  exhaleSec: z.number().positive().optional(),
  restSec: z.number().nonnegative().optional(),
  cues: z.array(z.string()).optional(),
  copilotAdvice: z.string().optional(),
  copilotHint: z.string().optional(),
  ...GraphMetaSchemaFields,
});
