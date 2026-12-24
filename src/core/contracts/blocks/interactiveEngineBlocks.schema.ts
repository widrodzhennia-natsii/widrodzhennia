import { z } from 'zod';
import {
  BlockHintSchema,
  DiagnosticTrapSchema,
  DifficultyTierSchema,
  GraphMetaSchemaFields,
  ReactionZoneSchema,
} from './base.schema';

export const GameStoryContextSchema = z.object({
  location: z.string().optional(),
  characterId: z.string().optional(),
  characterName: z.string().optional(),
  introLine: z.string().optional(),
});

export const GameTaskSpecSchema = z.object({
  id: z.string().optional(),
  prompt: z.string().optional(),
  difficulty: z.enum(['scaffold', 'core', 'extension']).optional(),
  params: z.record(z.string(), z.any()).optional(),
  expected: z.any().optional(),
  hint: z.string().optional(),
  sampleHint: z.string().optional(),
  options: z.array(z.union([z.string(), z.number()])).optional(),
});

export const BlockInteractiveSandboxSchema = z.object({
  id: z.string().optional(),
  type: z.union([z.literal('block_interactive_sandbox'), z.literal('sandbox')]),
  title: z.string().optional(),
  engineId: z.string().default('balance-physics'),
  instruction: z.string().default('Експериментуйте у симуляторі!'),
  config: z.record(z.string(), z.any()).default({}),
  engineConfig: z.record(z.string(), z.any()).optional(),
  storyContext: GameStoryContextSchema.optional(),
  tasks: z.array(GameTaskSpecSchema).optional(),
  completionMode: z.enum(['freeze_confirm', 'auto_advance']).optional(),
  hints: z.array(BlockHintSchema).optional(),
  copilotAdvice: z.string().optional(),
  copilotHint: z.string().optional(),
  reactionZones: z.array(ReactionZoneSchema).optional(),
  vars: z.record(z.string(), z.any()).optional(),
  conceptId: z.string().optional(),
  conceptLabel: z.string().optional(),
  difficultyTier: DifficultyTierSchema.optional(),
  diagnosticTraps: z.array(DiagnosticTrapSchema).optional(),
  ...GraphMetaSchemaFields,
});

export const BlockTextMarkingSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_text_marking'),
  title: z.string().optional(),
  prompt: z.string().min(1, 'Вкажіть інструкцію для розмітки тексту'),
  sentence: z.string().min(1, 'Речення для розбору не може бути порожнім'),
  availableTools: z.array(z.string()).min(1, 'Оберіть хоча б один інструмент розмітки'),
  toleranceMode: z.enum(['exact', 'partial']).default('exact'),
  targetTokens: z
    .array(
      z.object({
        index: z.number().int().nonnegative(),
        word: z.string(),
        role: z.string(),
      })
    )
    .optional(),
  explanation: z.string().optional(),
  hint: z.string().optional(),
  hints: z.array(BlockHintSchema).optional(),
  copilotAdvice: z.string().optional(),
  copilotHint: z.string().optional(),
  vars: z.record(z.string(), z.any()).optional(),
  conceptId: z.string().optional(),
  conceptLabel: z.string().optional(),
  difficultyTier: DifficultyTierSchema.optional(),
  diagnosticTraps: z.array(DiagnosticTrapSchema).optional(),
  reward: z
    .object({
      wood: z.number().default(20),
      stone: z.number().default(10),
      energy: z.number().default(15),
    })
    .optional(),
  ...GraphMetaSchemaFields,
});

export const BlockClozeFillSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_cloze_fill'),
  title: z.string().default('Заповнення пропусків у контексті'),
  prompt: z.string().default('Заповніть пропуски правильними словами або виразами.'),
  templateText: z.string().min(1, 'Текст із пропусками [[gap:...]] є обов’язковим'),
  wordBank: z.array(z.string()).optional(),
  distractors: z.array(z.string()).optional(),
  inputMode: z.enum(['bank', 'typing', 'hybrid']).default('hybrid'),
  codeSnippet: z.string().optional(),
  codeLanguage: z.string().optional(),
  explanation: z.string().optional(),
  hint: z.string().optional(),
  hints: z.array(BlockHintSchema).optional(),
  copilotAdvice: z.string().optional(),
  copilotHint: z.string().optional(),
  vars: z.record(z.string(), z.any()).optional(),
  conceptId: z.string().optional(),
  conceptLabel: z.string().optional(),
  difficultyTier: DifficultyTierSchema.optional(),
  diagnosticTraps: z.array(DiagnosticTrapSchema).optional(),
  reward: z
    .object({
      wood: z.number().default(25),
      stone: z.number().default(10),
      energy: z.number().default(15),
    })
    .optional(),
  ...GraphMetaSchemaFields,
});
