import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { resolveErrorResetPolicy, stableConfigSignature } from '../shared/errorProgressPolicy';
import {
  evaluateSandboxRoundChoice,
  SandboxGameBridgeConfig,
  SandboxGameBridgeEngine,
  SandboxGameRound,
  SandboxPlayState,
} from '../sandbox-bridge/SandboxGameBridgeEngine';
import {
  evaluateBasketsVerification,
  evaluateProtocolVerification,
} from '../drag-sorter-protocol/sorterVerification';
import { InteractiveSandboxBlock } from '../../features/story-player/blocks/InteractiveSandboxBlock';
import { BossChallengeBlock } from '../../features/story-player/blocks/BossChallengeBlock';
import type { ResolvedBlockContext } from '../../features/story-player/blocks/blockProps';
import type { StoryBlock } from '../../core/contracts/campaign.contract';

function makeHostCtx(depthMode: 'support' | 'standard' | 'challenge'): ResolvedBlockContext {
  return {
    blockId: 'blk_stage2',
    stepIndex: 0,
    isCurrent: true,
    isLast: false,
    isCompleted: false,
    isStacked: false,
    hideInlineNextCta: false,
    bookPageMode: false,
    autoPlayDialoguesInDoc: false,
    activeLens: 'all',
    effectiveDensity: 'slides',
    inputValue: '',
    localFeedback: null,
    unlockedKeysRaw: '',
    verdictDraft: '',
    questId: 'q_stage2',
    questTitle: 'Тестовий квест',
    subjectId: 'informatics',
    gradeId: 'grade-05',
    variantNonce: 0,
    recommendedTier: 'core',
    hasBlockVars: false,
    resolvedVars: {},
    nearestTheoryStepIndex: null,
    depthMode,
    needsFreshRetest: false,
    isFreshRetestActive: false,
    sandboxState: {},
    resetSignal: '',
    previewMode: false,
    onSetInputDraft: vi.fn(),
    onSetStepFeedback: vi.fn(),
    onBumpVariantNonce: vi.fn(),
    onTriggerFreshRetest: vi.fn(),
    onFocusStep: vi.fn(),
    onStepAdvance: vi.fn(),
    onBranchAdvance: vi.fn(),
    onStepHint: vi.fn(),
    onStepJumpTheory: vi.fn(),
    onJumpToTheoryById: vi.fn(),
    onStepWrong: vi.fn(),
    onPlaySuccess: vi.fn(),
    onPlayError: vi.fn(),
    onCorrectAttempt: vi.fn(),
    onWrongAttempt: vi.fn(),
    onOpenHint: vi.fn(),
    onCompleteTask: vi.fn(),
    onAddResilienceXp: vi.fn(),
    onAddTraitPoints: vi.fn(),
    onUpdateSandboxState: vi.fn(),
  };
}

describe('Stage 2: State stability and difficulty-linked progress reset', () => {
  it('resolves ErrorResetPolicy from depthMode, difficultyTier, and override flags', () => {
    expect(resolveErrorResetPolicy({ depthMode: 'support' })).toBe('preserve_all');
    expect(resolveErrorResetPolicy({ depthMode: 'standard' })).toBe('keep_progress_reset_streak');
    expect(resolveErrorResetPolicy({ depthMode: 'challenge' })).toBe('restart_sequence_on_error');

    expect(resolveErrorResetPolicy({ difficultyTier: 'scaffold' })).toBe('preserve_all');
    expect(resolveErrorResetPolicy({ difficultyTier: 'core' })).toBe('keep_progress_reset_streak');
    expect(resolveErrorResetPolicy({ difficultyTier: 'extension' })).toBe('restart_sequence_on_error');

    expect(
      resolveErrorResetPolicy({ depthMode: 'challenge', preserveProgressOnError: true })
    ).toBe('preserve_all');
    expect(
      resolveErrorResetPolicy({ depthMode: 'challenge', allowDifficultyReset: false })
    ).toBe('preserve_all');
  });

  it('produces identical configSignature across parent re-renders with cloned object literals', () => {
    const configA: SandboxGameBridgeConfig = {
      gameTitle: 'Логічний рейд',
      rounds: [
        { id: 'r1', prompt: 'Питання 1', options: ['A', 'B'], correctIndex: 0 },
        { id: 'r2', prompt: 'Питання 2', options: ['C', 'D'], correctIndex: 1 },
      ],
    };
    const configB: SandboxGameBridgeConfig = {
      rounds: [
        { options: ['A', 'B'], correctIndex: 0, prompt: 'Питання 1', id: 'r1' },
        { correctIndex: 1, id: 'r2', prompt: 'Питання 2', options: ['C', 'D'] },
      ],
      gameTitle: 'Логічний рейд',
    };
    const configChanged: SandboxGameBridgeConfig = {
      gameTitle: 'Логічний рейд',
      rounds: [
        { id: 'r1', prompt: 'Питання 1 (нове)', options: ['A', 'B'], correctIndex: 0 },
        { id: 'r2', prompt: 'Питання 2', options: ['C', 'D'], correctIndex: 1 },
      ],
    };

    expect(stableConfigSignature(configA)).toBe(stableConfigSignature(configB));
    expect(stableConfigSignature(configA)).not.toBe(stableConfigSignature(configChanged));
  });

  it('preserves round & score on error in support/standard, and restarts to round 0 in challenge with explanation', () => {
    const rounds: SandboxGameRound[] = [
      { id: 'r1', prompt: 'Крок 1', options: ['Вірно', 'Хибно'], correctIndex: 0, hint: 'Підказка 1' },
      { id: 'r2', prompt: 'Крок 2', options: ['Хибно', 'Вірно'], correctIndex: 1, hint: 'Підказка 2' },
      { id: 'r3', prompt: 'Крок 3', options: ['Вірно', 'Хибно'], correctIndex: 0, hint: 'Підказка 3' },
    ];
    const midState: SandboxPlayState = {
      roundIdx: 1,
      score: 25,
      streak: 2,
      missedIds: [],
      isFinished: false,
    };

    // support -> preserve_all (keeps roundIdx, score, and streak)
    const supportWrong = evaluateSandboxRoundChoice(midState, rounds, 0, 'preserve_all', 'Тест');
    expect(supportWrong.isCorrect).toBe(false);
    expect(supportWrong.nextState.roundIdx).toBe(1);
    expect(supportWrong.nextState.score).toBe(25);
    expect(supportWrong.nextState.streak).toBe(2);
    expect(supportWrong.nextState.missedIds).toEqual(['r2']);

    // standard -> keep_progress_reset_streak (keeps roundIdx and score, resets streak to 0)
    const standardWrong = evaluateSandboxRoundChoice(
      midState,
      rounds,
      0,
      'keep_progress_reset_streak',
      'Тест'
    );
    expect(standardWrong.isCorrect).toBe(false);
    expect(standardWrong.nextState.roundIdx).toBe(1);
    expect(standardWrong.nextState.score).toBe(25);
    expect(standardWrong.nextState.streak).toBe(0);

    // challenge -> restart_sequence_on_error (resets roundIdx/score/streak and explains why)
    const challengeWrong = evaluateSandboxRoundChoice(
      midState,
      rounds,
      0,
      'restart_sequence_on_error',
      'Тест'
    );
    expect(challengeWrong.isCorrect).toBe(false);
    expect(challengeWrong.nextState.roundIdx).toBe(0);
    expect(challengeWrong.nextState.score).toBe(0);
    expect(challengeWrong.nextState.streak).toBe(0);
    expect(challengeWrong.feedback).toContain('Помилка на кроці 2');
    expect(challengeWrong.feedback).toContain('поглибленому режимі');
  });

  it('handles DragSorterProtocolEngine baskets & protocol errors by difficulty policy', () => {
    const items = [
      { id: 'i1', text: 'Безпечний сайт', targetBasketId: 'safe' },
      { id: 'i2', text: 'Фішинг-лист', targetBasketId: 'risk' },
    ];
    const assignments: Record<string, string | null> = {
      i1: 'safe', // right
      i2: 'safe', // wrong
    };

    const supportRes = evaluateBasketsVerification(assignments, items, 'preserve_all');
    expect(supportRes.status).toBe('wrong');
    expect(supportRes.nextAssignments).toEqual({ i1: 'safe', i2: 'safe' });
    expect(supportRes.nextMismatchedIds).toEqual(['i2']);

    const standardRes = evaluateBasketsVerification(
      assignments,
      items,
      'keep_progress_reset_streak'
    );
    expect(standardRes.status).toBe('wrong');
    expect(standardRes.nextAssignments).toEqual({ i1: 'safe', i2: null });
    expect(standardRes.nextMismatchedIds).toEqual(['i2']);

    const challengeRes = evaluateBasketsVerification(
      assignments,
      items,
      'restart_sequence_on_error'
    );
    expect(challengeRes.status).toBe('wrong');
    expect(challengeRes.nextAssignments).toEqual({ i1: null, i2: null });
    expect(challengeRes.feedback).toContain('у поглибленому режимі');

    const targetSteps = [
      { id: 's1', text: 'Крок 1' },
      { id: 's2', text: 'Крок 2' },
    ];
    const wrongOrdered = [targetSteps[1], targetSteps[0]];

    const protoStandard = evaluateProtocolVerification(
      wrongOrdered,
      targetSteps,
      'keep_progress_reset_streak'
    );
    expect(protoStandard.nextOrderedSteps.map((s) => s.id)).toEqual(['s2', 's1']);
    expect(protoStandard.nextMismatchedIds).toEqual(['s2', 's1']);

    const protoChallenge = evaluateProtocolVerification(
      wrongOrdered,
      targetSteps,
      'restart_sequence_on_error'
    );
    expect(protoChallenge.feedback).toContain('у поглибленому режимі');
    expect(protoChallenge.nextMismatchedIds).toEqual([]);
  });

  it('keeps useMemo config stabilization in host blocks and removes bare [config] reset effects from all 8 engines', () => {
    const step = {
      id: 'sb_stage2',
      type: 'block_interactive_sandbox',
      engineId: 'sandbox-game-bridge',
      instruction: 'Пройдіть серію',
      config: {
        rounds: [
          { id: 'q1', prompt: 'Питання 1', options: ['Так', 'Ні'], correctIndex: 0 },
        ],
      },
    } as unknown as StoryBlock;

    const sandboxHtml = renderToStaticMarkup(
      React.createElement(InteractiveSandboxBlock, { step, ctx: makeHostCtx('challenge') })
    );
    expect(sandboxHtml).toContain('Пройдіть серію');

    const bridgeHtml = renderToStaticMarkup(
      React.createElement(SandboxGameBridgeEngine, {
        config: {
          depthMode: 'challenge',
          rounds: [
            { id: 'q1', prompt: 'Питання 1', options: ['Так', 'Ні'], correctIndex: 0 },
          ],
        },
        engineRole: 'sandbox_game',
      })
    );
    expect(bridgeHtml).toContain('Питання 1');

    const bossStep = {
      id: 'boss_stage2',
      type: 'block_boss_challenge',
      engineId: 'sandbox-game-bridge',
      title: 'Підсумковий тест',
    } as unknown as StoryBlock;
    const bossHtml = renderToStaticMarkup(
      React.createElement(BossChallengeBlock, { step: bossStep, ctx: makeHostCtx('support') })
    );
    expect(bossHtml).toContain('Самостійна робота');

    const engineFiles = [
      'src/engines/sandbox-bridge/SandboxGameBridgeEngine.tsx',
      'src/engines/drag-sorter-protocol/DragSorterProtocolEngine.tsx',
      'src/engines/historical-sources/HistoricalSourcesLabEngine.tsx',
      'src/engines/ortho-punctuation/OrthoPunctuationLabEngine.tsx',
      'src/engines/morpheme-syntax/MorphemeSyntaxEngine.tsx',
      'src/engines/algo-grid-runner/AlgoGridRunnerEngine.tsx',
      'src/engines/nature-phenomena/NaturePhenomenaLabEngine.tsx',
      'src/engines/timeline-compass-map/TimelineCompassMapEngine.tsx',
    ];

    for (const relPath of engineFiles) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
      expect(content).toContain('configSignature');
      expect(content).not.toMatch(/\[\s*config\s*(?:,|\])/);
    }
  });
});
