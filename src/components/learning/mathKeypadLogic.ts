export interface KeypadButtonSpec {
  label: string;
  insert: string;
  title: string;
  cursorOffset?: number;
  kind?: 'digit' | 'op' | 'sym';
}

export const NUM_KEYPAD_ROWS: KeypadButtonSpec[][] = [
  [
    { label: '7', insert: '7', title: '7', kind: 'digit' },
    { label: '8', insert: '8', title: '8', kind: 'digit' },
    { label: '9', insert: '9', title: '9', kind: 'digit' },
    { label: '/', insert: '/', title: 'Дріб (чисельник/знаменник)', kind: 'op' },
  ],
  [
    { label: '4', insert: '4', title: '4', kind: 'digit' },
    { label: '5', insert: '5', title: '5', kind: 'digit' },
    { label: '6', insert: '6', title: '6', kind: 'digit' },
    { label: '−', insert: '-', title: 'Мінус', kind: 'op' },
  ],
  [
    { label: '1', insert: '1', title: '1', kind: 'digit' },
    { label: '2', insert: '2', title: '2', kind: 'digit' },
    { label: '3', insert: '3', title: '3', kind: 'digit' },
    { label: '+', insert: '+', title: 'Плюс', kind: 'op' },
  ],
  [
    { label: '0', insert: '0', title: '0', kind: 'digit' },
    { label: ',', insert: ',', title: 'Десяткова кома', kind: 'digit' },
    { label: '.', insert: '.', title: 'Десяткова крапка', kind: 'digit' },
    { label: 'x²', insert: '^2', title: 'Квадрат (^2)', kind: 'op' },
  ],
];

export const SYMBOL_KEYPAD_BUTTONS: KeypadButtonSpec[] = [
  { label: '□/□', insert: '/', title: 'Дріб (чисельник/знаменник)', kind: 'op' },
  { label: 'x²', insert: '^2', title: 'Квадрат (^2)', kind: 'op' },
  { label: 'xⁿ', insert: '^()', title: 'Степінь', cursorOffset: -1, kind: 'op' },
  { label: '√', insert: 'sqrt()', title: 'Квадратний корінь', cursorOffset: -1, kind: 'op' },
  { label: '(', insert: '(', title: 'Відкрити дужку', kind: 'op' },
  { label: ')', insert: ')', title: 'Закрити дужку', kind: 'op' },
  { label: '·', insert: '·', title: 'Множення', kind: 'op' },
  { label: '=', insert: '=', title: 'Дорівнює', kind: 'op' },
  { label: '≤', insert: '≤', title: 'Менше або дорівнює', kind: 'sym' },
  { label: '≥', insert: '≥', title: 'Більше або дорівнює', kind: 'sym' },
  { label: '≠', insert: '≠', title: 'Не дорівнює', kind: 'sym' },
  { label: '≈', insert: '≈', title: 'Приблизно дорівнює', kind: 'sym' },
  { label: '±', insert: '±', title: 'Плюс-мінус', kind: 'sym' },
  { label: 'π', insert: 'π', title: 'Число Пі', kind: 'sym' },
  { label: '∞', insert: '∞', title: 'Нескінченність', kind: 'sym' },
  { label: '°', insert: '°', title: 'Градус', kind: 'sym' },
  { label: '→', insert: '→', title: 'Стрілка реакції або наслідку', kind: 'sym' },
  { label: '₂', insert: '₂', title: 'Хімічний індекс 2', kind: 'sym' },
  { label: '₃', insert: '₃', title: 'Хімічний індекс 3', kind: 'sym' },
  { label: '₄', insert: '₄', title: 'Хімічний індекс 4', kind: 'sym' },
];

export interface EditCursorResult {
  nextValue: string;
  nextCursor: number;
}

export function applyTokenInsert(
  value: string,
  selStart: number,
  selEnd: number,
  spec: Pick<KeypadButtonSpec, 'insert' | 'cursorOffset'>
): EditCursorResult {
  const start = Math.max(0, Math.min(selStart, value.length));
  const end = Math.max(start, Math.min(selEnd, value.length));
  const nextValue = value.slice(0, start) + spec.insert + value.slice(end);
  const rawCursor = start + spec.insert.length + (spec.cursorOffset || 0);
  const nextCursor = Math.max(0, Math.min(rawCursor, nextValue.length));
  return { nextValue, nextCursor };
}

export function applyBackspace(
  value: string,
  selStart: number,
  selEnd: number
): EditCursorResult {
  const start = Math.max(0, Math.min(selStart, value.length));
  const end = Math.max(start, Math.min(selEnd, value.length));

  if (end > start) {
    return {
      nextValue: value.slice(0, start) + value.slice(end),
      nextCursor: start,
    };
  }
  if (start === 0) {
    return { nextValue: value, nextCursor: 0 };
  }

  // Delete `sqrt(` as a single token for cleaner touch editing
  const before = value.slice(0, start);
  if (before.endsWith('sqrt(')) {
    const cut = start - 5;
    return {
      nextValue: value.slice(0, cut) + value.slice(end),
      nextCursor: cut,
    };
  }

  const cut = start - 1;
  return {
    nextValue: value.slice(0, cut) + value.slice(end),
    nextCursor: cut,
  };
}

export function looksLikeNumericOrMathAnswer(expected: unknown): boolean {
  if (expected === undefined || expected === null) return false;
  const s = String(expected).trim();
  if (!s) return false;
  // Pure/signed numbers, decimals, fractions, or short formulas with digits/operators
  return (
    /^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:\s*\/\s*\d+)?$/.test(s) ||
    /^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)\s*[а-яА-ЯїієґЇІЄҐa-zA-Z°%²³]+$/.test(s) ||
    /[=^√≤≥≠≈π∞±·]/.test(s)
  );
}
