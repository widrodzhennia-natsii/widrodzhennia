import type { AnswerFieldKind, AnswerMode } from '../../core/contracts/campaign.contract';
import type { KeypadProfile } from '../../core/contracts/canvasGame.contract';

export type { KeypadProfile };

export type KeypadMode = 'auto' | 'always_internal' | 'system_only';

export const ALLOWED_KEYPAD_PROFILES: KeypadProfile[] = [
  'int',
  'decimal',
  'signed',
  'fraction',
  'pair',
];

export const ALLOWED_KEYPAD_MODES: KeypadMode[] = [
  'auto',
  'always_internal',
  'system_only',
];

export type CompactKeyAction =
  | { kind: 'insert'; label: string; insert: string; title: string }
  | { kind: 'backspace'; label: string; title: string }
  | { kind: 'clear'; label: string; title: string }
  | { kind: 'mixed_fraction'; label: string; title: string }
  | { kind: 'submit'; label: string; title: string };

export interface CompactProfileDefinition {
  id: KeypadProfile;
  title: string;
  allowCharsRegex: RegExp;
  keys: CompactKeyAction[];
}

const DIGIT_KEYS_TOP: CompactKeyAction[] = [
  { kind: 'insert', label: '7', insert: '7', title: '7' },
  { kind: 'insert', label: '8', insert: '8', title: '8' },
  { kind: 'insert', label: '9', insert: '9', title: '9' },
];
const DIGIT_KEYS_MID: CompactKeyAction[] = [
  { kind: 'insert', label: '4', insert: '4', title: '4' },
  { kind: 'insert', label: '5', insert: '5', title: '5' },
  { kind: 'insert', label: '6', insert: '6', title: '6' },
];
const DIGIT_KEYS_BOT: CompactKeyAction[] = [
  { kind: 'insert', label: '1', insert: '1', title: '1' },
  { kind: 'insert', label: '2', insert: '2', title: '2' },
  { kind: 'insert', label: '3', insert: '3', title: '3' },
];
const KEY_ZERO: CompactKeyAction = { kind: 'insert', label: '0', insert: '0', title: '0' };
const KEY_BACKSPACE: CompactKeyAction = { kind: 'backspace', label: '⌫', title: 'Стерти символ' };
const KEY_CLEAR: CompactKeyAction = { kind: 'clear', label: 'C', title: 'Очистити поле' };
const KEY_SUBMIT: CompactKeyAction = { kind: 'submit', label: '✓', title: 'Підтвердити відповідь' };
const KEY_COMMA: CompactKeyAction = { kind: 'insert', label: ',', insert: ',', title: 'Десяткова кома' };
const KEY_MINUS: CompactKeyAction = { kind: 'insert', label: '−', insert: '-', title: 'Мінус (−)' };
const KEY_SLASH: CompactKeyAction = { kind: 'insert', label: '/', insert: '/', title: 'Риска дробу (/)' };
const KEY_SEMI: CompactKeyAction = { kind: 'insert', label: ';', insert: ';', title: 'Крапка з комою (;)' };
const KEY_MIXED_FRACTION: CompactKeyAction = {
  kind: 'mixed_fraction',
  label: 'ціла частина',
  title: 'Мішане число: ціла частина → чисельник → знаменник',
};

export const COMPACT_KEYPAD_PROFILES: Record<KeypadProfile, CompactProfileDefinition> = {
  int: {
    id: 'int',
    title: 'Ціле число',
    allowCharsRegex: /[0-9]/,
    keys: [
      ...DIGIT_KEYS_TOP,
      KEY_BACKSPACE,
      ...DIGIT_KEYS_MID,
      KEY_CLEAR,
      ...DIGIT_KEYS_BOT,
      KEY_ZERO,
      KEY_SUBMIT,
    ],
  },
  decimal: {
    id: 'decimal',
    title: 'Десятковий дріб',
    allowCharsRegex: /[0-9,.]/,
    keys: [
      ...DIGIT_KEYS_TOP,
      KEY_BACKSPACE,
      ...DIGIT_KEYS_MID,
      KEY_CLEAR,
      ...DIGIT_KEYS_BOT,
      KEY_COMMA,
      KEY_ZERO,
      KEY_SUBMIT,
    ],
  },
  signed: {
    id: 'signed',
    title: 'Раціональне число',
    allowCharsRegex: /[0-9,.\-+−]/,
    keys: [
      ...DIGIT_KEYS_TOP,
      KEY_BACKSPACE,
      ...DIGIT_KEYS_MID,
      KEY_CLEAR,
      ...DIGIT_KEYS_BOT,
      KEY_MINUS,
      KEY_ZERO,
      KEY_COMMA,
      KEY_SUBMIT,
    ],
  },
  fraction: {
    id: 'fraction',
    title: 'Звичайний або мішаний дріб',
    allowCharsRegex: /[0-9/\s\-−]/,
    keys: [
      ...DIGIT_KEYS_TOP,
      KEY_BACKSPACE,
      ...DIGIT_KEYS_MID,
      KEY_SLASH,
      ...DIGIT_KEYS_BOT,
      KEY_ZERO,
      KEY_MIXED_FRACTION,
      KEY_CLEAR,
      KEY_SUBMIT,
    ],
  },
  pair: {
    id: 'pair',
    title: 'Координати або пара чисел',
    allowCharsRegex: /[0-9,.;\-−\s]/,
    keys: [
      ...DIGIT_KEYS_TOP,
      KEY_BACKSPACE,
      ...DIGIT_KEYS_MID,
      KEY_SEMI,
      ...DIGIT_KEYS_BOT,
      KEY_MINUS,
      KEY_ZERO,
      KEY_COMMA,
      KEY_CLEAR,
      KEY_SUBMIT,
    ],
  },
};

export function normalizeKeypadProfile(raw: unknown): KeypadProfile {
  if (typeof raw === 'string' && (ALLOWED_KEYPAD_PROFILES as string[]).includes(raw)) {
    return raw as KeypadProfile;
  }
  return 'decimal';
}

export function clampMaxLength(raw: unknown, fallback = 32): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(1, Math.min(64, Math.floor(num)));
}

/**
 * Normalizes Cyrillic layout decimal separators (`б`/`ю`) and strips disallowed
 * characters for the active KeypadProfile while respecting `maxLength`.
 */
export function sanitizeBridgeInputValue(
  raw: string,
  profile: KeypadProfile,
  maxLength = 32
): string {
  const limit = clampMaxLength(maxLength);
  const normalized = String(raw || '')
    .replace(/−/g, '-')
    .replace(/(\d)[бБюЮ](?=\d)/g, '$1,')
    .replace(/^[бБюЮ](?=\d)/, '0,');

  const spec = COMPACT_KEYPAD_PROFILES[profile] || COMPACT_KEYPAD_PROFILES.decimal;
  let filtered = '';
  for (const ch of normalized) {
    if (spec.allowCharsRegex.test(ch)) {
      filtered += ch;
      if (filtered.length >= limit) break;
    }
  }
  return filtered;
}

export function mapFieldKindToKeypadProfile(
  fieldKind?: AnswerFieldKind,
  answerMode?: AnswerMode
): KeypadProfile | undefined {
  if (fieldKind === 'fraction') return 'fraction';
  if (fieldKind === 'number') return 'signed';
  if (answerMode === 'multi_field') return 'pair';
  return undefined;
}
