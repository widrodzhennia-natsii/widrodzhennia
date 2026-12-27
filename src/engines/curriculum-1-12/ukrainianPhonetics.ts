export const UK_PHONETIC_VOWELS: readonly string[] = ['а', 'е', 'и', 'і', 'о', 'у'];

export const UK_PHONETIC_CONSONANTS: readonly string[] = [
  'б',
  'в',
  'г',
  'ґ',
  'д',
  'ж',
  'з',
  'й',
  'к',
  'л',
  'м',
  'н',
  'п',
  'р',
  'с',
  'т',
  'ф',
  'х',
  'ц',
  'ч',
  'ш',
  'дж',
  'дз',
];

export const COMBINING_ACUTE = '\u0301';

export type PhoneticModifierId = 'stress' | 'soft' | 'half_soft' | 'length' | 'syllable';

export interface PhoneticModifierMeta {
  id: PhoneticModifierId;
  symbol: string;
  buttonLabel: string;
  shortRole: string;
  explanation: string;
}

export const PHONETIC_MODIFIERS: readonly PhoneticModifierMeta[] = [
  {
    id: 'stress',
    symbol: COMBINING_ACUTE,
    buttonLabel: 'а́',
    shortRole: 'Наголос',
    explanation:
      'Виділяє наголошений голосний звук. На приголосні не ставиться. Можна натиснути перед новим голосним або одразу після нього.',
  },
  {
    id: 'soft',
    symbol: "'",
    buttonLabel: "'",
    shortRole: 'М’якість',
    explanation:
      "Позначає м’яку вимову попереднього приголосного звука замість букви «ь» (наприклад, [л'іс]).",
  },
  {
    id: 'half_soft',
    symbol: '’',
    buttonLabel: '’',
    shortRole: 'Напівпом’як.',
    explanation:
      'Показує легке пом’якшення приголосного перед і, я, ю, є або в збігах приголосних (наприклад, [п’іч]).',
  },
  {
    id: 'length',
    symbol: ':',
    buttonLabel: ':',
    shortRole: 'Подовження',
    explanation:
      "Позначає довгий приголосний звук при подвоєнні букв (наприклад, [жит':а́]).",
  },
  {
    id: 'syllable',
    symbol: '-',
    buttonLabel: '-',
    shortRole: 'Межа складу',
    explanation:
      'За бажанням відокремлює склади всередині транскрипції (на перевірку не впливає).',
  },
];

const UK_VOWEL_LETTERS_SET = new Set(['а', 'е', 'є', 'и', 'і', 'ї', 'о', 'у', 'ю', 'я']);

const STANDARD_SOUND_SET = new Set<string>([
  ...UK_PHONETIC_VOWELS,
  ...UK_PHONETIC_CONSONANTS,
  "'",
  '’',
  ':',
  '-',
  COMBINING_ACUTE,
]);

/** Returns true if the character represents a Ukrainian vowel letter (supports uppercase and ї/Ї). */
export function isVowelLetter(ch: string): boolean {
  if (!ch) return false;
  const base = stripStressFromToken(ch).toLowerCase();
  return base.length === 1 && UK_VOWEL_LETTERS_SET.has(base);
}

/** Returns true if a phonetic token represents a vowel sound (with or without stress mark). */
export function isVowelToken(token: string): boolean {
  if (!token) return false;
  const base = stripStressFromToken(token).toLowerCase();
  return base.length === 1 && UK_VOWEL_LETTERS_SET.has(base);
}

export function stripStressFromToken(token: string): string {
  return token.normalize('NFD').replace(/\u0301/g, '').normalize('NFC');
}

export function tokenHasStress(token: string): boolean {
  return token.normalize('NFD').includes(COMBINING_ACUTE);
}

export function toggleStressOnToken(token: string): string {
  if (!isVowelToken(token)) return token;
  if (tokenHasStress(token)) {
    return stripStressFromToken(token);
  }
  return `${stripStressFromToken(token)}${COMBINING_ACUTE}`;
}

/**
 * Finds the index of the first Ukrainian vowel inside a syllable string.
 * Returns -1 when the syllable has no vowel letter.
 */
export function findPrimaryVowelIndex(syllable: string): number {
  for (let i = 0; i < syllable.length; i++) {
    if (isVowelLetter(syllable[i])) return i;
  }
  return -1;
}

/**
 * Parses a transcription string like "[м'і́сто]" into base tokens for comparison
 * and extra-symbol extraction.
 */
export function extractExtraTaskSymbols(
  targetTranscription?: string,
  customBank?: string[]
): string[] {
  const extras = new Set<string>();
  const targetClean = (targetTranscription || '')
    .replace(/[\[\]\s·\-]/g, '')
    .normalize('NFD')
    .replace(/\u0301/g, '')
    .normalize('NFC')
    .toLowerCase();

  for (let i = 0; i < targetClean.length; i++) {
    const ch = targetClean[i];
    if (ch === 'ʹ' || ch === '′' || ch === 'ː') continue;
    if (!STANDARD_SOUND_SET.has(ch)) {
      extras.add(ch);
    }
  }

  // Only add non-standard custom bank entries if they are genuinely needed by the target
  // (avoids polluting the clean 3-group keyboard with redundant pairs like "м'" or stray "ь").
  if (Array.isArray(customBank)) {
    for (const rawItem of customBank) {
      const item = String(rawItem || '').trim().toLowerCase();
      if (!item) continue;
      if (item.length === 2 && (item.endsWith("'") || item.endsWith('’'))) continue;
      if (STANDARD_SOUND_SET.has(item)) continue;
      if (targetClean.includes(item)) {
        extras.add(item);
      }
    }
  }

  return Array.from(extras);
}

/**
 * Normalizes a transcription string for fair pedagogical comparison.
 */
export function normalizeTranscription(
  raw: string,
  options: { stripStress?: boolean; unifyHalfSoft?: boolean } = {}
): string {
  const { stripStress = false, unifyHalfSoft = false } = options;
  let s = (raw || '')
    .replace(/[\[\]\s·\-]/g, '')
    .toLowerCase()
    .normalize('NFD');

  // Normalize visually identical modifiers from different keyboards
  s = s.replace(/[ʹ′`]/g, "'").replace(/ː/g, ':').replace(/ˈ/g, '');

  if (unifyHalfSoft) {
    s = s.replace(/’/g, "'");
  }
  if (stripStress) {
    s = s.replace(/\u0301/g, '');
  }
  return s;
}

export interface TranscriptionCompareResult {
  exactMatch: boolean;
  soundsMatchWithoutMarks: boolean;
  stressMissingOrWrong: boolean;
  softnessOrLengthMismatch: boolean;
}

/**
 * Compares learner transcription against expected target with fair Unicode &
 * modifier normalization, returning granular hints without spoiling the answer.
 */
export function compareTranscriptions(
  actualRaw: string,
  expectedRaw: string
): TranscriptionCompareResult {
  const expectedNfd = (expectedRaw || '').normalize('NFD');
  const expectedHasStress = expectedNfd.includes(COMBINING_ACUTE);
  const expectedHasHalfSoft = expectedNfd.includes('’');

  const normOpts = {
    stripStress: !expectedHasStress,
    unifyHalfSoft: !expectedHasHalfSoft,
  };

  const normActual = normalizeTranscription(actualRaw, normOpts);
  const normExpected = normalizeTranscription(expectedRaw, normOpts);
  const exactMatch = normActual === normExpected;

  const actualNoStress = normalizeTranscription(actualRaw, {
    stripStress: true,
    unifyHalfSoft: true,
  });
  const expectedNoStress = normalizeTranscription(expectedRaw, {
    stripStress: true,
    unifyHalfSoft: true,
  });

  const stripAllMarks = (v: string) => v.replace(/['’:]/g, '');
  const soundsMatchWithoutMarks = stripAllMarks(actualNoStress) === stripAllMarks(expectedNoStress);
  const softnessOrLengthMismatch = soundsMatchWithoutMarks && actualNoStress !== expectedNoStress;
  const stressMissingOrWrong =
    expectedHasStress && actualNoStress === expectedNoStress && !exactMatch;

  return {
    exactMatch,
    soundsMatchWithoutMarks,
    stressMissingOrWrong,
    softnessOrLengthMismatch,
  };
}

/**
 * Computes syllable spans [startIdx, endIdxInclusive] from letter-break flags.
 */
export function computeSyllableRanges(
  letterCount: number,
  breaks: boolean[]
): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  if (letterCount <= 0) return ranges;
  let start = 0;
  for (let i = 0; i < letterCount - 1; i++) {
    if (breaks[i]) {
      ranges.push({ start, end: i });
      start = i + 1;
    }
  }
  ranges.push({ start, end: letterCount - 1 });
  return ranges;
}
