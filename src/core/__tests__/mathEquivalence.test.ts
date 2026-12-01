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
});
