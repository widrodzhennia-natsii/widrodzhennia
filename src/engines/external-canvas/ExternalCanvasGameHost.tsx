import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GAME_TO_HOST_TYPES,
  type CanvasGamePassport,
  type GameToHostMessage,
  type HostToGameMessage,
  type ReflectionSummarySpec,
} from '../../core/contracts/canvasGame.contract';
import type { GameRoundLogItem } from '../../core/contracts/solutionLog.contract';
import { sanitizeReflectionSummary } from '../../core/pedagogy/reflectionSummarySanitizer';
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
import {
  externalizeInlineScripts,
  revokeBlobUrls,
} from './externalizeInlineScripts';
import { useComfortStore } from '../../core/state/useComfortStore';
import {
  clampMaxLength,
  normalizeKeypadProfile,
  sanitizeBridgeInputValue,
} from '../../components/learning/keypadProfiles';
import {
  type ActiveBridgeInputRequest,
  CompactBridgeKeypadDock,
} from './CompactBridgeKeypadDock';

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
    roundsLog?: GameRoundLogItem[];
    practicalTotals?: Record<string, string | number>;
    reflectionSummary?: ReflectionSummarySpec;
  }) => void;
  onHintRequest?: () => void;
  characters?: Record<string, { name: string; role?: string; moods: Record<string, string> }>;
  onSfxRequest?: (sfxId: string, volume?: number) => void;
}

const VIEWPORT_FIT_MARKER = 'id="combine-viewport-fit"';
const LEGACY_STAGE_FIT_MARKER = 'id="combine-legacy-stage-fit"';
const VIEWPORT_FIT_STYLE = `<style ${VIEWPORT_FIT_MARKER}>
html, body {
  height: 100%;
  width: 100%;
  max-width: 100%;
  margin: 0;
  overflow: hidden;
}
body {
  min-height: 0 !important;
  padding: clamp(4px, 0.8%, 10px) !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: center !important;
}
.app {
  width: 100% !important;
  height: 100% !important;
  min-height: 0 !important;
  display: flex !important;
  justify-content: center !important;
  align-items: stretch !important;
}
.game, .shell, [data-combine-root] {
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  min-height: 0 !important;
  display: flex !important;
  flex-direction: column !important;
  gap: clamp(4px, 0.8%, 8px) !important;
  overflow: hidden !important;
}
.game > *:not(.stage),
.shell > *:not(.stage),
[data-combine-root] > *:not([data-combine-stage]) {
  flex: 0 0 auto;
  min-width: 0;
}
.stage, [data-combine-stage] {
  flex: 1 1 0% !important;
  min-height: 0 !important;
  aspect-ratio: auto !important;
  width: 100% !important;
  position: relative;
}
.stage canvas, [data-combine-stage] canvas, canvas {
  max-width: 100%;
  max-height: 100%;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.overlay .panel {
  max-height: 100%;
  overflow-y: auto;
}
@media (min-width: 640px) {
  .controls:has(.opt:nth-of-type(4)),
  .controls:has(.lane:nth-of-type(4)),
  .controls[data-choice-count="4"] {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .controls:has(.opt:nth-of-type(4)) .hint,
  .controls:has(.lane:nth-of-type(4)) .hint {
    grid-column: 1 / span 2;
  }
  .controls:has(.opt:nth-of-type(4)) .go,
  .controls:has(.lane:nth-of-type(4)) .go {
    grid-column: 3 / span 2;
  }
}
@media (max-width: 360px) {
  .controls {
    grid-template-columns: 1fr !important;
  }
  .controls .hint,
  .controls .go,
  .controls #clearBtn,
  .controls #nextBtn {
    grid-column: 1 !important;
  }
}
.controls {
  max-height: 38dvh;
  overflow-y: auto;
  align-content: start;
}
.controls .hint,
.controls .go,
.controls #clearBtn,
.controls #nextBtn {
  position: sticky;
  bottom: 0;
  z-index: 2;
}
.story-context-chip {
  width: 100%;
  padding: 4px 10px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--muted);
  font-size: clamp(.72rem, 1.8vw, .84rem);
  font-weight: 700;
}
@media (max-height: 620px) {
  .hud .icon { min-width: 36px !important; min-height: 36px !important; font-size: 1rem !important; }
  .chip { min-height: 28px !important; padding: 3px 8px !important; }
  .ask { padding: 4px 10px !important; }
  .controls { gap: 6px !important; max-height: 40dvh !important; }
  .opt, .lane, .turn { min-height: 44px !important; padding: 5px 10px !important; }
  .go, .hint { min-height: 38px !important; }
}
@media (max-height: 500px) {
  .opt, .lane, .turn { min-height: 38px !important; }
  .panel h1 { font-size: clamp(1rem, 3vw, 1.4rem) !important; }
  .panel p, .howto { font-size: 0.76rem !important; }
}
</style>`;

// Tiny ResizeObserver shim solely for legacy .game > .stage templates that
// position DOM overlays (% coordinates) and compute pointer hits directly on .stage.
const LEGACY_STAGE_FIT_SCRIPT = `<script ${LEGACY_STAGE_FIT_MARKER}>
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  function fitLegacyStages() {
    var stages = document.querySelectorAll('.game > .stage:not([data-combine-stage])');
    for (var i = 0; i < stages.length; i++) {
      var st = stages[i];
      var root = st.parentElement;
      if (!root) continue;
      var rootStyle = window.getComputedStyle(root);
      var gap = parseFloat(rootStyle.rowGap || rootStyle.gap || '0') || 0;
      var padY = (parseFloat(rootStyle.paddingTop) || 0) + (parseFloat(rootStyle.paddingBottom) || 0);
      var padX = (parseFloat(rootStyle.paddingLeft) || 0) + (parseFloat(rootStyle.paddingRight) || 0);
      var otherH = 0;
      var visibleSiblings = 0;
      for (var j = 0; j < root.children.length; j++) {
        var ch = root.children[j];
        if (ch === st) continue;
        var cs = window.getComputedStyle(ch);
        if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') continue;
        otherH += ch.getBoundingClientRect().height;
        visibleSiblings++;
      }
      var availW = Math.max(200, root.clientWidth - padX);
      var availH = Math.max(120, root.clientHeight - padY - otherH - gap * visibleSiblings);
      var cv = st.querySelector('canvas');
      var ratio = cv && cv.width > 0 && cv.height > 0 ? cv.width / cv.height : 1.6;
      var fitW = Math.min(availW, availH * ratio);
      var fitH = fitW / ratio;
      st.style.setProperty('width', Math.floor(fitW) + 'px', 'important');
      st.style.setProperty('height', Math.floor(fitH) + 'px', 'important');
      st.style.setProperty('flex', '0 0 auto', 'important');
      st.style.setProperty('align-self', 'center', 'important');
      st.style.setProperty('margin', '0 auto', 'important');
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fitLegacyStages, { once: true });
  } else {
    fitLegacyStages();
  }
  window.addEventListener('resize', fitLegacyStages);
  if (typeof ResizeObserver === 'function') {
    var ro = new ResizeObserver(function () { window.requestAnimationFrame(fitLegacyStages); });
    var attach = function () {
      var roots = document.querySelectorAll('.game');
      for (var i = 0; i < roots.length; i++) ro.observe(roots[i]);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', attach, { once: true });
    } else {
      attach();
    }
  }
})();
</script>`;

/**
 * Injects flex-column viewport-fit CSS (and a tiny aspect-ratio shim for legacy
 * `.game > .stage` overlays) into standalone HTML5/Canvas games so they fill both
 * inline lesson iframes and fullscreen dialogs without clipping or 880px ceilings.
 */
export function enhanceCanvasGameHtmlForViewport(htmlContent: string): string {
  if (!htmlContent) return htmlContent;
  const sanitizedHtml = sanitizeOfflineHtmlGame(htmlContent);
  if (sanitizedHtml.includes(VIEWPORT_FIT_MARKER)) {
    return sanitizedHtml;
  }
  const injectedHead = `${VIEWPORT_FIT_STYLE}\n${LEGACY_STAGE_FIT_SCRIPT}\n`;
  const headCloseIdx = sanitizedHtml.search(/<\/head>/i);
  if (headCloseIdx >= 0) {
    return (
      sanitizedHtml.slice(0, headCloseIdx) +
      injectedHead +
      sanitizedHtml.slice(headCloseIdx)
    );
  }
  const bodyOpenIdx = sanitizedHtml.search(/<body\b[^>]*>/i);
  if (bodyOpenIdx >= 0) {
    return (
      sanitizedHtml.slice(0, bodyOpenIdx) +
      injectedHead +
      sanitizedHtml.slice(bodyOpenIdx)
    );
  }
  return `${injectedHead}${sanitizedHtml}`;
}

function clampString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function detectTouchPointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Runs imported or subject-colocated HTML5/Canvas games strictly inside
 * an opaque-origin `<iframe sandbox="allow-scripts">` (never `allow-same-origin`).
 * Synchronizes live theme tokens, fullscreen layout scaling, compact keypad bridge, and completion events over validated postMessage.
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
  characters,
  onSfxRequest,
}) => {
  const keypadMode = useComfortStore((s) => s.keypadMode);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastResetRef = useRef<number | string | undefined>(resetSignal);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(detectTouchPointer);
  const [activeInputRequest, setActiveInputRequest] = useState<ActiveBridgeInputRequest | null>(
    null
  );
  const [isKeypadDockOpen, setIsKeypadDockOpen] = useState(false);
  const effectivePalette = resolveEffectivePaletteMode(passport.themePolicy, paletteMode);

  useEffect(() => {
    setIsTouchDevice(detectTouchPointer());
  }, []);

  useEffect(() => {
    if (isReadOnly || keypadMode === 'system_only') {
      setIsKeypadDockOpen(false);
    }
  }, [isReadOnly, keypadMode]);

  const enhancedHtmlContent = useMemo(
    () => enhanceCanvasGameHtmlForViewport(htmlContent),
    [htmlContent]
  );

  const canExternalizeScripts =
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function' &&
    typeof Blob !== 'undefined';

  const [externalizedDoc, setExternalizedDoc] = useState<{
    source: string;
    html: string;
  } | null>(null);

  useEffect(() => {
    if (!canExternalizeScripts || !enhancedHtmlContent) {
      setExternalizedDoc(null);
      return;
    }

    let createdUrls: string[] = [];
    try {
      const result = externalizeInlineScripts(enhancedHtmlContent);
      createdUrls = result.blobUrls;
      setExternalizedDoc({ source: enhancedHtmlContent, html: result.html });
    } catch {
      setExternalizedDoc({ source: enhancedHtmlContent, html: enhancedHtmlContent });
    }

    return () => {
      revokeBlobUrls(createdUrls);
    };
  }, [canExternalizeScripts, enhancedHtmlContent]);

  // Keep SSR markup intact (all markers present) while preventing the browser from
  // loading un-externalized inline scripts before blob: URLs are generated.
  const iframeSrcDoc = canExternalizeScripts
    ? externalizedDoc?.source === enhancedHtmlContent
      ? externalizedDoc.html
      : undefined
    : enhancedHtmlContent;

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
      keypadMode,
      isTouchDevice,
      ...(characters ? { characters } : {}),
    });
  }, [
    passport.defaultConfig,
    config,
    topicPayload,
    effectivePalette,
    compact,
    isExpanded,
    isReadOnly,
    keypadMode,
    isTouchDevice,
    characters,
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
          const roundsLog: GameRoundLogItem[] | undefined = Array.isArray(data.roundsLog)
            ? data.roundsLog
                .filter((r): r is GameRoundLogItem => Boolean(r && typeof r === 'object'))
                .slice(0, 30)
                .map((r, rIdx) => ({
                  roundIndex:
                    typeof r.roundIndex === 'number' && Number.isFinite(r.roundIndex)
                      ? r.roundIndex
                      : rIdx,
                  promptText: clampString(r.promptText, 300) || `Раунд ${rIdx + 1}`,
                  userAnswer: clampString(r.userAnswer, 120) || '—',
                  expectedAnswer: clampString(r.expectedAnswer, 120) || '—',
                  wrongAttempts: Array.isArray(r.wrongAttempts)
                    ? r.wrongAttempts
                        .filter((w): w is string => typeof w === 'string')
                        .map((w) => w.slice(0, 120))
                        .slice(0, 10)
                    : [],
                  attempts:
                    typeof r.attempts === 'number' && Number.isFinite(r.attempts)
                      ? Math.max(1, Math.round(r.attempts))
                      : 1,
                  firstTry: Boolean(r.firstTry),
                  hintUsed: Boolean(r.hintUsed),
                  practicalOutcome: clampString(r.practicalOutcome, 140),
                  storyNote: clampString(r.storyNote, 180),
                }))
            : undefined;
          const practicalTotals =
            data.practicalTotals &&
            typeof data.practicalTotals === 'object' &&
            !Array.isArray(data.practicalTotals)
              ? Object.fromEntries(
                  Object.entries(data.practicalTotals)
                    .slice(0, 10)
                    .filter(
                      ([k, v]) =>
                        typeof k === 'string' &&
                        (typeof v === 'string' || typeof v === 'number')
                    )
                    .map(([k, v]) => [k.slice(0, 60), typeof v === 'string' ? v.slice(0, 80) : v])
                )
              : undefined;
          const reflectionSummary = sanitizeReflectionSummary(data.reflectionSummary);
          setIsExpanded(false);
          setActiveInputRequest(null);
          setIsKeypadDockOpen(false);
          onSubmitAnswer?.({
            score,
            completed: data.completed !== false,
            missedItems,
            answer: data.answer,
            roundsLog,
            practicalTotals,
            reflectionSummary,
          });
          break;
        }
        case 'GAME_HINT_REQUEST':
          onHintRequest?.();
          break;
        case 'GAME_SFX': {
          const sfxId = clampString(data.sfxId, 64);
          if (sfxId && onSfxRequest) {
            const safeVol =
              typeof data.volume === 'number' && Number.isFinite(data.volume)
                ? Math.max(0, Math.min(1, data.volume))
                : undefined;
            onSfxRequest(sfxId, safeVol);
          }
          break;
        }
        case 'GAME_REQUEST_INPUT': {
          if (isReadOnly) break;
          const fieldId = clampString(data.fieldId, 64);
          if (!fieldId) break;
          const kind = normalizeKeypadProfile(data.kind);
          const maxLength = clampMaxLength(data.maxLength, 32);
          const rawVal = typeof data.value === 'string' ? data.value : '';
          const value = sanitizeBridgeInputValue(rawVal, kind, maxLength);
          const req: ActiveBridgeInputRequest = {
            fieldId,
            kind,
            value,
            label: clampString(data.label, 80),
            placeholder: clampString(data.placeholder, 60),
            unit: clampString(data.unit, 24),
            maxLength,
          };
          setActiveInputRequest(req);
          if (keypadMode === 'always_internal' || (keypadMode === 'auto' && isTouchDevice)) {
            setIsKeypadDockOpen(true);
          }
          break;
        }
        case 'GAME_CLOSE_INPUT': {
          const targetId = clampString(data.fieldId, 64);
          setActiveInputRequest((prev) => {
            if (!prev) return null;
            if (!targetId || prev.fieldId === targetId) {
              setIsKeypadDockOpen(false);
              return null;
            }
            return prev;
          });
          break;
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [
    sendInit,
    onStateChange,
    onWrongAttempt,
    onSubmitAnswer,
    onHintRequest,
    onSfxRequest,
    isReadOnly,
    keypadMode,
    isTouchDevice,
  ]);

  const handleDockValueChange = useCallback(
    (fieldId: string, nextValue: string, submit?: boolean) => {
      setActiveInputRequest((prev) => (prev && prev.fieldId === fieldId ? { ...prev, value: nextValue } : prev));
      postToGame({
        type: 'COMBINE_INPUT_VALUE',
        fieldId,
        value: nextValue,
        ...(submit ? { submit: true } : {}),
      });
      if (submit) {
        setIsKeypadDockOpen(false);
      }
    },
    [postToGame]
  );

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

  // Live init update when keypadMode or touch setting changes
  useEffect(() => {
    sendInit();
  }, [sendInit]);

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
    setActiveInputRequest(null);
    setIsKeypadDockOpen(false);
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

  const canShowDockButton =
    Boolean(activeInputRequest) && !isReadOnly && keypadMode !== 'system_only';
  const showDockPanel = canShowDockButton && isKeypadDockOpen && activeInputRequest !== null;

  return (
    <div
      className={isExpanded ? 'safe-canvas-stage--expanded' : 'w-full'}
      onClick={isExpanded ? () => setIsExpanded(false) : undefined}
    >
      <div
        className={
          isExpanded
            ? 'w-full max-w-[calc(100%-16px)] h-[calc(100dvh-16px)] bg-[var(--surface)] border-2 border-[var(--border-hover)] rounded-[var(--radius-lg)] shadow-[var(--shadow-modal)] flex flex-col overflow-hidden'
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
            {canShowDockButton && (
              <button
                type="button"
                onClick={() => setIsKeypadDockOpen((v) => !v)}
                aria-expanded={isKeypadDockOpen}
                aria-label={
                  isKeypadDockOpen
                    ? 'Сховати компактну клавіатуру гри'
                    : 'Відкрити компактну клавіатуру для вводу мишкою'
                }
                title="Компактна клавіатура для числового вводу"
                className={`px-2.5 py-1 min-h-[32px] rounded-[var(--radius-sm)] border text-[11px] font-extrabold cursor-pointer whitespace-nowrap touch-manipulation ${
                  isKeypadDockOpen
                    ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)]'
                    : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)]'
                }`}
              >
                ⌨️ Клавіатура
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              className="px-2.5 py-1 min-h-[32px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
              aria-label={isExpanded ? 'Вийти з повноекранного режиму' : 'Розгорнути гру на весь екран'}
              title={isExpanded ? 'Вийти з повноекранного режиму (Esc)' : 'Розгорнути гру на весь екран'}
            >
              {isExpanded ? '✕ Вийти з повноекранного' : '⛶ На весь екран'}
            </button>
          </div>
        </div>

        <div
          className={
            isExpanded
              ? `flex-1 min-h-0 flex flex-col ${showDockPanel ? 'lg:flex-row' : ''}`
              : 'w-full flex flex-col'
          }
        >
          <iframe
            ref={iframeRef}
            title={passport.title}
            srcDoc={iframeSrcDoc}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            onLoad={iframeSrcDoc ? sendInit : undefined}
            className={`w-full border-0 block bg-[var(--surface)] ${
              expandedClass(isExpanded, inlineHeightClass)
            }`}
          />
          {showDockPanel && activeInputRequest && (
            <CompactBridgeKeypadDock
              request={activeInputRequest}
              isSideLayout={isExpanded}
              onChangeValue={handleDockValueChange}
              onClose={() => setIsKeypadDockOpen(false)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

function expandedClass(isExpanded: boolean, inlineHeightClass: string): string {
  return isExpanded ? 'flex-1 min-h-0 h-full' : inlineHeightClass;
}
