/**
 * Contract for subject-colocated and externally imported HTML5/Canvas games.
 * Keeps games safely isolated inside `<iframe sandbox="allow-scripts">` while sharing
 * theme tokens and lesson completion callbacks with the host platform.
 */

import type { EnginePaletteMode, EngineRole, EngineTopicPayload } from './engine.contract';
import type { SandboxPaletteMode } from './campaign.contract';
import type { GameRoundLogItem } from './solutionLog.contract';

export type CanvasGameThemePolicy = 'user_toggle' | 'combine_theme' | 'game_native';

export type CanvasGameAccessTier = 'free_card' | 'lesson_unlock' | 'invest_exclusive';

export interface CanvasGamePassport {
  engineId: string;
  title: string;
  subject?: string;
  gradeBands?: string[];
  engineRole?: EngineRole;
  sandboxPalette?: SandboxPaletteMode;
  themePolicy?: CanvasGameThemePolicy;
  supportsCompactCard?: boolean;
  accessTier?: CanvasGameAccessTier;
  unlockCostInvestment?: number;
  entryFile?: string;
  description?: string;
  defaultConfig?: Record<string, unknown>;
}

export interface StoredCanvasGame {
  engineId: string;
  title: string;
  subjectId?: string;
  campaignId?: string;
  sourceKind: 'imported' | 'bundled';
  assetPath: string;
  entryFile: string;
  sandboxPalette: SandboxPaletteMode;
  themePolicy: CanvasGameThemePolicy;
  supportsCompactCard: boolean;
  passport: CanvasGamePassport;
  updatedAt: number;
}

export interface CanvasGameThemeTokens {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  ok: string;
  warn: string;
  err: string;
  isMono: boolean;
}

export type KeypadProfile = 'int' | 'decimal' | 'signed' | 'fraction' | 'pair';

export type HostKeypadMode = 'auto' | 'always_internal' | 'system_only';

export type GameCompletionMode = 'freeze_confirm' | 'auto_advance';

export interface GameStoryContext {
  location?: string;
  characterId?: string;
  characterName?: string;
  introLine?: string;
}

export interface GameTaskSpec {
  id?: string;
  prompt?: string;
  difficulty?: 'scaffold' | 'core' | 'extension';
  params?: Record<string, unknown>;
  expected?: unknown;
  hint?: string;
  sampleHint?: string;
  options?: Array<string | number>;
}

export interface CanvasGameInitConfig extends Record<string, unknown> {
  storyContext?: GameStoryContext;
  tasks?: GameTaskSpec[];
  completionMode?: GameCompletionMode;
  gradeBand?: string;
}

export type HostToGameMessage =
  | {
      type: 'COMBINE_INIT';
      config: CanvasGameInitConfig;
      topicPayload?: EngineTopicPayload;
      paletteMode: EnginePaletteMode;
      sandboxPalette: SandboxPaletteMode;
      themeTokens: CanvasGameThemeTokens;
      compact: boolean;
      isReadOnly: boolean;
      keypadMode?: HostKeypadMode;
      isTouchDevice?: boolean;
      characters?: Record<string, { name: string; role?: string; moods: Record<string, string> }>;
    }
  | {
      type: 'COMBINE_THEME';
      paletteMode: EnginePaletteMode;
      sandboxPalette: SandboxPaletteMode;
      themeTokens: CanvasGameThemeTokens;
    }
  | {
      type: 'COMBINE_RESET';
      config: CanvasGameInitConfig;
    }
  | {
      type: 'COMBINE_INPUT_VALUE';
      fieldId: string;
      value: string;
      submit?: boolean;
    };

export type ReflectionLinkedLifeSkill =
  | 'financial_literacy'
  | 'ecology'
  | 'safety'
  | 'critical_thinking'
  | 'daily_life';

export interface ReflectionSummaryTable {
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  totalsRow?: Array<string | number>;
}

export interface ReflectionBonusQuestion {
  prompt: string;
  expectedAnswer?: string | number;
  unit?: string;
}

export interface ReflectionThinkPrompt {
  question: string;
  discussionHint?: string;
  linkedLifeSkill?: ReflectionLinkedLifeSkill;
  noteTemplate?: string;
}

export interface ReflectionNeedVsWantComparison {
  needItems: string[];
  wantItems: string[];
  takeaway?: string;
  potentialReserveAmount?: number;
  unit?: string;
}

export interface ReflectionSummarySpec {
  summaryTable?: ReflectionSummaryTable;
  bonusQuestion?: ReflectionBonusQuestion;
  thinkPrompt?: ReflectionThinkPrompt;
  needVsWantComparison?: ReflectionNeedVsWantComparison;
}

export type GameToHostMessage =
  | { type: 'GAME_READY'; supportsThemeBridge?: boolean; version?: number }
  | { type: 'GAME_STATE'; state: unknown }
  | {
      type: 'GAME_WRONG';
      signature?: string;
      expected?: unknown;
      actual?: unknown;
      misconceptionHint?: string;
    }
  | {
      type: 'GAME_SUBMIT';
      score?: number;
      completed?: boolean;
      missedItems?: string[];
      answer?: unknown;
      roundsLog?: GameRoundLogItem[];
      practicalTotals?: Record<string, string | number>;
      reflectionSummary?: ReflectionSummarySpec;
    }
  | { type: 'GAME_HINT_REQUEST' }
  | { type: 'GAME_SFX'; sfxId: string; volume?: number }
  | {
      type: 'GAME_REQUEST_INPUT';
      fieldId: string;
      kind: KeypadProfile;
      value?: string;
      label?: string;
      placeholder?: string;
      unit?: string;
      maxLength?: number;
    }
  | {
      type: 'GAME_CLOSE_INPUT';
      fieldId?: string;
    };

export const HOST_TO_GAME_TYPES = new Set<HostToGameMessage['type']>([
  'COMBINE_INIT',
  'COMBINE_THEME',
  'COMBINE_RESET',
  'COMBINE_INPUT_VALUE',
]);

export const GAME_TO_HOST_TYPES = new Set<GameToHostMessage['type']>([
  'GAME_READY',
  'GAME_STATE',
  'GAME_WRONG',
  'GAME_SUBMIT',
  'GAME_HINT_REQUEST',
  'GAME_SFX',
  'GAME_REQUEST_INPUT',
  'GAME_CLOSE_INPUT',
]);
