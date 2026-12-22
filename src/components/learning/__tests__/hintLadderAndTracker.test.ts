import { describe, expect, it, beforeEach } from 'vitest';
import type { StoryBlock } from '../../../core/contracts/campaign.contract';
import {
  buildAlternativePerspectiveText,
  buildHintLadder,
} from '../hintLadderBuilder';
import {
  shouldOfferRefreshEvent,
  useAttemptTracker,
} from '../../../hooks/useAttemptTracker';

describe('Hint ladder psychology & attempt refresh tracker', () => {
  beforeEach(() => {
    useAttemptTracker.getState().resetAllAttempts();
  });

  it('builds a 4-step progressive ladder masking numeric spoilers in step 1', () => {
    const step = {
      id: 'task_1',
      type: 'block_notebook_task',
      title: 'Площа',
      prompt: 'Знайди площу прямокутника зі сторонами {{a}} і {{b}}.',
      hint: 'Перемнож довжину на ширину: 6 * 7 = 42. Не забудь квадратні сантиметри.',
      correctAnswer: '{{a*b}}',
      vars: {
        a: { range: [2, 9] },
        b: { range: [2, 9] },
      },
      generatorSpecs: {
        answerFormula: 'a * b',
      },
      calculationSteps: [
        { id: 'c1', fieldKey: 'area', label: 'Площа', prompt: 'Помнож a на b', hint: 'S = a · b' },
      ],
    } as unknown as StoryBlock;

    const theory = {
      id: 't1',
      type: 'block_theory_rule',
      title: 'Площа прямокутника',
      ruleSummary: 'Площа дорівнює добутку сусідніх сторін.',
      associativeHook: 'Уяви плитку у рядах і стовпчиках.',
    } as StoryBlock;

    const ladder = buildHintLadder({
      hintText: (step as any).hint,
      step,
      theoryStep: theory,
      vars: { a: 6, b: 7 },
      profileSeed: 'seed-test',
      questId: 'q1',
      blockId: 'task_1',
      variantNonce: 0,
    });

    expect(ladder).toHaveLength(4);
    expect(ladder[0].body).not.toContain('= 42');
    expect(ladder[0].body).toContain('= …');
    expect(ladder[1].body).toContain('S = a · b');
    expect(ladder[2].isExample).toBe(true);
    expect(ladder[3].body).toContain('= 42');

    expect(buildAlternativePerspectiveText({ step, theoryStep: theory, hintText: '' })).toBe(
      'Уяви плитку у рядах і стовпчиках.'
    );
  });

  it('triggers refreshing event on 3 consecutive errors, 2 captcha cycles, or error after hint unlock', () => {
    expect(
      shouldOfferRefreshEvent({
        consecutiveErrors: 3,
        totalErrors: 3,
        recentTimestamps: [],
        recentInputs: [],
        captchaCyclesCompleted: 0,
        bruteForceDetected: false,
        bruteForceReason: null,
        hintUnlockedAtErrorCount: null,
        errorsAfterHintUnlock: 0,
        hintLadderLevel: 1,
      })
    ).toBe(true);

    expect(
      shouldOfferRefreshEvent({
        consecutiveErrors: 0,
        totalErrors: 2,
        recentTimestamps: [],
        recentInputs: [],
        captchaCyclesCompleted: 2,
        bruteForceDetected: false,
        bruteForceReason: null,
        hintUnlockedAtErrorCount: null,
        errorsAfterHintUnlock: 0,
        hintLadderLevel: 1,
      })
    ).toBe(true);

    const tracker = useAttemptTracker.getState();
    tracker.recordHintOpened('b1');
    const out = tracker.recordWrongAttempt('b1', 'wrong-1', {
      captchaErrorThreshold: 3,
      captchaMaxCycles: 2,
    });
    expect(out.stats.errorsAfterHintUnlock).toBe(1);
    expect(out.shouldRefresh).toBe(true);
    expect(out.action).toBe('alternatives');
  });
});
