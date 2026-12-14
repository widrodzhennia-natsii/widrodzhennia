import type { BlockRoleTag, SandboxPaletteMode } from './campaign.contract';

export type MicroFeedCategoryId =
  | 'uk_vocab'
  | 'foreign_vocab'
  | 'rule_anchors'
  | 'facts_dates'
  | 'custom_topic';

export type MicroExportResolutionScale = 'compact' | 'standard' | 'hd';

export type MicroFrameKind =
  | 'associative_anchor'
  | 'express_concept'
  | 'quick_check'
  | 'micro_cloze_input'
  | 'touch_micro'
  | 'micro_sandbox'
  | 'vocabulary_card';

export type MicroFeedSourceOrigin =
  | 'manual_yaml_anchor'
  | 'extracted_scenario'
  | 'fsrs_due'
  | 'misconception_repair'
  | 'interdisciplinary_seed'
  | 'vocabulary_pack'
  | 'dictionary_entry';

export type MicroIllustrationId =
  | 'bird_cafe'
  | 'fraction_pie'
  | 'olga_scroll'
  | 'leaf_sun'
  | 'ski_pressure';

export type MicroComicEmote = 'idea' | 'sweat' | 'question' | 'joy';
export type MicroComicSceneType = 'angle_humor' | 'pendulum_motion' | 'dialogue_sequence';

export interface MicroComicKeyframe {
  label: string;
  paramLabel: string;
  paramValue: number;
  unit: string;
  bubbleText: string;
  emote?: MicroComicEmote;
  durationMs: number;
}

export interface MicroComicSceneSpec {
  sceneType: MicroComicSceneType;
  isPlayfulHumor?: boolean;
  speaker: string;
  avatar: string;
  defaultEmote?: MicroComicEmote;
  keyframes: MicroComicKeyframe[];
}

export type MicroFeedLaunchMode = 'manual_only' | 'auto_on_app_launch';
export type MicroFeedFocusMode = 'balanced' | 'new_systemic' | 'fsrs_review' | 'anchors_only';
export type MicroFeedGradeMode = 'follow_active_door' | 'manual';
export type MicroFeedTopicOrderMode = 'mixed_topics' | 'single_topic_chain' | 'selected_topic';
export type MicroFeedContentSourceMode =
  | 'all'
  | 'custom_and_seeds'
  | 'scenarios_and_custom'
  | 'custom_only';

export interface MicroFeedPresetConfig {
  focusMode: MicroFeedFocusMode;
  topicOrderMode: MicroFeedTopicOrderMode;
  contentSourceMode: MicroFeedContentSourceMode;
  selectedRoleTags: BlockRoleTag[];
  selectedCategories: MicroFeedCategoryId[];
  cardsPerLaunchSession: number;
  includeSandboxStubs: boolean;
  showPaceTimer: boolean;
  paceSecondsPerSlide: number;
  exportResolutionScale?: MicroExportResolutionScale;
  showLongPreparedTexts?: boolean;
  enableAnimatedComicCards?: boolean;
}

export interface MicroFeedPreset {
  id: string;
  name: string;
  description?: string;
  isBuiltIn?: boolean;
  config: MicroFeedPresetConfig;
  createdAt?: number;
}

export interface MicroVocabularyPayload {
  word: string;
  langCode: string;
  transcriptionOrStress?: string;
  meaning: string;
  usageExample?: string;
  synonymsOrNotes?: string;
  practiceMode: 'flip_reveal' | 'choice_meaning' | 'assemble_word';
  choiceOptions?: string[];
  correctChoiceIndex?: number;
  syllablesOrParts?: string[];
}

export interface MicroCardPackItem {
  id: string;
  kind: 'vocabulary_card' | 'associative_anchor' | 'quick_check';
  title: string;
  associativeHook?: string;
  explanation?: string;
  vocabulary?: MicroVocabularyPayload;
  miniCheck?: MicroAnchorMiniCheckSpec;
}

export interface MicroCardPack {
  id: string;
  title: string;
  description?: string;
  category: MicroFeedCategoryId;
  scope: 'global_category' | 'grade_subject';
  langCode?: string;
  gradeId?: string;
  subjectId?: string;
  isEnabled: boolean;
  items: MicroCardPackItem[];
  createdAt: number;
  updatedAt: number;
}

export interface LexiconLicenseMeta {
  sourceName: string;
  licenseId: string;
  url?: string;
}

export type MicroDictionaryKind = 'orthographic' | 'explanatory' | 'phraseology' | 'foreign';
export type LexiconFrequencyBand = 'core' | 'school' | 'extended';

export interface StoredDictionaryEntry {
  id: string;
  packId: string;
  kind: MicroDictionaryKind;
  langCode: string;
  category: MicroFeedCategoryId;
  word: string;
  normalizedWord: string;
  stressOrTranscription?: string;
  stressIndices?: number[];
  partOfSpeech?: string;
  meaning: string;
  example?: string;
  synonymsOrNotes?: string;
  frequencyBand?: LexiconFrequencyBand;
  licenseMeta?: LexiconLicenseMeta;
  updatedAt: number;
}

export interface LexiconPackManifest {
  id: string;
  title: string;
  langCode: string;
  dictKind: MicroDictionaryKind;
  category: MicroFeedCategoryId;
  version: string;
  totalEntries: number;
  licenseMeta: LexiconLicenseMeta;
  chunks?: string[];
}

export interface MicroAnchorMiniCheckSpec {
  question: string;
  options?: string[];
  correctIndex?: number;
  expectedAnswer?: string;
  explanation?: string;
  vars?: Record<string, unknown>;
}

export interface MicroAnchorSpec {
  id?: string;
  title: string;
  targetConceptId?: string;
  estimatedSec?: number;
  associativeHook: string;
  anchorVisualHint?: string;
  illustrationKind?: MicroIllustrationId;
  explanation?: string;
  miniCheck?: MicroAnchorMiniCheckSpec;
  sourceStepId?: string;
  category?: MicroFeedCategoryId;
}

export interface CustomMicroSlide {
  id: string;
  gradeId: string;
  gradeLabel?: string;
  subjectId?: string;
  subjectTitle?: string;
  chapterId?: string;
  chapterTitle?: string;
  category?: MicroFeedCategoryId;
  packId?: string;
  title: string;
  associativeHook: string;
  explanation: string;
  formulaText?: string;
  illustrationKind?: MicroIllustrationId;
  estimatedSec: number;
  miniCheck?: MicroAnchorMiniCheckSpec;
  createdAt: number;
  updatedAt: number;
}

export interface MicroQuickCheckInteraction {
  kind: 'quick_check';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  isBinaryDuel?: boolean;
  diagnosticTraps?: Array<{
    optionIndex?: number;
    matchAnswer?: string | number;
    misconceptionTag: string;
    feedback: string;
  }>;
  vars?: Record<string, unknown>;
  hasVarRegen?: boolean;
}

export interface MicroClozeInteraction {
  kind: 'micro_cloze_input';
  prompt: string;
  templateText: string;
  expectedAnswer: string;
  chips: string[];
  unit?: string;
  explanation: string;
  vars?: Record<string, unknown>;
  hasVarRegen?: boolean;
}

export interface MicroSandboxInteraction {
  kind: 'micro_sandbox';
  engineId: string;
  instruction: string;
  config: Record<string, unknown>;
  sandboxPalette?: SandboxPaletteMode;
  quickOptions?: string[];
  expectedQuickIndex?: number;
}

export type MicroTouchMode =
  | 'stress_tap'
  | 'punctuation_tap'
  | 'token_mark_tap'
  | 'ortho_toggle_tap'
  | 'svg_fraction_tap'
  | 'svg_axis_drag'
  | 'pair_canvas';

export interface MicroTouchTokenItem {
  text: string;
  targetRole: string | null;
  joinWithNext?: boolean;
}

export interface MicroTouchOrthoSegment {
  text: string;
  options?: string[];
  correctOption?: string;
}

export interface MicroTouchPairItem {
  id: string;
  left: string;
  right: string;
}

export interface MicroTouchInteraction {
  kind: 'touch_micro';
  mode: MicroTouchMode;
  prompt: string;
  explanation: string;
  /** stress_tap: full lowercase/mixed word & 0-based index of stressed vowel character */
  stressWord?: {
    word: string;
    stressCharIndex: number;
  };
  /** punctuation_tap: word tokens and gap index (after token[i]) -> expected mark */
  punctuationData?: {
    tokens: string[];
    gapAnswers: Record<number, string>;
    availableMarks: string[];
  };
  /** token_mark_tap: sentence syntax or morpheme marking */
  tokenMarkingData?: {
    tokens: MicroTouchTokenItem[];
    tools: Array<{ id: string; label: string; preview: string }>;
  };
  /** ortho_toggle_tap: segments inside word/phrase with tappable letter slots */
  orthoData?: {
    segments: MicroTouchOrthoSegment[];
  };
  /** svg_fraction_tap: shade targetNum of den parts directly on SVG */
  fractionData?: {
    targetNum: number;
    den: number;
    initialNum?: number;
    shape: 'pie' | 'bar';
  };
  /** svg_axis_drag: drag or tap marker on SVG number line to hit target */
  axisData?: {
    min: number;
    max: number;
    start: number;
    target: number;
    step?: number;
  };
  /** pair_canvas: match left words/terms with right meanings by tapping pairs */
  pairData?: {
    pairs: MicroTouchPairItem[];
  };
}

export interface MicroAnchorRecallInteraction {
  kind: 'self_recall';
  prompt: string;
  revealText: string;
  actionLabel: string;
}

export interface MicroVocabularyInteraction {
  kind: 'vocabulary_card';
  vocabulary: MicroVocabularyPayload;
}

export type MicroFrameInteraction =
  | MicroQuickCheckInteraction
  | MicroClozeInteraction
  | MicroTouchInteraction
  | MicroSandboxInteraction
  | MicroAnchorRecallInteraction
  | MicroVocabularyInteraction;

export interface MicroRecordedAction {
  offsetMs: number;
  actionType:
    | 'reveal_note'
    | 'reveal_anchor'
    | 'vocab_flip'
    | 'vocab_choice'
    | 'vocab_assemble'
    | 'quiz_pick'
    | 'cloze_submit'
    | 'touch_step'
    | 'widget_param'
    | 'comic_step'
    | 'fsrs_rate';
  label: string;
  value?: string | number;
  passed?: boolean;
  widgetType?: string;
  paramKey?: string;
  paramSnapshot?: Record<string, number>;
}

export interface MicroFrame {
  id: string;
  kind: MicroFrameKind;
  origin: MicroFeedSourceOrigin;
  gradeId: string;
  gradeLabel: string;
  subjectId: string;
  subjectTitle: string;
  subjectCategory?: string;
  chapterId: string;
  chapterIndex: number;
  chapterTitle: string;
  stepIndex?: number;
  conceptId?: string;
  conceptLabel?: string;
  chainId?: string;
  chainOrder?: number;
  chainTotal?: number;
  estimatedSec: number;
  headline: string;
  associativeHook: string;
  bodyText: string;
  fullBodyText?: string;
  formulaText?: string;
  illustrationKind?: MicroIllustrationId;
  comicScene?: MicroComicSceneSpec;
  inlineWidgetMarkup?: string;
  fullInlineWidgetMarkup?: string;
  stepHighlights?: string[];
  srsTermId?: string;
  blockRoleTag?: BlockRoleTag;
  category?: MicroFeedCategoryId;
  packId?: string;
  interaction: MicroFrameInteraction;
  rewardSignature?: string;
}

export interface MicroFeedCheckAttemptDetails {
  selectedOptionIndex?: number;
  submittedRaw?: string | number;
  expectedAnswer?: string | number;
  responseMs?: number;
}

export interface MicroAnchorChain {
  chainId: string;
  gradeId: string;
  subjectId: string;
  chapterId: string;
  chapterTitle: string;
  frames: MicroFrame[];
}

export interface MicroFeedDeckOptions {
  targetGradeIds: string[];
  subjectCategoryFilter?: string[];
  subjectIdFilter?: string;
  chapterIdFilter?: string;
  roleTagFilter?: BlockRoleTag[];
  categoryFilter?: MicroFeedCategoryId[];
  packIdFilter?: string[];
  focusMode: MicroFeedFocusMode;
  topicOrderMode?: MicroFeedTopicOrderMode;
  contentSourceMode?: MicroFeedContentSourceMode;
  includeSandboxStubs?: boolean;
  customSlides?: CustomMicroSlide[];
  customPacks?: MicroCardPack[];
  count: number;
  preferSystemicChains: boolean;
  nowMs?: number;
  variantNonce?: number;
  includeSeedsFallback?: boolean;
  showLongPreparedTexts?: boolean;
  enableAnimatedComicCards?: boolean;
  enablePlayfulComicHumor?: boolean;
}

export interface StoredMicroFeedProgress {
  frameId: string;
  gradeId: string;
  subjectId: string;
  chapterId: string;
  conceptId?: string;
  chainId?: string;
  origin: MicroFeedSourceOrigin;
  seenCount: number;
  completedInteractiveCount: number;
  lastOutcome: 'viewed' | 'anchor_saved' | 'check_passed' | 'check_missed';
  lastSeenAt: number;
  cooldownUntil: number;
}
