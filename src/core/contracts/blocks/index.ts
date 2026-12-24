import { z } from 'zod';
import {
  BlockAnchorFactSchema,
  BlockDialogueSchema,
  BlockSomaticPauseSchema,
  BlockTheoryRuleSchema,
} from './contentBlocks.schema';
import {
  BlockBossChallengeSchema,
  BlockNotebookTaskSchema,
  BlockRecognitionQuizSchema,
} from './mathScienceBlocks.schema';
import {
  BlockClozeFillSchema,
  BlockInteractiveSandboxSchema,
  BlockTextMarkingSchema,
} from './interactiveEngineBlocks.schema';
import {
  BlockBiasDetectorSchema,
  BlockBranchingDecisionSchema,
  BlockLogicReviewSchema,
  BlockMatchingPairsSchema,
  BlockOrderingSequenceSchema,
} from './assessmentBlocks.schema';

export * from './base.schema';
export * from './contentBlocks.schema';
export * from './mathScienceBlocks.schema';
export * from './interactiveEngineBlocks.schema';
export * from './assessmentBlocks.schema';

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
