import { useCallback, useMemo } from 'react';
import type { SandboxPaletteMode } from '../../../core/contracts/campaign.contract';
import type { CanvasGameThemePolicy } from '../../../core/contracts/canvasGame.contract';
import type { EnginePaletteMode } from '../../../core/contracts/engine.contract';
import {
  SandboxFocusTintPolicy,
  useComfortStore,
} from '../../../core/state/useComfortStore';
import {
  mapSandboxPaletteToEnginePalette,
  resolveEffectivePaletteMode,
} from '../../../engines/external-canvas/themeBridge';

export interface ResolveFocusPaletteParams {
  isExternalGame: boolean;
  supportsBuiltInFocusToggle: boolean;
  yamlSandboxPalette?: SandboxPaletteMode;
  externalSandboxPalette?: SandboxPaletteMode;
  externalThemePolicy?: CanvasGameThemePolicy;
  sandboxFocusTintPolicy: SandboxFocusTintPolicy;
  sessionBuiltInPaletteMode: EnginePaletteMode | null;
  sessionExternalPaletteMode: EnginePaletteMode | null;
}

export interface ResolvedFocusPaletteState {
  effectivePaletteMode: EnginePaletteMode;
  canTogglePalette: boolean;
}

export function resolveFocusPaletteState({
  isExternalGame,
  supportsBuiltInFocusToggle,
  yamlSandboxPalette,
  externalSandboxPalette,
  externalThemePolicy,
  sandboxFocusTintPolicy,
  sessionBuiltInPaletteMode,
  sessionExternalPaletteMode,
}: ResolveFocusPaletteParams): ResolvedFocusPaletteState {
  if (isExternalGame) {
    const rawPolicy: CanvasGameThemePolicy = externalThemePolicy || 'user_toggle';
    const effectivePolicy: CanvasGameThemePolicy =
      sandboxFocusTintPolicy === 'system_only' && rawPolicy !== 'game_native'
        ? 'combine_theme'
        : rawPolicy;

    const defaultMode: EnginePaletteMode =
      sandboxFocusTintPolicy === 'focus_tint_default' && effectivePolicy === 'user_toggle'
        ? 'native_game'
        : mapSandboxPaletteToEnginePalette(yamlSandboxPalette || externalSandboxPalette);

    const requested = sessionExternalPaletteMode ?? defaultMode;
    return {
      effectivePaletteMode: resolveEffectivePaletteMode(effectivePolicy, requested),
      canTogglePalette: effectivePolicy === 'user_toggle',
    };
  }

  if (!supportsBuiltInFocusToggle || sandboxFocusTintPolicy === 'system_only') {
    return {
      effectivePaletteMode: 'combine_theme',
      canTogglePalette: false,
    };
  }

  const defaultMode: EnginePaletteMode =
    sandboxFocusTintPolicy === 'focus_tint_default'
      ? 'native_game'
      : yamlSandboxPalette === 'game_native'
      ? 'native_game'
      : 'combine_theme';

  return {
    effectivePaletteMode: sessionBuiltInPaletteMode ?? defaultMode,
    canTogglePalette: true,
  };
}

interface UseFocusPaletteControlInput {
  isExternalGame: boolean;
  supportsBuiltInFocusToggle: boolean;
  yamlSandboxPalette?: SandboxPaletteMode;
  externalSandboxPalette?: SandboxPaletteMode;
  externalThemePolicy?: CanvasGameThemePolicy;
}

export function useFocusPaletteControl(input: UseFocusPaletteControlInput) {
  const sandboxFocusTintPolicy = useComfortStore((s) => s.sandboxFocusTintPolicy);
  const sessionBuiltInPaletteMode = useComfortStore((s) => s.sessionFocusPaletteMode);
  const sessionExternalPaletteMode = useComfortStore((s) => s.sessionExternalPaletteMode);
  const setSessionFocusPaletteMode = useComfortStore((s) => s.setSessionFocusPaletteMode);
  const setSessionExternalPaletteMode = useComfortStore((s) => s.setSessionExternalPaletteMode);

  const resolved = useMemo(
    () =>
      resolveFocusPaletteState({
        ...input,
        sandboxFocusTintPolicy,
        sessionBuiltInPaletteMode,
        sessionExternalPaletteMode,
      }),
    [
      input.isExternalGame,
      input.supportsBuiltInFocusToggle,
      input.yamlSandboxPalette,
      input.externalSandboxPalette,
      input.externalThemePolicy,
      sandboxFocusTintPolicy,
      sessionBuiltInPaletteMode,
      sessionExternalPaletteMode,
    ]
  );

  const togglePalette = useCallback(() => {
    if (!resolved.canTogglePalette) return;
    const nextMode: EnginePaletteMode =
      resolved.effectivePaletteMode === 'combine_theme' ? 'native_game' : 'combine_theme';
    if (input.isExternalGame) {
      setSessionExternalPaletteMode(nextMode);
    } else {
      setSessionFocusPaletteMode(nextMode);
    }
  }, [
    input.isExternalGame,
    resolved.canTogglePalette,
    resolved.effectivePaletteMode,
    setSessionExternalPaletteMode,
    setSessionFocusPaletteMode,
  ]);

  return {
    effectivePaletteMode: resolved.effectivePaletteMode,
    canTogglePalette: resolved.canTogglePalette,
    togglePalette,
  };
}
