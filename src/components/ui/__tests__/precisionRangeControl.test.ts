import { describe, expect, it } from 'vitest';
import {
  clampAndRoundPrecision,
  getStepDecimals,
  parsePrecisionDraft,
  roundPrecisionValue,
  stepPrecisionValue,
} from '../precisionRangeUtils';

describe('precisionRangeUtils', () => {
  it('parses integer, decimal dot, Ukrainian decimal comma, and negative values', () => {
    expect(parsePrecisionDraft('15')).toBe(15);
    expect(parsePrecisionDraft('36.6')).toBe(36.6);
    expect(parsePrecisionDraft('36,6')).toBe(36.6);
    expect(parsePrecisionDraft(' -12,5 ')).toBe(-12.5);
    expect(parsePrecisionDraft('12.5', false)).toBeNull();
  });

  it('returns null for incomplete editing drafts without crashing', () => {
    expect(parsePrecisionDraft('')).toBeNull();
    expect(parsePrecisionDraft('-')).toBeNull();
    expect(parsePrecisionDraft('.')).toBeNull();
    expect(parsePrecisionDraft('-.')).toBeNull();
    expect(parsePrecisionDraft('abc')).toBeNull();
  });

  it('clamps and rounds cleanly without floating point drift', () => {
    expect(clampAndRoundPrecision(15, 10, 40, 2)).toBe(15);
    expect(clampAndRoundPrecision(2, 10, 40, 2)).toBe(10);
    expect(clampAndRoundPrecision(99.999, 10, 40, 2)).toBe(40);
    expect(roundPrecisionValue(0.1 + 0.2, 2)).toBe(0.3);
    expect(roundPrecisionValue(-0, 2)).toBe(0);
  });

  it('steps exact values cleanly within bounds', () => {
    expect(stepPrecisionValue(1.1, 0.1, 0.5, 4, 2)).toBe(1.2);
    expect(stepPrecisionValue(0.5, -0.1, 0.5, 4, 2)).toBe(0.5);
    expect(stepPrecisionValue(23.5, 0.5, 0, 23.5, 1)).toBe(23.5);
    expect(getStepDecimals(0.5)).toBe(1);
    expect(getStepDecimals(0.05)).toBe(2);
    expect(getStepDecimals(5)).toBe(0);
  });
});
