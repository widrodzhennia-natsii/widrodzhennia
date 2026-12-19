import React, { useCallback, useEffect, useRef } from 'react';
import {
  GAME_TO_HOST_TYPES,
  type CanvasGamePassport,
  type GameToHostMessage,
  type HostToGameMessage,
} from '../../core/contracts/canvasGame.contract';
import type {
  EnginePaletteMode,
  EngineTopicPayload,
  EngineWrongAttemptDetails,
} from '../../core/contracts/engine.contract';
import {
  mapEnginePaletteToSandboxPalette,
  readSystemThemeTokens,
  resolveEffectivePaletteMode,
} from './themeBridge';

interface ExternalCanvasGameHostProps {
  htmlContent: string;
  passport: CanvasGamePassport;
  config: Record<string, unknown>;
  topicPayload?: EngineTopicPayload;
  paletteMode: EnginePaletteMode;
  compact?: boolean;
  isReadOnly?: boolean;
  resetSignal?: number | string;
  onStateChange?: (state: unknown) => void;
  onWrongAttempt?: (details: EngineWrongAttemptDetails) => void;
  onSubmitAnswer?: (result: {
    score?: number;
    completed?: boolean;
    missedItems?: string[];
    answer?: unknown;
  }) => void;
  onHintRequest?: () => void;
}

function clampString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

/**
 * Runs imported or subject-colocated HTML5/Canvas games strictly inside
 * an opaque-origin `<iframe sandbox="allow-scripts">` (never `allow-same-origin`).
 * Synchronizes live theme tokens and completion events over validated postMessage.
 */
export const ExternalCanvasGameHost: React.FC<ExternalCanvasGameHostProps> = ({
  htmlContent,
  passport,
  config,
  topicPayload,
  paletteMode,
  compact = false,
  isReadOnly = false,
  resetSignal,
  onStateChange,
  onWrongAttempt,
  onSubmitAnswer,
  onHintRequest,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastResetRef = useRef<number | string | undefined>(resetSignal);
  const effectivePalette = resolveEffectivePaletteMode(passport.themePolicy, paletteMode);

  const postToGame = useCallback((message: HostToGameMessage) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    // Opaque-origin sandboxed srcDoc iframe requires '*' targetOrigin;
    // only theme tokens, lesson config, and topic metadata are posted (no secrets/PII).
    win.postMessage(message, '*');
  }, []);

  const sendInit = useCallback(() => {
    const mergedCfg: Record<string, unknown> = {
      ...(passport.defaultConfig || {}),
      ...(config || {}),
    };
    postToGame({
      type: 'COMBINE_INIT',
      config: mergedCfg,
      topicPayload,
      paletteMode: effectivePalette,
      sandboxPalette: mapEnginePaletteToSandboxPalette(effectivePalette),
      themeTokens: readSystemThemeTokens(),
      compact,
      isReadOnly,
    });
  }, [passport.defaultConfig, config, topicPayload, effectivePalette, compact, isReadOnly, postToGame]);

  const sendTheme = useCallback(() => {
    postToGame({
      type: 'COMBINE_THEME',
      paletteMode: effectivePalette,
      sandboxPalette: mapEnginePaletteToSandboxPalette(effectivePalette),
      themeTokens: readSystemThemeTokens(),
    });
  }, [effectivePalette, postToGame]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const frameWin = iframeRef.current?.contentWindow;
      if (!frameWin || event.source !== frameWin) return;
      const data = event.data as Partial<GameToHostMessage> | null;
      if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;
      if (!GAME_TO_HOST_TYPES.has(data.type as GameToHostMessage['type'])) return;

      switch (data.type) {
        case 'GAME_READY':
          sendInit();
          break;
        case 'GAME_STATE':
          onStateChange?.(data.state);
          break;
        case 'GAME_WRONG':
          onWrongAttempt?.({
            signature: clampString(data.signature, 160) || 'canvas_game_wrong',
            expected: data.expected,
            actual: data.actual,
            misconceptionHint: clampString(data.misconceptionHint, 400),
          });
          break;
        case 'GAME_SUBMIT': {
          const score =
            typeof data.score === 'number' && Number.isFinite(data.score)
              ? data.score
              : undefined;
          const missedItems = Array.isArray(data.missedItems)
            ? data.missedItems
                .filter((x): x is string => typeof x === 'string')
                .map((x) => x.slice(0, 120))
                .slice(0, 50)
            : undefined;
          onSubmitAnswer?.({
            score,
            completed: data.completed !== false,
            missedItems,
            answer: data.answer,
          });
          break;
        }
        case 'GAME_HINT_REQUEST':
          onHintRequest?.();
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [sendInit, onStateChange, onWrongAttempt, onSubmitAnswer, onHintRequest]);

  // Live theme push when palette toggle changes
  useEffect(() => {
    sendTheme();
  }, [sendTheme]);

  // Live theme push when host theme attributes/classes change (e.g., color -> monochrome)
  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    const observer = new MutationObserver(() => {
      sendTheme();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class', 'style'],
    });
    return () => observer.disconnect();
  }, [sendTheme]);

  // Explicit reset signal support without remounting the iframe
  useEffect(() => {
    if (resetSignal === undefined || lastResetRef.current === resetSignal) return;
    lastResetRef.current = resetSignal;
    postToGame({
      type: 'COMBINE_RESET',
      config: { ...(passport.defaultConfig || {}), ...(config || {}) },
    });
  }, [resetSignal, passport.defaultConfig, config, postToGame]);

  const heightClass = compact
    ? 'h-[300px] sm:h-[340px]'
    : 'h-[420px] sm:h-[500px]';

  return (
    <div className="w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <iframe
        ref={iframeRef}
        title={passport.title}
        srcDoc={htmlContent}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        onLoad={sendInit}
        className={`w-full ${heightClass} border-0 block bg-[var(--surface)]`}
      />
    </div>
  );
};
