import { z } from 'zod';

export const BlockHintSchema = z.object({
  id: z.string().optional(),
  question: z.string().min(1),
  correctAnswer: z.union([z.string(), z.number()]).transform(String),
  explanation: z.string().optional(),
  era: z.string().optional(),
});

export const ReactionZoneSchema = z.object({
  condition: z.string().min(1),
  emote: z.enum(['idea', 'sweat', 'question', 'joy']).optional(),
  spriteState: z.string().optional(),
  speaker: z.string().optional(),
  avatar: z.string().optional(),
  text: z.string().min(1),
});

export const DiagnosticTrapSchema = z.object({
  matchAnswer: z.union([z.string(), z.number()]).optional(),
  optionIndex: z.number().int().nonnegative().optional(),
  misconceptionTag: z.string().min(1),
  misconceptionTitle: z.string().optional(),
  diagnosticFeedback: z.string().min(1),
});

export const DifficultyTierSchema = z.enum(['scaffold', 'core', 'extension']);
export const BlockRoleTagSchema = z.enum(['theory', 'practice_task', 'engine_module', 'sandbox_game']);
export const SandboxPaletteModeSchema = z.enum(['game_native', 'combine_theme']);

export const TaskIllustrationSchema = z.object({
  kind: z.enum(['svg_preset', 'image', 'canvas_static']).default('svg_preset'),
  preset: z
    .enum(['fraction_circle', 'fraction_bar', 'balance_scale', 'number_jump'])
    .optional(),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  src: z.string().optional(),
  alt: z.string().optional(),
  caption: z.string().optional(),
  placement: z.enum(['above_input', 'side', 'subtle_bg']).optional(),
  ambientEffect: z.enum(['none', 'pulse_highlight']).optional(),
  collapsible: z.boolean().optional(),
});

export const DifficultyProfileSchema = z.object({
  scaffold: z.record(z.string(), z.any()).optional(),
  core: z.record(z.string(), z.any()).optional(),
  extension: z.record(z.string(), z.any()).optional(),
});

export const InverseVariantSpecSchema = z.object({
  id: z.string().optional(),
  targetVar: z.string().min(1),
  promptTemplate: z.string().min(1),
  answerFormula: z.string().min(1),
  unit: z.string().optional(),
  hintTemplate: z.string().optional(),
});

export const DistractorSpecSchema = z.object({
  formula: z.string().optional(),
  pickFrom: z.array(z.string()).optional(),
  labelTemplate: z.string().optional(),
  misconceptionTag: z.string().min(1),
  misconceptionTitle: z.string().optional(),
  feedback: z.string().min(1),
  theoryRefId: z.string().optional(),
});

export const DomainGeneratorSpecSchema = z.object({
  kind: z.enum([
    'language_ortho_tuple',
    'informatics_binary',
    'informatics_loop_trace',
    'history_bc_ad',
    'science_scale_tick',
    'science_density',
  ]),
  pool: z.array(z.record(z.string(), z.any())).optional(),
  bitWidth: z.number().int().min(3).max(8).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().positive().optional(),
  startMin: z.number().optional(),
  startMax: z.number().optional(),
  itersMin: z.number().int().optional(),
  itersMax: z.number().int().optional(),
  divisions: z.number().int().positive().optional(),
  targetMode: z.string().optional(),
});

export const GeneratorSpecSchema = z.object({
  vars: z.record(z.string(), z.any()).optional(),
  where: z.string().optional(),
  invariants: z.array(z.string()).optional(),
  autoScale: z.boolean().optional(),
  promptTemplate: z.string().optional(),
  answerFormula: z.string().optional(),
  unit: z.string().optional(),
  hintTemplate: z.string().optional(),
});

export const GraphPositionSchema = z.object({
  x: z.number(),
  y: z.number(),
});

const GraphMetaSchemaFields = {
  nextBlockId: z.string().optional(),
  graphPosition: GraphPositionSchema.optional(),
  blockRoleTag: BlockRoleTagSchema.optional(),
  sandboxPalette: SandboxPaletteModeSchema.optional(),
  difficultyProfiles: DifficultyProfileSchema.optional(),
  generatorSpecs: GeneratorSpecSchema.optional(),
  inverseVariants: z.array(InverseVariantSpecSchema).optional(),
  distractorSpecs: z.array(DistractorSpecSchema).optional(),
  domainGenerator: DomainGeneratorSpecSchema.optional(),
  taskPool: z.array(z.record(z.string(), z.any())).optional(),
  theoryRefId: z.string().optional(),
  regenerateOnRetry: z.boolean().optional(),
  microEligible: z.boolean().optional(),
  associativeHook: z.string().optional(),
  anchorVisualHint: z.string().optional(),
  microSummary: z.string().optional(),
};

export const QuizOptionItemSchema = z.union([
  z.string(),
  z.object({
    text: z.string().min(1),
    isCorrect: z.boolean().optional(),
    feedbackSuccess: z.string().optional(),
    feedbackFail: z.string().optional(),
    misconceptionTag: z.string().optional(),
    diagnosticFeedback: z.string().optional(),
    theoryRefId: z.string().optional(),
  }),
]);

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

export const BlueprintCalculationStepSchema = z.object({
  id: z.string().optional(),
  fieldKey: z.string().min(1),
  label: z.string().min(1),
  prompt: z.string().min(1),
  correctAnswer: z.union([z.string(), z.number()]),
  unit: z.string().optional(),
  hint: z.string().optional(),
});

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
  reward: z
    .object({
      wood: z.number().default(40),
      stone: z.number().default(20),
      energy: z.number().default(25),
    })
    .default({ wood: 40, stone: 20, energy: 25 }),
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

export const BlockInteractiveSandboxSchema = z.object({
  id: z.string().optional(),
  type: z.union([z.literal('block_interactive_sandbox'), z.literal('sandbox')]),
  title: z.string().optional(),
  engineId: z.string().default('balance-physics'),
  instruction: z.string().default('Експериментуйте у симуляторі!'),
  config: z.record(z.string(), z.any()).default({}),
  engineConfig: z.record(z.string(), z.any()).optional(),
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
  reward: z
    .object({
      wood: z.number().default(25),
      stone: z.number().default(15),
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

export const BlockSchema = z.discriminatedUnion('type', [
  BlockAnchorFactSchema,
  BlockDialogueSchema,
  BlockTheoryRuleSchema,
  BlockRecognitionQuizSchema,
  BlockNotebookTaskSchema,
  BlockBossChallengeSchema,
  BlockSomaticPauseSchema,
  BlockInteractiveSandboxSchema,
  BlockTextMarkingSchema,
  BlockLogicReviewSchema,
  BlockClozeFillSchema,
  BlockMatchingPairsSchema,
  BlockOrderingSequenceSchema,
  BlockBiasDetectorSchema,
  BlockBranchingDecisionSchema,
]);

export type BlockAnchorFact = z.infer<typeof BlockAnchorFactSchema>;
export type BlockDialogue = z.infer<typeof BlockDialogueSchema>;
export type BlockTheoryRule = z.infer<typeof BlockTheoryRuleSchema>;
export type BlockRecognitionQuiz = z.infer<typeof BlockRecognitionQuizSchema>;
export type BlockNotebookTask = z.infer<typeof BlockNotebookTaskSchema>;
export type BlockBossChallenge = z.infer<typeof BlockBossChallengeSchema>;
export type BlockSomaticPause = z.infer<typeof BlockSomaticPauseSchema>;
export type BlockInteractiveSandbox = z.infer<typeof BlockInteractiveSandboxSchema>;
export type BlockTextMarking = z.infer<typeof BlockTextMarkingSchema>;
export type BlockLogicReview = z.infer<typeof BlockLogicReviewSchema>;
export type BlockClozeFill = z.infer<typeof BlockClozeFillSchema>;
export type BlockMatchingPairs = z.infer<typeof BlockMatchingPairsSchema>;
export type BlockOrderingSequence = z.infer<typeof BlockOrderingSequenceSchema>;
export type BlockBiasDetector = z.infer<typeof BlockBiasDetectorSchema>;
export type BlockBranchingDecision = z.infer<typeof BlockBranchingDecisionSchema>;

export type StoryBlockZod = z.infer<typeof BlockSchema>;
