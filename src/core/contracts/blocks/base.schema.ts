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

export const ReflectionSummarySchema = z.object({
  summaryTable: z
    .object({
      title: z.string(),
      columns: z.array(z.string()),
      rows: z.array(z.array(z.union([z.string(), z.number()]))),
      totalsRow: z.array(z.union([z.string(), z.number()])).optional(),
    })
    .optional(),
  bonusQuestion: z
    .object({
      prompt: z.string().min(1),
      expectedAnswer: z.union([z.string(), z.number()]).optional(),
      unit: z.string().optional(),
    })
    .optional(),
  thinkPrompt: z
    .object({
      question: z.string().min(1),
      discussionHint: z.string().optional(),
      linkedLifeSkill: z
        .enum(['financial_literacy', 'ecology', 'safety', 'critical_thinking', 'daily_life'])
        .optional(),
      noteTemplate: z.string().optional(),
    })
    .optional(),
  needVsWantComparison: z
    .object({
      needItems: z.array(z.string()),
      wantItems: z.array(z.string()),
      takeaway: z.string().optional(),
      potentialReserveAmount: z.number().optional(),
      unit: z.string().optional(),
    })
    .optional(),
});

export const GraphMetaSchemaFields = {
  nextBlockId: z.string().optional(),
  graphPosition: GraphPositionSchema.optional(),
  blockRoleTag: BlockRoleTagSchema.optional(),
  sandboxPalette: SandboxPaletteModeSchema.optional(),
  optional: z.boolean().optional(),
  isExternalGame: z.boolean().optional(),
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
  reflectionSummary: ReflectionSummarySchema.optional(),
  depthMode: z.enum(['support', 'standard', 'challenge']).optional(),
  keepsakeId: z.string().optional(),
  keepsake: z
    .object({
      id: z.string().min(1),
      title: z.string().min(1),
      origin: z.enum(['story', 'system']).optional(),
      subjectId: z.string().optional(),
      chapterId: z.string().optional(),
      isKeyHallRelic: z.boolean().optional(),
      visualPreset: z.string().optional(),
      storyCaption: z.string().optional(),
      memoryRuleLine: z.string().optional(),
      excerptText: z.string().optional(),
      iconEmoji: z.string().optional(),
      svgAsset: z.string().optional(),
    })
    .optional(),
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

export const AnswerModeSchema = z.enum(['value', 'multi_field', 'expression', 'equation']);
export const UnitPolicySchema = z.enum(['template_outside', 'optional_strip', 'required_inline']);
export const AnswerOrderSchema = z.enum(['ordered', 'unordered']);
export const AnswerFieldKindSchema = z.enum([
  'number',
  'decimal',
  'fraction',
  'expression',
  'equation',
  'text',
]);

export const AnswerFieldSpecSchema = z.object({
  id: z.string().min(1),
  label: z.string().optional(),
  placeholder: z.string().optional(),
  unit: z.string().optional(),
  unitPolicy: UnitPolicySchema.optional(),
  expected: z.union([z.string(), z.number()]),
  kind: AnswerFieldKindSchema.optional(),
});

export const ExpressionCheckSchema = z.object({
  variables: z.array(z.string()).optional(),
  allowEquivalentForms: z.boolean().optional(),
  requireVariables: z.boolean().optional(),
});

export const AnswerFormatSchemaFields = {
  answerMode: AnswerModeSchema.optional(),
  answerFormatHint: z.string().optional(),
  inputPlaceholder: z.string().optional(),
  answerUnit: z.union([z.string(), z.array(z.string())]).optional(),
  unitPolicy: UnitPolicySchema.optional(),
  answerFields: z.array(AnswerFieldSpecSchema).optional(),
  answerOrder: AnswerOrderSchema.optional(),
  expressionCheck: ExpressionCheckSchema.optional(),
};

export const BlueprintCalculationStepSchema = z.object({
  id: z.string().optional(),
  fieldKey: z.string().min(1),
  label: z.string().min(1),
  prompt: z.string().min(1),
  correctAnswer: z.union([z.string(), z.number()]),
  unit: z.string().optional(),
  unitPolicy: UnitPolicySchema.optional(),
  inputPlaceholder: z.string().optional(),
  answerMode: AnswerModeSchema.optional(),
  answerFormatHint: z.string().optional(),
  expressionCheck: ExpressionCheckSchema.optional(),
  hint: z.string().optional(),
});
