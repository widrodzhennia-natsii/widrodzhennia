import { describe, expect, it } from 'vitest';
import {
  applyVarsToValue,
  evaluateBooleanCondition,
  generateVarScope,
  interpolateVarTemplate,
  resolveVarsSpec,
} from '../var-engine';
import { resolveBlockVariability } from '../variabilityStrategy';
import { verifyGenerativeBlock } from '../generativeVerifier';
import {
  ScenarioContractValidator,
  buildCombineSmokeLesson,
} from '../../ingestion/scenario-contract-validator';
import { areMathAnswersEquivalent } from '../../math/mathEquivalence';
import { mapObjectBlock } from '../../../services/yaml/blockNormalizer';
import type { StoryBlock } from '../../contracts/campaign.contract';

describe('generative variable evaluation & answer verification', () => {
  it('supports pick(...) for numbers and string operators deterministically', () => {
    const vars = resolveVarsSpec(
      {
        a: 'pick(4, 5)',
        b: 'pick(2, 3)',
        op: "pick('+', '-')",
        ans: 'a * b',
      },
      { profileSeed: 'u1', lessonId: 'l1', chapterId: 'c1', variantNonce: 0 }
    );

    expect([4, 5]).toContain(vars.a);
    expect([2, 3]).toContain(vars.b);
    expect(['+', '-']).toContain(vars.op);
    expect(vars.ans).toBe(Number(vars.a) * Number(vars.b));

    const varsAgain = resolveVarsSpec(
      { a: 'pick(4, 5)', b: 'pick(2, 3)', op: "pick('+', '-')", ans: 'a * b' },
      { profileSeed: 'u1', lessonId: 'l1', chapterId: 'c1', variantNonce: 0 }
    );
    expect(varsAgain).toEqual(vars);

    for (let nonce = 0; nonce < 6; nonce++) {
      const bracketed = resolveVarsSpec(
        {
          targetYear: 'pick([2026, 2027, 2028])',
          op: "pick(['+', '-'])",
          ans: 'targetYear - 1037',
        },
        { profileSeed: 'u1', lessonId: 'l1', chapterId: 'c1', variantNonce: nonce }
      );
      expect([2026, 2027, 2028]).toContain(bracketed.targetYear);
      expect(typeof bracketed.targetYear).toBe('number');
      expect(['+', '-']).toContain(bracketed.op);
      expect(bracketed.ans).toBe(Number(bracketed.targetYear) - 1037);
    }
  });

  it('unwraps nested difficultyProfiles[tier].vars instead of spreading a garbage vars key', () => {
    const scope = generateVarScope(
      { a: 'randInt(10, 20)', b: 'randInt(10, 20)', ans: 'a * b' },
      {
        tier: 'scaffold',
        difficultyProfiles: {
          scaffold: {
            vars: { a: 'pick(4, 5)', b: 'pick(2, 3)', ans: 'a * b' },
          },
        },
        seedContext: { profileSeed: 'p', lessonId: 'l', chapterId: 'c', variantNonce: 1 },
      }
    );

    expect('vars' in scope).toBe(false);
    expect([4, 5]).toContain(scope.a);
    expect([2, 3]).toContain(scope.b);
    expect(scope.ans).toBe(Number(scope.a) * Number(scope.b));
  });

  it('handles unprefixed {{a + b}}, forward references, user var e, Ukrainian comma decimals, and ===/!==', () => {
    const vars = resolveVarsSpec(
      {
        ans: 'a + b',
        a: '3,5',
        b: 2,
        e: 10,
        ePlus: 'e + 5',
      },
      { profileSeed: 's', lessonId: 'l', chapterId: 'c', variantNonce: 0 }
    );

    expect(vars.ans).toBe(5.5);
    expect(vars.e).toBe(10);
    expect(vars.ePlus).toBe(15);

    expect(interpolateVarTemplate('{{a + b}}', vars)).toBe('5.5');
    expect(interpolateVarTemplate('{{2 * (b + e)}}', vars)).toBe('24');
    expect(evaluateBooleanCondition('b === 2 && e !== 0', vars)).toBe(true);
    expect(evaluateBooleanCondition('b === 3', vars)).toBe(false);

    // Ensure raw widget tokens are untouched
    expect(interpolateVarTemplate('{{rect_geo:4x5}}', vars)).toBe('{{rect_geo:4x5}}');
    // Ensure plain text inside parens is not treated as math
    const applied = applyVarsToValue({ unit: '(см)', answer: '{{a + b}}' }, vars);
    expect(applied.unit).toBe('(см)');
    expect(applied.answer).toBe('5.5');
  });

  it('evaluates generatorSpecs.answerFormula and unbraced formula answers', () => {
    const formulaBlock = {
      id: 'gen_formula_1',
      type: 'block_notebook_task',
      title: 'Площа без correctAnswer',
      notebookPrompt: 'Знайдіть площу {{w}}×{{h}}',
      generatorSpecs: {
        vars: { w: [3, 6], h: [4, 7] },
        answerFormula: 'w * h',
      },
    } as unknown as StoryBlock;

    const res = resolveBlockVariability(formulaBlock, {
      profileSeed: 'student',
      questId: 'q1',
      blockId: 'gen_formula_1',
      variantNonce: 0,
    });
    const expectedNum = Number(res.resolvedVars.w) * Number(res.resolvedVars.h);
    expect((res.step as any).correctAnswer).toBe(expectedNum);
    expect(areMathAnswersEquivalent(String(expectedNum), (res.step as any).correctAnswer)).toBe(
      true
    );

    const unbracedBlock = {
      id: 'unbraced_1',
      type: 'block_notebook_task',
      title: 'Без дужок',
      notebookPrompt: 'Обчисліть {{a}} * {{b}}',
      correctAnswer: '= a * b',
      vars: { a: 6, b: 7 },
    } as unknown as StoryBlock;
    const unbracedRes = resolveBlockVariability(unbracedBlock, {});
    expect((unbracedRes.step as any).correctAnswer).toBe(42);
  });

  it('re-matches block_recognition_quiz correctIndex after vars interpolation', () => {
    const normalized = mapObjectBlock(
      {
        id: 'quiz_vars_1',
        type: 'block_recognition_quiz',
        question: 'Скільки буде {{a}} × {{b}}?',
        options: ['{{a + b}}', '{{a * b}}', '{{a * b + 1}}'],
        correctAnswer: '{{ans}}',
        vars: { a: 4, b: 5, ans: 'a * b' },
      },
      0
    );
    expect(normalized).not.toBeNull();

    const resolved = resolveBlockVariability(normalized as StoryBlock, {
      profileSeed: 'p',
      questId: 'q',
      blockId: 'quiz_vars_1',
      variantNonce: 0,
    });
    const s = resolved.step as any;
    expect(s.options).toEqual(['9', '20', '21']);
    expect(s.correctIndex).toBe(1);
  });

  it('validates smoke lesson cleanly with mathematical formulaTraces for scaffold/core/extension', () => {
    const smoke = buildCombineSmokeLesson();
    const result = ScenarioContractValidator.validateLessonContract({
      blocks: smoke.blocks,
      title: smoke.title,
    });

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.formulaTraces?.length).toBeGreaterThan(0);

    const practiceTrace = result.formulaTraces?.find((ft) => ft.blockId === 'smoke_practice_vars');
    expect(practiceTrace).toBeDefined();
    expect(practiceTrace!.lines.some((l) => l.includes('[scaffold #1]') && l.includes('pick(4, 5)'))).toBe(
      true
    );
    expect(practiceTrace!.lines.some((l) => l.includes('[core #1]') && l.includes('ans = a * b'))).toBe(
      true
    );

    const scaffoldRun = resolveBlockVariability(
      smoke.blocks.find((b) => b.id === 'smoke_practice_vars') as StoryBlock,
      { recommendedTier: 'scaffold', profileSeed: 's', questId: 'q', blockId: 'smoke_practice_vars', variantNonce: 0 }
    );
    const ans = Number((scaffoldRun.step as any).correctAnswer);
    expect(ans).toBeGreaterThan(0);
    expect(ans).toBe(Number(scaffoldRun.resolvedVars.a) * Number(scaffoldRun.resolvedVars.b));
  });

  it('catches undefined vars, unknown functions, and unresolved tags in answers with trace lines', () => {
    const typoBlock = {
      id: 'bad_vars',
      type: 'block_notebook_task',
      title: 'Помилка у формулі',
      notebookPrompt: 'Площа {{a}}×{{width}}',
      correctAnswer: '{{missingVar}}',
      vars: {
        a: 5,
        width: 4,
        area: 'a * widht',
        badFn: 'unknownFn(a)',
      },
    };

    const report = verifyGenerativeBlock(typoBlock);
    expect(report.hasGenerativeSpec).toBe(true);
    expect(report.isValid).toBe(false);
    const codes = report.errors.map((e) => e.code);
    expect(codes).toContain('UNDEFINED_VAR_IN_FORMULA');
    expect(codes).toContain('UNKNOWN_FUNCTION_IN_FORMULA');
    expect(codes).toContain('UNRESOLVED_ANSWER_TEMPLATE');
    expect(report.formulaTraceLines.length).toBeGreaterThan(0);
  });
});
