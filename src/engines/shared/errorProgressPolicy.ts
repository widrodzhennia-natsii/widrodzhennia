import type { DifficultyTier } from '../../core/contracts/campaign.contract';
import type { DepthMode } from '../../core/state/comfort/comfortTypes';

export type ErrorResetPolicy =
  | 'preserve_all'
  | 'keep_progress_reset_streak'
  | 'restart_sequence_on_error';

export interface ErrorPolicyConfigLike {
  depthMode?: DepthMode | string;
  difficultyTier?: DifficultyTier | string;
  preserveProgressOnError?: boolean;
  allowDifficultyReset?: boolean;
  errorResetPolicy?: ErrorResetPolicy;
}

function mapTierToDepthMode(tier?: string): DepthMode | undefined {
  if (tier === 'scaffold') return 'support';
  if (tier === 'extension') return 'challenge';
  if (tier === 'core') return 'standard';
  return undefined;
}

export function resolveErrorResetPolicy(
  config?: ErrorPolicyConfigLike | null,
  fallbackDepthMode?: DepthMode
): ErrorResetPolicy {
  if (config?.preserveProgressOnError === true || config?.allowDifficultyReset === false) {
    return 'preserve_all';
  }

  if (
    config?.errorResetPolicy === 'preserve_all' ||
    config?.errorResetPolicy === 'keep_progress_reset_streak' ||
    config?.errorResetPolicy === 'restart_sequence_on_error'
  ) {
    return config.errorResetPolicy;
  }

  const rawMode =
    config?.depthMode || fallbackDepthMode || mapTierToDepthMode(config?.difficultyTier);

  if (rawMode === 'support') return 'preserve_all';
  if (rawMode === 'challenge') return 'restart_sequence_on_error';
  return 'keep_progress_reset_streak';
}

function normalizeForSignature(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[max-depth]';
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : String(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeForSignature(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort();
    for (const k of keys) {
      const v = (value as Record<string, unknown>)[k];
      if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
      out[k] = normalizeForSignature(v, depth + 1);
    }
    return out;
  }
  return undefined;
}

export function stableConfigSignature(value: unknown): string {
  try {
    return JSON.stringify(normalizeForSignature(value)) || '';
  } catch {
    return '';
  }
}
