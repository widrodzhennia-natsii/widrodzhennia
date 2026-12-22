/**
 * Contract for subject-colocated and externally imported HTML5/Canvas games.
 * Keeps games safely isolated inside `<iframe sandbox="allow-scripts">` while sharing
 * theme tokens and lesson completion callbacks with the host platform.
 */

import type { EnginePaletteMode, EngineRole, EngineTopicPayload } from './engine.contract';
import type { SandboxPaletteMode } from './campaign.contract';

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

export type HostToGameMessage =
  | {
      type: 'COMBINE_INIT';
      config: Record<string, unknown>;
      topicPayload?: EngineTopicPayload;
      paletteMode: EnginePaletteMode;
      sandboxPalette: SandboxPaletteMode;
      themeTokens: CanvasGameThemeTokens;
      compact: boolean;
      isReadOnly: boolean;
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
      config: Record<string, unknown>;
    };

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
    }
  | { type: 'GAME_HINT_REQUEST' }
  | { type: 'GAME_SFX'; sfxId: string; volume?: number };

export const HOST_TO_GAME_TYPES = new Set<HostToGameMessage['type']>([
  'COMBINE_INIT',
  'COMBINE_THEME',
  'COMBINE_RESET',
]);

export const GAME_TO_HOST_TYPES = new Set<GameToHostMessage['type']>([
  'GAME_READY',
  'GAME_STATE',
  'GAME_WRONG',
  'GAME_SUBMIT',
  'GAME_HINT_REQUEST',
  'GAME_SFX',
]);
