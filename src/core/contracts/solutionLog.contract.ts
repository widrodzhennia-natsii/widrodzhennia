import type { TaskIllustrationSpec } from './campaign.contract';
import type { ReflectionSummarySpec } from './canvasGame.contract';

export type SolutionLogSourceKind =
  | 'story_task'
  | 'mini_game_round'
  | 'generated_variant'
  | 'arena_round';

export type SolutionLogViewMode = 'business' | 'story' | 'adventure';

export interface SolutionStoryContext {
  location?: string;
  characterName?: string;
  roleLine?: string;
  illustrationRef?: string;
  illustration?: TaskIllustrationSpec;
}

export interface GameRoundLogItem {
  roundIndex: number;
  promptText: string;
  userAnswer: string;
  expectedAnswer: string;
  wrongAttempts?: string[];
  attempts: number;
  firstTry: boolean;
  hintUsed?: boolean;
  practicalOutcome?: string;
  storyNote?: string;
}

export interface SolutionLogEntry {
  id: string;
  timestamp: number;
  gradeId: string;
  subjectId: string;
  questId: string;
  questTitle: string;
  stepId: string;
  stepIndex?: number;
  variantKey: string;
  sourceKind: SolutionLogSourceKind;
  promptText: string;
  userAnswer: string;
  wrongAttempts: string[];
  expectedAnswer: string;
  attempts: number;
  firstTry: boolean;
  hintLevelUsed?: number;
  storyContext?: SolutionStoryContext;
  practicalOutcome?: string;
  practicalTotals?: Record<string, string | number>;
  reflectionSummary?: ReflectionSummarySpec;
  awardedResources?: {
    wood: number;
    stone: number;
    energy: number;
  };
}
