import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { StoryBlock } from '../../../core/contracts/campaign.contract';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { StoryBlockRenderer } from '../blocks/StoryBlockRenderer';
import type { StepBlockCardProps } from '../blocks/blockProps';

function buildBaseRendererProps(
  overrides: Partial<StepBlockCardProps>
): StepBlockCardProps {
  return {
    questId: 'q_slides_test',
    subjectId: 'math',
    gradeId: 'grade-05',
    questTitle: 'Тестовий урок',
    rawStep: {
      id: 'step_1',
      type: 'block_theory_rule',
      title: 'Площа прямокутника',
      ruleSummary: 'Перемножте довжину і ширину.',
    } as StoryBlock,
    stepIndex: 0,
    totalSteps: 3,
    isCurrent: true,
    effectiveDensity: 'slides',
    autoPlayDialoguesInDoc: false,
    activeLens: 'all',
    nearestTheoryStepIndex: 0,
    inputValue: '',
    isCompleted: false,
    unlockedKeysRaw: '',
    verdictDraft: '',
    stepFeedback: null,
    profileSeed: 'seed-1',
    variantNonce: 0,
    onSetInputDraft: vi.fn(),
    onSetStepFeedback: vi.fn(),
    onBumpVariantNonce: vi.fn(),
    onFocusStep: vi.fn(),
    onAdvance: vi.fn(),
    onJumpToTheory: vi.fn(),
    onOpenHint: vi.fn(),
    onWrongAttempt: vi.fn(),
    onCorrectAttempt: vi.fn(),
    onAddResilienceXp: vi.fn(),
    onAddTraitPoints: vi.fn(),
    onCompleteTask: vi.fn(),
    onPlaySuccess: vi.fn(),
    onPlayError: vi.fn(),
    ...overrides,
  };
}

describe('Single-viewport slides layout & inline callout hygiene', () => {
  it('renders mid-sentence [[thesis:...]] and [[law_warn:...]] inline without breaking the sentence, while keeping standalone callouts as blocks', () => {
    const inlineHtml = renderToStaticMarkup(
      React.createElement(RichBlockText, {
        text: 'Щоб не помилитись, [[thesis:спочатку знайди периметр]], а [[law_warn:потім порівняй одиниці]] вимірювання.',
      })
    );
    expect(inlineHtml).toContain('inline px-1.5 py-0.5');
    expect(inlineHtml).not.toContain('block my-1.5 sem-thesis');
    expect(inlineHtml).not.toContain('block my-1.5 sem-warn');

    const standaloneHtml = renderToStaticMarkup(
      React.createElement(RichBlockText, {
        text: 'Перший абзац пояснення.\n[[thesis:Головне правило записується окремим абзацом.]]\n[[law_warn:Не плутай метри з сантиметрами.]]',
      })
    );
    expect(standaloneHtml).toContain('block my-1.5 sem-thesis');
    expect(standaloneHtml).toContain('block my-1.5 sem-warn');
  });

  it('keeps each block single logical continuation CTA and provides game progression buttons across slides, cascade, and document modes', () => {
    const theoryStep: StoryBlock = {
      id: 'theory_1',
      type: 'block_theory_rule',
      title: 'Дроби',
      ruleSummary: 'Знаменник показує кількість рівних частин цілого.',
    } as StoryBlock;

    const slidesTheoryHtml = renderToStaticMarkup(
      React.createElement(
        StoryBlockRenderer,
        buildBaseRendererProps({
          rawStep: theoryStep,
          effectiveDensity: 'slides',
        })
      )
    );
    expect(slidesTheoryHtml).toContain('Зрозуміло! Перейти далі →');

    const sandboxGameStep: StoryBlock = {
      id: 'game_1',
      type: 'block_interactive_sandbox',
      engineId: 'sandbox-game-bridge',
      blockRoleTag: 'sandbox_game',
      instruction: 'Завершіть ігровий модуль експедиції.',
    } as StoryBlock;

    for (const density of ['slides', 'cascade', 'document'] as const) {
      const gameHtml = renderToStaticMarkup(
        React.createElement(
          StoryBlockRenderer,
          buildBaseRendererProps({
            rawStep: sandboxGameStep,
            effectiveDensity: density,
          })
        )
      );
      expect(gameHtml).toContain('Продовжити квест далі →');
    }

    const practiceSandboxStep: StoryBlock = {
      id: 'sim_1',
      type: 'block_interactive_sandbox',
      engineId: 'fraction-slicer',
      instruction: 'Виріжте 3/4 піци.',
    } as StoryBlock;

    const practiceHtml = renderToStaticMarkup(
      React.createElement(
        StoryBlockRenderer,
        buildBaseRendererProps({
          rawStep: practiceSandboxStep,
          effectiveDensity: 'slides',
        })
      )
    );
    expect(practiceHtml).toContain('Завершити гру та перейти далі →');
  });
});
