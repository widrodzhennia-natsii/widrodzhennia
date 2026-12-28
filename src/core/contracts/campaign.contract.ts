/**
 * Contract specification for Story Blocks, Hints, Blueprints, and Campaign Quest Flow
 */
import type { ReflectionSummarySpec } from './canvasGame.contract';
import type { KeepsakeDefinition } from './keepsake.contract';

export interface BlockHintItem {
  id?: string;
  question: string;
  correctAnswer: string;
  explanation?: string;
  era?: string;
}

export type DifficultyTier = 'scaffold' | 'core' | 'extension';

export type BlockRoleTag = 'theory' | 'practice_task' | 'engine_module' | 'sandbox_game';
export type SandboxPaletteMode = 'game_native' | 'combine_theme';

export interface DiagnosticTrap {
  matchAnswer?: string | number;
  optionIndex?: number;
  misconceptionTag: string;
  misconceptionTitle?: string;
  diagnosticFeedback: string;
}

export interface QuizOptionObj {
  text: string;
  isCorrect?: boolean;
  feedbackSuccess?: string;
  feedbackFail?: string;
  misconceptionTag?: string;
  diagnosticFeedback?: string;
  theoryRefId?: string;
}

export interface InverseVariantSpec {
  id?: string;
  targetVar: string;
  promptTemplate: string;
  answerFormula: string;
  unit?: string;
  hintTemplate?: string;
}

export interface DistractorSpec {
  formula?: string;
  pickFrom?: string[];
  labelTemplate?: string;
  misconceptionTag: string;
  misconceptionTitle?: string;
  feedback: string;
  theoryRefId?: string;
}

export interface DomainGeneratorSpec {
  kind:
    | 'language_ortho_tuple'
    | 'informatics_binary'
    | 'informatics_loop_trace'
    | 'history_bc_ad'
    | 'science_scale_tick'
    | 'science_density';
  pool?: Array<Record<string, any>>;
  bitWidth?: number;
  min?: number;
  max?: number;
  step?: number;
  startMin?: number;
  startMax?: number;
  itersMin?: number;
  itersMax?: number;
  divisions?: number;
  targetMode?: string;
}

export interface GeneratorSpec {
  vars?: Record<string, any>;
  where?: string;
  invariants?: string[];
  autoScale?: boolean;
  promptTemplate?: string;
  answerFormula?: string;
  unit?: string;
  hintTemplate?: string;
}

export interface ReactionZone {
  condition: string;
  emote?: 'idea' | 'sweat' | 'question' | 'joy';
  spriteState?: string;
  speaker?: string;
  avatar?: string;
  text: string;
}

export type AnswerMode = 'value' | 'multi_field' | 'expression' | 'equation';
export type UnitPolicy = 'template_outside' | 'optional_strip' | 'required_inline';
export type AnswerOrderMode = 'ordered' | 'unordered';
export type AnswerFieldKind =
  | 'number'
  | 'decimal'
  | 'fraction'
  | 'expression'
  | 'equation'
  | 'text';

export interface AnswerFieldSpec {
  id: string;
  label?: string;
  placeholder?: string;
  unit?: string;
  unitPolicy?: UnitPolicy;
  expected: string | number;
  kind?: AnswerFieldKind;
}

export interface ExpressionCheckSpec {
  variables?: string[];
  allowEquivalentForms?: boolean;
  requireVariables?: boolean;
}

export interface AnswerFormatContractFields {
  answerMode?: AnswerMode;
  answerFormatHint?: string;
  inputPlaceholder?: string;
  answerUnit?: string | string[];
  unitPolicy?: UnitPolicy;
  answerFields?: AnswerFieldSpec[];
  answerOrder?: AnswerOrderMode;
  expressionCheck?: ExpressionCheckSpec;
}

export interface BlueprintCalculationStep {
  id?: string;
  fieldKey: string;
  label: string;
  prompt: string;
  correctAnswer: number | string;
  unit?: string;
  unitPolicy?: UnitPolicy;
  inputPlaceholder?: string;
  answerMode?: AnswerMode;
  answerFormatHint?: string;
  expressionCheck?: ExpressionCheckSpec;
  answerTolerance?: number;
  hint?: string;
}

export type StoryBlockRaw =
  // 1. Story Dialogue Step / Block
  | {
      type: 'block_dialogue' | 'dialogue';
      id?: string;
      speaker: string;
      avatar: string;
      text: string;
      emote?: 'idea' | 'sweat' | 'question' | 'joy';
      copilotAdvice?: string;
      hints?: BlockHintItem[];
    }

  // 2. Anchor Fact / Context Block
  | {
      type: 'block_anchor_fact';
      id?: string;
      year?: number | string;
      epoch?: string;
      headline?: string;
      contentSummary: string;
      factText?: string;
      locationLabel?: string;
      location?: string;
      formulaText?: string;
      stepByStepBreakdown?: string[];
      codeSnippet?: string;
      codeLanguage?: string;
      blueprintId?: string;
      blueprint?: Record<string, any>;
      geometry?: Record<string, any>;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
    }

  // 3. Theory Rule Concept
  | {
      type: 'block_theory_rule';
      id?: string;
      title: string;
      ruleSummary: string;
      formulaText?: string;
      codeSnippet?: string;
      codeLanguage?: string;
      stepByStepBreakdown?: string[];
      blueprintId?: string;
      blueprint?: Record<string, any>;
      geometry?: Record<string, any>;
      illustration?: TaskIllustrationSpec;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
    }

  // 4. Interactive Sandbox / Engine Step
  | {
      type: 'block_interactive_sandbox' | 'sandbox';
      id?: string;
      title?: string;
      engineId: string;
      config: Record<string, any>;
      engineConfig?: Record<string, any>;
      storyContext?: {
        location?: string;
        characterId?: string;
        characterName?: string;
        introLine?: string;
      };
      tasks?: Array<{
        id?: string;
        prompt?: string;
        difficulty?: 'scaffold' | 'core' | 'extension';
        params?: Record<string, any>;
        expected?: unknown;
        hint?: string;
        sampleHint?: string;
        options?: Array<string | number>;
      }>;
      completionMode?: 'freeze_confirm' | 'auto_advance';
      instruction: string;
      blockRoleTag?: BlockRoleTag;
      sandboxPalette?: SandboxPaletteMode;
      optional?: boolean;
      isExternalGame?: boolean;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
    }

  // 5. Recognition Quiz Step / Block
  | {
      type: 'block_recognition_quiz';
      id?: string;
      question?: string;
      prompt?: string;
      options: Array<string | QuizOptionObj>;
      correctIndex: number;
      correctIndices?: number[];
      multiSelect?: boolean;
      explanation?: string;
      feedbackSuccess?: string;
      feedbackFail?: string;
      codeSnippet?: string;
      codeLanguage?: string;
      blueprintId?: string;
      blueprint?: Record<string, any>;
      geometry?: Record<string, any>;
      illustration?: TaskIllustrationSpec;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
    }

  // 6. Notebook Manual / Blueprint Task
  | {
      type: 'block_notebook_task';
      id?: string;
      title?: string;
      notebookPrompt?: string;
      prompt?: string;
      scaffoldTemplate?: string;
      inputFieldKey?: string;
      expectedValue?: number | string;
      unit?: string;
      correctAnswer?: number | string;
      answerTolerance?: number;
      hint?: string;
      hints?: BlockHintItem[];
      blueprintId?: string;
      blueprint?: Record<string, any>;
      geometry?: Record<string, any>;
      illustration?: TaskIllustrationSpec;
      blueprintMode?: 'progressive' | 'reference' | 'audit';
      targetField?: string;
      calculationSteps?: BlueprintCalculationStep[];
      codeSnippet?: string;
      codeLanguage?: string;
      copilotAdvice?: string;
      answerMode?: AnswerMode;
      answerFormatHint?: string;
      inputPlaceholder?: string;
      answerUnit?: string | string[];
      unitPolicy?: UnitPolicy;
      answerFields?: AnswerFieldSpec[];
      answerOrder?: AnswerOrderMode;
      expressionCheck?: ExpressionCheckSpec;
      reward?: { wood: number; stone: number; energy: number };
    }

  // 7. Independent / Boss Challenge Task
  | {
      type: 'block_boss_challenge';
      id?: string;
      title?: string;
      contextStory?: string;
      notebookPrompt?: string;
      instruction?: string;
      engineId?: string;
      engineConfig?: Record<string, any>;
      validation?: any;
      expected?: number | string;
      unit?: string;
      correctAnswer?: number | string;
      answerTolerance?: number;
      hint?: string;
      hints?: BlockHintItem[];
      blueprintId?: string;
      blueprint?: Record<string, any>;
      geometry?: Record<string, any>;
      blueprintMode?: 'progressive' | 'reference' | 'audit';
      targetField?: string;
      calculationSteps?: BlueprintCalculationStep[];
      codeSnippet?: string;
      codeLanguage?: string;
      copilotAdvice?: string;
      reactionZones?: ReactionZone[];
      answerMode?: AnswerMode;
      answerFormatHint?: string;
      inputPlaceholder?: string;
      answerUnit?: string | string[];
      unitPolicy?: UnitPolicy;
      answerFields?: AnswerFieldSpec[];
      answerOrder?: AnswerOrderMode;
      expressionCheck?: ExpressionCheckSpec;
      blockRoleTag?: BlockRoleTag;
      sandboxPalette?: SandboxPaletteMode;
      optional?: boolean;
      isExternalGame?: boolean;
      reward?: { wood: number; stone: number; energy: number };
    }

  // 8. Somatic Pause / Relaxation Step
  | {
      type: 'block_somatic_pause' | 'somatic_break';
      id?: string;
      activity?: 'vocal_humming' | 'double_sigh' | 'muscle_squeeze' | 'eye_eight' | 'vowel_sound_flow' | string;
      activityId?: 'vocal_humming' | 'double_sigh' | 'muscle_squeeze' | 'eye_eight' | 'vowel_sound_flow' | string;
      scenarioId?: string;
      scenarioCategory?: string;
      durationSec?: number;
      duration?: number;
      guideVoiceText?: string;
      inhaleSec?: number;
      holdSec?: number;
      exhaleSec?: number;
      restSec?: number;
      cues?: string[];
      copilotAdvice?: string;
    }

  // 8.5 Interactive Text Marking (Deferred Check)
  | {
      type: 'block_text_marking';
      id?: string;
      title?: string;
      prompt: string;
      sentence: string;
      availableTools: string[];
      toleranceMode?: 'exact' | 'partial';
      targetTokens?: Array<{ index: number; word: string; role: string }>;
      explanation?: string;
      hint?: string;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
      reward?: { wood: number; stone: number; energy: number };
    }

  // 8.6 Logical Audit & Critical Evaluation of Blueprint/Data
  | {
      type: 'block_logic_review';
      id?: string;
      title?: string;
      scenarioPrompt: string;
      claimedLabel?: string;
      claimedValue?: number | string;
      blueprintId?: string;
      blueprint?: Record<string, any>;
      geometry?: Record<string, any>;
      expectedVerdict: 'already_solved' | 'error_found' | 'missing_data';
      verdictOptions?: Array<{ id: 'already_solved' | 'error_found' | 'missing_data'; label: string }>;
      followUpQuestion?: string;
      followUpAnswer?: number | string;
      followUpUnit?: string;
      explanation?: string;
      hint?: string;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
      answerMode?: AnswerMode;
      answerFormatHint?: string;
      inputPlaceholder?: string;
      answerUnit?: string | string[];
      unitPolicy?: UnitPolicy;
      answerFields?: AnswerFieldSpec[];
      answerOrder?: AnswerOrderMode;
      expressionCheck?: ExpressionCheckSpec;
      reward?: { wood: number; stone: number; energy: number };
    }

  // 8.7 Cloze / Fill-in-the-blanks in context
  | {
      type: 'block_cloze_fill';
      id?: string;
      title?: string;
      prompt?: string;
      templateText: string;
      wordBank?: string[];
      distractors?: string[];
      inputMode?: 'bank' | 'typing' | 'hybrid';
      codeSnippet?: string;
      codeLanguage?: string;
      explanation?: string;
      hint?: string;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
      reward?: { wood: number; stone: number; energy: number };
    }

  // 8.8 Accessible Two-Step Matching Pairs
  | {
      type: 'block_matching_pairs';
      id?: string;
      title?: string;
      prompt?: string;
      pairs: Array<{ id?: string; left: string; right: string }>;
      distractorRight?: string[];
      explanation?: string;
      hint?: string;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
      reward?: { wood: number; stone: number; energy: number };
    }

  // 8.9 Keyboard & Button Ordering Sequence
  | {
      type: 'block_ordering_sequence';
      id?: string;
      title?: string;
      prompt?: string;
      items: string[];
      directionLabel?: string;
      explanation?: string;
      hint?: string;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
      reward?: { wood: number; stone: number; energy: number };
    }

  // 8.10 Critical & Data Literacy Bias Detector
  | {
      type: 'block_bias_detector';
      id?: string;
      title?: string;
      headline?: string;
      claimText: string;
      seriesLabels?: string[];
      values?: number[];
      truncatedMin?: number;
      honestMin?: number;
      maxVal?: number;
      unit?: string;
      sampleSize?: number;
      biasOptions?: string[];
      expectedBiases?: string[];
      explanation?: string;
      hint?: string;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
      reward?: { wood: number; stone: number; energy: number };
    }

  // 8.11 Non-Linear Branching Decision Simulation
  | {
      type: 'block_branching_decision';
      id?: string;
      title?: string;
      situationTag?: string;
      scenarioPrompt: string;
      initialMetrics?: Record<string, number>;
      metricLabels?: Record<string, string>;
      choices: Array<{
        id: string;
        label: string;
        nextStepId?: string;
        outcomeText: string;
        isOptimal?: boolean;
        effects?: Record<string, number>;
      }>;
      isEnding?: boolean;
      summaryTitle?: string;
      explanation?: string;
      hint?: string;
      hints?: BlockHintItem[];
      copilotAdvice?: string;
      reward?: { wood: number; stone: number; energy: number };
    }

  // 9. Legacy Task Reference Step
  | {
      type: 'task_ref';
      id?: string;
      taskId: string;
      storyWrapper?: {
        intro?: string;
        winText?: string;
      };
    }

  // 10. Legacy World Event Step
  | {
      type: 'world_event';
      id?: string;
      mutationKey: string;
    };

export interface StoryBlockAudioTrackMeta {
  title?: string;
  url?: string;
  codec?: string;
  sizeKb?: number;
  timecodes?: Array<{ sec: number; label: string }>;
}

export interface StoryBlockMeta {
  vars?: Record<string, any>;
  copilotHint?: string;
  reactionZones?: ReactionZone[];
  audioTrack?: StoryBlockAudioTrackMeta;
  conceptId?: string;
  conceptLabel?: string;
  blockRoleTag?: BlockRoleTag;
  sandboxPalette?: SandboxPaletteMode;
  difficultyTier?: DifficultyTier;
  difficultyProfiles?: Partial<Record<DifficultyTier, Record<string, any>>>;
  generatorSpecs?: GeneratorSpec;
  inverseVariants?: InverseVariantSpec[];
  distractorSpecs?: DistractorSpec[];
  domainGenerator?: DomainGeneratorSpec;
  taskPool?: Array<Record<string, any>>;
  theoryRefId?: string;
  regenerateOnRetry?: boolean;
  diagnosticTraps?: DiagnosticTrap[];
  nextBlockId?: string;
  graphPosition?: { x: number; y: number };
  microEligible?: boolean;
  associativeHook?: string;
  anchorVisualHint?: string;
  microSummary?: string;
  reflectionSummary?: ReflectionSummarySpec;
  depthMode?: 'support' | 'standard' | 'challenge';
  keepsake?: KeepsakeDefinition;
  keepsakeId?: string;
}

export type TaskIllustrationKind = 'svg_preset' | 'image' | 'canvas_static';
export type TaskIllustrationPreset =
  | 'fraction_circle'
  | 'fraction_bar'
  | 'balance_scale'
  | 'number_jump';
export type TaskIllustrationPlacement = 'above_input' | 'side' | 'subtle_bg';
export type TaskIllustrationAmbientEffect = 'none' | 'pulse_highlight';

export interface TaskIllustrationSpec {
  kind: TaskIllustrationKind;
  preset?: TaskIllustrationPreset;
  params?: Record<string, string | number | boolean>;
  src?: string;
  alt?: string;
  caption?: string;
  placement?: TaskIllustrationPlacement;
  ambientEffect?: TaskIllustrationAmbientEffect;
  collapsible?: boolean;
}

export type StoryBlock = StoryBlockRaw & StoryBlockMeta;

export type QuestStep = StoryBlock;

export interface CampaignQuest {
  id: string;
  title: string;
  regionId: string;
  description: string;
  vars?: Record<string, any>;
  steps: QuestStep[];
}
