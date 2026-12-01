/**
 * Deterministic PRNG + Declarative `vars` Resolution & Interpolation Engine.
 * Safe expression evaluation is delegated to `varExpressionEvaluator.ts`.
 */

import {
  VarPrimitive,
  evaluateBooleanCondition,
  evaluateSafeExpression,
} from './varExpressionEvaluator';

export type { VarPrimitive };
export { evaluateBooleanCondition, evaluateSafeExpression };

export type VarMap = Record<string, VarPrimitive>;

export type VarDefinition =
  | VarPrimitive
  | [number, number]
  | [number, number, number]
  | {
      range?: [number, number] | [number, number, number];
      pick?: VarPrimitive[];
      expr?: string;
      formula?: string;
      value?: VarPrimitive;
    };

/** FNV-1a 32-bit string hash */
export function hashSeedString(seedText: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic Mulberry32 PRNG returning floats in [0, 1) */
export function createMulberry32(seedInput: string | number): () => number {
  let a = typeof seedInput === 'number' ? seedInput >>> 0 : hashSeedString(seedInput);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getDecimalPlaces(num: number): number {
  const s = String(num);
  const idx = s.indexOf('.');
  return idx >= 0 ? s.length - idx - 1 : 0;
}

function sampleRange(
  rangeTuple: [number, number] | [number, number, number],
  rng: () => number
): number {
  const min = Number(rangeTuple[0] ?? 0);
  const max = Number(rangeTuple[1] ?? min);
  const step = Number((rangeTuple as number[])[2] ?? 1);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return 0;
  if (max <= min || step <= 0) return min;

  const totalSteps = Math.floor((max - min + 1e-9) / step);
  const chosenStep = Math.floor(rng() * (totalSteps + 1));
  const raw = min + chosenStep * step;
  const decimals = Math.max(getDecimalPlaces(min), getDecimalPlaces(step));
  return Number(Math.min(max, raw).toFixed(decimals));
}

function looksLikeVarExpression(rawStr: string, resolved: VarMap): boolean {
  const s = rawStr.trim();
  if (!s) return false;
  if (s.startsWith('=')) return true;
  if (/^(?:randInt|rand|round|floor|ceil|abs|min|max|sqrt)\s*\(/i.test(s)) return true;
  if (/^[0-9a-zA-Z_().+\-*/%^<>=!&|?:\s]+$/.test(s)) {
    const hasOperator = /[+\-*/%^()]/.test(s);
    const hasKnownVar = Object.keys(resolved).some((k) => new RegExp(`\\b${k}\\b`).test(s));
    if (hasOperator || hasKnownVar) return true;
  }
  return false;
}

/**
 * Resolves a `vars` specification deterministically using Mulberry32 seeded by
 * `profileSeed + lessonId + chapterId + variantOffset`.
 */
const TEXTUAL_FIELD_KEYS = new Set([
  'id',
  'title',
  'headline',
  'prompt',
  'notebookPrompt',
  'instruction',
  'text',
  'question',
  'explanation',
  'hint',
  'feedbackSuccess',
  'feedbackFail',
  'unit',
  'code',
  'codeSnippet',
  'scaffoldTemplate',
]);

function resolveSingleVarsPass(
  varsSpec: Record<string, VarDefinition>,
  seedStr: string
): VarMap {
  const rng = createMulberry32(seedStr);

  const seededFns: Record<string, (...args: number[]) => number> = {
    randint: (min = 0, max = 10) => {
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      return lo + Math.floor(rng() * (hi - lo + 1));
    },
    rand: (min = 0, max = 1) => {
      const lo = Math.min(min, max);
      const hi = Math.max(min, max);
      return lo + rng() * (hi - lo);
    },
  };

  const resolved: VarMap = {};

  for (const [key, def] of Object.entries(varsSpec)) {
    if (Array.isArray(def)) {
      resolved[key] = sampleRange(def, rng);
    } else if (def !== null && typeof def === 'object') {
      if (Array.isArray(def.range)) {
        resolved[key] = sampleRange(def.range, rng);
      } else if (Array.isArray(def.pick) && def.pick.length > 0) {
        const idx = Math.floor(rng() * def.pick.length);
        resolved[key] = def.pick[idx];
      } else if (typeof def.expr === 'string' || typeof def.formula === 'string') {
        const rawExpr = (def.expr || def.formula)!.trim();
        resolved[key] = evaluateSafeExpression(
          rawExpr.startsWith('=') ? rawExpr.slice(1) : rawExpr,
          resolved,
          seededFns
        );
      } else if (def.value !== undefined) {
        resolved[key] = def.value;
      }
    } else if (typeof def === 'string' && looksLikeVarExpression(def, resolved)) {
      const rawExpr = def.trim();
      resolved[key] = evaluateSafeExpression(
        rawExpr.startsWith('=') ? rawExpr.slice(1) : rawExpr,
        resolved,
        seededFns
      );
    } else if (typeof def === 'number' || typeof def === 'string' || typeof def === 'boolean') {
      resolved[key] = def;
    }
  }

  return resolved;
}

/**
 * Resolves a `vars` specification deterministically using Mulberry32 seeded by
 * `profileSeed + lessonId + chapterId + variantOffset`.
 * Supports optional `where` boolean expression filtering out trivial combinations.
 */
export function resolveVarsSpec(
  varsSpec: Record<string, VarDefinition> | undefined,
  seedContext: {
    profileSeed?: string;
    lessonId?: string;
    chapterId?: string;
    variantNonce?: number;
    where?: string;
  } = {}
): VarMap {
  if (!varsSpec || typeof varsSpec !== 'object') return {};

  const baseSeed = `${seedContext.profileSeed || 'guest'}::${seedContext.lessonId || 'lesson'}::${
    seedContext.chapterId || 'chapter'
  }::${seedContext.variantNonce ?? 0}`;

  const whereExpr = seedContext.where?.trim();
  const maxAttempts = whereExpr ? 24 : 1;
  let lastResolved: VarMap = {};

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const attemptSeed = attempt === 0 ? baseSeed : `${baseSeed}::where_${attempt}`;
    const candidate = resolveSingleVarsPass(varsSpec, attemptSeed);
    lastResolved = candidate;
    if (!whereExpr || evaluateBooleanCondition(whereExpr, candidate)) {
      return candidate;
    }
  }

  return lastResolved;
}

/**
 * Generates an effective variable scope combining optional `difficultyProfiles[tier]`,
 * optional `domainGenerator`, and optional `where` guard.
 */
export function generateVarScope(
  baseVars: Record<string, VarDefinition> | undefined,
  options: {
    difficultyProfiles?: Partial<Record<'scaffold' | 'core' | 'extension', Record<string, any>>>;
    tier?: 'scaffold' | 'core' | 'extension';
    where?: string;
    domainVars?: VarMap;
    seedContext?: {
      profileSeed?: string;
      lessonId?: string;
      chapterId?: string;
      variantNonce?: number;
    };
  } = {}
): VarMap {
  const tier = options.tier || 'core';
  const tierOverrides =
    (options.difficultyProfiles && options.difficultyProfiles[tier]) || {};
  const mergedSpec: Record<string, VarDefinition> = {
    ...(options.domainVars || {}),
    ...(baseVars || {}),
    ...tierOverrides,
  };
  return resolveVarsSpec(mergedSpec, {
    ...(options.seedContext || {}),
    where: options.where,
  });
}

/**
 * Replaces `{{varName}}` (when defined in `vars`), `{{= expr }}`, and `{{expr:expr}}` inside strings.
 * Leaves widget tokens such as `{{rect_geo:...}}` intact while resolving any nested `{{var}}` inside them.
 */
export function interpolateVarTemplate(text: string, vars: VarMap): string {
  if (!text || typeof text !== 'string') return text;
  const hasVars = vars && Object.keys(vars).length > 0;
  if (!hasVars && !text.includes('{{=') && !text.includes('{{expr:')) return text;

  let current = text;
  for (let pass = 0; pass < 2; pass++) {
    const next = current.replace(
      /\{\{\s*(=\s*[^{}]+|expr:\s*[^{}]+|[a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g,
      (full, exprBody: string) => {
        const trimmed = exprBody.trim();
        if (trimmed.startsWith('=')) {
          return String(evaluateSafeExpression(trimmed.slice(1), vars));
        }
        if (trimmed.startsWith('expr:')) {
          return String(evaluateSafeExpression(trimmed.slice(5), vars));
        }
        if (Object.prototype.hasOwnProperty.call(vars, trimmed)) {
          return String(vars[trimmed]);
        }
        return full;
      }
    );
    if (next === current) break;
    current = next;
  }
  return current;
}

/**
 * Type-preserving recursive resolution for engine configs and numeric conditions:
 * - Pure single-expression strings like `"{{totalCm}}"`, `"{{= a+b}}"`, `"{{expr:a+b}}"`, or `"{{a+b}}"`
 *   evaluate to a real `number` (unless the referenced variable itself is a non-numeric string / code,
 *   or the parent property is explicitly textual like `title` or `prompt`).
 * - Mixed strings like `"Завдання {{n}}"` stay `string`.
 */
export function resolveTypedVarsValue<T>(
  value: T,
  vars: VarMap,
  parentKey?: string
): T {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const isTextualField = parentKey ? TEXTUAL_FIELD_KEYS.has(parentKey) : false;

    if (!isTextualField) {
      const pureMatch = /^\{\{\s*([^{}]+)\s*\}\}$/.exec(trimmed);
      if (pureMatch) {
        const inner = pureMatch[1].trim();
        if (inner.startsWith('=') || inner.startsWith('expr:')) {
          const expr = inner.startsWith('=') ? inner.slice(1) : inner.slice(5);
          const num = evaluateSafeExpression(expr, vars);
          if (Number.isFinite(num)) return num as unknown as T;
        } else if (Object.prototype.hasOwnProperty.call(vars, inner)) {
          const rawVal = vars[inner];
          if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
            return rawVal as unknown as T;
          }
          if (typeof rawVal === 'boolean') {
            return rawVal as unknown as T;
          }
          return rawVal as unknown as T;
        } else if (looksLikeVarExpression(inner, vars)) {
          const num = evaluateSafeExpression(inner, vars);
          if (Number.isFinite(num)) return num as unknown as T;
        }
      }
    }

    return interpolateVarTemplate(value, vars) as unknown as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => resolveTypedVarsValue(item, vars, parentKey)) as unknown as T;
  }

  if (value !== null && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (k === 'vars') continue;
      out[k] = resolveTypedVarsValue(v, vars, k);
    }
    return out as T;
  }

  return value;
}

export const resolveObjectVars = resolveTypedVarsValue;

/** Deeply resolves template variables across an arbitrary story block before rendering */
export function applyVarsToValue<T>(value: T, vars: VarMap): T {
  if (typeof value === 'string') {
    return interpolateVarTemplate(value, vars) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => applyVarsToValue(item, vars)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (k === 'vars') continue;
      out[k] = applyVarsToValue(v, vars);
    }
    return out as T;
  }
  return value;
}

/**
 * Recomputes dependent formula variables cleanly whenever an independent variable changes
 * inside reactive LessonScope (Tangle). Runs two safe passes to support chained formulas.
 */
export function recomputeScopeVars(
  currentVars: VarMap,
  formulas: Record<string, string> = {}
): VarMap {
  const next: VarMap = { ...currentVars };
  const formulaEntries = Object.entries(formulas).filter(
    ([, expr]) => typeof expr === 'string' && expr.trim() !== ''
  );
  if (formulaEntries.length === 0) return next;

  for (let pass = 0; pass < 2; pass++) {
    for (const [key, rawExpr] of formulaEntries) {
      const expr = rawExpr.trim();
      const cleaned = expr.startsWith('=') ? expr.slice(1) : expr;
      next[key] = evaluateSafeExpression(cleaned, next);
    }
  }
  return next;
}
