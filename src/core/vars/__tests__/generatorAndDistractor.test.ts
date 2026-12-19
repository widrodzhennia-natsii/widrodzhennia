import { beforeAll, describe, expect, it } from 'vitest';
import { ContentLoaderService } from '../../../services/contentLoaderService';
import {
  generateVarScope,
  interpolateVarTemplate,
  resolveObjectVars,
  resolveTypedVarsValue,
  resolveVarsSpec,
} from '../var-engine';
import { buildInverseQuestion, validateGeneratorWhere } from '../inverseTaskBuilder';
import { buildQuizOptionsWithAntiGuessing, seededShuffle } from '../distractorGenerator';
import { resolveDomainGenerator } from '../domainGenerators';
import { resolveBlockVariability } from '../variabilityStrategy';
import { areMathAnswersEquivalent } from '../../math/mathEquivalence';
import { evaluateZpdState } from '../../pedagogy/zpdRouter';
import { getParametricBankTemplates } from '../../../features/question-bank/parametricTemplates';
import { extractQuestionBankData } from '../../../features/question-bank/bankExtraction';

describe('Stage 4: Typed vars, difficultyProfiles, inverseVariants, anti-guessing & domain generators', () => {
  beforeAll(async () => {
    await ContentLoaderService.loadGradeContent('grade_5');
  });
  it('4.1: resolveTypedVarsValue / resolveObjectVars returns real numbers for pure numeric templates and keeps mixed/textual fields as strings', () => {
    const vars = { a: 7, b: 5, n: 3, pin: '0042' };
    const resolved = resolveObjectVars(
      {
        targetSum: '{{a+b}}',
        targetProduct: '{{= a * b}}',
        targetExpr: '{{expr: a * 2 + b}}',
        directVar: '{{a}}',
        title: 'Завдання {{n}}',
        prompt: '{{a}}',
        code: '{{pin}}',
        nested: { expectedAngle: '{{= a * 10}}' },
      },
      vars
    );

    expect(resolved.targetSum).toBe(12);
    expect(typeof resolved.targetSum).toBe('number');
    expect(resolved.targetProduct).toBe(35);
    expect(resolved.targetExpr).toBe(19);
    expect(resolved.directVar).toBe(7);
    expect(resolved.title).toBe('Завдання 3');
    expect(typeof resolved.title).toBe('string');
    expect(resolved.prompt).toBe('7');
    expect(typeof resolved.prompt).toBe('string');
    expect(resolved.code).toBe('0042');
    expect(resolved.nested.expectedAngle).toBe(70);
  });

  it('4.1: interpolateVarTemplate supports {{expr:...}} alongside {{= ...}}', () => {
    expect(interpolateVarTemplate('Сума = {{expr: a + b}} см', { a: 12, b: 8 })).toBe('Сума = 20 см');
  });

  it('4.2: generateVarScope merges difficultyProfiles over base vars per tier', () => {
    const baseVars = {
      x: [10, 20] as [number, number],
      y: [2, 5] as [number, number],
      sum: 'x + y',
    };
    const profiles = {
      scaffold: { x: [1, 5], y: [1, 3] },
      extension: { x: [100, 200], y: [25, 50] },
    };

    const scaffoldScope = generateVarScope(baseVars, {
      difficultyProfiles: profiles,
      tier: 'scaffold',
      seedContext: { profileSeed: 's1', lessonId: 'b1', chapterId: 'c1', variantNonce: 0 },
    });
    const extensionScope = generateVarScope(baseVars, {
      difficultyProfiles: profiles,
      tier: 'extension',
      seedContext: { profileSeed: 's1', lessonId: 'b1', chapterId: 'c1', variantNonce: 0 },
    });

    expect(Number(scaffoldScope.x)).toBeLessThanOrEqual(5);
    expect(Number(scaffoldScope.y)).toBeLessThanOrEqual(3);
    expect(scaffoldScope.sum).toBe(Number(scaffoldScope.x) + Number(scaffoldScope.y));
    expect(Number(extensionScope.x)).toBeGreaterThanOrEqual(100);
    expect(Number(extensionScope.y)).toBeGreaterThanOrEqual(25);
    expect(extensionScope.sum).toBe(Number(extensionScope.x) + Number(extensionScope.y));
  });

  it('4.2: evaluateZpdState recommends scaffold on >=2 errors and extension on mastery >= 0.85', () => {
    const steps: any[] = [
      { id: 's0', type: 'block_theory_rule', title: 'Теорія' },
      { id: 's1', type: 'block_notebook_task', title: 'Вправа', conceptId: 'math.rect' },
    ];
    const scaffoldEval = evaluateZpdState({
      steps,
      safeIndex: 1,
      questId: 'q1',
      subjectId: 'math',
      conceptMastery: {},
      byBlock: {
        s1: {
          totalErrors: 2,
          consecutiveErrors: 2,
          recentTimestamps: [1000, 2000],
          recentInputs: ['10', '11'],
          captchaCyclesCompleted: 0,
          bruteForceDetected: false,
          bruteForceReason: null,
        },
      },
      completedBlockIds: [],
      nearestTheoryIndex: 0,
      cleanFirstTryStreakInLesson: 0,
    });
    expect(scaffoldEval.recommendedDifficultyTier).toBe('scaffold');

    const extEval = evaluateZpdState({
      steps,
      safeIndex: 1,
      questId: 'q1',
      subjectId: 'math',
      conceptMastery: {
        'math.rect': {
          conceptId: 'math.rect',
          conceptLabel: 'Rect',
          subjectId: 'math',
          masteryScore: 0.9,
          attemptsCount: 5,
          firstTrySuccessCount: 5,
          hintsUsedCount: 0,
          avgResponseMs: 3000,
          lastPracticedAt: Date.now(),
        },
      },
      byBlock: {},
      completedBlockIds: [],
      nearestTheoryIndex: 0,
      cleanFirstTryStreakInLesson: 1,
    });
    expect(extEval.recommendedDifficultyTier).toBe('extension');
  });

  it('4.3: resolveVarsSpec respects `where` guard to reject trivial values', () => {
    const vars = resolveVarsSpec(
      { a: [1, 4], b: [1, 4] },
      { profileSeed: 'w', lessonId: 'l', chapterId: 'c', variantNonce: 0, where: 'a != b' }
    );
    expect(vars.a).not.toBe(vars.b);
    expect(validateGeneratorWhere('a != b', vars)).toBe(true);
  });

  it('4.3: declarative YAML parametric-templates loads cleanly and builds inverse tasks without TS hardcoding', () => {
    const tpls = getParametricBankTemplates();
    expect(tpls.length).toBeGreaterThanOrEqual(4);
    const speedTpl = tpls.find((t) => t.id === 'tpl-math-speed-time');
    expect(speedTpl).toBeDefined();

    const vars = { v: 60, t: 3, S: 180 };
    const inv0 = buildInverseQuestion({ inverseVariants: speedTpl!.inverseVariants }, vars, 0);
    const inv1 = buildInverseQuestion({ inverseVariants: speedTpl!.inverseVariants }, vars, 1);

    expect(inv0?.inverseAnswer).toBe('60');
    expect(inv0?.inversePrompt).toContain('180');
    expect(inv1?.inverseAnswer).toBe('3');
    expect(inv1?.targetVar).toBe('t');
  });

  it('4.3: bankExtraction extracts timber-gate warmup inverse question from YAML inverseVariants', () => {
    const data = extractQuestionBankData({
      activeSubject: {
        id: 'math',
        name: 'Математика',
        iconName: '📐',
        description: '',
        subjectCategory: 'math',
        isAvailable: true,
        chapters: [],
      },
      selectedGradeId: 'grade_5',
      profileSeed: 'student_test',
      variantNonce: 0,
      activeCategory: 'math',
    });
    const gateWarmup = data.exercises.find((e) => e.id.includes('math-03-vars-warmup'));
    expect(gateWarmup).toBeDefined();
    expect(gateWarmup?.inversePrompt).toBeTruthy();
    expect(gateWarmup?.inverseAnswer).toBeTruthy();
  });

  it('4.4: seededShuffle is deterministic for a fixed seed and varies across nonces', () => {
    const items = ['A', 'B', 'C', 'D', 'E'];
    const s1 = seededShuffle(items, 'q1::b1::0');
    const s2 = seededShuffle(items, 'q1::b1::0');
    expect(s1).toEqual(s2);
    expect(s1.slice().sort()).toEqual(items);

    const permutations = new Set(
      [0, 1, 2, 3, 4, 5].map((n) => seededShuffle(items, `q1::b1::${n}`).join(','))
    );
    expect(permutations.size).toBeGreaterThan(1);
  });

  it('4.4: buildQuizOptionsWithAntiGuessing computes distractors, prevents duplicate collision with correct answer, and preserves theoryRefId', () => {
    const built = buildQuizOptionsWithAntiGuessing({
      rawOptions: [{ text: '{{= a * b}}', isCorrect: true }],
      distractorSpecs: [
        {
          formula: '2 * (a + b)',
          misconceptionTag: 'area_vs_perimeter',
          feedback: 'Ви обчислили периметр замість площі.',
          theoryRefId: 'math-02-theory-rect',
        },
        {
          formula: 'a * b', // deliberately collides with correct answer (4 * 4 = 16)
          misconceptionTag: 'collision_test',
          feedback: 'Тест анти-колізії.',
        },
      ],
      vars: { a: 4, b: 4 },
      seed: 'q1::quiz1::2',
      defaultTheoryRefId: 'math-02-theory-rect',
    });

    const texts = built.options.map((o) => o.text);
    expect(new Set(texts).size).toBe(built.options.length);
    expect(built.options.length).toBe(3);
    const correctOpt = built.options[built.correctIndex];
    expect(correctOpt.text).toBe('16');
    expect(correctOpt.isCorrect).toBe(true);
    const trapOpt = built.options.find((o) => o.misconceptionTag === 'area_vs_perimeter');
    expect(trapOpt?.theoryRefId).toBe('math-02-theory-rect');
    expect(trapOpt?.isCorrect).toBe(false);
  });

  it('4.5: language_ortho_tuple picks coherent masked word and check word', () => {
    const res = resolveDomainGenerator({ kind: 'language_ortho_tuple' }, 'uk::ortho::1');
    expect(res.vars.wordMasked).toBeTypeOf('string');
    expect(['е', 'и']).toContain(res.vars.answer);
    expect(res.generatedDistractors?.[0].value).not.toBe(res.vars.answer);
  });

  it('4.5: informatics_binary and informatics_loop_trace generate accurate binary & trace values', () => {
    const binRes = resolveDomainGenerator(
      { kind: 'informatics_binary', bitWidth: 5, min: 5, max: 30 },
      'inf::bin::3'
    );
    const dec = Number(binRes.vars.decValue);
    expect(parseInt(String(binRes.vars.binValue), 2)).toBe(dec);
    expect(String(binRes.vars.binValue).length).toBe(5);
    expect(binRes.generatedDistractors?.every((d) => d.value !== binRes.vars.binValue)).toBe(true);

    const loopRes = resolveDomainGenerator(
      { kind: 'informatics_loop_trace', startMin: 2, startMax: 4, step: 3, itersMin: 4, itersMax: 5 },
      'inf::loop::2'
    );
    expect(loopRes.vars.finalValue).toBe(
      Number(loopRes.vars.start) + Number(loopRes.vars.step) * Number(loopRes.vars.iters)
    );
  });

  it('4.5: history_bc_ad computes BC->AD span accurately without zero year and creates ±1 trap', () => {
    const hist = resolveDomainGenerator({ kind: 'history_bc_ad' }, 'hist::era::0');
    const expected = Number(hist.vars.bcYear) + Number(hist.vars.adYear) - 1;
    expect(hist.vars.durationYears).toBe(expected);
    const trapZeroYear = hist.generatedDistractors?.find(
      (d) => d.misconceptionTag === 'history_zero_year_trap'
    );
    expect(trapZeroYear?.value).toBe(String(expected + 1));
  });

  it('4.5: science_scale_tick and science_density produce valid scale readings and mass formulas', () => {
    const scale = resolveDomainGenerator({ kind: 'science_scale_tick' }, 'sci::scale::1');
    expect(scale.vars.majorNext).toBe(
      Number(scale.vars.majorStart) +
        Number(scale.vars.divisions) * Number(scale.vars.divisionValue)
    );
    expect(scale.vars.reading).toBe(
      Number(scale.vars.majorStart) +
        Number(scale.vars.tickOffset) * Number(scale.vars.divisionValue)
    );

    const density = resolveDomainGenerator({ kind: 'science_density' }, 'sci::dens::4');
    expect(density.vars.massG).toBe(
      Number((Number(density.vars.density) * Number(density.vars.volumeCm3)).toFixed(1))
    );
  });

  it('4.6: changing variantNonce yields fresh numbers on parametric blocks', () => {
    const spec = { a: [10, 50] as [number, number], b: [2, 9] as [number, number], ans: 'a * b' };
    const v0 = resolveVarsSpec(spec, { profileSeed: 'u1', lessonId: 'b1', chapterId: 'q1', variantNonce: 0 });
    const v1 = resolveVarsSpec(spec, { profileSeed: 'u1', lessonId: 'b1', chapterId: 'q1', variantNonce: 1 });
    expect(v0).not.toEqual(v1);
  });

  it('4.1: resolveTypedVarsValue preserves arrays of numeric templates and mixed text items', () => {
    const out = resolveTypedVarsValue(
      { points: ['{{x}}', '{{= x + y}}'], label: 'Точка ({{x}}; {{y}})' },
      { x: 3, y: 4 }
    );
    expect(out.points).toEqual([3, 7]);
    expect(out.label).toBe('Точка (3; 4)');
  });

  it('4.3: buildInverseQuestion computes answerFormula expressions directly from vars', () => {
    const built = buildInverseQuestion(
      {
        inverseVariants: [
          {
            targetVar: 'halfP',
            promptTemplate: 'Знайдіть півпериметр для a={{a}} і b={{b}}:',
            answerFormula: 'a + b',
            unit: 'см',
            hintTemplate: 'Додайте {{a}} та {{b}}.',
          },
        ],
      },
      { a: 12, b: 8 },
      0
    );
    expect(built?.inverseAnswer).toBe('20');
    expect(built?.inverseUnit).toBe('см');
    expect(built?.inverseHint).toBe('Додайте 12 та 8.');
  });

  it('4.7 regression: phys2-04-notebook (science_density) resolves prompt, numeric answer, and hint with zero unresolved tokens', () => {
    const pipeline = ContentLoaderService.getPipelineForChapter('02-mass-volume-and-density', 'physics') || [];
    const densityBlock = pipeline.find((b) => b.id === 'phys2-04-notebook');
    expect(densityBlock).toBeDefined();

    const res = resolveBlockVariability(densityBlock!, {
      recommendedTier: 'core',
      profileSeed: 'reg_test',
      questId: '02-mass-volume-and-density',
      blockId: 'phys2-04-notebook',
      variantNonce: 0,
    });
    const step = res.step as any;
    expect(step.notebookPrompt).not.toContain('{{');
    expect(step.correctAnswer).not.toContain('{{');
    expect(step.hint).not.toContain('{{');
    const numericAns = Number(step.correctAnswer);
    expect(Number.isFinite(numericAns)).toBe(true);
    expect(areMathAnswersEquivalent(numericAns, step.correctAnswer, undefined, step.unit)).toBe(true);
    expect(areMathAnswersEquivalent(`${numericAns} ${step.unit}`, step.correctAnswer, undefined, step.unit)).toBe(true);
  });

  it('4.7 regression: generative sandbox blocks preserve real number types in engineConfig', () => {
    const cases: Array<{ subject: string; chapter: string; blockId: string; check: (cfg: any) => void }> = [
      {
        subject: 'math',
        chapter: '02-decimals-equations-scales',
        blockId: 'math2-03-balance-equation',
        check: (cfg) => {
          expect(typeof cfg.leftConstant).toBe('number');
          expect(typeof cfg.unknownValue).toBe('number');
          expect(typeof cfg.targetSum).toBe('number');
          expect(cfg.leftConstant + cfg.unknownValue).toBe(cfg.targetSum);
        },
      },
      {
        subject: 'math',
        chapter: '03-fractions-and-mixed-numbers',
        blockId: 'm3-03-slicer',
        check: (cfg) => {
          expect(typeof cfg.targetNumerator).toBe('number');
          expect(typeof cfg.targetDenominator).toBe('number');
        },
      },
      {
        subject: 'math',
        chapter: '04-angles-and-protractor',
        blockId: 'm4-03-protractor',
        check: (cfg) => {
          expect(typeof cfg.targetAngle).toBe('number');
        },
      },
      {
        subject: 'math',
        chapter: '05-area-perimeter-geoboard',
        blockId: 'm5-02-geoboard',
        check: (cfg) => {
          expect(typeof cfg.targetArea).toBe('number');
        },
      },
      {
        subject: 'math',
        chapter: '06-coordinate-plane',
        blockId: 'm6-02-coord-engine',
        check: (cfg) => {
          expect(typeof cfg.targetPoint?.x).toBe('number');
          expect(typeof cfg.targetPoint?.y).toBe('number');
        },
      },
      {
        subject: 'science',
        chapter: '02-measurements-thermometer-beaker',
        blockId: 'sci2-03-beaker',
        check: (cfg) => {
          expect(typeof cfg.targetValue).toBe('number');
          expect(typeof cfg.targetSum).toBe('number');
        },
      },
    ];

    for (const tc of cases) {
      const pipeline = ContentLoaderService.getPipelineForChapter(tc.chapter, tc.subject) || [];
      const block = pipeline.find((b) => b.id === tc.blockId);
      expect(block, `Missing block ${tc.blockId}`).toBeDefined();
      const res = resolveBlockVariability(block!, {
        recommendedTier: 'core',
        profileSeed: 'reg_test',
        questId: tc.chapter,
        blockId: tc.blockId,
        variantNonce: 1,
      });
      tc.check((res.step as any).engineConfig);
    }
  });

  it('4.7 regression: single-option dynamic quizzes drop bogus placeholder and include domain/spec distractors', () => {
    const cases = [
      { subject: 'math', chapter: '03-fractions-and-mixed-numbers', blockId: 'm3-04-quiz' },
      { subject: 'math', chapter: '05-area-perimeter-geoboard', blockId: 'm5-03-quiz' },
      { subject: 'physics', chapter: '03-simple-machines-and-circuits', blockId: 'phys3-05-quiz' },
      { subject: 'history', chapter: '02-historical-time-bc-ad', blockId: 'hist2-04-bc-ad-quiz' },
      { subject: 'informatics', chapter: '02-loops-spreadsheets-and-logic', blockId: 'inf2-05-loop-quiz' },
    ];

    for (const tc of cases) {
      const pipeline = ContentLoaderService.getPipelineForChapter(tc.chapter, tc.subject) || [];
      const block = pipeline.find((b) => b.id === tc.blockId);
      expect(block, `Missing quiz ${tc.blockId}`).toBeDefined();
      const res = resolveBlockVariability(block!, {
        recommendedTier: 'core',
        profileSeed: 'reg_test',
        questId: tc.chapter,
        blockId: tc.blockId,
        variantNonce: 0,
      });
      const s = res.step as any;
      const fromDomain = Array.isArray(res.domainDistractors)
        ? res.domainDistractors.map((d) => ({
            labelTemplate: d.value,
            misconceptionTag: d.misconceptionTag,
            feedback: d.feedback,
          }))
        : [];
      const built = buildQuizOptionsWithAntiGuessing({
        rawOptions: s.options,
        correctIndex: s.correctIndex,
        distractorSpecs: [...(s.distractorSpecs || []), ...fromDomain],
        vars: res.resolvedVars,
        seed: `${tc.chapter}::${tc.blockId}::0`,
        maxWrongOptions: res.maxWrongOptions,
      });
      const labels = built.options.map((o) => o.text);
      expect(labels, `${tc.blockId} should not contain placeholder`).not.toContain('Інший варіант');
      expect(built.options.length, `${tc.blockId} needs >= 2 options`).toBeGreaterThanOrEqual(2);
      expect(built.options.some((o) => o.isCorrect)).toBe(true);
    }
  });

  it('4.7 regression: m6-04-boss preserves unit field from YAML', () => {
    const pipeline = ContentLoaderService.getPipelineForChapter('06-coordinate-plane', 'math') || [];
    const boss = pipeline.find((b) => b.id === 'm6-04-boss') as any;
    expect(boss).toBeDefined();
    expect(boss.unit).toBe('од.');
  });

  it('4.7 regression: areMathAnswersEquivalent supports space thousands separators and matching trailing units', () => {
    expect(areMathAnswersEquivalent('1 200', 1200)).toBe(true);
    expect(areMathAnswersEquivalent('10\u00A0500,5', '10500.5')).toBe(true);
    expect(areMathAnswersEquivalent('1 1/2', 1.5)).toBe(true);
    expect(areMathAnswersEquivalent('460 см', 460, undefined, 'см')).toBe(true);
    expect(areMathAnswersEquivalent('460см', 460, undefined, 'см')).toBe(true);
    expect(areMathAnswersEquivalent('460 м', 460, undefined, 'см')).toBe(false);
    expect(areMathAnswersEquivalent('154°', 154, undefined, '°')).toBe(true);
    expect(areMathAnswersEquivalent('2,7 г/см³', 2.7, undefined, 'г/см³')).toBe(true);
    expect(areMathAnswersEquivalent('12 од', 12, undefined, 'од.')).toBe(true);
    expect(areMathAnswersEquivalent('12 од.', 12, undefined, 'од.')).toBe(true);
  });
});
