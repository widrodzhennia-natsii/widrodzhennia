import { z } from 'zod';

export const DevelopmentalCategorySchema = z.enum([
  'somatic_pause',
  'voice_and_speech',
  'eye_rest',
  'brain_break',
  'life_case',
]);
export type DevelopmentalCategory = z.infer<typeof DevelopmentalCategorySchema>;

export const DevelopmentalVisualModeSchema = z.enum([
  'breathing_circle',
  'eye_eight',
  'metronome_beats',
  'step_cards',
  'rhythm_wave',
]);
export type DevelopmentalVisualMode = z.infer<typeof DevelopmentalVisualModeSchema>;

export const DevelopmentalActivityAliasSchema = z.enum([
  'vocal_humming',
  'double_sigh',
  'muscle_squeeze',
  'eye_eight',
  'vowel_sound_flow',
]);
export type DevelopmentalActivityAlias = z.infer<typeof DevelopmentalActivityAliasSchema>;

export const DevelopmentalBreathPhaseSchema = z.object({
  kind: z.enum(['inhale', 'topup', 'hold', 'exhale', 'rest']),
  label: z.string().min(1),
  hint: z.string().default(''),
  durationSec: z.number().positive(),
  fromScale: z.number().positive().optional(),
  toScale: z.number().positive().optional(),
});
export type DevelopmentalBreathPhase = z.infer<typeof DevelopmentalBreathPhaseSchema>;

export const DevelopmentalSpeechPlaySchema = z.object({
  cues: z.array(z.string().min(1)).default([]),
  bpm: z.number().min(36).max(160).optional(),
  playPrompt: z.string().optional(),
  selfCheckPrompt: z.string().optional(),
});
export type DevelopmentalSpeechPlay = z.infer<typeof DevelopmentalSpeechPlaySchema>;

export const DevelopmentalRewardSchema = z.object({
  resilienceXp: z.number().nonnegative().default(15),
  trait: z
    .enum(['wisdom', 'courage', 'collaboration', 'curiosity', 'selfRegulation', 'leadership', 'resilience'])
    .default('selfRegulation'),
  traitPoints: z.number().nonnegative().default(10),
});

export const DevelopmentalSubkindSchema = z.enum([
  'breath',
  'body_mobility',
  'eye_focus',
  'articulation',
  'voice_resonance',
]);
export type DevelopmentalSubkind = z.infer<typeof DevelopmentalSubkindSchema>;

export const DevelopmentalScenarioSchema = z.object({
  id: z.string().min(1),
  category: DevelopmentalCategorySchema.default('somatic_pause'),
  subkind: DevelopmentalSubkindSchema.optional(),
  gradeRange: z.tuple([z.number().int().min(1).max(12), z.number().int().min(1).max(12)]).default([1, 12]),
  tags: z.array(z.string()).default([]),
  title: z.string().min(1),
  subtitle: z.string().default(''),
  instruction: z.string().optional(),
  durationSec: z.number().positive().default(30),
  visualMode: DevelopmentalVisualModeSchema.default('breathing_circle'),
  activityId: DevelopmentalActivityAliasSchema.optional(),
  guideVoiceText: z.string().optional(),
  breathPhases: z.array(DevelopmentalBreathPhaseSchema).optional(),
  speechPlay: DevelopmentalSpeechPlaySchema.optional(),
  reward: DevelopmentalRewardSchema.optional(),
});
export type DevelopmentalScenario = z.infer<typeof DevelopmentalScenarioSchema>;

export const LifeCaseDomainSchema = z.enum(['law', 'valeology', 'resilience', 'ecology', 'diction']);
export type LifeCaseDomain = z.infer<typeof LifeCaseDomainSchema>;

export const ArenaChallengeKindSchema = z.enum([
  'choice',
  'numeric_input',
  'multi_step',
  'engine_drill',
]);
export type ArenaChallengeKind = z.infer<typeof ArenaChallengeKindSchema>;

export const ArenaTrapTypeSchema = z.enum([
  'impulsive_math',
  'reverse_percent',
  'harmonic_mean',
  'logic_negation',
  'attention_reading',
]);
export type ArenaTrapType = z.infer<typeof ArenaTrapTypeSchema>;

export const ArenaSubStepSchema = z.object({
  prompt: z.string().min(1),
  kind: z.enum(['choice', 'numeric']).default('choice'),
  options: z.array(z.string().min(1)).min(2).optional(),
  correctIdx: z.number().int().nonnegative().optional(),
  expectedNumber: z.number().optional(),
  unit: z.string().optional(),
  tolerance: z.number().nonnegative().optional(),
  trapValues: z.array(z.number()).optional(),
  trapHint: z.string().optional(),
  tip: z.string().optional(),
});
export type ArenaSubStep = z.infer<typeof ArenaSubStepSchema>;

export const LifeCaseItemSchema = z.object({
  id: z.string().min(1),
  domain: LifeCaseDomainSchema,
  title: z.string().min(1),
  prompt: z.string().min(1),
  instruction: z.string().optional(),
  kind: ArenaChallengeKindSchema.optional(),
  options: z.array(z.string().min(1)).default([]),
  correctIdx: z.number().int().nonnegative().default(0),
  expectedNumber: z.number().optional(),
  unit: z.string().optional(),
  tolerance: z.number().nonnegative().optional(),
  trapValues: z.array(z.number()).optional(),
  trapHint: z.string().optional(),
  trapType: ArenaTrapTypeSchema.optional(),
  steps: z.array(ArenaSubStepSchema).optional(),
  engineId: z.string().min(1).optional(),
  engineConfig: z.record(z.string(), z.unknown()).optional(),
  explanation: z.string().min(1),
  difficultyTier: z.enum(['adaptive', 'resilience_arena']).optional(),
  gradeRange: z.tuple([z.number().int().min(1).max(12), z.number().int().min(1).max(12)]).optional(),
});
export type LifeCaseItem = z.infer<typeof LifeCaseItemSchema>;

export const DictionTwisterItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  focusSounds: z.string().optional(),
  recommendedBpm: z.number().min(40).max(140).optional(),
  gradeRange: z.tuple([z.number().int().min(1).max(12), z.number().int().min(1).max(12)]).optional(),
});
export type DictionTwisterItem = z.infer<typeof DictionTwisterItemSchema>;

export const DictionSpeechPromptSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  prompt: z.string().min(1),
  placeholder: z.string().optional(),
  timeLimitSec: z.number().positive().default(15),
});
export type DictionSpeechPrompt = z.infer<typeof DictionSpeechPromptSchema>;

export const EcologySimConfigSchema = z.object({
  minStability: z.number().min(20).max(100).default(80),
  instruction: z
    .string()
    .default('🌿 Практика екологічного сліду: виведіть біом на стабільність ≥ 80% без виснаження води.'),
});
export type EcologySimConfig = z.infer<typeof EcologySimConfigSchema>;

export const VisualCaptchaPuzzleSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().min(1),
  prompt: z.string().min(1),
  visualKind: z.enum([
    'rect_area',
    'triangle_angle',
    'sentence_subject',
    'sentence_modifier',
    'history_anchor',
    'physics_circuit',
    'logic_and_gate',
    'music_rhythm',
    'general_scale',
  ]),
  caption: z.string().min(1),
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        hint: z.string().optional(),
      })
    )
    .min(2),
  correctOptionId: z.string().min(1),
});
export type VisualCaptchaPuzzle = z.infer<typeof VisualCaptchaPuzzleSchema>;

export const CalmMatchPairSchema = z.object({
  id: z.string().min(1),
  left: z.string().min(1),
  right: z.string().min(1),
  symbol: z.string().default('◇'),
});
export type CalmMatchPair = z.infer<typeof CalmMatchPairSchema>;

export const CalmMatchDeckSchema = z.object({
  id: z.string().min(1),
  title: z.string().optional(),
  pairs: z.array(CalmMatchPairSchema).min(2),
});
export type CalmMatchDeck = z.infer<typeof CalmMatchDeckSchema>;

export const CalmPatternTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  sequence: z.array(z.string().min(1)).min(3),
  options: z.array(z.string().min(1)).min(2),
  correctOption: z.string().min(1),
  ruleHint: z.string().min(1),
});
export type CalmPatternTask = z.infer<typeof CalmPatternTaskSchema>;

export const CalmSortDeckSchema = z.object({
  id: z.string().min(1),
  leftLabel: z.string().min(1),
  rightLabel: z.string().min(1),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        bucket: z.enum(['left', 'right']),
      })
    )
    .min(2),
});
export type CalmSortDeck = z.infer<typeof CalmSortDeckSchema>;

export const RewardMosaicTargetSchema = z.object({
  title: z.string().min(1),
  leftPattern: z.array(z.number().int().min(0).max(15)).min(1),
});
export type RewardMosaicTarget = z.infer<typeof RewardMosaicTargetSchema>;

export const RewardMemorySymbolSchema = z.object({
  pairId: z.string().min(1),
  symbol: z.string().min(1),
  label: z.string().min(1),
});
export type RewardMemorySymbol = z.infer<typeof RewardMemorySymbolSchema>;

export const RewardBudgetRoundSchema = z.object({
  prompt: z.string().min(1),
  correct: z.enum(['operating', 'reserve', 'investment']),
  feedback: z.string().min(1),
});
export type RewardBudgetRound = z.infer<typeof RewardBudgetRoundSchema>;

export const RewardGameMetaSchema = z.object({
  id: z.enum(['mosaic', 'pairs', 'buckets']),
  title: z.string().min(1),
  subtitle: z.string().min(1),
});
export type RewardGameMeta = z.infer<typeof RewardGameMetaSchema>;

export const DevelopmentalGlossarySeedSchema = z.object({
  id: z.string().min(1),
  term: z.string().min(1),
  subjectId: z.string().min(1),
  category: z.enum(['term', 'formula', 'rule', 'orthogram']),
  summary: z.string().min(1),
  example: z.string().optional(),
  feynmanPrompt: z.string().optional(),
  keywords: z.string().optional(),
});
export type DevelopmentalGlossarySeed = z.infer<typeof DevelopmentalGlossarySeedSchema>;

export const ContextualBridgePresetSchema = z.object({
  subjectKey: z.string().min(1),
  teacherPrompts: z.array(z.string().min(1)).min(1),
  familyMission: z.string().min(1),
  familySteps: z.array(z.string().min(1)).min(1),
});
export type ContextualBridgePreset = z.infer<typeof ContextualBridgePresetSchema>;

export interface DevelopmentalBundleData {
  scenarios: DevelopmentalScenario[];
  lifeCases: LifeCaseItem[];
  tongueTwisters: DictionTwisterItem[];
  speechPrompts: DictionSpeechPrompt[];
  ecologyConfig?: EcologySimConfig;
  visualCaptchaPuzzles: VisualCaptchaPuzzle[];
  matchDecks: CalmMatchDeck[];
  patternTasks: CalmPatternTask[];
  sortDecks: CalmSortDeck[];
  rewardGamesMeta: RewardGameMeta[];
  mosaicTargets: RewardMosaicTarget[];
  memorySymbols: RewardMemorySymbol[];
  budgetRounds: RewardBudgetRound[];
  coopMissions: Record<string, unknown>[];
  glossarySeeds: DevelopmentalGlossarySeed[];
  bridgePresets: ContextualBridgePreset[];
}

export const DevelopmentalPackImportSchema = z.object({
  packId: z.string().optional(),
  packTitle: z.string().optional(),
  packType: z.enum(['developmental', 'life_cartridge']).default('developmental'),
  scenarios: z.array(DevelopmentalScenarioSchema).optional(),
  cases: z.array(LifeCaseItemSchema).optional(),
  challenges: z.array(LifeCaseItemSchema).optional(),
  tongueTwisters: z.array(z.union([z.string(), DictionTwisterItemSchema])).optional(),
  speechPrompts: z.array(DictionSpeechPromptSchema).optional(),
  ecologyConfig: EcologySimConfigSchema.optional(),
  visualCaptchaPuzzles: z.array(VisualCaptchaPuzzleSchema).optional(),
  matchDecks: z.array(CalmMatchDeckSchema).optional(),
  patternTasks: z.array(CalmPatternTaskSchema).optional(),
  sortDecks: z.array(CalmSortDeckSchema).optional(),
  mosaicTargets: z.array(RewardMosaicTargetSchema).optional(),
  memorySymbols: z.array(RewardMemorySymbolSchema).optional(),
  budgetRounds: z.array(RewardBudgetRoundSchema).optional(),
});
export type DevelopmentalPackImport = z.infer<typeof DevelopmentalPackImportSchema>;
