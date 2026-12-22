import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import { VarMap } from '../../../core/vars/var-engine';
import type { DomainGeneratedScope } from '../../../core/vars/domainGenerators';
import { ResolvedDensityMode } from '../../../core/state/useLayoutPrefsStore';
import { TextLensMode } from '../TextLensSwitch';

export interface StepFeedbackState {
  stepIndex: number;
  isError: boolean;
  text: string;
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
  unlockedKeysRaw: string;
  verdictDraft: string;
  sandboxState?: Record<string, any>;
  stepFeedback: StepFeedbackState | null;
  profileSeed: string;
  variantNonce: number;
  recommendedTier?: 'scaffold' | 'core' | 'extension';
  needsFreshRetest?: boolean;
  isFreshRetestActive?: boolean;
  previewMode?: boolean;
  matchedMicroAnchor?: MicroAnchorSpec;
  suppressAnchorBanner?: boolean;
  onSetInputDraft: (blockId: string, val: string | number) => void;
  onUpdateSandboxState?: (key: string, value: any) => void;
  onSetStepFeedback: (fb: StepFeedbackState | null) => void;
  onBumpVariantNonce: () => void;
  onTriggerFreshRetest?: (blockId: string) => void;
  onFocusStep: (idx: number) => void;
  onAdvance: (stepIndex: number, blockId: string, targetStepId?: string) => void;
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
  onAddTraitPoints: (trait: any, pts: number) => void;
  onCompleteTask: (
    blockId: string,
    reward: any,
    label?: string,
    variantMeta?: { variantNonce?: number; hasVars?: boolean }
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
  sandboxState: Record<string, any>;
  localFeedback: StepFeedbackState | null;
  resolvedVars: VarMap;
  domainDistractors?: DomainGeneratedScope['generatedDistractors'];
  hasBlockVars: boolean;
  variantNonce: number;
  recommendedTier: 'scaffold' | 'core' | 'extension';
  syntheticScaffoldTip?: string;
  maxWrongOptions?: number;
  maxBankDistractors?: number;
  isInverseActive?: boolean;
  needsFreshRetest: boolean;
  isFreshRetestActive: boolean;
  resetSignal: string;
  previewMode: boolean;
  onSetInputDraft: (blockId: string, val: string | number) => void;
  onUpdateSandboxState: (key: string, value: any) => void;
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
  onAddTraitPoints: (trait: any, pts: number) => void;
  onCompleteTask: StepBlockCardProps['onCompleteTask'];
  onPlaySuccess: () => void;
  onPlayError: () => void;
}
