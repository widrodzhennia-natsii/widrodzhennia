import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { sanitizeOfflineHtmlGame } from '../../core/ingestion/canvasGameSanitizer';

interface ExternalCanvasGameHostProps {
  htmlContent: string;
  passport: CanvasGamePassport;
  config: Record<string, unknown>;
  topicPayload?: EngineTopicPayload;
  paletteMode: EnginePaletteMode;
  compact?: boolean;
  isReadOnly?: boolean;
  resetSignal?: number | string;
  headerActions?: React.ReactNode;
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

const VIEWPORT_FIT_MARKER = 'id="combine-viewport-fit"';
const VIEWPORT_FIT_STYLE = `<style ${VIEWPORT_FIT_MARKER}>
html, body { height: 100%; max-width: 100%; }
body {
  padding: clamp(4px, 1dvh, 10px) clamp(6px, 1.4vw, 12px) !important;
  align-content: center;
}
.app {
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}
.game {
  width: min(100%, 880px, max(280px, calc((100dvh - 185px) * 1.6))) !important;
  gap: clamp(5px, 1dvh, 10px) !important;
}
.stage canvas, canvas {
  max-width: 100%;
}
.overlay .panel {
  max-height: 100%;
}
@media (max-height: 620px) {
  .hud .icon { min-width: 38px !important; min-height: 38px !important; font-size: 1.05rem !important; }
  .chip { min-height: 30px !important; padding: 3px 8px !important; }
  .ask { padding: 5px 10px !important; }
  .controls { gap: 6px !important; }
  .opt { min-height: 46px !important; padding: 5px 10px !important; }
  .go, .hint { min-height: 38px !important; }
}
@media (max-height: 500px) {
  .game {
    width: min(100%, 880px, max(260px, calc((100dvh - 150px) * 1.6))) !important;
  }
  .opt { min-height: 40px !important; }
  .panel h1 { font-size: clamp(1.05rem, 3.2vw, 1.45rem) !important; }
  .panel p, .howto { font-size: 0.76rem !important; }
}
</style>`;

/**
 * Injects lightweight viewport-fit CSS into standalone HTML5/Canvas games
 * so fixed-aspect stages (e.g. 8:5) scale smoothly inside both inline
 * lesson iframes and 100dvh fullscreen dialogs without vertical clipping.
 */
export function enhanceCanvasGameHtmlForViewport(htmlContent: string): string {
  if (!htmlContent) return htmlContent;
  const sanitizedHtml = sanitizeOfflineHtmlGame(htmlContent);
  if (sanitizedHtml.includes(VIEWPORT_FIT_MARKER)) {
    return sanitizedHtml;
  }
  const headCloseIdx = sanitizedHtml.search(/<\/head>/i);
  if (headCloseIdx >= 0) {
    return (
      sanitizedHtml.slice(0, headCloseIdx) +
      VIEWPORT_FIT_STYLE +
      '\n' +
      sanitizedHtml.slice(headCloseIdx)
    );
  }
  const bodyOpenIdx = sanitizedHtml.search(/<body\b[^>]*>/i);
  if (bodyOpenIdx >= 0) {
    return (
      sanitizedHtml.slice(0, bodyOpenIdx) +
      VIEWPORT_FIT_STYLE +
      '\n' +
      sanitizedHtml.slice(bodyOpenIdx)
    );
  }
  return `${VIEWPORT_FIT_STYLE}\n${sanitizedHtml}`;
}

function clampString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

/**
 * Runs imported or subject-colocated HTML5/Canvas games strictly inside
 * an opaque-origin `<iframe sandbox="allow-scripts">` (never `allow-same-origin`).
 * Synchronizes live theme tokens, fullscreen layout scaling, and completion events over validated postMessage.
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
  headerActions,
  onStateChange,
  onWrongAttempt,
  onSubmitAnswer,
  onHintRequest,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastResetRef = useRef<number | string | undefined>(resetSignal);
  const [isExpanded, setIsExpanded] = useState(false);
  const effectivePalette = resolveEffectivePaletteMode(passport.themePolicy, paletteMode);

  const enhancedHtmlContent = useMemo(
    () => enhanceCanvasGameHtmlForViewport(htmlContent),
    [htmlContent]
  );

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
      compact: compact && !isExpanded,
      isReadOnly,
    });
  }, [
    passport.defaultConfig,
    config,
    topicPayload,
    effectivePalette,
    compact,
    isExpanded,
    isReadOnly,
    postToGame,
  ]);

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
          setIsExpanded(false);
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

  // Close fullscreen dialog on Escape key
  useEffect(() => {
    if (!isExpanded) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isExpanded]);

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

  // Lock background page scroll while game is expanded fullscreen
  useEffect(() => {
    if (!isExpanded || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isExpanded]);

  const inlineHeightClass = compact
    ? 'h-[320px] sm:h-[360px]'
    : 'h-[min(74dvh,640px)] min-h-[430px] max-sm:h-[min(66dvh,480px)] max-sm:min-h-[360px]';

  return (
    <div
      className={isExpanded ? 'safe-canvas-stage--expanded' : 'w-full'}
      onClick={isExpanded ? () => setIsExpanded(false) : undefined}
    >
      <div
        className={
          isExpanded
            ? 'w-full max-w-[min(1360px,calc(100vw-16px))] h-[calc(100dvh-16px)] bg-[var(--surface)] border-2 border-[var(--border-hover)] rounded-[var(--radius-lg)] shadow-[var(--shadow-modal)] flex flex-col overflow-hidden'
            : 'w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col'
        }
        onClick={isExpanded ? (e) => e.stopPropagation() : undefined}
        role={isExpanded ? 'dialog' : undefined}
        aria-modal={isExpanded ? true : undefined}
        aria-label={isExpanded ? `${passport.title} — повноекранний режим` : undefined}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[var(--surface-alt)] border-b border-[var(--border)] min-w-0 max-w-full">
          <span className="text-xs font-extrabold text-[var(--primary-dark)] truncate">
            🕹️ {passport.title}
          </span>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            {headerActions}
            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
              aria-label={isExpanded ? 'Вийти з повноекранного режиму' : 'Розгорнути гру на весь екран'}
              title={isExpanded ? 'Вийти з повноекранного режиму (Esc)' : 'Розгорнути гру на весь екран'}
            >
              {isExpanded ? '✕ Вийти з повноекранного' : '⛶ На весь екран'}
            </button>
          </div>
        </div>

        <iframe
          ref={iframeRef}
          title={passport.title}
          srcDoc={enhancedHtmlContent}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          onLoad={sendInit}
          className={`w-full border-0 block bg-[var(--surface)] ${
            expandedClass(isExpanded, inlineHeightClass)
          }`}
        />
      </div>
    </div>
  );
};

function expandedClass(isExpanded: boolean, inlineHeightClass: string): string {
  return isExpanded ? 'flex-1 min-h-0 h-full' : inlineHeightClass;
}
