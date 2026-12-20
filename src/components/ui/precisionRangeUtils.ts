import { normalizeNumericDecimalInput } from '../../core/math/decimalNormalization';

export function getStepDecimals(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  const s = String(step);
  if (s.includes('e-')) {
    const exp = Number(s.split('e-')[1]);
    return Number.isFinite(exp) ? exp : 2;
  }
  const dotIdx = s.indexOf('.');
  return dotIdx >= 0 ? s.length - dotIdx - 1 : 0;
}

export function roundPrecisionValue(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, Math.max(0, Math.min(6, decimals)));
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function parsePrecisionDraft(raw: string, allowDecimals = true): number | null {
  const normalized = normalizeNumericDecimalInput(raw);
  if (
    !normalized ||
    normalized === '-' ||
    normalized === '+' ||
    normalized === '.' ||
    normalized === '-.' ||
    normalized === '+.'
  ) {
    return null;
  }
  if (!allowDecimals && normalized.includes('.')) {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function clampAndRoundPrecision(
  value: number,
  min: number,
  max: number,
  decimals = 2
): number {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max >= safeMin ? max : safeMin;
  const clamped = Math.max(safeMin, Math.min(safeMax, value));
  return roundPrecisionValue(clamped, decimals);
}

export function stepPrecisionValue(
  current: number,
  delta: number,
  min: number,
  max: number,
  decimals = 2
): number {
  return clampAndRoundPrecision(current + delta, min, max, decimals);
}
