/**
 * Deterministic PRNG + Declarative `vars` Resolution & Interpolation Engine.
 * Safe expression evaluation is delegated to `varExpressionEvaluator.ts`.
 */

import {
  ExpressionTraceResult,
  VarPrimitive,
  evaluateBooleanCondition,
  evaluateSafeExpression,
  evaluateSafeExpressionWithTrace,
} from './varExpressionEvaluator';

export type { ExpressionTraceResult, VarPrimitive };
export { evaluateBooleanCondition, evaluateSafeExpression, evaluateSafeExpressionWithTrace };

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

function parsePickCall(rawStr: string): VarPrimitive[] | null {
  const m = /^=?\s*pick\s*\(([\s\S]+)\)\s*$/i.exec(rawStr.trim());
  if (!m) return null;
  let inner = m[1].trim();
  if (!inner) return null;

  if (inner.startsWith('[') && inner.endsWith(']')) {
    let depth = 0;
    let quote: string | null = null;
    let wrapsAll = true;
    for (let idx = 0; idx < inner.length; idx++) {
      const ch = inner[idx];
      if (quote) {
        if (ch === '\\') {
          idx++;
          continue;
        }
        if (ch === quote) quote = null;
      } else {
        if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '[') depth++;
        else if (ch === ']') {
          depth--;
          if (depth === 0 && idx < inner.length - 1) {
            wrapsAll = false;
            break;
          }
        }
      }
    }
    if (wrapsAll && depth === 0) {
      inner = inner.slice(1, -1).trim();
      if (!inner) return null;
    }
  }

  const args: VarPrimitive[] = [];
  let i = 0;
  while (i < inner.length) {
    while (i < inner.length && /\s/.test(inner[i])) i++;
    if (i >= inner.length) break;
    const ch = inner[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let strVal = '';
      while (i < inner.length && inner[i] !== quote) {
        if (inner[i] === '\\' && i + 1 < inner.length) {
          i++;
        }
        strVal += inner[i++];
      }
      if (i < inner.length && inner[i] === quote) i++;
      args.push(strVal);
    } else {
      let token = '';
      while (i < inner.length && inner[i] !== ',') {
        token += inner[i++];
      }
      const trimmed = token.trim();
      if (trimmed) {
        const numericStr = trimmed.replace(/(\d),(\d)/g, '$1.$2');
        if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(numericStr)) {
          args.push(Number(numericStr));
        } else if (trimmed === 'true') {
          args.push(true);
        } else if (trimmed === 'false') {
          args.push(false);
        } else {
          args.push(trimmed);
        }
      }
    }
    while (i < inner.length && /\s/.test(inner[i])) i++;
    if (i < inner.length && inner[i] === ',') i++;
  }
  return args.length > 0 ? args : null;
}

function hasIdentifierToken(expr: string, name: string): boolean {
  if (!name) return false;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(
    `(^|[^0-9a-zA-Z_а-яА-ЯіІїЇєЄґҐ])${escaped}($|[^0-9a-zA-Z_а-яА-ЯіІїЇєЄґҐ])`
  ).test(expr);
}

function looksLikeVarExpression(rawStr: string, knownKeys: Set<string>): boolean {
  const s = rawStr.trim();
  if (!s) return false;
  if (s.startsWith('=')) return true;
  if (/^(?:randInt|rand|pick|round|floor|ceil|abs|min|max|sqrt|pow|gcd)\s*\(/i.test(s)) return true;
  if (/^[0-9a-zA-Z_а-яА-ЯіІїЇєЄґҐ().+\-*/%^<>=!&|?:,\s]+$/.test(s)) {
    const fnCallMatch = /^[a-zA-Z_][a-zA-Z0-9_]*\(([^()]*)\)$/.exec(s);
    if (fnCallMatch) {
      const argText = fnCallMatch[1].trim();
      const hasDigit = /\d/.test(argText);
      const hasKnownVar = Array.from(knownKeys).some((k) => hasIdentifierToken(argText, k));
      if (hasDigit || hasKnownVar || /[+\-*/%^]/.test(argText)) return true;
    }
    const hasBinaryOp = /[+*/%^<>=!&|?:]|\s-\s/.test(s);
    const hasAnyHyphen = s.includes('-');
    const hasDigit = /\d/.test(s);
    const hasKnownVar = Array.from(knownKeys).some((k) => hasIdentifierToken(s, k));
    if (hasKnownVar && (hasBinaryOp || hasAnyHyphen || knownKeys.has(s))) {
      return true;
    }
    if (hasBinaryOp && (hasDigit || hasKnownVar)) return true;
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

export interface VarsTraceReport {
  vars: VarMap;
  traceLines: string[];
  undefinedVars: Array<{ key: string; expr: string; missing: string[] }>;
  unknownFunctions: Array<{ key: string; expr: string; fns: string[] }>;
  constraintSatisfied: boolean;
  failedConstraints: string[];
}

function resolveSingleVarsPassWithTrace(
  varsSpec: Record<string, VarDefinition>,
  seedStr: string
): VarsTraceReport {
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
    pick: (...args: number[]) => {
      if (args.length === 0) return 0;
      const idx = Math.floor(rng() * args.length);
      return args[idx];
    },
  };

  const resolved: VarMap = {};
  const knownKeys = new Set(Object.keys(varsSpec));
  const deferredFormulas: Array<{ key: string; rawExpr: string }> = [];
  const traceLines: string[] = [];

  // Pass 1: independent values (literals, ranges, pick arrays/calls, randInt/rand)
  for (const [key, def] of Object.entries(varsSpec)) {
    if (Array.isArray(def)) {
      const val = sampleRange(def, rng);
      resolved[key] = val;
      traceLines.push(`${key} ∈ [${def.join(', ')}] → ${val}`);
    } else if (def !== null && typeof def === 'object') {
      if (Array.isArray(def.range)) {
        const val = sampleRange(def.range, rng);
        resolved[key] = val;
        traceLines.push(`${key} ∈ [${def.range.join(', ')}] → ${val}`);
      } else if (Array.isArray(def.pick) && def.pick.length > 0) {
        const idx = Math.floor(rng() * def.pick.length);
        resolved[key] = def.pick[idx];
        traceLines.push(`${key} ∈ pick(${def.pick.length}) → ${String(def.pick[idx])}`);
      } else if (typeof def.expr === 'string' || typeof def.formula === 'string') {
        const rawExpr = (def.expr || def.formula)!.trim();
        const cleaned = rawExpr.startsWith('=') ? rawExpr.slice(1).trim() : rawExpr;
        deferredFormulas.push({ key, rawExpr: cleaned });
      } else if (def.value !== undefined) {
        resolved[key] = def.value;
        traceLines.push(`${key} = ${String(def.value)}`);
      }
    } else if (typeof def === 'string') {
      const pickArgs = parsePickCall(def);
      if (pickArgs) {
        const idx = Math.floor(rng() * pickArgs.length);
        resolved[key] = pickArgs[idx];
        traceLines.push(`${key} = pick(${pickArgs.map(String).join(', ')}) → ${String(pickArgs[idx])}`);
      } else if (/^=?\s*(?:randInt|rand)\s*\(/i.test(def.trim())) {
        const cleaned = def.trim().startsWith('=') ? def.trim().slice(1).trim() : def.trim();
        const tr = evaluateSafeExpressionWithTrace(cleaned, resolved, seededFns);
        resolved[key] = tr.value;
        traceLines.push(`${key} = ${cleaned} → ${tr.value}`);
      } else if (looksLikeVarExpression(def, knownKeys)) {
        const cleaned = def.trim().startsWith('=') ? def.trim().slice(1).trim() : def.trim();
        deferredFormulas.push({ key, rawExpr: cleaned });
      } else {
        resolved[key] = def;
        traceLines.push(`${key} = ${JSON.stringify(def)}`);
      }
    } else if (typeof def === 'number' || typeof def === 'string' || typeof def === 'boolean') {
      resolved[key] = def;
      traceLines.push(`${key} = ${String(def)}`);
    }
  }

  // Pass 2+: resolve dependent formulas (supports forward references & chained formulas)
  const pending = [...deferredFormulas];
  const finalUndefined = new Map<string, { expr: string; missing: string[] }>();
  const finalUnknownFns = new Map<string, { expr: string; fns: string[] }>();

  for (let pass = 0; pass < 3 && pending.length > 0; pass++) {
    const nextPending: Array<{ key: string; rawExpr: string }> = [];
    for (const entry of pending) {
      const exprText = entry.rawExpr.includes('{{')
        ? interpolateVarTemplate(entry.rawExpr, resolved)
        : entry.rawExpr;
      const tr = evaluateSafeExpressionWithTrace(exprText, resolved, seededFns);
      if (tr.undefinedVars.length > 0 && pass < 2) {
        nextPending.push(entry);
        continue;
      }
      resolved[entry.key] = tr.value;
      if (tr.undefinedVars.length > 0) {
        finalUndefined.set(entry.key, { expr: entry.rawExpr, missing: tr.undefinedVars });
      }
      if (tr.unknownFunctions.length > 0) {
        finalUnknownFns.set(entry.key, { expr: entry.rawExpr, fns: tr.unknownFunctions });
      }
      traceLines.push(`${entry.key} = ${entry.rawExpr} → ${tr.value}`);
    }
    if (nextPending.length === pending.length) {
      // Force remaining entries to finalize on last attempt so diagnostics are populated
      if (pass < 2) continue;
    }
    pending.length = 0;
    pending.push(...nextPending);
  }

  return {
    vars: resolved,
    traceLines,
    undefinedVars: Array.from(finalUndefined.entries()).map(([key, info]) => ({
      key,
      expr: info.expr,
      missing: info.missing,
    })),
    unknownFunctions: Array.from(finalUnknownFns.entries()).map(([key, info]) => ({
      key,
      expr: info.expr,
      fns: info.fns,
    })),
    constraintSatisfied: true,
    failedConstraints: [],
  };
}

/**
 * Checks whether a `vars` object combines discrete `pick(...)` values with
 * numeric ranges (`randInt`, `rand`, `[min, max]`, `{ range }`), where blind
 * independent scaling can break domain relationships (e.g. numerator >= denominator).
 */
export function hasMixedPickAndRange(
  varsSpec: Record<string, VarDefinition> | undefined
): boolean {
  if (!varsSpec || typeof varsSpec !== 'object') return false;
  let hasPick = false;
  let hasRange = false;
  for (const def of Object.values(varsSpec)) {
    if (Array.isArray(def)) {
      hasRange = true;
    } else if (def !== null && typeof def === 'object') {
      if (Array.isArray(def.range)) hasRange = true;
      if (Array.isArray(def.pick) && def.pick.length > 0) hasPick = true;
    } else if (typeof def === 'string') {
      if (parsePickCall(def)) hasPick = true;
      else if (/^=?\s*(?:randInt|rand)\s*\(/i.test(def.trim())) hasRange = true;
    }
    if (hasPick && hasRange) return true;
  }
  return false;
}

function collectConstraintList(where?: string, invariants?: string[]): string[] {
  const list: string[] = [];
  const trimmedWhere = where?.trim();
  if (trimmedWhere) list.push(trimmedWhere);
  if (Array.isArray(invariants)) {
    for (const inv of invariants) {
      const t = typeof inv === 'string' ? inv.trim() : '';
      if (t) list.push(t);
    }
  }
  return list;
}

/**
 * Resolves a `vars` specification deterministically and returns both the resolved map
 * and a step-by-step mathematical trace with any undefined variables/functions or failed constraints.
 */
export function resolveVarsSpecWithTrace(
  varsSpec: Record<string, VarDefinition> | undefined,
  seedContext: {
    profileSeed?: string;
    lessonId?: string;
    chapterId?: string;
    variantNonce?: number;
    where?: string;
    invariants?: string[];
  } = {}
): VarsTraceReport {
  if (!varsSpec || typeof varsSpec !== 'object') {
    return {
      vars: {},
      traceLines: [],
      undefinedVars: [],
      unknownFunctions: [],
      constraintSatisfied: true,
      failedConstraints: [],
    };
  }

  const baseSeed = `${seedContext.profileSeed || 'guest'}::${seedContext.lessonId || 'lesson'}::${
    seedContext.chapterId || 'chapter'
  }::${seedContext.variantNonce ?? 0}`;

  const constraints = collectConstraintList(seedContext.where, seedContext.invariants);
  const maxAttempts = constraints.length > 0 ? 40 : 1;
  let lastReport: VarsTraceReport = {
    vars: {},
    traceLines: [],
    undefinedVars: [],
    unknownFunctions: [],
    constraintSatisfied: true,
    failedConstraints: [],
  };

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const attemptSeed = attempt === 0 ? baseSeed : `${baseSeed}::where_${attempt}`;
    const candidate = resolveSingleVarsPassWithTrace(varsSpec, attemptSeed);
    const failed = constraints.filter((expr) => !evaluateBooleanCondition(expr, candidate.vars));
    lastReport = {
      ...candidate,
      constraintSatisfied: failed.length === 0,
      failedConstraints: failed,
    };
    if (failed.length === 0) {
      return lastReport;
    }
  }

  return lastReport;
}

/**
 * Resolves a `vars` specification deterministically using Mulberry32 seeded by
 * `profileSeed + lessonId + chapterId + variantOffset`.
 * Supports optional `where` / `invariants` boolean expressions filtering out invalid combinations.
 */
export function resolveVarsSpec(
  varsSpec: Record<string, VarDefinition> | undefined,
  seedContext: {
    profileSeed?: string;
    lessonId?: string;
    chapterId?: string;
    variantNonce?: number;
    where?: string;
    invariants?: string[];
  } = {}
): VarMap {
  return resolveVarsSpecWithTrace(varsSpec, seedContext).vars;
}

function roundToStep(value: number, step: number, decimals: number): number {
  const safeStep = step > 0 ? step : 1;
  const snapped = Math.round(value / safeStep) * safeStep;
  return Number(snapped.toFixed(decimals));
}

function scaleRangeTupleForTier(
  rangeTuple: [number, number] | [number, number, number],
  tier: 'scaffold' | 'core' | 'extension'
): [number, number, number] {
  const min = Number(rangeTuple[0] ?? 0);
  const max = Number(rangeTuple[1] ?? min);
  const step = Number((rangeTuple as number[])[2] ?? 1);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min || tier === 'core') {
    return [min, max, step];
  }
  const decimals = Math.max(getDecimalPlaces(min), getDecimalPlaces(step));
  const span = max - min;

  if (tier === 'scaffold') {
    const minFactor = min >= 2 ? 0.65 : 1;
    let nextMin = min > 0 ? Math.max(step, roundToStep(min * minFactor, step, decimals)) : min;
    let nextMax = roundToStep(nextMin + Math.max(step * 2, span * 0.45), step, decimals);
    if (nextMax > max) nextMax = max;
    if (nextMin >= nextMax) {
      nextMin = min;
      nextMax = Math.max(min + step, roundToStep(min + span * 0.5, step, decimals));
    }
    return [nextMin, Math.min(max, nextMax), step];
  }

  // extension
  const nextMin = roundToStep(min + span * 0.4, step, decimals);
  const nextMax = Math.max(
    nextMin + step * 2,
    roundToStep(max * 1.65 + (max <= 4 ? 2 * step : 0), step, decimals)
  );
  return [nextMin, nextMax, step];
}

/**
 * Scales independent numeric range definitions to synthesize easier (`scaffold`)
 * or harder (`extension`) parameter sets when a block lacks explicit `difficultyProfiles`.
 */
export function scaleVarDefinitionForTier(
  def: VarDefinition,
  tier: 'scaffold' | 'core' | 'extension'
): VarDefinition {
  if (tier === 'core') return def;

  if (Array.isArray(def)) {
    const [nMin, nMax, nStep] = scaleRangeTupleForTier(def, tier);
    return def.length >= 3 ? [nMin, nMax, nStep] : [nMin, nMax];
  }

  if (def !== null && typeof def === 'object' && Array.isArray(def.range)) {
    const [nMin, nMax, nStep] = scaleRangeTupleForTier(def.range, tier);
    return {
      ...def,
      range: def.range.length >= 3 ? [nMin, nMax, nStep] : [nMin, nMax],
    };
  }

  if (typeof def === 'string') {
    const m = /^(=?\s*randInt\s*\(\s*)(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(\s*\)\s*)$/i.exec(
      def.trim()
    );
    if (m) {
      const [nMin, nMax] = scaleRangeTupleForTier([Number(m[2]), Number(m[3]), 1], tier);
      return `${m[1]}${Math.round(nMin)}, ${Math.round(nMax)}${m[4]}`;
    }
  }

  return def;
}

export function scaleVarsSpecForTier(
  varsSpec: Record<string, VarDefinition> | undefined,
  tier: 'scaffold' | 'core' | 'extension',
  options: { autoScale?: boolean } = {}
): Record<string, VarDefinition> {
  if (!varsSpec || typeof varsSpec !== 'object') return {};
  if (tier === 'core' || options.autoScale === false) return varsSpec;
  // Never blindly scale numeric ranges when coupled with discrete `pick(...)` values
  // (e.g. `num: randInt(1, 7)` + `den: pick(8, 10, 12)` would break `num < den`).
  if (hasMixedPickAndRange(varsSpec)) return varsSpec;
  const out: Record<string, VarDefinition> = {};
  for (const [key, def] of Object.entries(varsSpec)) {
    out[key] = scaleVarDefinitionForTier(def, tier);
  }
  return out;
}

/**
 * Generates an effective variable scope combining optional `difficultyProfiles[tier]`,
 * optional `domainGenerator`, and optional `where` / `invariants` guards.
 * Falls back to unscaled `baseVars` if synthetic tier scaling cannot satisfy constraints.
 */
export function generateVarScope(
  baseVars: Record<string, VarDefinition> | undefined,
  options: {
    difficultyProfiles?: Partial<Record<'scaffold' | 'core' | 'extension', Record<string, any>>>;
    tier?: 'scaffold' | 'core' | 'extension';
    where?: string;
    invariants?: string[];
    autoScale?: boolean;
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
  const rawTierOverrides =
    (options.difficultyProfiles && options.difficultyProfiles[tier]) || {};
  // Support both `{ scaffold: { a: [1, 5] } }` AND `{ scaffold: { vars: { a: [1, 5] } } }`
  const tierOverrides =
    rawTierOverrides &&
    typeof rawTierOverrides === 'object' &&
    rawTierOverrides.vars &&
    typeof rawTierOverrides.vars === 'object' &&
    !Array.isArray(rawTierOverrides.vars)
      ? {
          ...Object.fromEntries(
            Object.entries(rawTierOverrides).filter(([k]) => k !== 'vars')
          ),
          ...rawTierOverrides.vars,
        }
      : rawTierOverrides;
  const hasExplicitProfile = Boolean(options.difficultyProfiles && options.difficultyProfiles[tier]);
  const shouldSynthesize =
    !hasExplicitProfile && tier !== 'core' && Boolean(baseVars) && options.autoScale !== false;
  const scaledBase = shouldSynthesize
    ? scaleVarsSpecForTier(baseVars, tier, { autoScale: options.autoScale })
    : baseVars || {};
  const mergedSpec: Record<string, VarDefinition> = {
    ...(options.domainVars || {}),
    ...scaledBase,
    ...tierOverrides,
  };
  const report = resolveVarsSpecWithTrace(mergedSpec, {
    ...(options.seedContext || {}),
    where: options.where,
    invariants: options.invariants,
  });

  if (shouldSynthesize && !report.constraintSatisfied && scaledBase !== baseVars) {
    const safeMergedSpec: Record<string, VarDefinition> = {
      ...(options.domainVars || {}),
      ...(baseVars || {}),
      ...tierOverrides,
    };
    return resolveVarsSpec(safeMergedSpec, {
      ...(options.seedContext || {}),
      where: options.where,
      invariants: options.invariants,
    });
  }

  return report.vars;
}

/**
 * Replaces `{{varName}}` (when defined in `vars`), `{{= expr }}`, and `{{expr:expr}}` inside strings.
 * Leaves widget tokens such as `{{rect_geo:...}}` intact while resolving any nested `{{var}}` inside them.
 */
export function interpolateVarTemplate(text: string, vars: VarMap): string {
  if (!text || typeof text !== 'string') return text;
  const varKeys = vars ? Object.keys(vars) : [];
  const varKeySet = new Set(varKeys);
  const hasVars = varKeys.length > 0;
  if (!hasVars && !text.includes('{{')) return text;

  const findCaseInsensitiveKey = (target: string): string | null => {
    const lower = target.toLowerCase();
    const matches = varKeys.filter((k) => k.toLowerCase() === lower);
    return matches.length === 1 ? matches[0] : null;
  };

  let current = text;
  for (let pass = 0; pass < 2; pass++) {
    const next = current.replace(
      /\{\{\s*([^{}]+)\s*\}\}/g,
      (full, exprBody: string) => {
        const trimmed = exprBody.trim();
        // Leave widget tokens (e.g. `rect_geo:...`, `formula:...`) intact
        if (/^[a-zA-Z_][a-zA-Z0-9_-]*\s*:/.test(trimmed) && !trimmed.startsWith('expr:')) {
          return full;
        }
        if (trimmed.startsWith('=')) {
          return String(evaluateSafeExpression(trimmed.slice(1), vars));
        }
        if (trimmed.startsWith('expr:')) {
          return String(evaluateSafeExpression(trimmed.slice(5), vars));
        }
        if (Object.prototype.hasOwnProperty.call(vars, trimmed)) {
          return String(vars[trimmed]);
        }
        if (/^[a-zA-Z_а-яА-ЯіІїЇєЄґҐ][a-zA-Z0-9_а-яА-ЯіІїЇєЄґҐ]*$/.test(trimmed)) {
          const ciKey = findCaseInsensitiveKey(trimmed);
          if (ciKey !== null) {
            return String(vars[ciKey]);
          }
          return full;
        }
        // Unprefixed inline arithmetic/formula expression like `{{a + b}}` or `{{2 * (a + b)}}`
        if (hasVars && looksLikeVarExpression(trimmed, varKeySet)) {
          const tr = evaluateSafeExpressionWithTrace(trimmed, vars);
          if (tr.undefinedVars.length === 0 && tr.unknownFunctions.length === 0) {
            return String(tr.value);
          }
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
          if (typeof rawVal === 'string' && /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(rawVal.trim())) {
            const parsedNum = Number(rawVal.trim());
            if (Number.isFinite(parsedNum)) return parsedNum as unknown as T;
          }
          return rawVal as unknown as T;
        } else if (looksLikeVarExpression(inner, new Set(Object.keys(vars)))) {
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
