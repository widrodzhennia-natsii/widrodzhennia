import type { CvdMode } from '../../../core/state/comfort/comfortTypes';
import type { ThemeMode } from '../../../core/state/useThemeStore';

export type ArenaDifficultyTier = 'adaptive' | 'resilience_arena';

export type ArenaColorSchemeMode =
  | 'system_neutral'
  | 'series_uniform'
  | 'difficulty_coded'
  | 'difficulty_swapped'
  | 'round_alternation';

export type ArenaToneId =
  | 'neutral'
  | 'series'
  | 'calm_adaptive'
  | 'challenge_arena'
  | 'cycle_1'
  | 'cycle_2'
  | 'cycle_3'
  | 'cycle_4';

export type ArenaBorderPattern = 'solid' | 'dashed' | 'double' | 'dotted';

export interface ArenaThemeContext {
  themeMode?: ThemeMode;
  cvdMode?: CvdMode;
  highContrast?: boolean;
  isMono?: boolean;
}

export interface ArenaResolvedCardPalette {
  tone: ArenaToneId;
  mode: ArenaColorSchemeMode;
  visualTierSource: 'neutral' | 'series' | 'adaptive' | 'resilience_arena' | 'cycle';
  cycleIndex: number | null;
  borderPattern: ArenaBorderPattern;
  shapeMarker: string;
  badgeText: string;
  isSwappedVisual: boolean;
  isSeriesUniform: boolean;
  deemphasisToDualCoding: boolean;
  dataAttributes: {
    'data-arena-tone': ArenaToneId;
    'data-arena-mode': ArenaColorSchemeMode;
    'data-arena-border': ArenaBorderPattern;
    'data-arena-monochrome': 'true' | 'false';
  };
}

export interface ArenaColorSchemeOption {
  mode: ArenaColorSchemeMode;
  label: string;
  shortTag: string;
  description: string;
}

export interface ArenaPracticeLogEntry {
  caseId: string;
  mode: ArenaColorSchemeMode;
  difficultyTier: ArenaDifficultyTier;
  solvedAtIso: string;
  hitTrap?: boolean;
  solvedCleanly?: boolean;
  rewardedPoints?: number;
}

export interface ArenaPracticeLog {
  version: 1;
  lastMode: ArenaColorSchemeMode;
  solvedByMode: Record<ArenaColorSchemeMode, string[]>;
  history: ArenaPracticeLogEntry[];
  /** Unique caseIds that have already granted their first-solve full reward. */
  rewardedCaseIds?: string[];
  /** Daily limited mode bonus keys in format `YYYY-MM-DD::mode`. */
  dailyModeBonusKeys?: string[];
  /** Cumulative trap avoidance & hit counts for resilience analytics. */
  trapsAvoidedCount?: number;
  trapsHitCount?: number;
  /** Total completed stepped series in Arena. */
  seriesCompletedCount?: number;
}

export interface ResilienceArenaChallengeSpec {
  id: string;
  difficultyTier: ArenaDifficultyTier;
}

export type ArenaViewMode = 'series' | 'overview';

export type ArenaSeriesFormat = 'mix_4' | 'numeric_focus' | 'high_focus';

export interface ArenaSeriesFormatOption {
  id: ArenaSeriesFormat;
  label: string;
  shortLabel: string;
  description: string;
}

export interface ArenaRoundOutcome {
  caseId: string;
  title: string;
  kind: 'choice' | 'numeric_input' | 'multi_step' | 'engine_drill';
  difficultyTier: ArenaDifficultyTier;
  solvedCleanly: boolean;
  hitTrap: boolean;
  attempts: number;
  paletteTone: ArenaToneId;
}

export interface ArenaRoundCareSummary {
  scenarioId: string;
  slotKind: 'eye_rest' | 'somatic_body' | 'voice_speech' | 'breath_or_brain';
  title: string;
  isEarlyClose: boolean;
}

