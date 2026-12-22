import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';
import {
  generateVarScope,
  hasMixedPickAndRange,
  resolveVarsSpec,
  scaleVarsSpecForTier,
} from '../var-engine';
import { resolveBlockVariability } from '../variabilityStrategy';
import { verifyGenerativeBlock } from '../generativeVerifier';
import { areMathAnswersEquivalent } from '../../math/mathEquivalence';
import type { StoryBlock } from '../../contracts/campaign.contract';

function intGcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

describe('Stage 1: safe generative bounds, invariants, and math-meridian Grade 5 fixes', () => {
  it('detects mixed pick + randInt specs and skips unsafe auto-scaling', () => {
    const mixed = {
      current: 'randInt(1, 7)',
      den: 'pick(8, 10, 12)',
      restNum: 'den - current',
    };
    expect(hasMixedPickAndRange(mixed)).toBe(true);
    expect(scaleVarsSpecForTier(mixed, 'extension')).toEqual(mixed);

    const pureRange = {
      a: 'randInt(2, 8)',
      b: 'randInt(3, 9)',
      sum: 'a + b',
    };
    expect(hasMixedPickAndRange(pureRange)).toBe(false);
    expect(scaleVarsSpecForTier(pureRange, 'extension')).not.toEqual(pureRange);
    expect(scaleVarsSpecForTier(pureRange, 'extension', { autoScale: false })).toEqual(pureRange);
  });

  it('falls back to unscaled baseVars when synthetic tier scaling violates invariants', () => {
    const baseVars = {
      a: 'randInt(1, 5)',
      b: 'randInt(6, 10)',
      diff: 'b - a',
    };
    const scope = generateVarScope(baseVars, {
      tier: 'extension',
      where: 'b > a',
      invariants: ['diff > 0'],
      seedContext: { profileSeed: 'fallback-test', lessonId: 'l1', chapterId: 'c1', variantNonce: 7 },
    });
    expect(Number(scope.b)).toBeGreaterThan(Number(scope.a));
    expect(Number(scope.diff)).toBeGreaterThan(0);
  });

  it('evaluates pure integer gcd(a, b) inside var expressions', () => {
    const resolved = resolveVarsSpec(
      {
        g1: 'gcd(8, 12)',
        g2: 'gcd(4, 24)',
        g3: 'gcd(6, 18)',
        g4: 'gcd(15, 25)',
      },
      { profileSeed: 'gcd', lessonId: 'l8', chapterId: 'c8', variantNonce: 0 }
    );
    expect(resolved.g1).toBe(4);
    expect(resolved.g2).toBe(4);
    expect(resolved.g3).toBe(6);
    expect(resolved.g4).toBe(5);
  });

  it('treats Ukrainian quotient-remainder connectors "та" and "і" as equivalent to "ост."', () => {
    expect(areMathAnswersEquivalent('12 ост. 3', '12 та 3')).toBe(true);
    expect(areMathAnswersEquivalent('12 остача 3', '12 і 3')).toBe(true);
    expect(areMathAnswersEquivalent('12 та 3', '12 r 3')).toBe(true);
    expect(areMathAnswersEquivalent('12 та 3', '12 та 4')).toBe(false);
  });

  it('flags INVARIANT_VIOLATION, STATIC_ANSWER_WITH_DYNAMIC_VARS, and DEGENERATE_MIXED_FRACTION', () => {
    const badFruitBlock = {
      id: 'bad-fruit',
      type: 'block_notebook_task',
      title: 'Unguarded fruit',
      vars: {
        current: 'randInt(1, 7)',
        den: 'pick(8, 10, 12)',
        restNum: 'den - current',
      },
      generatorSpecs: {
        where: 'current < den',
        invariants: ['restNum > 0'],
      },
      difficultyProfiles: {
        extension: {
          vars: {
            current: 'randInt(8, 12)',
            den: 'pick(8)',
            restNum: 'den - current',
          },
        },
      },
      notebookPrompt: 'З’їв {{current}}/{{den}}. Скільки лишилось?',
      correctAnswer: '{{restNum}}/{{den}}',
    } as unknown as StoryBlock;

    const fruitReport = verifyGenerativeBlock(badFruitBlock, { sampleNonces: [0, 1, 2, 3, 4] });
    expect(fruitReport.errors.some((i) => i.code === 'INVARIANT_VIOLATION')).toBe(true);

    const staticAnsBlock = {
      id: 'static-ans',
      type: 'block_notebook_task',
      title: 'Hardcoded fraction',
      vars: {
        num: 'pick(4, 6, 8)',
        den: 'pick(12, 18, 24)',
      },
      notebookPrompt: 'Скороти {{num}}/{{den}}',
      correctAnswer: '1/3',
    } as unknown as StoryBlock;

    const staticReport = verifyGenerativeBlock(staticAnsBlock, { sampleNonces: [0, 1, 2] });
    expect(staticReport.warnings.some((w) => w.code === 'STATIC_ANSWER_WITH_DYNAMIC_VARS')).toBe(
      true
    );

    const degenerateMixedBlock = {
      id: 'deg-mixed',
      type: 'block_notebook_task',
      title: 'Degenerate mixed',
      vars: {
        num: 'pick(12)',
        den: 'pick(4)',
        wholePart: 'floor(num / den)',
        remNum: 'num % den',
      },
      notebookPrompt: 'Перетвори {{num}}/{{den}}',
      correctAnswer: '{{wholePart}} {{remNum}}/{{den}}',
    } as unknown as StoryBlock;

    const degReport = verifyGenerativeBlock(degenerateMixedBlock, { sampleNonces: [0] });
    expect(degReport.warnings.some((w) => w.code === 'DEGENERATE_MIXED_FRACTION')).toBe(true);
  });

  it('verifies all math-meridian Grade 5 chapters across 100 iterations × 3 tiers', () => {
    const chaptersDir = path.resolve(
      process.cwd(),
      'content/grades/grade-05/subjects/math-meridian/chapters'
    );
    const files = fs
      .readdirSync(chaptersDir)
      .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
      .sort();
    expect(files.length).toBeGreaterThanOrEqual(10);

    const tiers: Array<'scaffold' | 'core' | 'extension'> = ['scaffold', 'core', 'extension'];
    const varBlocks: Array<{ file: string; block: StoryBlock }> = [];

    for (const file of files) {
      const raw = fs.readFileSync(path.join(chaptersDir, file), 'utf8');
      const parsed = yaml.load(raw) as { blocks?: StoryBlock[] } | null;
      const blocks = Array.isArray(parsed?.blocks) ? parsed.blocks : [];
      for (const block of blocks) {
        if (block && typeof block === 'object' && 'vars' in block && block.vars) {
          varBlocks.push({ file, block });
        }
      }
    }

    expect(varBlocks.length).toBeGreaterThan(0);

    for (const { file, block } of varBlocks) {
      // Static verifier check over 15 nonces across core, profiles, and synthetic tiers
      const report = verifyGenerativeBlock(block, {
        sampleNonces: Array.from({ length: 15 }, (_, i) => i),
      });
      const fatalIssues = report.errors.filter(
        (i) =>
          i.code === 'INVARIANT_VIOLATION' ||
          i.code === 'EMPTY_OR_NAN_GENERATED_ANSWER' ||
          i.code === 'UNRESOLVED_ANSWER_TEMPLATE'
      );
      expect(
        fatalIssues,
        `Fatal generative issues in ${file}#${block.id}: ${JSON.stringify(fatalIssues)}`
      ).toEqual([]);

      const badWarnings = report.warnings.filter(
        (w) =>
          w.code === 'DEGENERATE_MIXED_FRACTION' || w.code === 'STATIC_ANSWER_WITH_DYNAMIC_VARS'
      );
      expect(
        badWarnings,
        `Generative warnings in ${file}#${block.id}: ${JSON.stringify(badWarnings)}`
      ).toEqual([]);

      // Runtime simulation: 100 iterations × 3 tiers
      for (const tier of tiers) {
        for (let nonce = 0; nonce < 100; nonce++) {
          const res = resolveBlockVariability(block, {
            profileSeed: 'meridian-audit',
            questId: file,
            blockId: block.id,
            variantNonce: nonce,
            recommendedTier: tier,
          });
          const hasAnswerField =
            'correctAnswer' in block &&
            (block as { correctAnswer?: unknown }).correctAnswer !== undefined;
          const ans = String((res.step as { correctAnswer?: unknown }).correctAnswer ?? '').trim();

          if (block.id === 'n7-sandbox-1') {
            const num = Number(res.resolvedVars.num);
            const den = Number(res.resolvedVars.den);
            expect(den, `Invalid denominator in ${block.id}: ${den}`).toBeGreaterThanOrEqual(2);
            expect(num, `Non-positive numerator in ${block.id}: ${num}`).toBeGreaterThan(0);
            expect(num, `Numerator >= denominator in ${block.id}: ${num}/${den}`).toBeLessThan(
              den
            );
          }

          if (!hasAnswerField) continue;

          expect(ans.length, `Empty answer in ${file}#${block.id} (${tier}/${nonce})`).toBeGreaterThan(
            0
          );
          expect(ans.includes('{{'), `Unresolved template in ${file}#${block.id}: ${ans}`).toBe(
            false
          );
          expect(ans.includes('NaN'), `NaN in ${file}#${block.id}: ${ans}`).toBe(false);
          expect(
            /^-?\d+\s+0\s*\/\s*\d+$/.test(ans),
            `Degenerate mixed fraction in ${file}#${block.id}: ${ans}`
          ).toBe(false);

          if (block.id === 'l7-lab-extension-1' || block.id === 'l7-lab-core-1') {
            const match = ans.match(/^(\d+)\/(\d+)$/);
            expect(match, `Invalid fraction format in ${block.id}: ${ans}`).not.toBeNull();
            const n = Number(match![1]);
            const d = Number(match![2]);
            expect(n, `Non-positive numerator in ${block.id}: ${ans}`).toBeGreaterThan(0);
            expect(n, `Numerator >= denominator in ${block.id}: ${ans}`).toBeLessThan(d);
          }

          if (block.id === 'q8-quest-task-2') {
            const match = ans.match(/^(\d+)\/(\d+)$/);
            expect(match, `Invalid reduced fraction in ${block.id}: ${ans}`).not.toBeNull();
            const rn = Number(match![1]);
            const rd = Number(match![2]);
            expect(intGcd(rn, rd), `Fraction not reduced in ${block.id}: ${ans}`).toBe(1);
            const origNum = Number(res.resolvedVars.num);
            const origDen = Number(res.resolvedVars.den);
            expect(rn * origDen).toBe(origNum * rd);
          }

          if (block.id === 'q5-quest-task-2' || block.id === 'l5-lab-core-1') {
            expect(Number(ans), `Non-positive difference in ${block.id}: ${ans}`).toBeGreaterThan(0);
          }

          if (block.id === 'q9-quest-task-2') {
            const expected = Math.max(Number(res.resolvedVars.val1), Number(res.resolvedVars.val2));
            expect(Number(ans)).toBeCloseTo(expected, 6);
          }

          if (block.id === 'l9-lab-core-1') {
            const expected = Math.min(
              Number(res.resolvedVars.time1),
              Number(res.resolvedVars.time2)
            );
            expect(Number(ans)).toBeCloseTo(expected, 6);
          }
        }
      }
    }
  });
});
