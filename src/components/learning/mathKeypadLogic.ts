export interface KeypadButtonSpec {
  label: string;
  insert: string;
  title: string;
  cursorOffset?: number;
  kind?: 'digit' | 'op' | 'sym';
}

/** Primary 123 tab: digits, decimal separators, fraction key, and core operators */
export const NUM_KEYPAD_ROWS: KeypadButtonSpec[][] = [
  [
    { label: '7', insert: '7', title: '7', kind: 'digit' },
    { label: '8', insert: '8', title: '8', kind: 'digit' },
    { label: '9', insert: '9', title: '9', kind: 'digit' },
    { label: '·', insert: '·', title: 'Множення (·)', kind: 'op' },
    { label: '□/□', insert: '/', title: 'Звичайний дріб (чисельник / знаменник)', kind: 'op' },
  ],
  [
    { label: '4', insert: '4', title: '4', kind: 'digit' },
    { label: '5', insert: '5', title: '5', kind: 'digit' },
    { label: '6', insert: '6', title: '6', kind: 'digit' },
    { label: '+', insert: '+', title: 'Плюс', kind: 'op' },
    { label: '−', insert: '-', title: 'Мінус', kind: 'op' },
  ],
  [
    { label: '1', insert: '1', title: '1', kind: 'digit' },
    { label: '2', insert: '2', title: '2', kind: 'digit' },
    { label: '3', insert: '3', title: '3', kind: 'digit' },
    { label: '=', insert: '=', title: 'Дорівнює', kind: 'op' },
    { label: 'x²', insert: '^2', title: 'Квадрат (^2)', kind: 'op' },
  ],
  [
    { label: '0', insert: '0', title: '0', kind: 'digit' },
    { label: ',', insert: ',', title: 'Десяткова кома', kind: 'digit' },
    { label: '.', insert: '.', title: 'Десяткова крапка', kind: 'digit' },
    { label: '%', insert: '%', title: 'Відсоток (%)', kind: 'op' },
    { label: '␣', insert: ' ', title: 'Пробіл (для мішаного дробу 2 3/4 чи остачі)', kind: 'op' },
  ],
];

/** Secondary √x π tab: powers, roots, modulus, relations (<, >, ≤, ≥, ≠, ≈), constants, logic & subscripts */
export const SYMBOL_KEYPAD_BUTTONS: KeypadButtonSpec[] = [
  { label: 'xⁿ', insert: '^()', title: 'Степінь (уведіть показник)', cursorOffset: -1, kind: 'op' },
  { label: '√', insert: 'sqrt()', title: 'Квадратний корінь', cursorOffset: -1, kind: 'op' },
  { label: '|x|', insert: 'abs()', title: 'Модуль числа або виразу', cursorOffset: -1, kind: 'op' },
  { label: ':', insert: ':', title: 'Ділення / відношення (:)', kind: 'op' },
  { label: '□/□', insert: '/', title: 'Дріб (чисельник/знаменник)', kind: 'op' },
  { label: 'ост.', insert: ' ост. ', title: 'Остача від ділення', kind: 'sym' },

  { label: '<', insert: '<', title: 'Менше (<)', kind: 'sym' },
  { label: '>', insert: '>', title: 'Більше (>)', kind: 'sym' },
  { label: '≤', insert: '≤', title: 'Менше або дорівнює', kind: 'sym' },
  { label: '≥', insert: '≥', title: 'Більше або дорівнює', kind: 'sym' },
  { label: '≠', insert: '≠', title: 'Не дорівнює', kind: 'sym' },
  { label: '≈', insert: '≈', title: 'Приблизно дорівнює', kind: 'sym' },

  { label: 'π', insert: 'π', title: 'Число Пі', kind: 'sym' },
  { label: '±', insert: '±', title: 'Плюс-мінус', kind: 'sym' },
  { label: '°', insert: '°', title: 'Градус', kind: 'sym' },
  { label: '∞', insert: '∞', title: 'Нескінченність', kind: 'sym' },
  { label: '→', insert: '→', title: 'Стрілка реакції або наслідку', kind: 'sym' },
  { label: '⇔', insert: '⇔', title: 'Рівносильність / еквівалентність', kind: 'sym' },

  { label: '∈', insert: '∈', title: 'Належить множині', kind: 'sym' },
  { label: '∧', insert: '∧', title: 'Логічне І (кон’юнкція)', kind: 'sym' },
  { label: '∨', insert: '∨', title: 'Логічне АБО (диз’юнкція)', kind: 'sym' },
  { label: '₂', insert: '₂', title: 'Індекс 2', kind: 'sym' },
  { label: '₃', insert: '₃', title: 'Індекс 3', kind: 'sym' },
  { label: '₄', insert: '₄', title: 'Індекс 4', kind: 'sym' },
];

/** Formula & variable builder tab (a b x): variables + quick formula connectors */
export const FORMULA_VAR_BUTTONS: KeypadButtonSpec[] = [
  { label: 'x', insert: 'x', title: 'Змінна x', kind: 'op' },
  { label: 'y', insert: 'y', title: 'Змінна y', kind: 'op' },
  { label: 'z', insert: 'z', title: 'Змінна z', kind: 'op' },
  { label: 'a', insert: 'a', title: 'Змінна a', kind: 'op' },
  { label: 'b', insert: 'b', title: 'Змінна b', kind: 'op' },
  { label: 'c', insert: 'c', title: 'Змінна c', kind: 'op' },

  { label: 'n', insert: 'n', title: 'Змінна n', kind: 'op' },
  { label: 'k', insert: 'k', title: 'Коефіцієнт k', kind: 'op' },
  { label: 'm', insert: 'm', title: 'Маса / параметр m', kind: 'op' },
  { label: 't', insert: 't', title: 'Час t', kind: 'op' },
  { label: 'v', insert: 'v', title: 'Швидкість v', kind: 'op' },
  { label: 's', insert: 's', title: 'Шлях s', kind: 'op' },

  { label: 'S', insert: 'S', title: 'Площа S', kind: 'sym' },
  { label: 'P', insert: 'P', title: 'Периметр P', kind: 'sym' },
  { label: 'V', insert: 'V', title: 'Об’єм V', kind: 'sym' },
  { label: 'R', insert: 'R', title: 'Радіус R', kind: 'sym' },
  { label: 'h', insert: 'h', title: 'Висота h', kind: 'sym' },
  { label: 'F', insert: 'F', title: 'Сила F', kind: 'sym' },

  { label: '=', insert: '=', title: 'Дорівнює', kind: 'op' },
  { label: '·', insert: '·', title: 'Множення (·)', kind: 'op' },
  { label: '+', insert: '+', title: 'Плюс', kind: 'op' },
  { label: '−', insert: '-', title: 'Мінус', kind: 'op' },
  { label: '(', insert: '(', title: 'Відкрити дужку', kind: 'op' },
  { label: ')', insert: ')', title: 'Закрити дужку', kind: 'op' },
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

  // Delete `sqrt(` or `abs(` as a single token for cleaner touch editing
  const before = value.slice(0, start);
  for (const fnPrefix of ['sqrt(', 'abs(']) {
    if (before.endsWith(fnPrefix)) {
      const cut = start - fnPrefix.length;
      return {
        nextValue: value.slice(0, cut) + value.slice(end),
        nextCursor: cut,
      };
    }
  }

  const cut = start - 1;
  return {
    nextValue: value.slice(0, cut) + value.slice(end),
    nextCursor: cut,
  };
}

export type MixedFractionStep = 'whole' | 'num' | 'den';

export interface MixedFractionTransition extends EditCursorResult {
  nextStep: MixedFractionStep | null;
}

/**
 * Pure sequential builder for mixed fractions (`ціле` -> `чисельник` -> `знаменник`)
 * producing clean `2 3/4` notation without requiring the learner to hunt for the spacebar.
 */
export function advanceMixedFractionStep(
  value: string,
  selStart: number,
  selEnd: number,
  currentStep: MixedFractionStep | null
): MixedFractionTransition {
  const start = Math.max(0, Math.min(selStart, value.length));
  const end = Math.max(start, Math.min(selEnd, value.length));
  const before = value.slice(0, start);

  if (currentStep === null) {
    // If learner already typed the whole part (digits), insert space and jump straight to numerator
    if (/\d$/.test(before)) {
      const inserted = applyTokenInsert(value, start, end, { insert: ' ' });
      return { ...inserted, nextStep: 'num' };
    }
    return { nextValue: value, nextCursor: end, nextStep: 'whole' };
  }

  if (currentStep === 'whole') {
    const needsSpace = before.length > 0 && !/\s$/.test(before);
    const inserted = needsSpace
      ? applyTokenInsert(value, start, end, { insert: ' ' })
      : { nextValue: value, nextCursor: end };
    return { ...inserted, nextStep: 'num' };
  }

  if (currentStep === 'num') {
    const needsSlash = !before.endsWith('/');
    const inserted = needsSlash
      ? applyTokenInsert(value, start, end, { insert: '/' })
      : { nextValue: value, nextCursor: end };
    return { ...inserted, nextStep: 'den' };
  }

  // 'den' -> finish mixed fraction entry
  return { nextValue: value, nextCursor: end, nextStep: null };
}

export function getMixedFractionStepLabel(step: MixedFractionStep | null): string | null {
  switch (step) {
    case 'whole':
      return 'Мішане число · крок 1/3: введіть цілу частину';
    case 'num':
      return 'Мішане число · крок 2/3: введіть чисельник';
    case 'den':
      return 'Мішане число · крок 3/3: введіть знаменник';
    default:
      return null;
  }
}

export function looksLikeNumericOrMathAnswer(expected: unknown): boolean {
  if (expected === undefined || expected === null) return false;
  const s = String(expected).trim();
  if (!s) return false;
  // Pure/signed numbers, decimals, fractions, mixed numbers, inequalities, or formulas with math symbols/operators
  return (
    /^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:\s*\/\s*\d+)?$/.test(s) ||
    /^-?\d+\s+\d+\s*\/\s*\d+$/.test(s) ||
    /^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)\s*[а-яА-ЯїієґЇІЄҐa-zA-Z°%²³]+$/.test(s) ||
    /[=<>^√≤≥≠≈π∞±·:→⇔∈∧∨]/.test(s) ||
    /\b(?:sqrt|abs)\s*\(/i.test(s) ||
    /^\|[^|]+\|$/.test(s)
  );
}
