import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  calculateProportionalReward,
  resolveLogPromptText,
} from '../pedagogy/proportionalRewardCalculator';
import {
  MAX_SOLUTION_LOG_ENTRIES,
  buildMiniGameRoundEntries,
  compactSolutionLogEntries,
  useSolutionLogStore,
} from '../state/useSolutionLogStore';
import type { SolutionLogEntry } from '../contracts/solutionLog.contract';
import { SolutionLogEntryCard } from '../../features/notebook/SolutionLogEntryCard';
import { SolutionLogBody } from '../../features/notebook/SolutionLogModal';

const GAMES_ROOT = path.resolve(
  process.cwd(),
  'content/grades/grade-05/subjects/math-meridian/games'
);

describe('Stage 5: Solution Log, 3 Reading Modes & Proportional Rewards', () => {
  beforeEach(() => {
    useSolutionLogStore.getState().clearAllLogs();
  });

  it('resolves {{vars}} in promptText without leaving raw template tokens', () => {
    const resolved = resolveLogPromptText(
      'Яка буде ціна товару за {{price}} грн після знижки {{pct}}%?',
      { price: 240, pct: 25 }
    );
    expect(resolved).toBe('Яка буде ціна товару за 240 грн після знижки 25%?');
    expect(resolved).not.toContain('{{');
    expect(resolved).not.toContain('}}');
  });

  it('accumulates wrongAttempts, compacts entries, strips data URIs, and builds mini-game round entries', () => {
    const store = useSolutionLogStore.getState();
    const draftKey = 'q1::b1::v0';
    store.recordWrongInput(draftKey, '150');
    store.recordWrongInput(draftKey, '175');
    expect(useSolutionLogStore.getState().getWrongInputs(draftKey)).toEqual(['150', '175']);

    store.clearWrongInputs(draftKey);
    expect(useSolutionLogStore.getState().getWrongInputs(draftKey)).toEqual([]);

    const roundEntries = buildMiniGameRoundEntries({
      gradeId: 'grade-05',
      subjectId: 'math-meridian',
      questId: 'q_percent',
      questTitle: 'Відсотки на ярмарку',
      stepId: 'sandbox_shop',
      stepIndex: 2,
      variantNonce: 0,
      storyContext: {
        location: 'Ярмарок біля Бастіону',
        characterName: 'Румб',
        roleLine: 'Допомогли Румбу порахувати знижку',
      },
      roundsLog: [
        {
          roundIndex: 0,
          promptText: 'Ціна 200 грн, знижка 10%',
          userAnswer: '180 грн',
          expectedAnswer: '180 грн',
          wrongAttempts: ['190 грн'],
          attempts: 2,
          firstTry: false,
          practicalOutcome: 'Економія 20 грн',
        },
        {
          roundIndex: 1,
          promptText: 'Ціна 300 грн, знижка 20%',
          userAnswer: '240 грн',
          expectedAnswer: '240 грн',
          wrongAttempts: [],
          attempts: 1,
          firstTry: true,
          practicalOutcome: 'Економія 60 грн',
        },
      ],
      practicalTotals: { 'Загальна економія': '80 грн' },
      fallbackPrompt: 'Крамниця відсотків',
    });

    expect(roundEntries).toHaveLength(2);
    expect(roundEntries[0].wrongAttempts).toEqual(['190 грн']);
    expect(roundEntries[1].firstTry).toBe(true);
    expect(roundEntries[1].practicalTotals).toEqual({ 'Загальна економія': '80 грн' });

    const fallbackSummary = buildMiniGameRoundEntries({
      gradeId: 'grade-05',
      subjectId: 'math-meridian',
      questId: 'q_legacy',
      questTitle: 'Стара гра',
      stepId: 'legacy_1',
      variantNonce: 0,
      score: 85,
      missedItems: ['Крок 2'],
      fallbackPrompt: 'Лабіринт',
    });
    expect(fallbackSummary).toHaveLength(1);
    expect(fallbackSummary[0].userAnswer).toContain('85%');
    expect(fallbackSummary[0].wrongAttempts).toEqual(['Крок 2']);

    // Compaction caps length & strips heavy data: URIs
    const bigBatch: SolutionLogEntry[] = Array.from(
      { length: MAX_SOLUTION_LOG_ENTRIES + 25 },
      (_, i) => ({
        id: `id_${i}`,
        timestamp: 1000 + i,
        gradeId: 'grade-05',
        subjectId: 'math-meridian',
        questId: 'q1',
        questTitle: 'Тема',
        stepId: `s_${i}`,
        variantKey: `q1::s_${i}::v0`,
        sourceKind: 'story_task',
        promptText: `Задача ${i}`,
        userAnswer: '42',
        wrongAttempts: [],
        expectedAnswer: '42',
        attempts: 1,
        firstTry: true,
        storyContext: {
          illustration: {
            kind: 'svg_preset',
            preset: 'fraction_circle',
            caption: 'Знижка',
            params: { numerator: 1, denominator: 4 },
            src: 'data:image/png;base64,AAAABBBB',
          },
        },
      })
    );

    const compacted = compactSolutionLogEntries(bigBatch);
    expect(compacted).toHaveLength(MAX_SOLUTION_LOG_ENTRIES);
    expect(compacted[0].storyContext?.illustration?.src).toBeUndefined();
  });

  it('computes proportional resource rewards for multi-round mini-games, corrections, and variants', () => {
    const singleTask = calculateProportionalReward({
      roundsCount: 1,
      firstTryCount: 1,
      isMiniGame: false,
    });
    const fourRoundMiniGame = calculateProportionalReward({
      roundsCount: 4,
      firstTryCount: 3,
      correctedAfterErrorCount: 1,
      isMiniGame: true,
    });

    expect(fourRoundMiniGame.wood).toBeGreaterThan(singleTask.wood);
    expect(fourRoundMiniGame.energy).toBeGreaterThan(singleTask.energy);

    const freshVariant = calculateProportionalReward({
      roundsCount: 1,
      firstTryCount: 1,
      isFreshGeneratedVariant: true,
    });
    const sameRepeat = calculateProportionalReward({
      roundsCount: 1,
      firstTryCount: 1,
      isRepeatSameVariant: true,
    });

    expect(freshVariant.wood).toBeGreaterThan(sameRepeat.wood);
    expect(sameRepeat.wood).toBeGreaterThanOrEqual(1);
  });

  it('renders SolutionLogEntryCard in business, story, and adventure modes with SVG illustration', () => {
    const sampleEntry: SolutionLogEntry = {
      id: 'e1',
      timestamp: Date.now(),
      gradeId: 'grade-05',
      subjectId: 'math-meridian',
      questId: 'q_beacon',
      questTitle: 'Печера тіней',
      stepId: 'task_1',
      stepIndex: 1,
      variantKey: 'v1',
      sourceKind: 'generated_variant',
      promptText: 'Обчисли площу дзеркала 6 на 4 м.',
      userAnswer: '24 м²',
      wrongAttempts: ['20 м²'],
      expectedAnswer: '24 м²',
      attempts: 2,
      firstTry: false,
      practicalOutcome: 'Маяк налаштовано',
      storyContext: {
        location: 'Печера тіней',
        characterName: 'Румб',
        roleLine: 'Допомога Румбу з маяком',
        illustration: {
          kind: 'svg_preset',
          preset: 'fraction_circle',
          caption: 'Частка у печері',
          params: { numerator: 3, denominator: 4 },
        },
      },
    };

    const businessHtml = renderToStaticMarkup(
      React.createElement(SolutionLogEntryCard, { entry: sampleEntry, mode: 'business' })
    );
    expect(businessHtml).toContain('data-log-mode="business"');
    expect(businessHtml).toContain('Моя відповідь:');
    expect(businessHtml).toContain('24 м²');

    const storyHtml = renderToStaticMarkup(
      React.createElement(SolutionLogEntryCard, { entry: sampleEntry, mode: 'story' })
    );
    expect(storyHtml).toContain('data-log-mode="story"');
    expect(storyHtml).toContain('Печера тіней');
    expect(storyHtml).toContain('Допомога Румбу з маяком');

    const adventureHtml = renderToStaticMarkup(
      React.createElement(SolutionLogEntryCard, { entry: sampleEntry, mode: 'adventure' })
    );
    expect(adventureHtml).toContain('data-log-mode="adventure"');
    expect(adventureHtml).toContain('<svg');
    expect(adventureHtml).toContain('Маяк налаштовано');

    const modalHtml = renderToStaticMarkup(
      React.createElement(SolutionLogBody, {
        entriesOverride: [sampleEntry],
        questIdOverride: 'q_beacon',
      })
    );
    expect(modalHtml).toContain('Діловий (сухий)');
    expect(modalHtml).toContain('Із сюжетом');
    expect(modalHtml).toContain('Міні-пригода');
    expect(modalHtml).toContain('За темою');
    expect(modalHtml).toContain('Лише помилки');
    expect(modalHtml).toContain('Тільки міні-ігри');
    expect(modalHtml).toContain('Повторити помилкові');
    expect(modalHtml).toContain('Печера тіней');
  });

  it.each([
    'symmetry-vault',
    'mirror-light',
    'coordinate-treasure',
    'percent-shop',
  ])('game "%s" tracks roundLogs and emits roundsLog and practicalTotals in GAME_SUBMIT', (engineId) => {
    const filePath = path.join(GAMES_ROOT, engineId, 'index.html');
    const html = fs.readFileSync(filePath, 'utf8');
    expect(html).toContain('roundLogs');
    expect(html).toContain('wrongList');
    expect(html).toContain('roundsLog: S.roundLogs.slice()');
    expect(html).toContain('practicalTotals:');
  });
});
