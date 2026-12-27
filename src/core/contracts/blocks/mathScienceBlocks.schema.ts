import { z } from 'zod';
import {
  AnswerFormatSchemaFields,
  BlockHintSchema,
  BlueprintCalculationStepSchema,
  DiagnosticTrapSchema,
  DifficultyTierSchema,
  GraphMetaSchemaFields,
  QuizOptionItemSchema,
  ReactionZoneSchema,
  TaskIllustrationSchema,
} from './base.schema';

export const BlockRecognitionQuizSchema = z
  .object({
    id: z.string().optional(),
    type: z.literal('block_recognition_quiz'),
    question: z.string().min(1, 'Запитання тесту є обов’язковим'),
    options: z.array(QuizOptionItemSchema).min(1, 'Мінімум 1 правильний варіант відповіді'),
    correctIndex: z.number().int().nonnegative('Індекс правильної відповіді має бути >= 0').optional(),
    correctIndices: z.array(z.number().int().nonnegative()).optional(),
    correctAnswer: z.union([z.string(), z.number()]).optional(),
    multiSelect: z.boolean().optional(),
    explanation: z.string().default('Чудово! Відповідь вірна.'),
    feedbackSuccess: z.string().optional(),
    feedbackFail: z.string().optional(),
    codeSnippet: z.string().optional(),
    codeLanguage: z.string().optional(),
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
    diagnosticTraps: z.array(DiagnosticTrapSchema).optional(),
    ...GraphMetaSchemaFields,
  })
  .refine(
    (data) => {
      const hasDynamicDistractors =
        (Array.isArray(data.distractorSpecs) && data.distractorSpecs.length > 0) ||
        Boolean(data.domainGenerator);
      return data.options.length >= 2 || hasDynamicDistractors;
    },
    {
      message: 'Мінімум 2 варіанти відповідей (або 1 варіант разом із distractorSpecs / domainGenerator).',
      path: ['options'],
    }
  )
  .refine(
    (data) => {
      const hasOptionCorrect = data.options.some(
        (opt) => typeof opt === 'object' && opt !== null && opt.isCorrect === true
      );
      if (typeof data.correctIndex === 'number') {
        return data.correctIndex < data.options.length;
      }
      if (Array.isArray(data.correctIndices) && data.correctIndices.length > 0) {
        return data.correctIndices.every((idx) => idx < data.options.length);
      }
      return hasOptionCorrect;
    },
    {
      message:
        'Вкажіть correctIndex / correctIndices у межах варіантів або хоча б один варіант із isCorrect: true.',
      path: ['correctIndex'],
    }
  );

export const BlockNotebookTaskSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_notebook_task'),
  title: z.string().min(1, 'Заголовок завдання є обов’язковим'),
  notebookPrompt: z.string().min(1, 'Текст завдання є обов’язковим'),
  scaffoldTemplate: z.string().optional(),
  inputFieldKey: z.string().optional(),
  expectedValue: z.union([z.string(), z.number()]).optional(),
  unit: z.string().optional(),
  correctAnswer: z.union([z.string(), z.number()]).optional(),
  answerTolerance: z.number().nonnegative().optional(),
  hint: z.string().optional(),
  hints: z.array(BlockHintSchema).optional(),
  blueprintId: z.string().optional(),
  blueprint: z.record(z.string(), z.any()).optional(),
  geometry: z.record(z.string(), z.any()).optional(),
  illustration: TaskIllustrationSchema.optional(),
  blueprintMode: z.enum(['progressive', 'reference', 'audit']).optional(),
  targetField: z.string().optional(),
  calculationSteps: z.array(BlueprintCalculationStepSchema).optional(),
  codeSnippet: z.string().optional(),
  codeLanguage: z.string().optional(),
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
      stone: z.number().default(10),
      energy: z.number().default(15),
    })
    .default({ wood: 25, stone: 10, energy: 15 }),
  ...GraphMetaSchemaFields,
});

export const BlockBossChallengeSchema = z.object({
  id: z.string().optional(),
  type: z.literal('block_boss_challenge'),
  title: z.string().min(1, 'Заголовок виклику є обов’язковим'),
  contextStory: z.string().optional(),
  notebookPrompt: z.string().default('Виконайте самостійне обчислення або завдання у симуляторі!'),
  instruction: z.string().optional(),
  engineId: z.string().optional(),
  engineConfig: z.record(z.string(), z.any()).default({}),
  validation: z.any().optional(),
  expected: z.union([z.string(), z.number()]).optional(),
  correctAnswer: z.union([z.string(), z.number()]).optional(),
  answerTolerance: z.number().nonnegative().optional(),
  hint: z.string().optional(),
  hints: z.array(BlockHintSchema).optional(),
  blueprintId: z.string().optional(),
  blueprint: z.record(z.string(), z.any()).optional(),
  geometry: z.record(z.string(), z.any()).optional(),
  blueprintMode: z.enum(['progressive', 'reference', 'audit']).optional(),
  targetField: z.string().optional(),
  calculationSteps: z.array(BlueprintCalculationStepSchema).optional(),
  codeSnippet: z.string().optional(),
  codeLanguage: z.string().optional(),
  copilotAdvice: z.string().optional(),
  copilotHint: z.string().optional(),
  reactionZones: z.array(ReactionZoneSchema).optional(),
  vars: z.record(z.string(), z.any()).optional(),
  conceptId: z.string().optional(),
  conceptLabel: z.string().optional(),
  difficultyTier: DifficultyTierSchema.optional(),
  diagnosticTraps: z.array(DiagnosticTrapSchema).optional(),
  ...AnswerFormatSchemaFields,
  reward: z
    .object({
      wood: z.number().default(40),
      stone: z.number().default(20),
      energy: z.number().default(25),
    })
    .default({ wood: 40, stone: 20, energy: 25 }),
  ...GraphMetaSchemaFields,
});
