import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MathFormulaRenderer } from '../ui/richtext/MathFormulaRenderer';
import { MathKeypadPanel, KeypadTab } from './MathKeypadPanel';
import {
  applyBackspace,
  applyTokenInsert,
  KeypadButtonSpec,
} from './mathKeypadLogic';

interface MathExpressionInputProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  unit?: string;
  disabled?: boolean;
  ariaLabel?: string;
  onEnter?: () => void;
  defaultKeypadTab?: KeypadTab;
  autoOpenOnTouchFocus?: boolean;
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
  placeholder = 'Введіть відповідь або вираз (наприклад: 3/4, 0.75, 2x+1)...',
  unit,
  disabled = false,
  ariaLabel = 'Математична або текстова відповідь',
  onEnter,
  defaultKeypadTab = 'num',
  autoOpenOnTouchFocus = true,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cursorRef = useRef<{ start: number; end: number }>({
    start: value.length,
    end: value.length,
  });
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<KeypadTab>(defaultKeypadTab);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    setIsTouchDevice(detectTouchPointer());
  }, []);

  useEffect(() => {
    if (disabled && keypadOpen) {
      setKeypadOpen(false);
    }
  }, [disabled, keypadOpen]);

  const previewLatex = useMemo(() => toReadableLatexPreview(value), [value]);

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
    } else {
      setUseSystemKeyboard(false);
      setKeypadOpen(true);
      syncCursorFromInput();
    }
  };

  const handleSwitchToSystemKeyboard = () => {
    setUseSystemKeyboard(true);
    setKeypadOpen(false);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const handleSubmitOrDone = () => {
    setKeypadOpen(false);
    if (onEnter) {
      onEnter();
    }
  };

  const inputModeValue = useSystemKeyboard
    ? 'text'
    : keypadOpen || (isTouchDevice && autoOpenOnTouchFocus)
    ? 'none'
    : 'text';

  return (
    <div className="space-y-1.5 flex-1 min-w-0">
      <div className="flex items-center gap-1.5 min-w-0">
        <input
          ref={inputRef}
          type="text"
          inputMode={inputModeValue}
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
            if (isTouchDevice && autoOpenOnTouchFocus && !useSystemKeyboard && !disabled) {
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
              return;
            }
            if (e.key === 'Enter' && onEnter) {
              e.preventDefault();
              setKeypadOpen(false);
              onEnter();
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={ariaLabel}
          className="input-field text-sm font-mono flex-1 min-w-0"
        />
        {unit && (
          <span className="text-xs font-bold text-[var(--color-muted)] shrink-0">
            {unit}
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
          title="Вбудована клавіатура: цифри, дроби, степінь, корінь, символи"
          className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-extrabold rounded-[var(--radius-sm)] border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
            keypadOpen
              ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)]'
              : 'bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)]'
          }`}
        >
          <span aria-hidden="true">⌨</span>
          <span>123√</span>
        </button>
      </div>

      {previewLatex && (
        <div className="px-2.5 py-1 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-xs flex items-center gap-2 text-[var(--text)]">
          <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">Вигляд:</span>
          <MathFormulaRenderer latex={previewLatex} />
        </div>
      )}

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
          onClose={() => setKeypadOpen(false)}
          hasEnterAction={Boolean(onEnter)}
        />
      )}
    </div>
  );
};
