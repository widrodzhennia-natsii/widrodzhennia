import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  canonicalizeSubjectKey,
  canonicalizeSubjectRef,
  extractGradeIdFromSubjectRef,
  matchesSubjectAndGradeFilter,
} from '../subjectIdentity';
import {
  autoEnrollFsrsAfterLesson,
  autoEnrollFsrsFromTaskErrors,
} from '../autoFsrsService';
import { resolveBlockRoleTag } from '../../../features/story-player/blocks/blockCapabilities';
import {
  resolveBlockVariability,
  resolveExactScienceVariation,
  resolveHumanitiesPoolVariation,
} from '../../vars/variabilityStrategy';
import { resolveVarsSpec } from '../../vars/var-engine';
import { buildQuizOptionsWithAntiGuessing } from '../../vars/distractorGenerator';
import { evaluateZpdState } from '../zpdRouter';
import { extractQuestionBankData, inferDifficulty } from '../../../features/question-bank/bankExtraction';
import { buildMicroFeedDeck } from '../microFeedDeckBuilder';
import { recordMicroFeedInteractiveAttempt } from '../microFeedService';
import { ContentLoaderService } from '../../../services/contentLoaderService';
import { useMasteryStore } from '../../state/useMasteryStore';
import type { StoryBlock } from '../../contracts/campaign.contract';
import type { StoredSrsCard } from '../../storage/db';
import type { MicroFrame } from '../../contracts/microFeed.contract';

describe('Combine Engine v3 — Stage 1 Core Pedagogy Loop', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('canonicalizes subjectKey and gradeId cleanly across scoped and legacy formats', () => {
    expect(canonicalizeSubjectKey('grade_5_math')).toBe('math');
    expect(canonicalizeSubjectKey('grade-7-ukrainian')).toBe('ukrainian');
    expect(canonicalizeSubjectKey('english')).toBe('foreign');
    expect(canonicalizeSubjectKey('Історія України')).toBe('history');

    expect(extractGradeIdFromSubjectRef('grade_6_biology')).toBe('grade_6');
    expect(canonicalizeSubjectRef('grade_8_physics')).toEqual({
      subjectKey: 'physics',
      gradeId: 'grade_8',
      scopedSubjectId: 'grade_8_physics',
    });

    expect(
      matchesSubjectAndGradeFilter({
        candidateSubjectId: 'math',
        candidateGradeId: 'grade_5',
        subjectIdFilter: 'grade_5_math',
        targetGradeIds: ['grade_5'],
      })
    ).toBe(true);
    expect(
      matchesSubjectAndGradeFilter({
        candidateSubjectId: 'ukrainian',
        candidateGradeId: 'grade_5',
        subjectIdFilter: 'grade_5_math',
        targetGradeIds: ['grade_5'],
      })
    ).toBe(false);
    expect(
      matchesSubjectAndGradeFilter({
        candidateSubjectId: 'math',
        candidateGradeId: 'grade_6',
        subjectIdFilter: 'grade_5_math',
        targetGradeIds: ['grade_5'],
      })
    ).toBe(false);
  });

  it('strictly filters FSRS cards and misconceptions in Micro-Feed when subject or grade filter is active', async () => {
    const now = 1_750_000_000_000;
    const DAY = 86_400_000;
    const deck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        subjectIdFilter: 'grade_5_math',
        focusMode: 'fsrs_review',
        count: 6,
        preferSystemicChains: true,
        includeSeedsFallback: false,
        nowMs: now,
      },
      {
        loadGradeContent: async () => {},
        getGrades: () => [],
        getPipelineForChapter: () => [],
        getSrsCards: async () => [
          {
            id: 'srs_m',
            termId: 'math_rect',
            termTitle: 'Площа прямокутника',
            subjectId: 'math',
            gradeId: 'grade_5',
            intervalDays: 1,
            repetitions: 1,
            feynmanNote: 'S = a · b',
            checklistDoneCount: 1,
            nextReviewAt: now - DAY,
            lastReviewedAt: now - 2 * DAY,
          },
          {
            id: 'srs_u',
            termId: 'uk_ortho',
            termTitle: 'Префікс с-',
            subjectId: 'ukrainian',
            gradeId: 'grade_5',
            intervalDays: 1,
            repetitions: 1,
            feynmanNote: 'КаФе ПТаХ',
            checklistDoneCount: 1,
            nextReviewAt: now - DAY,
            lastReviewedAt: now - 2 * DAY,
          },
        ],
        getConceptMastery: async () => [],
        getMisconceptions: async () => [
          {
            id: 'misc_math',
            subjectId: 'math',
            gradeId: 'grade_5',
            conceptId: 'math.area',
            misconceptionTag: 'perimeter_instead_area',
            title: 'Периметр замість площі',
            explanation: 'Площа — це добуток сторін.',
            resolved: false,
            occurrences: 2,
            lastSeenAt: now - 1000,
          },
          {
            id: 'misc_hist',
            subjectId: 'history',
            gradeId: 'grade_5',
            conceptId: 'hist.bc_ad',
            misconceptionTag: 'history_zero_year_trap',
            title: 'Нульовий рік',
            explanation: 'Немає нульового року.',
            resolved: false,
            occurrences: 3,
            lastSeenAt: now - 1000,
          },
        ],
        getMicroProgress: async () => [],
        getCompletedQuestIds: () => [],
      }
    );

    expect(deck.length).toBe(2);
    expect(deck.every((f) => canonicalizeSubjectKey(f.subjectId) === 'math')).toBe(true);
  });

  it('updates conceptMastery, records misconceptions, and auto-enrolls missed micro-feed frames into FSRS', async () => {
    const masteryCalls: any[] = [];
    const miscCalls: any[] = [];
    vi.spyOn(useMasteryStore, 'getState').mockReturnValue({
      recordConceptAttempt: async (arg: any) => {
        masteryCalls.push(arg);
      },
      recordMisconceptionHit: async (arg: any) => {
        miscCalls.push(arg);
      },
    } as any);

    const sampleFrame: MicroFrame = {
      id: 'mf_area_check_1',
      kind: 'quick_check',
      origin: 'extracted_scenario',
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_math',
      subjectTitle: 'Математика',
      chapterId: 'math_ch1',
      chapterIndex: 0,
      chapterTitle: 'Площа',
      stepIndex: 1,
      conceptId: 'math.rect_area',
      conceptLabel: 'Площа прямокутника',
      chainId: 'chain::math_ch1',
      estimatedSec: 20,
      headline: 'Площа ділянки',
      associativeHook: 'Множимо ширину на довжину',
      bodyText: 'Знайдіть площу 4×6',
      interaction: {
        kind: 'quick_check',
        question: 'Знайдіть площу 4×6',
        options: ['24', '20'],
        correctIndex: 0,
        explanation: '4 × 6 = 24',
        diagnosticTraps: [
          {
            optionIndex: 1,
            misconceptionTag: 'perimeter_instead_area',
            feedback: '20 — це периметр, а для площі множимо 4 × 6.',
          },
        ],
      },
    };

    const res = await recordMicroFeedInteractiveAttempt({
      frame: sampleFrame,
      passed: false,
      firstTry: true,
      details: {
        responseMs: 2400,
        selectedOptionIndex: 1,
        submittedRaw: '20',
      },
    });

    expect(masteryCalls.length).toBe(1);
    expect(masteryCalls[0].subjectId).toBe('math');
    expect(masteryCalls[0].gradeId).toBe('grade_5');
    expect(masteryCalls[0].isCorrect).toBe(false);
    expect(masteryCalls[0].responseMs).toBe(2400);

    expect(miscCalls.length).toBe(1);
    expect(miscCalls[0].misconceptionTag).toBe('perimeter_instead_area');
    expect(res.diagnosedTag).toBe('perimeter_instead_area');
  });

  it('auto-enrolls lesson theory calmly when spotless vs with short interval & higher difficulty after mistakes', async () => {
    const savedCards: StoredSrsCard[] = [];
    const deps = {
      getAllSrsCards: async () => savedCards,
      upsertSrsCard: async (card: StoredSrsCard) => {
        const idx = savedCards.findIndex((c) => c.id === card.id);
        if (idx >= 0) savedCards[idx] = card;
        else savedCards.push(card);
      },
    };
    const steps: StoryBlock[] = [
      { id: 't1', type: 'block_theory_rule', title: 'Правило площі', ruleSummary: 'S = a · b', formulaText: 'S = a · b' },
      { id: 'q1', type: 'block_recognition_quiz', question: '2*3?', options: ['6', '5'], correctIndex: 0, theoryRefId: 't1' },
      { id: 'f1', type: 'block_anchor_fact', contentSummary: 'Одиниці площі — см².' },
      { id: 'n1', type: 'block_notebook_task', prompt: 'Обчисліть 4*5', correctAnswer: 20, theoryRefId: 't1' },
    ];

    const cleanEnroll = await autoEnrollFsrsAfterLesson(
      {
        questId: 'q_clean',
        subjectId: 'grade_5_math',
        steps,
        errorsCount: 0,
        hintsCount: 0,
        nowMs: 1_000_000_000_000,
      },
      deps
    );
    expect(cleanEnroll.length).toBe(2);
    expect(cleanEnroll[0].subjectId).toBe('math');
    expect(cleanEnroll[0].gradeId).toBe('grade_5');
    expect(cleanEnroll[0].intervalDays).toBeGreaterThanOrEqual(3);

    const errorCard = await autoEnrollFsrsFromTaskErrors(
      {
        questId: 'q_clean',
        subjectId: 'grade_5_math',
        step: steps[3],
        stepsInLesson: steps,
        errorCount: 2,
        nowMs: 1_000_000_000_000,
      },
      deps
    );
    expect(errorCard).not.toBeNull();
    expect(errorCard!.termTitle).toBe('Правило площі');
    expect(errorCard!.intervalDays).toBeLessThanOrEqual(1.2);
    expect(errorCard!.difficulty).toBeGreaterThanOrEqual(6);
  });

  it('classifies blockRoleTag correctly into theory, practice_task, engine_module, and sandbox_game', () => {
    expect(resolveBlockRoleTag({ type: 'block_theory_rule' })).toBe('theory');
    expect(resolveBlockRoleTag({ type: 'block_anchor_fact' })).toBe('theory');
    expect(resolveBlockRoleTag({ type: 'block_cloze_fill' })).toBe('practice_task');
    expect(
      resolveBlockRoleTag({ type: 'block_interactive_sandbox', engineId: 'protractor_angle_v1', config: {} })
    ).toBe('engine_module');
    expect(
      resolveBlockRoleTag({
        type: 'block_interactive_sandbox',
        engineId: 'custom_arcade_game',
        sandboxPalette: 'combine_theme',
        config: { isExternalGame: true },
      })
    ).toBe('sandbox_game');
  });

  it('synthesizes scaffold & extension (with inverse mode) from base exact-science vars and satisfies where constraints', () => {
    const varsWithWhere = resolveVarsSpec(
      {
        w: [4, 24],
        k: [2, 5],
        total: 'w * k',
      },
      {
        profileSeed: 'p1',
        lessonId: 'l1',
        chapterId: 'c1',
        variantNonce: 0,
        where: 'total % 2 === 0 && total <= 80',
      }
    );
    expect(Number(varsWithWhere.total) % 2).toBe(0);
    expect(Number(varsWithWhere.total)).toBeLessThanOrEqual(80);

    const baseTask: StoryBlock = {
      id: 'rect_task',
      type: 'block_notebook_task',
      title: 'Площа прямокутника',
      notebookPrompt: 'Знайдіть площу при a={{a}} і b={{b}}.',
      vars: { a: [10, 40], b: [6, 20], area: 'a * b' },
      correctAnswer: '{{area}}',
      unit: 'см²',
      inverseVariants: [
        {
          targetVar: 'a',
          promptTemplate: 'Площа дорівнює {{area}} см², ширина {{b}} см. Знайдіть довжину.',
          answerFormula: 'a',
          unit: 'см',
        },
      ],
    };

    const scaffoldRes = resolveExactScienceVariation(baseTask, {
      recommendedTier: 'scaffold',
      profileSeed: 'stud_1',
      questId: 'math_1',
      blockId: 'rect_task',
      variantNonce: 1,
    });
    expect(scaffoldRes.effectiveTier).toBe('scaffold');
    expect(scaffoldRes.isSyntheticTier).toBe(true);
    expect(scaffoldRes.syntheticScaffoldTip).toBeTruthy();
    expect(Number(scaffoldRes.resolvedVars.a)).toBeLessThanOrEqual(26);

    const extensionRes = resolveExactScienceVariation(baseTask, {
      recommendedTier: 'extension',
      profileSeed: 'stud_1',
      questId: 'math_1',
      blockId: 'rect_task',
      variantNonce: 1,
    });
    expect(extensionRes.effectiveTier).toBe('extension');
    expect(extensionRes.isInverseActive).toBe(true);
    expect((extensionRes.stepWithInverse as any).notebookPrompt).toContain('Знайдіть довжину');
    expect((extensionRes.stepWithInverse as any).unit).toBe('см');
  });

  it('rotates Humanities taskPool deterministically across variantNonce and scales distractor count by tier', () => {
    const humBlock: StoryBlock = {
      id: 'uk_pool_task',
      type: 'block_recognition_quiz',
      question: 'Базове питання',
      options: ['А', 'Б', 'В', 'Г', 'Д'],
      correctIndex: 0,
      taskPool: [
        { question: 'Варіант 1: Сонце', options: ['іменник', 'дієслово', 'прислівник', 'прийменник'], correctIndex: 0 },
        { question: 'Варіант 2: Бігти', options: ['дієслово', 'іменник', 'прикметник', 'займенник'], correctIndex: 0 },
        { question: 'Варіант 3: Веселий', options: ['прикметник', 'іменник', 'сполучник', 'частка'], correctIndex: 0 },
      ],
    };

    const p0 = resolveHumanitiesPoolVariation(humBlock, {
      recommendedTier: 'scaffold',
      profileSeed: 'u1',
      questId: 'uk_1',
      variantNonce: 0,
    });
    const p1 = resolveHumanitiesPoolVariation(humBlock, {
      recommendedTier: 'extension',
      profileSeed: 'u1',
      questId: 'uk_1',
      variantNonce: 1,
    });

    expect((p0.pooledStep as any).question).not.toBe((p1.pooledStep as any).question);
    expect(p0.maxWrongOptions).toBe(2);
    expect(p1.maxWrongOptions).toBe(5);

    const scaffoldBuilt = buildQuizOptionsWithAntiGuessing({
      rawOptions: (p0.pooledStep as any).options,
      correctIndex: (p0.pooledStep as any).correctIndex,
      seed: 's1',
      maxWrongOptions: p0.maxWrongOptions,
    });
    expect(scaffoldBuilt.options.length).toBe(3); // 1 correct + 2 distractors

    const fullBuilt = buildQuizOptionsWithAntiGuessing({
      rawOptions: (p1.pooledStep as any).options,
      correctIndex: (p1.pooledStep as any).correctIndex,
      seed: 's2',
      maxWrongOptions: p1.maxWrongOptions,
    });
    expect(fullBuilt.options.length).toBe(4);
  });

  it('evaluates ZPD synthetic scaffold offer on 2+ errors and extracts language/humanities exercises into Question Bank with tier-based difficulty', () => {
    const quizWithVars: StoryBlock = {
      id: 'step_0',
      type: 'block_recognition_quiz',
      difficultyTier: 'extension',
      question: 'Тест 1',
      options: ['Так', 'Ні', 'Можливо'],
      correctIndex: 0,
    };
    const zpd = evaluateZpdState({
      steps: [quizWithVars],
      safeIndex: 0,
      questId: 'q1',
      subjectId: 'math',
      conceptMastery: {},
      byBlock: {
        step_0: {
          consecutiveErrors: 2,
          totalErrors: 2,
          captchaCyclesCompleted: 0,
          recentTimestamps: [1000, 2000],
          recentInputs: ['a', 'b'],
          bruteForceDetected: false,
          bruteForceReason: null,
        },
      },
      completedBlockIds: [],
      nearestTheoryIndex: null,
      cleanFirstTryStreakInLesson: 0,
    });
    expect(zpd.scaffoldSupport?.canSynthesizeScaffold).toBe(true);
    expect(inferDifficulty({ type: 'block_notebook_task', difficultyTier: 'scaffold' } as any, 5)).toBe('warmup');
    expect(inferDifficulty({ type: 'block_notebook_task', difficultyTier: 'extension' } as any, 0)).toBe('advanced');

    vi.spyOn(ContentLoaderService, 'getChaptersForSubject').mockReturnValue([
      {
        id: 'uk_ch1',
        title: 'Орфографія',
        description: 'С та З',
        lesson: {} as any,
      },
    ]);
    vi.spyOn(ContentLoaderService, 'getPipelineForChapter').mockReturnValue([
      {
        id: 'c1',
        type: 'block_cloze_fill',
        title: 'Вставте літеру',
        templateText: '[[gap:с]]казати слово',
        wordBank: ['с', 'з'],
        difficultyTier: 'scaffold',
      } as any,
      {
        id: 'o1',
        type: 'block_ordering_sequence',
        title: 'Порядок морфем',
        items: ['Префікс', 'Корінь', 'Суфікс'],
        difficultyTier: 'core',
      } as any,
    ]);

    const { exercises } = extractQuestionBankData({
      activeSubject: {
        id: 'grade_5_ukrainian',
        name: 'Українська мова',
        subjectCategory: 'ukrainian',
        description: '',
        iconName: '',
        isAvailable: true,
        chapters: [],
      },
      selectedGradeId: 'grade_5',
      profileSeed: 'p_test',
      variantNonce: 0,
      activeCategory: 'ukrainian',
    });

    const clozeEx = exercises.find((e) => e.id.includes('c1'));
    const ordEx = exercises.find((e) => e.id.includes('o1'));
    expect(clozeEx).toBeDefined();
    expect(clozeEx?.difficulty).toBe('warmup');
    expect(clozeEx?.blockRoleTag).toBe('practice_task');
    expect(ordEx).toBeDefined();
    expect(ordEx?.kind).toBe('quiz');
    expect(resolveBlockVariability(quizWithVars, { recommendedTier: 'core' }).effectiveTier).toBe('extension');
  });
});
