import { StoryBlock } from '../../../core/contracts/campaign.contract';
import type { ReflectionSummarySpec } from '../../../core/contracts/canvasGame.contract';
import { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import type {
  GameRoundLogItem,
  SolutionLogSourceKind,
  SolutionStoryContext,
} from '../../../core/contracts/solutionLog.contract';
import { VarMap } from '../../../core/vars/var-engine';
import type { DomainGeneratedScope } from '../../../core/vars/domainGenerators';
import { ResolvedDensityMode } from '../../../core/state/useLayoutPrefsStore';
import type { DepthMode } from '../../../core/state/comfort/comfortTypes';
import { TextLensMode } from '../TextLensSwitch';

export interface StepFeedbackState {
  stepIndex: number;
  isError: boolean;
  text: string;
}

export interface TaskCompletionLogMeta {
  sourceKind?: SolutionLogSourceKind;
  promptText?: string;
  userAnswer?: string;
  expectedAnswer?: string;
  wrongAttempts?: string[];
  storyContext?: SolutionStoryContext;
  practicalOutcome?: string;
  practicalTotals?: Record<string, string | number>;
  reflectionSummary?: ReflectionSummarySpec;
  roundsLog?: GameRoundLogItem[];
  score?: number;
  missedItems?: string[];
}

export interface StepBlockCardProps {
  questId: string;
  subjectId?: string;
  gradeId?: string;
  questTitle?: string;
  rawStep: StoryBlock;
  stepIndex: number;
  totalSteps: number;
  isCurrent: boolean;
  effectiveDensity: ResolvedDensityMode;
  bookPageMode?: boolean;
  autoPlayDialoguesInDoc: boolean;
  activeLens: TextLensMode;
  nearestTheoryStepIndex: number | null;
  inputValue: string;
  isCompleted: boolean;
  isDeferred?: boolean;
  attemptErrorsCount?: number;
  unlockedKeysRaw: string;
  verdictDraft: string;
  sandboxState?: Record<string, unknown>;
  stepFeedback: StepFeedbackState | null;
  profileSeed: string;
  variantNonce: number;
  recommendedTier?: 'scaffold' | 'core' | 'extension';
  depthMode?: DepthMode;
  needsFreshRetest?: boolean;
  isFreshRetestActive?: boolean;
  previewMode?: boolean;
  matchedMicroAnchor?: MicroAnchorSpec;
  suppressAnchorBanner?: boolean;
  onSetInputDraft: (blockId: string, val: string | number) => void;
  onUpdateSandboxState?: (key: string, value: unknown) => void;
  onSetStepFeedback: (fb: StepFeedbackState | null) => void;
  onBumpVariantNonce: () => void;
  onTriggerFreshRetest?: (blockId: string) => void;
  onFocusStep: (idx: number) => void;
  onAdvance: (stepIndex: number, blockId: string, targetStepId?: string) => void;
  onDeferStep?: (stepIndex: number, blockId: string) => void;
  onSkipStep?: (stepIndex: number) => void;
  onJumpToTheory: (fromIndex: number, theoryRefId?: string) => void;
  onOpenHint: (
    blockId: string,
    step: StoryBlock,
    nearestTheoryIdx: number | null,
    mode?: 'standard' | 'captcha' | 'alternatives',
    vars?: VarMap
  ) => void;
  onWrongAttempt: (
    blockId: string,
    step: StoryBlock,
    nearestTheoryIdx: number | null,
    sig: string,
    vars?: VarMap
  ) => void;
  onCorrectAttempt: (blockId: string) => void;
  onAddResilienceXp: (xp: number) => void;
  onAddTraitPoints: (trait: string, pts: number) => void;
  onCompleteTask: (
    blockId: string,
    reward: Partial<{ wood: number; stone: number; energy: number }>,
    label?: string,
    variantMeta?: { variantNonce?: number; hasVars?: boolean },
    logMeta?: TaskCompletionLogMeta
  ) => void;
  onPlaySuccess: () => void;
  onPlayError: () => void;
}

export interface ResolvedBlockContext {
  questId: string;
  subjectId?: string;
  gradeId?: string;
  questTitle?: string;
  blockId: string;
  stepIndex: number;
  isLast: boolean;
  isCurrent: boolean;
  isStacked: boolean;
  hideInlineNextCta: boolean;
  effectiveDensity: ResolvedDensityMode;
  bookPageMode: boolean;
  autoPlayDialoguesInDoc: boolean;
  activeLens: TextLensMode;
  nearestTheoryStepIndex: number | null;
  inputValue: string;
  isCompleted: boolean;
  unlockedKeysRaw: string;
  verdictDraft: string;
  sandboxState: Record<string, unknown>;
  localFeedback: StepFeedbackState | null;
  resolvedVars: VarMap;
  domainDistractors?: DomainGeneratedScope['generatedDistractors'];
  hasBlockVars: boolean;
  variantNonce: number;
  recommendedTier: 'scaffold' | 'core' | 'extension';
  depthMode: DepthMode;
  syntheticScaffoldTip?: string;
  maxWrongOptions?: number;
  maxBankDistractors?: number;
  isInverseActive?: boolean;
  needsFreshRetest: boolean;
  isFreshRetestActive: boolean;
  resetSignal: string;
  previewMode: boolean;
  onSetInputDraft: (blockId: string, val: string | number) => void;
  onUpdateSandboxState: (key: string, value: unknown) => void;
  onSetStepFeedback: (fb: StepFeedbackState | null) => void;
  onBumpVariantNonce: () => void;
  onTriggerFreshRetest: () => void;
  onFocusStep: (idx: number) => void;
  onStepAdvance: () => void;
  onBranchAdvance: (targetStepId?: string) => void;
  onStepJumpTheory: () => void;
  onJumpToTheoryById: (theoryRefId?: string) => void;
  onOpenHint: StepBlockCardProps['onOpenHint'];
  onStepHint: (mode?: 'standard' | 'captcha' | 'alternatives') => void;
  onWrongAttempt: StepBlockCardProps['onWrongAttempt'];
  onStepWrong: (sig: string) => void;
  onCorrectAttempt: (blockId: string) => void;
  onAddResilienceXp: (xp: number) => void;
  onAddTraitPoints: (trait: string, pts: number) => void;
  onCompleteTask: StepBlockCardProps['onCompleteTask'];
  onPlaySuccess: () => void;
  onPlayError: () => void;
}
