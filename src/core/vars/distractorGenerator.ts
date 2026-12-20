import {
  normalizeMathExpressionDecimals,
  normalizeNumericDecimalInput,
} from '../math/decimalNormalization';
import type { DistractorSpec, QuizOptionObj } from '../contracts/campaign.contract';
import {
  createMulberry32,
  evaluateSafeExpression,
  interpolateVarTemplate,
  VarMap,
} from './var-engine';

export interface NormalizedQuizOption {
  text: string;
  isCorrect: boolean;
  feedbackSuccess?: string;
  feedbackFail?: string;
  misconceptionTag?: string;
  diagnosticFeedback?: string;
  theoryRefId?: string;
}

/**
 * Deterministic Fisher-Yates shuffle seeded by `seed` string.
 * Stable within the same attempt (`questId + blockId + variantNonce`).
 */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  if (out.length <= 1) return out;
  const rng = createMulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function normalizeAnswerKey(raw: string): string {
  return normalizeMathExpressionDecimals(raw)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function formatNumericValue(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(4)));
}

function evaluateDistractorCandidate(
  spec: DistractorSpec,
  vars: VarMap,
  seed: string
): string | null {
  if (spec.formula && spec.formula.trim()) {
    const raw = spec.formula.trim();
    const cleaned = raw.startsWith('=') ? raw.slice(1) : raw;
    const val = evaluateSafeExpression(cleaned, vars);
    const valStr = formatNumericValue(val);
    if (spec.labelTemplate) {
      return interpolateVarTemplate(spec.labelTemplate, { ...vars, distractorValue: valStr });
    }
    return valStr;
  }
  if (Array.isArray(spec.pickFrom) && spec.pickFrom.length > 0) {
    const rng = createMulberry32(`${seed}::pick::${spec.misconceptionTag}`);
    const chosen = spec.pickFrom[Math.floor(rng() * spec.pickFrom.length)];
    return interpolateVarTemplate(chosen, vars);
  }
  if (spec.labelTemplate) {
    return interpolateVarTemplate(spec.labelTemplate, vars);
  }
  return null;
}

export interface BuiltQuizOptionsResult {
  options: NormalizedQuizOption[];
  correctIndex: number;
  correctIndices: number[];
}

/**
 * Merges static quiz options with optional `distractorSpecs` generated from
 * misconception formulas, deduplicates against the correct answer(s),
 * and deterministically shuffles options by `seed` so correct answers never
 * stay stuck on index 0/1.
 */
export function buildQuizOptionsWithAntiGuessing(params: {
  rawOptions: Array<string | QuizOptionObj>;
  correctIndex?: number;
  correctIndices?: number[];
  multiSelect?: boolean;
  distractorSpecs?: DistractorSpec[];
  vars?: VarMap;
  seed: string;
  defaultTheoryRefId?: string;
  maxWrongOptions?: number;
}): BuiltQuizOptionsResult {
  const {
    rawOptions = [],
    correctIndex = 0,
    correctIndices,
    multiSelect = false,
    distractorSpecs = [],
    vars = {},
    seed,
    defaultTheoryRefId,
    maxWrongOptions,
  } = params;

  const baseNormalized: NormalizedQuizOption[] = rawOptions.map((opt, idx) => {
    if (typeof opt === 'string') {
      const isCorrect = multiSelect && Array.isArray(correctIndices)
        ? correctIndices.includes(idx)
        : idx === correctIndex;
      return {
        text: interpolateVarTemplate(opt, vars),
        isCorrect,
        theoryRefId: defaultTheoryRefId,
      };
    }
    const isCorrect =
      opt.isCorrect !== undefined
        ? Boolean(opt.isCorrect)
        : multiSelect && Array.isArray(correctIndices)
        ? correctIndices.includes(idx)
        : idx === correctIndex;
    return {
      text: interpolateVarTemplate(opt.text, vars),
      isCorrect,
      feedbackSuccess: opt.feedbackSuccess ? interpolateVarTemplate(opt.feedbackSuccess, vars) : undefined,
      feedbackFail: opt.feedbackFail ? interpolateVarTemplate(opt.feedbackFail, vars) : undefined,
      misconceptionTag: opt.misconceptionTag,
      diagnosticFeedback: opt.diagnosticFeedback
        ? interpolateVarTemplate(opt.diagnosticFeedback, vars)
        : undefined,
      theoryRefId: opt.theoryRefId || defaultTheoryRefId,
    };
  });

  const seenKeys = new Set<string>(baseNormalized.map((o) => normalizeAnswerKey(o.text)));
  const correctKeys = new Set<string>(
    baseNormalized.filter((o) => o.isCorrect).map((o) => normalizeAnswerKey(o.text))
  );

  const generatedWrongs: NormalizedQuizOption[] = [];
  for (const spec of distractorSpecs) {
    let candidate = evaluateDistractorCandidate(spec, vars, seed);
    if (!candidate) continue;
    let norm = normalizeAnswerKey(candidate);

    // Collision auto-step correction when a misconception formula evaluates equal to a correct/seen option
    if (seenKeys.has(norm) || correctKeys.has(norm)) {
      const numeric = Number(normalizeNumericDecimalInput(candidate));
      if (Number.isFinite(numeric)) {
        const offsets = [1, -1, 2, -2, 5, -5, 10];
        let resolvedUnique: string | null = null;
        for (const off of offsets) {
          const nextNum = numeric + off;
          if (numeric >= 0 && nextNum < 0) continue;
          const nextStr = formatNumericValue(nextNum);
          const nextNorm = normalizeAnswerKey(nextStr);
          if (!seenKeys.has(nextNorm) && !correctKeys.has(nextNorm)) {
            resolvedUnique = nextStr;
            norm = nextNorm;
            break;
          }
        }
        candidate = resolvedUnique ?? '';
      } else {
        candidate = '';
      }
    }

    if (!candidate) continue;
    seenKeys.add(norm);
    generatedWrongs.push({
      text: candidate,
      isCorrect: false,
      misconceptionTag: spec.misconceptionTag,
      diagnosticFeedback: interpolateVarTemplate(spec.feedback, vars),
      feedbackFail: interpolateVarTemplate(spec.feedback, vars),
      theoryRefId: spec.theoryRefId || defaultTheoryRefId,
    });
  }

  // Deduplicate base options preserving order
  const uniqueMap = new Map<string, NormalizedQuizOption>();
  for (const item of [...baseNormalized, ...generatedWrongs]) {
    const k = normalizeAnswerKey(item.text);
    if (!uniqueMap.has(k)) {
      uniqueMap.set(k, item);
    } else if (item.isCorrect && !uniqueMap.get(k)!.isCorrect) {
      uniqueMap.set(k, item);
    }
  }

  let combined = Array.from(uniqueMap.values());
  if (typeof maxWrongOptions === 'number' && maxWrongOptions >= 1) {
    const correctItems = combined.filter((o) => o.isCorrect);
    const wrongItems = combined.filter((o) => !o.isCorrect);
    if (wrongItems.length > maxWrongOptions) {
      // Prioritize misconception-tagged distractors first, then fill deterministically
      const tagged = wrongItems.filter((w) => Boolean(w.misconceptionTag));
      const plain = seededShuffle(
        wrongItems.filter((w) => !w.misconceptionTag),
        `${seed}::trim`
      );
      const selectedWrongs = [...seededShuffle(tagged, `${seed}::tagged`), ...plain].slice(
        0,
        maxWrongOptions
      );
      combined = [...correctItems, ...selectedWrongs];
    }
  }

  const shuffled = seededShuffle(combined, seed);

  // If 2+ options and shuffling happened to leave identical order when seed has variants, keep seeded result as-is
  // (seededShuffle is uniform across all permutations).
  const nextCorrectIndices: number[] = [];
  shuffled.forEach((opt, i) => {
    if (opt.isCorrect) nextCorrectIndices.push(i);
  });

  return {
    options: shuffled,
    correctIndex: nextCorrectIndices[0] ?? 0,
    correctIndices: nextCorrectIndices,
  };
}
