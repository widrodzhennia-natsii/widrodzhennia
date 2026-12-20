import { describe, expect, it } from 'vitest';
import { areMathAnswersEquivalent, evaluateSafeMathExpression } from '../math/mathEquivalence';

describe('mathEquivalence: safe AST & algebraic equivalence', () => {
  it('recognizes equivalent fractions, decimals, comma decimals, percentages, and unicode fractions', () => {
    expect(areMathAnswersEquivalent('1/2', '0.5')).toBe(true);
    expect(areMathAnswersEquivalent('0,5', '0.5')).toBe(true);
    expect(areMathAnswersEquivalent('50%', '1/2')).toBe(true);
    expect(areMathAnswersEquivalent('½', '0.5')).toBe(true);
    expect(areMathAnswersEquivalent('1 1/2', '1.5')).toBe(true);
    expect(areMathAnswersEquivalent('\\frac{3}{2}', '1,5')).toBe(true);
  });

  it('handles whitespace, implicit multiplication, and algebraic expansion', () => {
    expect(areMathAnswersEquivalent(' 2 x + 4 ', '2*(x+2)')).toBe(true);
    expect(areMathAnswersEquivalent('(x + 1)^2', 'x^2 + 2x + 1')).toBe(true);
    expect(areMathAnswersEquivalent('x² + 2x + 1', '(x+1)(x+1)')).toBe(true);
  });

  it('compares equivalent equations across left/right symmetry and rearrangement', () => {
    expect(areMathAnswersEquivalent('2x = 6', '6 = 2*x')).toBe(true);
    expect(areMathAnswersEquivalent('2x - 6 = 0', '2x = 6')).toBe(true);
  });

  it('supports pipe-delimited alternative accepted answers', () => {
    expect(areMathAnswersEquivalent('0,25', '0.25|1/4')).toBe(true);
    expect(areMathAnswersEquivalent('1/4', '0.25|25%')).toBe(true);
  });

  it('rejects mathematically non-equivalent, empty, or malformed expressions', () => {
    expect(areMathAnswersEquivalent('x + 2', '2x')).toBe(false);
    expect(areMathAnswersEquivalent('0.51', '1/2')).toBe(false);
    expect(areMathAnswersEquivalent('', '0')).toBe(false);
    expect(areMathAnswersEquivalent('   ', '1')).toBe(false);
    expect(areMathAnswersEquivalent('1 / 0', '1')).toBe(false);
  });

  it('evaluateSafeMathExpression evaluates safe arithmetic & functions without eval', () => {
    expect(evaluateSafeMathExpression('sqrt(16) + 2^3')).toBe(12);
    expect(evaluateSafeMathExpression('3,5 * 2')).toBe(7);
    expect(evaluateSafeMathExpression('2x + y', { x: 3, y: 4 })).toBe(10);
    expect(evaluateSafeMathExpression('alert(1)')).toBeNull();
  });

  it('normalizes comma variants, leading decimals, spaced commas, and Cyrillic layout keys (б/ю) without corrupting words or coordinates', async () => {
    const {
      normalizeMathExpressionDecimals,
      normalizeNumericDecimalInput,
    } = await import('../math/decimalNormalization');

    // Standard, leading, spaced, Unicode commas & decimal points
    expect(areMathAnswersEquivalent('0,5', '0.5')).toBe(true);
    expect(areMathAnswersEquivalent(',5', '0.5')).toBe(true);
    expect(areMathAnswersEquivalent('0, 5', '0.5')).toBe(true);
    expect(areMathAnswersEquivalent('0‚5', '0.5')).toBe(true); // U+201A single low-9 quotation
    expect(areMathAnswersEquivalent('0，5', '0.5')).toBe(true); // U+FF0C fullwidth comma
    expect(areMathAnswersEquivalent('0٫5', '0.5')).toBe(true); // U+066B Arabic decimal separator
    expect(areMathAnswersEquivalent('1 200,5', '1200.5')).toBe(true);

    // Cyrillic layout accidental comma/dot keys (`б`, `Б`, `ю`, `Ю`) in numeric decimal positions
    expect(areMathAnswersEquivalent('3б5', '3.5')).toBe(true);
    expect(areMathAnswersEquivalent('3ю5', '3.5')).toBe(true);
    expect(areMathAnswersEquivalent('0Б25', '0.25')).toBe(true);
    expect(areMathAnswersEquivalent('0Ю25', '0.25')).toBe(true);
    expect(areMathAnswersEquivalent('б5', '0.5')).toBe(true);
    expect(areMathAnswersEquivalent('ю5', '0.5')).toBe(true);
    expect(evaluateSafeMathExpression('2,5 + 1б5')).toBe(4);

    // Negative guards: do NOT corrupt Ukrainian words or coordinate tuples
    expect(normalizeMathExpressionDecimals('більше')).toBe('більше');
    expect(normalizeMathExpressionDecimals('5 балів')).toBe('5 балів');
    expect(normalizeMathExpressionDecimals('(2, 3)')).toBe('(2, 3)');
    expect(normalizeNumericDecimalInput(' - 12, 5 ')).toBe('-12.5');
  });
});
