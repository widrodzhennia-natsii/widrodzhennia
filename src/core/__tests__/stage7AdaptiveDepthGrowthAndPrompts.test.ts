import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useComfortStore } from '../state/useComfortStore';
import { resolveDepthBehavior, resolveEffectiveDepthMode } from '../pedagogy/depthModeHelper';
import { evaluateZpdState } from '../pedagogy/zpdRouter';
import { calculateMultidimGrowth } from '../pedagogy/multidimGrowthCalculator';
import { composeTieredPrompt } from '../../features/author-studio/presets/promptSpecComposer';
import { MultidimGrowthCard } from '../../features/analytics/MultidimGrowthCard';

describe('Stage 7: Adaptive Depth, Multidimensional Growth Map, and Prompt Specs', () => {
  it('persists and resolves depthMode (support/standard/challenge) across any grade band', () => {
    const store = useComfortStore.getState();
    const initial = store.depthMode;
    try {
      store.setDepthMode('support');
      expect(useComfortStore.getState().depthMode).toBe('support');

      store.setDepthMode('challenge');
      expect(useComfortStore.getState().depthMode).toBe('challenge');

      const grade2Support = resolveDepthBehavior('support', 2);
      const grade10Challenge = resolveDepthBehavior('challenge', 10);
      const grade6Standard = resolveDepthBehavior('standard', 6);

      expect(grade2Support.preferredTier).toBe('scaffold');
      expect(grade2Support.sandboxCompletionMode).toBe('auto_advance');
      expect(grade2Support.scaffoldErrorThreshold).toBe(1);

      expect(grade6Standard.preferredTier).toBe('core');
      expect(grade6Standard.sandboxCompletionMode).toBe('freeze_confirm');

      expect(grade10Challenge.preferredTier).toBe('extension');
      expect(grade10Challenge.sandboxCompletionMode).toBe('freeze_confirm');

      expect(resolveEffectiveDepthMode('standard', 'challenge')).toBe('challenge');
      expect(resolveEffectiveDepthMode('support', 'challenge')).toBe('support');
    } finally {
      store.setDepthMode(initial);
    }
  });

  it('routes ZPD difficulty tier and scaffold support according to depthMode while protecting on errors', () => {
    const steps: any[] = [
      { id: 't1', type: 'block_theory_rule', title: 'Правило', ruleSummary: 'Текст' },
      { id: 'q1', type: 'block_notebook_task', notebookPrompt: 'x?', correctAnswer: '5' },
    ];

    const supportEval = evaluateZpdState({
      steps,
      safeIndex: 1,
      questId: 'quest-1',
      subjectId: 'math',
      conceptMastery: {},
      byBlock: {},
      completedBlockIds: [],
      nearestTheoryIndex: 0,
      cleanFirstTryStreakInLesson: 0,
      depthMode: 'support',
    });
    expect(supportEval.recommendedDifficultyTier).toBe('scaffold');

    // In support mode, 1 error is enough to surface scaffold support
    const supportAfter1Err = evaluateZpdState({
      steps,
      safeIndex: 1,
      questId: 'quest-1',
      subjectId: 'math',
      conceptMastery: {},
      byBlock: {
        q1: {
          totalErrors: 1,
          consecutiveErrors: 1,
          recentTimestamps: [1],
          recentInputs: ['a'],
          captchaCyclesCompleted: 0,
          bruteForceDetected: false,
          bruteForceReason: null,
        },
      },
      completedBlockIds: [],
      nearestTheoryIndex: 0,
      cleanFirstTryStreakInLesson: 0,
      depthMode: 'support',
    });
    expect(supportAfter1Err.scaffoldSupport).not.toBeNull();

    const challengeEval = evaluateZpdState({
      steps,
      safeIndex: 1,
      questId: 'quest-1',
      subjectId: 'math',
      conceptMastery: {},
      byBlock: {},
      completedBlockIds: [],
      nearestTheoryIndex: 0,
      cleanFirstTryStreakInLesson: 0,
      depthMode: 'challenge',
    });
    expect(challengeEval.recommendedDifficultyTier).toBe('extension');

    // Even in challenge mode, 2+ consecutive errors drops safely to scaffold
    const challengeStruggle = evaluateZpdState({
      steps,
      safeIndex: 1,
      questId: 'quest-1',
      subjectId: 'math',
      conceptMastery: {},
      byBlock: {
        q1: {
          totalErrors: 2,
          consecutiveErrors: 2,
          recentTimestamps: [1, 2],
          recentInputs: ['a', 'b'],
          captchaCyclesCompleted: 0,
          bruteForceDetected: false,
          bruteForceReason: null,
        },
      },
      completedBlockIds: [],
      nearestTheoryIndex: 0,
      cleanFirstTryStreakInLesson: 0,
      depthMode: 'challenge',
    });
    expect(challengeStruggle.recommendedDifficultyTier).toBe('scaffold');
  });

  it('computes 5 growth dimensions and 3 static scope summaries safely even on an empty profile', () => {
    const emptyReport = calculateMultidimGrowth({
      profile: undefined,
      conceptMastery: {},
      solutionEntries: [],
      notes: [],
      subjectId: 'math',
    });

    for (const scopeKey of ['byTopic', 'bySubject', 'byGrade'] as const) {
      const scope = emptyReport[scopeKey];
      expect(scope.dimensions).toHaveLength(5);
      expect(scope.solvedCount).toBe(0);
      for (const dim of scope.dimensions) {
        expect(Number.isFinite(dim.scorePct)).toBe(true);
        expect(dim.scorePct).toBe(0);
      }
      expect(scope.strengths.length).toBeGreaterThan(0);
      expect(scope.reviewFocus.length).toBeGreaterThan(0);
    }

    // Populated profile across life skills, generated variants, notes, and deferred comeback
    const richReport = calculateMultidimGrowth({
      profile: {
        currentGrade: 5,
        completedTaskIds: ['t1', 't2', 't3'],
        traits: { analytics: 25, criticalThinking: 22, resilience: 30, curiosity: 24 },
        questProgressMap: {
          q1: {
            lastStepIndex: 2,
            completedBlockIds: ['t1', 't2'],
            deferredBlockIds: ['t2'],
            updatedAt: Date.now(),
          },
        },
      },
      conceptMastery: {
        c1: {
          conceptId: 'c1',
          conceptLabel: 'Відсотки і знижки',
          subjectId: 'math',
          masteryScore: 0.88,
          attemptsCount: 3,
          firstTrySuccessCount: 2,
          hintsUsedCount: 1,
          avgResponseMs: 9000,
          lastPracticedAt: Date.now(),
        },
      },
      solutionEntries: [
        {
          id: 'e1',
          timestamp: 1000,
          gradeId: 'grade_5',
          subjectId: 'math',
          questId: 'q1',
          questTitle: 'Відсотки',
          stepId: 't1',
          variantKey: 'q1::t1::v0',
          sourceKind: 'mini_game_round',
          promptText: 'Знижка 20% на зошит',
          userAnswer: '80 грн',
          wrongAttempts: [],
          expectedAnswer: '80 грн',
          attempts: 1,
          firstTry: true,
          reflectionSummary: {
            thinkPrompt: {
              question: 'На що відкласти заощаджене?',
              linkedLifeSkill: 'financial_literacy',
            },
          },
        },
        {
          id: 'e2',
          timestamp: 2000,
          gradeId: 'grade_5',
          subjectId: 'math',
          questId: 'q1',
          questTitle: 'Відсотки',
          stepId: 't2',
          variantKey: 'q1::t2::v1',
          sourceKind: 'generated_variant',
          promptText: 'Повторний варіант',
          userAnswer: '45',
          wrongAttempts: ['40'],
          expectedAnswer: '45',
          attempts: 2,
          firstTry: false,
          hintLevelUsed: 1,
        },
      ],
      notes: [
        {
          id: 'n1',
          text: 'Відсоток — це сота частина числа.',
          noteType: 'conclusion',
          contextRef: { subjectId: 'math', lessonId: 'q1', subjectTitle: 'Математика' },
          createdAt: 1500,
          updatedAt: 1500,
        },
      ],
      subjectId: 'math',
      subjectTitle: 'Математика',
      questId: 'q1',
      questTitle: 'Відсотки',
    });

    expect(richReport.bySubject.solvedCount).toBe(2);
    expect(richReport.byGrade.solvedCount).toBe(3);
    expect(richReport.bySubject.lifeSkillCount).toBe(1);
    expect(richReport.bySubject.notesCount).toBe(1);
    expect(richReport.bySubject.generatedVariantsCount).toBe(1);
    expect(richReport.bySubject.dimensions.every((d) => d.scorePct > 0)).toBe(true);

    // Newly imported book/subject with 0 solved tasks in its own chapters must report 0
    // even when profile has 20 completed tasks across other subjects/books of the same category
    const importedFreshSubject = calculateMultidimGrowth({
      profile: {
        currentGrade: 5,
        completedTaskIds: Array.from({ length: 20 }, (_, idx) => `other_task_${idx + 1}`),
        traits: { analytics: 40, criticalThinking: 35, resilience: 45, curiosity: 30 },
        questProgressMap: {
          'builtin-art-ch1': {
            lastStepIndex: 3,
            completedBlockIds: ['a1', 'a2', 'a3'],
            deferredBlockIds: [],
            updatedAt: Date.now(),
          },
        },
      },
      conceptMastery: {
        'builtin-art-ch1::c1': {
          conceptId: 'builtin-art-ch1::c1',
          conceptLabel: 'Коло Іттена',
          subjectId: 'art',
          gradeId: 'grade_5',
          masteryScore: 0.9,
          attemptsCount: 4,
          firstTrySuccessCount: 3,
          hintsUsedCount: 0,
          avgResponseMs: 8000,
          lastPracticedAt: Date.now(),
        },
      },
      solutionEntries: [
        {
          id: 's_art_1',
          timestamp: 1000,
          gradeId: 'grade_5',
          subjectId: 'grade_5_art',
          questId: 'builtin-art-ch1',
          questTitle: 'Кольори',
          stepId: 'a1',
          variantKey: 'builtin-art-ch1::a1::v0',
          sourceKind: 'story_task',
          promptText: 'Назвіть основні кольори',
          userAnswer: 'Червоний, жовтий, синій',
          wrongAttempts: [],
          expectedAnswer: 'Червоний, жовтий, синій',
          attempts: 1,
          firstTry: true,
        },
        {
          id: 's_eng_1',
          timestamp: 2000,
          gradeId: 'grade_5',
          subjectId: 'grade_5_english',
          questId: 'ch01',
          questTitle: 'Greetings',
          stepId: 'e1',
          variantKey: 'ch01::e1::v0',
          sourceKind: 'story_task',
          promptText: 'Hello',
          userAnswer: 'Hi',
          wrongAttempts: [],
          expectedAnswer: 'Hi',
          attempts: 1,
          firstTry: true,
        },
      ],
      notes: [
        {
          id: 'n_art',
          text: 'Нотатка з іншого підручника мистецтва',
          noteType: 'conclusion',
          contextRef: { subjectId: 'grade_5_art', lessonId: 'builtin-art-ch1', subjectTitle: 'Мистецтво' },
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
      subjectId: 'vol_imported_art_custom',
      subjectCategory: 'art',
      subjectTitle: 'Образотворче мистецтво (новий курс)',
      gradeId: 'grade_5',
      subjectQuestIds: ['ch01', 'ch02'],
      subjectConceptIds: ['imp-art-concept-1'],
    });

    expect(importedFreshSubject.bySubject.solvedCount).toBe(0);
    expect(importedFreshSubject.bySubject.firstTryCount).toBe(0);
    expect(importedFreshSubject.bySubject.notesCount).toBe(0);
    expect(importedFreshSubject.bySubject.dimensions.every((d) => d.scorePct === 0)).toBe(true);
    expect(importedFreshSubject.byTopic.solvedCount).toBe(0);
    expect(importedFreshSubject.byGrade.solvedCount).toBe(20);

    // Distinct foreign languages (english vs german) or grades (5 vs 6) must not cross-leak
    const germanReport = calculateMultidimGrowth({
      solutionEntries: [
        {
          id: 's_eng_2',
          timestamp: 2000,
          gradeId: 'grade_5',
          subjectId: 'grade_5_english',
          questId: 'eng-1',
          questTitle: 'Unit 1',
          stepId: 'b1',
          variantKey: 'eng-1::b1::v0',
          sourceKind: 'story_task',
          promptText: 'Translate',
          userAnswer: 'cat',
          wrongAttempts: [],
          expectedAnswer: 'cat',
          attempts: 1,
          firstTry: true,
        },
      ],
      subjectId: 'grade_5_german',
      subjectCategory: 'foreign',
      gradeId: 'grade_5',
      subjectQuestIds: ['de-1'],
    });
    expect(germanReport.bySubject.solvedCount).toBe(0);

    const html = renderToStaticMarkup(
      React.createElement(MultidimGrowthCard, {
        subjectId: 'math',
        subjectTitle: 'Математика',
      })
    );
    expect(html).toContain('Карта зростання');
    expect(html).toContain('За темою');
    expect(html).toContain('За предметом');
    expect(html).toContain('Загальний зріз класу');
    expect(html).toContain('density-seg-group flex-wrap min-w-0 max-w-full');
    expect(html).toContain('density-seg-btn whitespace-nowrap');
  });

  it('embeds all Stage 7 prompt contracts in lesson and external game prompt builders', () => {
    const extGame = composeTieredPrompt({
      gradeBand: '7-9',
      subject: 'biology',
      lessonTitle: 'Клітинне дихання',
      outputFormat: 'json',
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      developmentalMode: 'external_game',
      includeFewShot: false,
    });
    expect(extGame.promptText).toContain('Сценарій задач (`tasks[]`, `storyContext`)');
    expect(extGame.promptText).toContain('Оболонка гри');
    expect(extGame.promptText).toContain('Вікова × предметна матриця кнопок');
    expect(extGame.promptText).toContain('Freeze & Confirm');
    expect(extGame.promptText).toContain('setTimeout(..., 360)');
    expect(extGame.promptText).toContain('GAME_REQUEST_INPUT');
    expect(extGame.promptText).toContain('roundsLog[]');
    expect(extGame.promptText).toContain('reflectionSummary');
    expect(extGame.promptText).toContain('scaffold');
    expect(extGame.estimatedTokens).toBeLessThanOrEqual(1200);

    const lessonPrompt = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'math',
      lessonTitle: 'Відсотки в крамниці',
      outputFormat: 'json',
      selectedEngineIds: ['sandbox-game-bridge'],
      includeVarsAndProfiles: true,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    });
    expect(lessonPrompt.promptText).toContain('answerFields[]');
    expect(lessonPrompt.promptText).toContain('answerOrder');
    expect(lessonPrompt.promptText).toContain('answerFormatHint');
    expect(lessonPrompt.promptText).toContain('inputPlaceholder');
    expect(lessonPrompt.promptText).toContain('answerUnit');
    expect(lessonPrompt.promptText).toContain('storyContext');
    expect(lessonPrompt.promptText).toContain('depthMode');
    expect(lessonPrompt.promptText).toContain('thinkPrompt');
    expect(lessonPrompt.estimatedTokens).toBeLessThanOrEqual(1500);
  });
});
