import React, { useMemo, useRef, useState } from 'react';
import { MathFormulaRenderer } from '../ui/richtext/MathFormulaRenderer';

interface MathExpressionInputProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  unit?: string;
  disabled?: boolean;
  ariaLabel?: string;
  onEnter?: () => void;
}

interface KeypadButtonSpec {
  label: string;
  insert: string;
  title: string;
  cursorOffset?: number;
}

const MATH_KEYPAD_BUTTONS: KeypadButtonSpec[] = [
  { label: '□/□', insert: '/', title: 'Дріб (чисельник/знаменник)' },
  { label: 'xⁿ', insert: '^2', title: 'Степінь (наприклад, ^2 або ^(n))' },
  { label: '√', insert: 'sqrt()', title: 'Квадратний корінь', cursorOffset: -1 },
  { label: '·', insert: '·', title: 'Множення' },
  { label: '≤', insert: '≤', title: 'Менше або дорівнює' },
  { label: '≥', insert: '≥', title: 'Більше або дорівнює' },
  { label: '≠', insert: '≠', title: 'Не дорівнює' },
  { label: 'π', insert: 'π', title: 'Число Пі' },
  { label: '∞', insert: '∞', title: 'Нескінченність' },
  { label: '→', insert: '→', title: 'Стрілка реакції або наслідку' },
  { label: '₂', insert: '₂', title: 'Хімічний індекс 2' },
  { label: '₃', insert: '₃', title: 'Хімічний індекс 3' },
  { label: '₄', insert: '₄', title: 'Хімічний індекс 4' },
];

function toReadableLatexPreview(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (!/[\/^_√≤≥≠π∞→₀-₉²³]/.test(s) && !s.includes('sqrt(')) return null;
  let tex = s
    .replace(/(\d+|[a-zA-Zа-яА-ЯїієґЇІЄҐ]+)\s*\/\s*(\d+|[a-zA-Zа-яА-ЯїієґЇІЄҐ]+)/g, '\\frac{$1}{$2}')
    .replace(/sqrt\(([^)]+)\)/g, '\\sqrt{$1}')
    .replace(/√\(([^)]+)\)/g, '\\sqrt{$1}')
    .replace(/·/g, '\\cdot ')
    .replace(/π/g, '\\pi ')
    .replace(/∞/g, '\\infty ')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≠/g, '\\ne ')
    .replace(/→/g, '\\rightarrow ')
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (c) => `_${'₀₁₂₃₄₅₆₇₈₉'.indexOf(c)}`);
  return tex;
}

export const MathExpressionInput: React.FC<MathExpressionInputProps> = ({
  value,
  onChange,
  placeholder = 'Введіть відповідь або вираз (наприклад: 3/4, 0.75, 2x+1)...',
  unit,
  disabled = false,
  ariaLabel = 'Математична або текстова відповідь',
  onEnter,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [keypadOpen, setKeypadOpen] = useState(false);

  const previewLatex = useMemo(() => toReadableLatexPreview(value), [value]);

  const insertTokenAtCursor = (spec: KeypadButtonSpec) => {
    if (disabled) return;
    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const nextVal = value.slice(0, start) + spec.insert + value.slice(end);
    onChange(nextVal);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const targetPos = start + spec.insert.length + (spec.cursorOffset || 0);
      el.setSelectionRange(targetPos, targetPos);
    });
  };

  return (
    <div className="space-y-1.5 flex-1 min-w-0">
      <div className="flex items-center gap-1.5 min-w-0">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onEnter) {
              e.preventDefault();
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
          onClick={() => setKeypadOpen((prev) => !prev)}
          aria-expanded={keypadOpen}
          aria-label="Відкрити або приховати математичну клавіатуру символів"
          title="Математичні та хімічні символи (дріб, степінь, корінь, індекси)"
          className={`px-2.5 py-2 text-xs font-extrabold rounded-[var(--radius-sm)] border transition-colors cursor-pointer shrink-0 ${
            keypadOpen
              ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)]'
              : 'bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)]'
          }`}
        >
          √x
        </button>
      </div>

      {previewLatex && (
        <div className="px-2.5 py-1 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-xs flex items-center gap-2 text-[var(--text)]">
          <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">Вигляд:</span>
          <MathFormulaRenderer latex={previewLatex} />
        </div>
      )}

      {keypadOpen && !disabled && (
        <div
          role="toolbar"
          aria-label="Панель математичних та хімічних символів"
          className="flex flex-wrap gap-1.5 p-2 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)]"
        >
          {MATH_KEYPAD_BUTTONS.map((btn) => (
            <button
              key={btn.label}
              type="button"
              title={btn.title}
              onClick={() => insertTokenAtCursor(btn)}
              className="px-2.5 py-1.5 min-w-[36px] text-xs font-extrabold font-mono bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-[var(--radius-sm)] hover:border-[var(--accent)] hover:bg-[var(--hl-bg)] cursor-pointer transition-colors"
            >
              {btn.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
