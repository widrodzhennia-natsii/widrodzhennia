import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoryBlock } from '../../../core/contracts/campaign.contract';
import {
  canDeferStep,
  normalizeQuestProgressMap,
  resolveQuestLaunchState,
} from '../../../core/state/questResumeHelpers';
import { useProfileStore } from '../../../core/state/useProfileStore';
import { useSessionStore } from '../../../core/state/useSessionStore';
import { QuestResumeBanner } from '../components/QuestResumeBanner';
import { StepDeferControl } from '../components/StepDeferControl';
import { DeferredStepsSummaryCard } from '../components/DeferredStepsSummaryCard';
import { DualPurposeTopicMapBar } from '../components/DualPurposeTopicMapBar';

const sampleSteps: StoryBlock[] = [
  {
    id: 'step_intro',
    type: 'block_anchor_fact',
    headline: 'Вступ до дробів',
    contentSummary: 'Частини цілого.',
    associativeHook: 'Піца ділиться на рівні шматки.',
  } as StoryBlock,
  {
    id: 'step_theory',
    type: 'block_theory_rule',
    title: 'Чисельник і знаменник',
    ruleSummary: 'Знаменник знизу, чисельник зверху.',
    associativeHook: 'Чисельник на горищі, знаменник у підвалі.',
  } as StoryBlock,
  {
    id: 'step_quiz',
    type: 'block_recognition_quiz',
    question: 'Що показує знаменник?',
    options: ['Кількість рівних частин', 'Кількість взятих частин'],
    correctIndex: 0,
  } as StoryBlock,
  {
    id: 'step_task',
    type: 'block_notebook_task',
    title: 'Задача про торт',
    notebookPrompt: 'Скільки частин з 8 залишилось, якщо зʼїли 3?',
    correctAnswer: '5/8',
  } as StoryBlock,
  {
    id: 'step_boss',
    type: 'block_boss_challenge',
    title: 'Підсумковий виклик',
    notebookPrompt: 'Знайдіть 1/4 від 20.',
    correctAnswer: '5',
  } as StoryBlock,
];

describe('Stage 1 (P0): Quest resume from last step & Defer ("Повернуся пізніше")', () => {
  beforeEach(() => {
    useProfileStore.getState().resetProfile();
    useSessionStore.getState().resetSession();
  });

  it('safely migrates legacy profiles missing questProgressMap without errors', () => {
    expect(normalizeQuestProgressMap(undefined)).toEqual({});
    expect(normalizeQuestProgressMap(null)).toEqual({});
    expect(normalizeQuestProgressMap([])).toEqual({});

    useProfileStore.getState().importProfile({
      studentName: 'Тестовий Учень',
      currentGrade: 5,
      startedQuestIds: ['legacy_q1'],
      // questProgressMap intentionally omitted
    } as any);

    const profile = useProfileStore.getState().profile;
    expect(profile.questProgressMap).toEqual({});

    const normalized = normalizeQuestProgressMap({
      q_mix: {
        lastStepIndex: -3,
        completedBlockIds: ['a', 'a', '', 123],
        deferredBlockIds: ['a', 'b', 'b'],
        updatedAt: 0,
      },
    });
    expect(normalized.q_mix.lastStepIndex).toBe(0);
    expect(normalized.q_mix.completedBlockIds).toEqual(['a']);
    // Completed block 'a' is automatically excluded from deferredBlockIds
    expect(normalized.q_mix.deferredBlockIds).toEqual(['b']);
    expect(normalized.q_mix.updatedAt).toBeGreaterThan(0);
  });

  it('restores lastStepIndex, completedBlockIds, and deferredBlockIds when reopening an unfinished topic and resets cleanly on restart', () => {
    const questId = 'math_fractions_1';
    const session = useSessionStore.getState();

    session.setQuest(questId, sampleSteps, 'auto');
    expect(useSessionStore.getState().currentStepIndex).toBe(0);

    // Complete steps 1-3 (indices 0, 1, 2) and move to step 4 (index 3)
    session.markBlockCompleted('step_intro');
    session.nextStep();
    session.markBlockCompleted('step_theory');
    session.nextStep();
    session.markBlockCompleted('step_quiz');
    session.nextStep();

    expect(useSessionStore.getState().currentStepIndex).toBe(3);

    // Leave to subject hub
    session.setActiveView('subject_hub');

    const saved = useProfileStore.getState().profile.questProgressMap[questId];
    expect(saved).toBeDefined();
    expect(saved.lastStepIndex).toBe(3);
    expect(saved.completedBlockIds).toEqual(['step_intro', 'step_theory', 'step_quiz']);

    // Reopen the topic -> resumes at step 4 (index 3) with steps 1-3 marked completed
    useSessionStore.getState().setQuest(questId, sampleSteps, 'auto');
    const reopened = useSessionStore.getState();
    expect(reopened.currentStepIndex).toBe(3);
    expect(reopened.completedBlockIds).toEqual(['step_intro', 'step_theory', 'step_quiz']);
    expect(reopened.questLaunchMeta).toMatchObject({
      questId,
      wasResumed: true,
      isReviewOfCompleted: false,
      savedStepIndex: 3,
    });

    // Explicit restart clears saved progress and goes back to step 1 (index 0)
    useSessionStore.getState().setQuest(questId, sampleSteps, 'restart');
    const restarted = useSessionStore.getState();
    expect(restarted.currentStepIndex).toBe(0);
    expect(restarted.completedBlockIds).toEqual([]);
    expect(restarted.deferredBlockIds).toEqual([]);
    expect(useProfileStore.getState().profile.questProgressMap[questId]).toBeUndefined();
  });

  it('opens already-completed topics at step 1 for review/replay while keeping completed checkmarks', () => {
    const questId = 'math_completed_topic';
    useProfileStore.getState().completeQuest(questId, 'Завершена тема');
    useProfileStore.getState().upsertQuestProgress(questId, {
      lastStepIndex: 4,
      completedBlockIds: ['step_intro', 'step_theory', 'step_quiz', 'step_task', 'step_boss'],
      deferredBlockIds: [],
    });

    useSessionStore.getState().setQuest(questId, sampleSteps, 'auto');
    const state = useSessionStore.getState();
    expect(state.currentStepIndex).toBe(0);
    expect(state.completedBlockIds).toHaveLength(5);
    expect(state.questLaunchMeta?.isReviewOfCompleted).toBe(true);
    expect(state.questLaunchMeta?.wasResumed).toBe(false);

    const explicitResume = resolveQuestLaunchState({
      questId,
      totalSteps: sampleSteps.length,
      resumeMode: 'resume',
      record: useProfileStore.getState().profile.questProgressMap[questId],
      isQuestCompleted: true,
    });
    expect(explicitResume.stepIndex).toBe(4);
  });

  it('adds and clears deferredBlockIds without penalty and gates defer on scaffold before first attempt', () => {
    expect(
      canDeferStep({
        blockType: 'block_theory_rule',
        recommendedTier: 'core',
        isCompleted: false,
      })
    ).toBe(false);
    expect(
      canDeferStep({
        blockType: 'block_notebook_task',
        recommendedTier: 'scaffold',
        attemptErrorsCount: 0,
      })
    ).toBe(false);
    expect(
      canDeferStep({
        blockType: 'block_notebook_task',
        recommendedTier: 'scaffold',
        attemptErrorsCount: 1,
      })
    ).toBe(true);
    expect(
      canDeferStep({
        blockType: 'block_notebook_task',
        recommendedTier: 'core',
        attemptErrorsCount: 0,
      })
    ).toBe(true);

    const questId = 'math_defer_test';
    const session = useSessionStore.getState();
    session.setQuest(questId, sampleSteps, 'auto');
    session.goToStep(3);
    session.deferBlock('step_task');

    expect(useSessionStore.getState().deferredBlockIds).toEqual(['step_task']);
    expect(useProfileStore.getState().profile.questProgressMap[questId].deferredBlockIds).toEqual([
      'step_task',
    ]);

    // Completing the deferred block removes it from deferredBlockIds and marks it completed
    session.markBlockCompleted('step_task');
    expect(useSessionStore.getState().deferredBlockIds).toEqual([]);
    expect(useSessionStore.getState().completedBlockIds).toContain('step_task');
    expect(useProfileStore.getState().profile.questProgressMap[questId].deferredBlockIds).toEqual([]);
  });

  it('renders QuestResumeBanner, StepDeferControl, DeferredStepsSummaryCard, and DualPurposeTopicMapBar status markers cleanly', () => {
    const resumeHtml = renderToStaticMarkup(
      React.createElement(QuestResumeBanner, {
        questId: 'q1',
        steps: sampleSteps,
        currentStepIndex: 3,
        completedBlockIds: ['step_intro', 'step_theory', 'step_quiz'],
        deferredBlockIds: ['step_task'],
        launchMeta: {
          questId: 'q1',
          wasResumed: true,
          isReviewOfCompleted: false,
          savedStepIndex: 3,
        },
        onResumeToStep: vi.fn(),
        onRestartQuest: vi.fn(),
        onStartRandomVariant: vi.fn(),
        onDismissBanner: vi.fn(),
        onJumpToStep: vi.fn(),
      })
    );
    expect(resumeHtml).toContain('Зупинились на кроці 4 із 5');
    expect(resumeHtml).toContain('Продовжити');
    expect(resumeHtml).toContain('Почати спочатку');
    expect(resumeHtml).toContain('⏳');
    // Duplicated numbered step bar is removed from QuestResumeBanner
    expect(resumeHtml).not.toContain('Кроки теми та статус виконання');

    const deferBtnHtml = renderToStaticMarkup(
      React.createElement(StepDeferControl, {
        isDeferred: false,
        isLast: false,
        onDefer: vi.fn(),
        onSkipNext: vi.fn(),
      })
    );
    expect(deferBtnHtml).toContain('Повернуся пізніше');

    const summaryCardHtml = renderToStaticMarkup(
      React.createElement(DeferredStepsSummaryCard, {
        deferredItems: [{ stepIndex: 3, blockId: 'step_task', title: 'Задача про торт' }],
        onJumpToStep: vi.fn(),
      })
    );
    expect(summaryCardHtml).toContain('Відкладено кроків: 1 — повернутися зараз чи залишити на потім?');
    expect(summaryCardHtml).toContain('Задача про торт');
    expect(summaryCardHtml).toContain('Залишити на потім');

    const topicMapHtml = renderToStaticMarkup(
      React.createElement(DualPurposeTopicMapBar, {
        questId: 'q1',
        steps: sampleSteps,
        safeIndex: 1,
        completedBlockIds: ['step_intro'],
        deferredBlockIds: ['step_theory'],
        onJumpToStep: vi.fn(),
      })
    );
    expect(topicMapHtml).toContain('✓');
    expect(topicMapHtml).toContain('⏳');
  });
});
