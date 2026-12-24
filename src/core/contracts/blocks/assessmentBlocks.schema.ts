import { z } from 'zod';
import {
  AnswerFormatSchemaFields,
  BlockHintSchema,
  DiagnosticTrapSchema,
  DifficultyTierSchema,
  GraphMetaSchemaFields,
} from './base.schema';

export const BlockLogicReviewSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_logic_review'),
  title: z.string().default('Логічна оцінка та перевірка даних'),
  scenarioPrompt: z.string().min(1, 'Опис ситуації є обов’язковим'),
  claimedLabel: z.string().optional(),
  claimedValue: z.union([z.string(), z.number()]).optional(),
  blueprintId: z.string().optional(),
  blueprint: z.record(z.string(), z.any()).optional(),
  geometry: z.record(z.string(), z.any()).optional(),
  expectedVerdict: z.enum(['already_solved', 'error_found', 'missing_data']),
  verdictOptions: z
    .array(
      z.object({
        id: z.enum(['already_solved', 'error_found', 'missing_data']),
        label: z.string().min(1),
      })
    )
    .optional(),
  followUpQuestion: z.string().optional(),
  followUpAnswer: z.union([z.string(), z.number()]).optional(),
  followUpUnit: z.string().optional(),
  explanation: z.string().default('Критична перевірка допомогла ухвалити правильне рішення.'),
  hint: z.string().optional(),
  hints: z.array(BlockHintSchema).optional(),
  copilotAdvice: z.string().optional(),
  copilotHint: z.string().optional(),
  vars: z.record(z.string(), z.any()).optional(),
  conceptId: z.string().optional(),
  conceptLabel: z.string().optional(),
  difficultyTier: DifficultyTierSchema.optional(),
  diagnosticTraps: z.array(DiagnosticTrapSchema).optional(),
  ...AnswerFormatSchemaFields,
  reward: z
    .object({
      wood: z.number().default(25),
      stone: z.number().default(15),
      energy: z.number().default(15),
    })
    .optional(),
  ...GraphMetaSchemaFields,
});

export const BlockMatchingPairsSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_matching_pairs'),
  title: z.string().default('Встановлення відповідностей'),
  prompt: z.string().default('З’єднайте кожен елемент ліворуч із його парою праворуч.'),
  pairs: z
    .array(
      z.object({
        id: z.string().optional(),
        left: z.string().min(1),
        right: z.string().min(1),
      })
    )
    .min(2, 'Потрібно щонайменше 2 пари'),
  distractorRight: z.array(z.string()).optional(),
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
      stone: z.number().default(15),
      energy: z.number().default(15),
    })
    .optional(),
  ...GraphMetaSchemaFields,
});

export const BlockOrderingSequenceSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_ordering_sequence'),
  title: z.string().default('Впорядкування послідовності'),
  prompt: z.string().default('Розставте кроки або події у правильній послідовності.'),
  items: z.array(z.string().min(1)).min(2, 'Потрібно щонайменше 2 елементи'),
  directionLabel: z.string().optional(),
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
      stone: z.number().default(15),
      energy: z.number().default(15),
    })
    .optional(),
  ...GraphMetaSchemaFields,
});

export const BlockBiasDetectorSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_bias_detector'),
  title: z.string().default('Детектор маніпуляцій та критичне мислення'),
  headline: z.string().optional(),
  claimText: z.string().min(1, 'Твердження або заголовок є обов’язковим'),
  seriesLabels: z.array(z.string()).optional(),
  values: z.array(z.number()).optional(),
  truncatedMin: z.number().optional(),
  honestMin: z.number().optional(),
  maxVal: z.number().optional(),
  unit: z.string().optional(),
  sampleSize: z.number().optional(),
  biasOptions: z.array(z.string()).optional(),
  expectedBiases: z.array(z.string()).optional(),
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
      wood: z.number().default(30),
      stone: z.number().default(15),
      energy: z.number().default(15),
    })
    .optional(),
  ...GraphMetaSchemaFields,
});

export const BranchChoiceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  nextStepId: z.string().optional(),
  outcomeText: z.string().default('Рішення зафіксовано.'),
  isOptimal: z.boolean().optional(),
  effects: z.record(z.string(), z.number()).optional(),
});

export const BlockBranchingDecisionSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_branching_decision'),
  title: z.string().default('Розвилка рішень'),
  situationTag: z.string().optional(),
  scenarioPrompt: z.string().min(1, 'Опис ситуації є обов’язковим'),
  initialMetrics: z.record(z.string(), z.number()).optional(),
  metricLabels: z.record(z.string(), z.string()).optional(),
  choices: z.array(BranchChoiceSchema).min(2, 'Потрібно щонайменше 2 варіанти рішення'),
  isEnding: z.boolean().optional(),
  summaryTitle: z.string().optional(),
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
      wood: z.number().default(30),
      stone: z.number().default(15),
      energy: z.number().default(20),
    })
    .optional(),
  ...GraphMetaSchemaFields,
});
