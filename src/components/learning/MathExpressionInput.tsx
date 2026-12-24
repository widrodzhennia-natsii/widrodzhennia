import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MathFormulaRenderer } from '../ui/richtext/MathFormulaRenderer';
import { MathKeypadPanel, KeypadTab } from './MathKeypadPanel';
import {
  advanceMixedFractionStep,
  applyBackspace,
  applyTokenInsert,
  getMixedFractionStepLabel,
  KeypadButtonSpec,
  MixedFractionStep,
} from './mathKeypadLogic';

import { type KeypadMode, useComfortStore } from '../../core/state/useComfortStore';
import type { KeypadProfile } from './keypadProfiles';

import type {
  AnswerMode,
  ExpressionCheckSpec,
  UnitPolicy,
} from '../../core/contracts/campaign.contract';

interface MathExpressionInputProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  unit?: string;
  answerUnit?: string | string[];
  unitPolicy?: UnitPolicy;
  answerMode?: AnswerMode;
  answerFormatHint?: string;
  expressionCheck?: ExpressionCheckSpec;
  quickSymbols?: string[];
  disabled?: boolean;
  ariaLabel?: string;
  onEnter?: () => void;
  defaultKeypadTab?: KeypadTab;
  keypadProfile?: KeypadProfile;
  keypadMode?: KeypadMode;
  autoOpenOnTouchFocus?: boolean;
  submitSlot?: React.ReactNode;
}

function detectTouchPointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: coarse)').matches;
}

function toReadableLatexPreview(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (!/[\/^_·√≤≥≠≈±π∞→⇔∈∧∨°₀-₉²³]/.test(s) && !/(?:sqrt|abs)\s*\(/i.test(s)) return null;
  return s
    .replace(/\(([^()]+)\)\s*\/\s*\(([^()]+)\)/g, '\\frac{$1}{$2}')
    .replace(/\(([^()]+)\)\s*\/\s*(\d+|[a-zA-Zа-яА-ЯїієґЇІЄҐ]+)/g, '\\frac{$1}{$2}')
    .replace(/(\d+|[a-zA-Zа-яА-ЯїієґЇІЄҐ]+)\s*\/\s*(\d+|[a-zA-Zа-яА-ЯїієґЇІЄҐ]+)/g, '\\frac{$1}{$2}')
    .replace(/\^\(([^()]+)\)/g, '^{$1}')
    .replace(/sqrt\(([^)]+)\)/g, '\\sqrt{$1}')
    .replace(/√\(([^)]+)\)/g, '\\sqrt{$1}')
    .replace(/√\s*(\d+|[a-zA-Z])/g, '\\sqrt{$1}')
    .replace(/abs\(([^)]+)\)/g, '\\left|$1\\right|')
    .replace(/·/g, '\\cdot ')
    .replace(/π/g, '\\pi ')
    .replace(/∞/g, '\\infty ')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≠/g, '\\ne ')
    .replace(/≈/g, '\\approx ')
    .replace(/±/g, '\\pm ')
    .replace(/°/g, '^\\circ ')
    .replace(/→/g, '\\rightarrow ')
    .replace(/⇔/g, '\\Leftrightarrow ')
    .replace(/∈/g, '\\in ')
    .replace(/∧/g, '\\land ')
    .replace(/∨/g, '\\lor ')
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (c) => `_${'₀₁₂₃₄₅₆₇₈₉'.indexOf(c)}`);
}

export const MathExpressionInput: React.FC<MathExpressionInputProps> = ({
  value,
  onChange,
  placeholder = 'Введіть відповідь або вираз (наприклад: 3/4, 2 3/4, 0.75)...',
  unit,
  answerUnit,
  unitPolicy,
  answerMode,
  answerFormatHint,
  expressionCheck,
  quickSymbols,
  disabled = false,
  ariaLabel = 'Математична або текстова відповідь',
  onEnter,
  defaultKeypadTab,
  keypadProfile,
  keypadMode: keypadModeProp,
  autoOpenOnTouchFocus = true,
  submitSlot,
}) => {
  const storeKeypadMode = useComfortStore((s) => s.keypadMode);
  const keypadMode = keypadModeProp ?? storeKeypadMode;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cursorRef = useRef<{ start: number; end: number }>({
    start: value.length,
    end: value.length,
  });
  const effectiveDefaultTab: KeypadTab =
    defaultKeypadTab ??
    (answerMode === 'expression' || answerMode === 'equation' ? 'vars' : 'num');
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<KeypadTab>(effectiveDefaultTab);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [mixedStep, setMixedStep] = useState<MixedFractionStep | null>(null);

  const primaryUnit = Array.isArray(answerUnit) ? answerUnit[0] : answerUnit ?? unit;
  const showOutsideUnit = Boolean(primaryUnit) && unitPolicy !== 'required_inline';

  const resolvedQuickSymbols = useMemo(() => {
    if (Array.isArray(quickSymbols) && quickSymbols.length > 0) {
      return quickSymbols;
    }
    const items = new Set<string>();
    if (unitPolicy === 'required_inline') {
      if (primaryUnit) items.add(primaryUnit);
      ['°', '²', '%'].forEach((s) => {
        if (primaryUnit && primaryUnit.includes(s)) items.add(s);
      });
      if (items.size === 0) items.add('°');
    }
    if (answerMode === 'expression' || answerMode === 'equation') {
      const vars =
        expressionCheck?.variables && expressionCheck.variables.length > 0
          ? expressionCheck.variables
          : ['x'];
      vars.forEach((v) => items.add(v));
      if (answerMode === 'equation') items.add('=');
      items.add('·');
      items.add('+');
      items.add('−');
    }
    return Array.from(items).slice(0, 8);
  }, [answerMode, expressionCheck?.variables, primaryUnit, quickSymbols, unitPolicy]);

  const effectiveAriaLabel = useMemo(() => {
    const parts = [ariaLabel];
    if (answerFormatHint) parts.push(answerFormatHint);
    if (unitPolicy === 'required_inline' && primaryUnit) {
      parts.push(`Обов’язково вкажіть одиницю ${primaryUnit} у полі вводу`);
    } else if (primaryUnit) {
      parts.push(`Одиниця вимірювання: ${primaryUnit}`);
    }
    return parts.join('. ');
  }, [ariaLabel, answerFormatHint, primaryUnit, unitPolicy]);

  useEffect(() => {
    setIsTouchDevice(detectTouchPointer());
  }, []);

  useEffect(() => {
    if (disabled && keypadOpen) {
      setKeypadOpen(false);
      setMixedStep(null);
    }
  }, [disabled, keypadOpen]);

  const previewLatex = useMemo(() => toReadableLatexPreview(value), [value]);
  const mixedHint = getMixedFractionStepLabel(mixedStep);

  const syncCursorFromInput = () => {
    const el = inputRef.current;
    if (!el) return;
    cursorRef.current = {
      start: el.selectionStart ?? value.length,
      end: el.selectionEnd ?? value.length,
    };
  };

  const applyCursorAndFocus = (pos: number, refocus = true) => {
    cursorRef.current = { start: pos, end: pos };
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      if (refocus && (!isTouchDevice || useSystemKeyboard)) {
        el.focus();
      }
      try {
        el.setSelectionRange(pos, pos);
      } catch {
        // Ignore browsers that reject selection updates on blurred inputs
      }
    });
  };

  const handleInsert = (spec: KeypadButtonSpec) => {
    if (disabled) return;
    const el = inputRef.current;
    const selStart = el?.selectionStart ?? cursorRef.current.start;
    const selEnd = el?.selectionEnd ?? cursorRef.current.end;
    const { nextValue, nextCursor } = applyTokenInsert(value, selStart, selEnd, spec);
    onChange(nextValue);
    applyCursorAndFocus(nextCursor);
    // Advance mixed-fraction wizard naturally if user taps space or slash manually
    if (mixedStep === 'whole' && spec.insert === ' ') {
      setMixedStep('num');
    } else if (mixedStep === 'num' && spec.insert === '/') {
      setMixedStep('den');
    }
  };

  const handleMixedFractionAction = () => {
    if (disabled) return;
    const el = inputRef.current;
    const selStart = el?.selectionStart ?? cursorRef.current.start;
    const selEnd = el?.selectionEnd ?? cursorRef.current.end;
    const { nextValue, nextCursor, nextStep } = advanceMixedFractionStep(
      value,
      selStart,
      selEnd,
      mixedStep
    );
    if (nextValue !== value) {
      onChange(nextValue);
    }
    setMixedStep(nextStep);
    applyCursorAndFocus(nextCursor);
  };

  const handleBackspace = () => {
    if (disabled) return;
    const el = inputRef.current;
    const selStart = el?.selectionStart ?? cursorRef.current.start;
    const selEnd = el?.selectionEnd ?? cursorRef.current.end;
    const { nextValue, nextCursor } = applyBackspace(value, selStart, selEnd);
    onChange(nextValue);
    applyCursorAndFocus(nextCursor);
  };

  const handleClear = () => {
    if (disabled) return;
    onChange('');
    setMixedStep(null);
    applyCursorAndFocus(0);
  };

  const handleMoveCursor = (delta: -1 | 1) => {
    const el = inputRef.current;
    const base = el?.selectionStart ?? cursorRef.current.start;
    const nextPos = Math.max(0, Math.min(value.length, base + delta));
    applyCursorAndFocus(nextPos);
  };

  const handleToggleKeypad = () => {
    if (disabled) return;
    if (keypadOpen) {
      setKeypadOpen(false);
      setMixedStep(null);
    } else {
      setUseSystemKeyboard(false);
      setKeypadOpen(true);
      syncCursorFromInput();
    }
  };

  const handleSwitchToSystemKeyboard = () => {
    setUseSystemKeyboard(true);
    setKeypadOpen(false);
    setMixedStep(null);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const handleSubmitOrDone = () => {
    setKeypadOpen(false);
    setMixedStep(null);
    if (onEnter) {
      onEnter();
    }
  };

  const effectiveAutoOpen =
    keypadMode === 'always_internal' ||
    (keypadMode === 'auto' && isTouchDevice && autoOpenOnTouchFocus);

  const shouldSuppressNativeSoftKeyboard =
    keypadMode !== 'system_only' &&
    !useSystemKeyboard &&
    (keypadOpen || effectiveAutoOpen);

  const inputModeValue = shouldSuppressNativeSoftKeyboard ? 'none' : 'text';
  const shouldLockTouchReadOnly =
    isTouchDevice && shouldSuppressNativeSoftKeyboard;

  return (
    <div className="space-y-2 w-full min-w-0">
      {answerFormatHint && (
        <div className="text-xs font-semibold text-[var(--text-muted)] px-0.5">
          {answerFormatHint}
        </div>
      )}

      {/* Row 1: [Input] [unit] [⌨ 123√] (+ optional [Перевірити] submit button) */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <input
            ref={inputRef}
            type="text"
            inputMode={inputModeValue}
            readOnly={shouldLockTouchReadOnly}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              cursorRef.current = {
                start: e.target.selectionStart ?? e.target.value.length,
                end: e.target.selectionEnd ?? e.target.value.length,
              };
            }}
            onFocus={() => {
              syncCursorFromInput();
              if (effectiveAutoOpen && !useSystemKeyboard && !disabled) {
                setKeypadOpen(true);
              }
            }}
            onClick={syncCursorFromInput}
            onSelect={syncCursorFromInput}
            onKeyUp={syncCursorFromInput}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && keypadOpen) {
                e.preventDefault();
                setKeypadOpen(false);
                setMixedStep(null);
                return;
              }
              if (e.key === 'Enter' && onEnter) {
                e.preventDefault();
                setKeypadOpen(false);
                setMixedStep(null);
                onEnter();
              }
            }}
            placeholder={placeholder}
            disabled={disabled}
            aria-label={effectiveAriaLabel}
            className="input-field text-sm sm:text-base font-mono flex-1 min-w-0 min-h-[44px]"
          />
          {showOutsideUnit && primaryUnit && (
            <span className="text-xs font-bold text-[var(--color-muted)] shrink-0">
              {primaryUnit}
            </span>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={handleToggleKeypad}
            aria-expanded={keypadOpen}
            aria-label={
              keypadOpen
                ? 'Сховати вбудовану клавіатуру цифр і символів'
                : 'Відкрити вбудовану клавіатуру цифр і символів'
            }
            title="Вбудована клавіатура: цифри, дроби, мішані числа, степінь, корінь, символи"
            className={`inline-flex items-center justify-center gap-1 px-3 min-h-[44px] text-xs font-extrabold rounded-[var(--radius-sm)] border transition-colors cursor-pointer shrink-0 whitespace-nowrap touch-manipulation ${
              keypadOpen
                ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)]'
                : 'bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)]'
            }`}
          >
            <span aria-hidden="true">⌨</span>
            <span>123√</span>
          </button>
        </div>
        {submitSlot}
      </div>

      {/* Quick inline symbol / variable bar for required_inline units and expressions/equations */}
      {!disabled && resolvedQuickSymbols.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full"
          aria-label="Швидка вставка символів та змінних"
        >
          <span className="text-[11px] font-bold text-[var(--text-muted)]">
            Швидкі символи:
          </span>
          {resolvedQuickSymbols.map((sym) => (
            <button
              key={sym}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                handleInsert({
                  label: sym,
                  insert: sym === '−' ? '-' : sym,
                  title: `Вставити ${sym}`,
                })
              }
              className="px-2.5 min-h-[40px] min-w-[40px] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] text-xs sm:text-sm font-mono font-bold cursor-pointer touch-manipulation"
            >
              {sym}
            </button>
          ))}
        </div>
      )}

      {/* Row 2: Always-reserved fixed-height formula preview slot (zero CLS for fractions/roots/powers) */}
      <div
        className="w-full min-h-[56px] sm:min-h-[64px] px-3.5 py-2.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] flex flex-wrap items-center justify-between gap-2 text-base sm:text-lg text-[var(--text)] overflow-x-auto overflow-y-visible"
        aria-live="polite"
      >
        <div className="flex items-center gap-2 min-w-0">
          {previewLatex ? (
            <>
              <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">
                Вигляд:
              </span>
              <MathFormulaRenderer latex={previewLatex} className="text-base sm:text-lg leading-normal" />
            </>
          ) : mixedHint ? (
            <span className="text-xs sm:text-sm font-bold text-[var(--primary-dark)]">
              {mixedHint}
            </span>
          ) : (
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Попередній вигляд формули
            </span>
          )}
        </div>

        <div className="text-[11px] font-semibold text-[var(--text-muted)] shrink-0 flex items-center gap-1.5">
          {mixedHint && previewLatex ? (
            <span className="font-bold text-[var(--primary-dark)]">{mixedHint}</span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <span>2 3/4</span>
              <span aria-hidden="true">↔</span>
              <MathFormulaRenderer latex="2\frac{3}{4}" className="text-xs" />
            </span>
          )}
        </div>
      </div>

      {/* Row 3: Full-width built-in keypad directly below the input + preview rows */}
      {keypadOpen && !disabled && (
        <MathKeypadPanel
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          onInsert={handleInsert}
          onBackspace={handleBackspace}
          onClear={handleClear}
          onMoveCursor={handleMoveCursor}
          onSubmitOrDone={handleSubmitOrDone}
          onSwitchToSystemKeyboard={handleSwitchToSystemKeyboard}
          onClose={() => {
            setKeypadOpen(false);
            setMixedStep(null);
          }}
          onMixedFractionAction={handleMixedFractionAction}
          mixedStep={mixedStep}
          hasEnterAction={Boolean(onEnter)}
          keypadProfile={keypadProfile}
        />
      )}
    </div>
  );
};

