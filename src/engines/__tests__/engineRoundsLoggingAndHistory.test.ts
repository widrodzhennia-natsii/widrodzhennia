import { beforeEach, describe, expect, it } from 'vitest';
import {
  createRoundLogAccumulator,
  formatWrongAttemptLabel,
} from '../shared/roundLogBuilder';
import {
  evaluateSandboxRoundChoice,
  SandboxGameRound,
  SandboxPlayState,
} from '../sandbox-bridge/SandboxGameBridgeEngine';
import {
  buildBasketsVerifyResultWithHistory,
  buildProtocolVerifyResultWithHistory,
} from '../drag-sorter-protocol/sorterVerification';
import { useSolutionLogStore } from '../../core/state/useSolutionLogStore';
import { recordCompletedTaskAndComputeReward } from '../../features/story-player/pipeline/recordTaskCompletion';
import type { StoryBlock } from '../../core/contracts/campaign.contract';

describe('Stage 3: Full roundsLog[] & attempt history across challenge resets', () => {
  beforeEach(() => {
    useSolutionLogStore.getState().clearAllLogs();
  });

  it('retains all wrong attempts across a 4-round challenge restart in SandboxGameBridgeEngine and writes 4 log entries', () => {
    const rounds: SandboxGameRound[] = [
      { id: 'r1', prompt: 'Питання 1: 2 + 2', options: ['4', '5'], correctIndex: 0 },
      { id: 'r2', prompt: 'Питання 2: 3 × 3', options: ['6', '9'], correctIndex: 1 },
      { id: 'r3', prompt: 'Питання 3: 10 − 4', options: ['6', '8'], correctIndex: 0 },
      { id: 'r4', prompt: 'Питання 4: 12 / 3', options: ['3', '4'], correctIndex: 1 },
    ];
    const accumulator = createRoundLogAccumulator();
    let state: SandboxPlayState = {
      roundIdx: 0,
      score: 0,
      streak: 0,
      missedIds: [],
      isFinished: false,
    };

    // Attempt 1: Round 1 wrong ('5'), then Round 1 right ('4')
    state = evaluateSandboxRoundChoice(state, rounds, 1, 'restart_sequence_on_error', 'Математика', accumulator).nextState;
    expect(state.roundIdx).toBe(0);
    state = evaluateSandboxRoundChoice(state, rounds, 0, 'restart_sequence_on_error', 'Математика', accumulator).nextState;
    expect(state.roundIdx).toBe(1);

    // Round 2 wrong ('6') -> challenge restarts series to roundIdx 0!
    const r2Wrong = evaluateSandboxRoundChoice(state, rounds, 0, 'restart_sequence_on_error', 'Математика', accumulator);
    state = r2Wrong.nextState;
    expect(state.roundIdx).toBe(0);
    expect(state.score).toBe(0);

    // Now pass all 4 rounds cleanly
    state = evaluateSandboxRoundChoice(state, rounds, 0, 'restart_sequence_on_error', 'Математика', accumulator).nextState;
    state = evaluateSandboxRoundChoice(state, rounds, 1, 'restart_sequence_on_error', 'Математика', accumulator).nextState;
    state = evaluateSandboxRoundChoice(state, rounds, 0, 'restart_sequence_on_error', 'Математика', accumulator).nextState;
    const finalRes = evaluateSandboxRoundChoice(state, rounds, 1, 'restart_sequence_on_error', 'Математика', accumulator);

    expect(finalRes.isCompleted).toBe(true);
    expect(finalRes.roundsLog).toHaveLength(4);
    expect(finalRes.roundsLog?.[0].wrongAttempts).toEqual(['5']);
    expect(finalRes.roundsLog?.[0].userAnswer).toBe('4');
    expect(finalRes.roundsLog?.[0].firstTry).toBe(false);
    expect(finalRes.roundsLog?.[1].wrongAttempts).toEqual(['6']);
    expect(finalRes.roundsLog?.[1].userAnswer).toBe('9');
    expect(finalRes.roundsLog?.[1].storyNote).toContain('повернення серії на початок');
    expect(finalRes.roundsLog?.[2].firstTry).toBe(true);
    expect(finalRes.roundsLog?.[3].firstTry).toBe(true);

    // Persist through pipeline into useSolutionLogStore
    const stepObj = {
      id: 'sb_4rounds',
      type: 'block_interactive_sandbox',
      engineId: 'sandbox-game-bridge',
      instruction: 'Серія з 4 питань',
    } as unknown as StoryBlock;

    recordCompletedTaskAndComputeReward({
      questId: 'q_math_4',
      questTitle: 'Математичний рейд',
      subjectId: 'math-meridian',
      effectiveGradeId: 'grade-05',
      blockId: 'sb_4rounds',
      stepObj,
      stepIndexResolved: 0,
      safeIndex: 0,
      activeNonce: 0,
      hasBlockVars: false,
      alreadyDoneBefore: false,
      firstTryClean: false,
      hintUsed: false,
      profileSeed: 'seed',
      reward: { wood: 10, stone: 5, energy: 10 },
      logMeta: {
        sourceKind: 'mini_game_round',
        promptText: 'Серія з 4 питань',
        score: finalRes.nextState.score,
        roundsLog: finalRes.roundsLog,
        practicalTotals: finalRes.practicalTotals,
      },
    });

    const entries = useSolutionLogStore.getState().entries;
    expect(entries).toHaveLength(4);
    const r2Entry = entries.find((e) => e.promptText.includes('Питання 2'));
    expect(r2Entry?.wrongAttempts).toEqual(['6']);
    expect(r2Entry?.userAnswer).toBe('9');
    expect(r2Entry?.storyContext?.roleLine).toContain('повернення серії на початок');
  });

  it('tracks card and protocol step wrong attempts in DragSorterProtocolEngine across resets', () => {
    const baskets = [
      { id: 'safe', label: 'Безпечно' },
      { id: 'risk', label: 'Загроза' },
    ];
    const items = [
      { id: 'i1', text: 'Офіційний сайт школи', targetBasketId: 'safe' },
      { id: 'i2', text: 'Пароль у дивному листі', targetBasketId: 'risk' },
    ];
    const basketAcc = createRoundLogAccumulator();

    // Wrong verification in challenge mode resets assignments, but keeps history
    const wrongVerify = buildBasketsVerifyResultWithHistory(
      { i1: 'safe', i2: 'safe' },
      items,
      baskets,
      'restart_sequence_on_error',
      basketAcc
    );
    expect(wrongVerify.outcome.status).toBe('wrong');
    expect(wrongVerify.outcome.nextAssignments).toEqual({ i1: null, i2: null });

    // Correct verification on second pass
    const rightVerify = buildBasketsVerifyResultWithHistory(
      { i1: 'safe', i2: 'risk' },
      items,
      baskets,
      'restart_sequence_on_error',
      basketAcc
    );
    expect(rightVerify.submitPayload?.completed).toBe(true);
    expect(rightVerify.submitPayload?.roundsLog).toHaveLength(2);
    expect(rightVerify.submitPayload?.roundsLog[0].wrongAttempts).toEqual([]);
    expect(rightVerify.submitPayload?.roundsLog[1].wrongAttempts).toEqual(['Безпечно']);
    expect(rightVerify.submitPayload?.roundsLog[1].userAnswer).toBe('Загроза');
    expect(rightVerify.submitPayload?.roundsLog[1].storyNote).toContain('повернення серії на початок');

    // Protocol mode history
    const protoAcc = createRoundLogAccumulator();
    const targetSteps = [
      { id: 's1', text: 'Крок А' },
      { id: 's2', text: 'Крок Б' },
    ];
    buildProtocolVerifyResultWithHistory(
      [targetSteps[1], targetSteps[0]],
      targetSteps,
      'restart_sequence_on_error',
      protoAcc
    );
    const protoOk = buildProtocolVerifyResultWithHistory(
      targetSteps,
      targetSteps,
      'restart_sequence_on_error',
      protoAcc
    );
    expect(protoOk.submitPayload?.roundsLog).toHaveLength(2);
    expect(protoOk.submitPayload?.roundsLog[0].wrongAttempts).toEqual(['Поставлено: Крок Б']);
    expect(protoOk.submitPayload?.roundsLog[1].wrongAttempts).toEqual(['Поставлено: Крок А']);
  });

  it('merges accumulatedWrong into fallback mini-game entries and formats details cleanly', () => {
    expect(formatWrongAttemptLabel({ x: 3, y: 2 })).toBe('(3; 2)');
    expect(formatWrongAttemptLabel({ currentState: 'liquid', tempC: 25 })).toBe('liquid (25 °C)');

    const draftKey = 'q_legacy::b_legacy::v0';
    useSolutionLogStore.getState().recordWrongInput(draftKey, 'Варіант Х');

    recordCompletedTaskAndComputeReward({
      questId: 'q_legacy',
      questTitle: 'Стара гра',
      subjectId: 'informatics',
      effectiveGradeId: 'grade-05',
      blockId: 'b_legacy',
      stepObj: {
        id: 'b_legacy',
        type: 'block_interactive_sandbox',
        engineId: 'legacy-game',
        instruction: 'Застаріла вправа',
      } as unknown as StoryBlock,
      stepIndexResolved: 0,
      safeIndex: 0,
      activeNonce: 0,
      hasBlockVars: false,
      alreadyDoneBefore: false,
      firstTryClean: false,
      hintUsed: false,
      profileSeed: 'seed',
      reward: { wood: 10 },
      logMeta: {
        score: 80,
        missedItems: ['Крок 2'],
      },
    });

    const entries = useSolutionLogStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0].wrongAttempts).toEqual(['Крок 2', 'Варіант Х']);
  });
});
