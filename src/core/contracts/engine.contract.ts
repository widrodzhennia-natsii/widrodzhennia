/**
 * Contract specification for Pluggable Interactive Engines (v2)
 */
import type { ReactionZone } from './campaign.contract';

export type EngineRole = 'practice_verify' | 'canvas_game' | 'sandbox_game';

export type EnginePaletteMode = 'combine_theme' | 'native_game';

export interface EngineWrongAttemptDetails {
  signature: string;
  expected?: unknown;
  actual?: unknown;
  misconceptionHint?: string;
}

export interface EngineTopicPayload {
  gradeId: string;
  subjectKey: string;
  chapterId?: string;
  chapterTitle: string;
  conceptId?: string;
  terms?: unknown[];
}

export interface EngineCapabilityMeta {
  role: EngineRole;
  subjects: string[];
  grades: number[];
  requiredConfigKeys?: string[];
  sampleConfig?: Record<string, unknown>;
  supportsFocusPaletteToggle?: boolean;
}

export interface EngineProps<TConfig = Record<string, any>, TState = any> {
  config: TConfig & { reactionZones?: ReactionZone[] };
  initialState?: TState;
  onStateChange?: (state: TState) => void;
  onSubmitAnswer?: (answer?: any) => void;
  engineRole?: EngineRole;
  onWrongAttempt?: (details: EngineWrongAttemptDetails) => void;
  onHintRequest?: () => void;
  resolvedVars?: Record<string, unknown>;
  topicPayload?: EngineTopicPayload;
  paletteMode?: EnginePaletteMode;
  isReadOnly?: boolean;
}

export interface EngineAdapter<TConfig = Record<string, any>, TState = any> {
  engineId: string;
  title: string;
  description: string;
  meta?: EngineCapabilityMeta;
  component: React.ComponentType<EngineProps<TConfig, TState>>;
}
