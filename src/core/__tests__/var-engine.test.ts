import { describe, expect, it } from 'vitest';
import {
  applyVarsToValue,
  createMulberry32,
  interpolateVarTemplate,
  recomputeScopeVars,
  resolveVarsSpec,
} from '../vars/var-engine';

describe('var-engine: deterministic PRNG & template interpolation', () => {
  it('createMulberry32 generates identical sequences for the same string seed', () => {
    const r1 = createMulberry32('seed::lesson::ch1::0');
    const r2 = createMulberry32('seed::lesson::ch1::0');
    const seq1 = [r1(), r1(), r1(), r1()];
    const seq2 = [r2(), r2(), r2(), r2()];
    expect(seq1).toEqual(seq2);
    expect(seq1.every((n) => n >= 0 && n < 1)).toBe(true);
  });

  it('resolveVarsSpec respects declaration order so dependent expressions see earlier keys', () => {
    const vars = resolveVarsSpec(
      {
        a: [3, 9],
        b: [2, 6],
        area: 'a * b',
        perimeter: '= 2 * (a + b)',
      },
      { profileSeed: 'u_test', lessonId: 'math', chapterId: '01', variantNonce: 1 }
    );

    expect(typeof vars.a).toBe('number');
    expect(typeof vars.b).toBe('number');
    expect(vars.area).toBe(Number(vars.a) * Number(vars.b));
    expect(vars.perimeter).toBe(2 * (Number(vars.a) + Number(vars.b)));
  });

  it('produces reproducible output for identical context and distinct output when nonce changes', () => {
    const spec = {
      x: [10, 99] as [number, number],
      y: { range: [1, 5, 0.5] as [number, number, number] },
      op: { pick: ['+', '-', '*'] },
    };
    const first = resolveVarsSpec(spec, { profileSeed: 'alice', lessonId: 'm', chapterId: 'c1', variantNonce: 0 });
    const repeat = resolveVarsSpec(spec, { profileSeed: 'alice', lessonId: 'm', chapterId: 'c1', variantNonce: 0 });
    const nextNonce = resolveVarsSpec(spec, { profileSeed: 'alice', lessonId: 'm', chapterId: 'c1', variantNonce: 5 });

    expect(first).toEqual(repeat);
    expect([1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]).toContain(first.y);
    expect(['+', '-', '*']).toContain(first.op);
    expect(nextNonce).not.toEqual(first);
  });

  it('interpolateVarTemplate substitutes {{var}} and {{= expr }} while leaving unknown widget tokens', () => {
    const out = interpolateVarTemplate(
      'Прямокутник {{a}}×{{b}}, площа {{= a * b }}. Віджет: {{rect_geo:w={{a}},h={{b}}}}',
      { a: 4, b: 7 }
    );
    expect(out).toBe('Прямокутник 4×7, площа 28. Віджет: {{rect_geo:w=4,h=7}}');
  });

  it('applyVarsToValue interpolates nested block structures without mutating vars spec', () => {
    const block = {
      type: 'block_numeric_input',
      vars: { w: [2, 8] },
      prompt: 'Сторона = {{w}} см',
      nested: [{ hint: 'Подвоєна = {{= w * 2 }}' }],
    };
    const resolved = applyVarsToValue(block, { w: 5 });
    expect(resolved.prompt).toBe('Сторона = 5 см');
    expect(resolved.nested[0].hint).toBe('Подвоєна = 10');
    expect(resolved).not.toHaveProperty('vars');
  });

  it('recomputeScopeVars evaluates chained formulas across two passes', () => {
    const updated = recomputeScopeVars(
      { price: 25, qty: 4 },
      {
        discountTotal: 'subtotal * 0.9',
        subtotal: 'price * qty',
      }
    );
    expect(updated.subtotal).toBe(100);
    expect(updated.discountTotal).toBe(90);
  });
});
