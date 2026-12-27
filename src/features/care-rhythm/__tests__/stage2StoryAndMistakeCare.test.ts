import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCareRhythmStore } from '../../../core/state/useCareRhythmStore';
import { HintGate } from '../../../components/learning/HintGate';
import { SomaticPauseModal } from '../../story-player/SomaticPauseModal';
import { CareRhythmBridgeModal } from '../CareRhythmBridgeModal';
import { getScenariosForCareSlot, resolveNextCareExercise } from '../careQueueResolver';
import {
  DEFAULT_CARE_QUEUE,
  FATIGUE_FOCUS_SECONDS_THRESHOLD,
  MISTAKE_BRIDGE_COOLDOWN_MS,
} from '../careRhythm.types';
import {
  buildBoundaryBridgePrompt,
  buildMistakeBridgePrompt,
  shouldOfferMistakeCareBridge,
} from '../mistakeCarePolicy';
import type { DevelopmentalScenario } from '../../../core/contracts/developmental.schema';

vi.mock('../../../components/ui/Modal', () => ({
  Modal: ({
    isOpen,
    title,
    children,
  }: {
    isOpen: boolean;
    title: string;
    children: React.ReactNode;
  }) =>
    isOpen
      ? React.createElement('div', { 'data-testid': 'mock-modal', 'data-title': title }, children)
      : null,
}));

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  };
}

describe('Care Rhythm Stage 2: narrative bridges, mistake policy, anti-skip, and enriched modal', () => {
  beforeEach(() => {
    const memoryStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memoryStorage);
    vi.stubGlobal('window', { localStorage: memoryStorage });

    useCareRhythmStore.setState({
      mode: 'auto_queue',
      intervalMinutes: 15,
      enabledSlots: [...DEFAULT_CARE_QUEUE],
      queueIndex: 0,
      lastSlotKind: null,
      activeFocusSeconds: 0,
      isDue: false,
      isCountingFocus: false,
      snoozedUntilMs: 0,
      lastInteractionAtMs: Date.now(),
      lastMistakeBridgeAtMs: 0,
      isInputFocused: false,
      activeSomaticModalCount: 0,
      pendingBridge: null,
      activeCareScenario: null,
      activeCareSlotKind: null,
      activeCareSource: null,
      activeCareNextQueueIndex: null,
      activeCareDurationSec: null,
      recentOutcomes: [],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('triggers mistake care bridge only on rush/fatigue signals and honors 3-minute cooldown', () => {
    const baseNow = 10_000_000;

    // Calm, thoughtful single error should NOT interrupt
    expect(
      shouldOfferMistakeCareBridge({
        mode: 'auto_queue',
        bruteForceReason: null,
        consecutiveErrors: 1,
        activeFocusSeconds: 600,
        isGuidedBreakActive: false,
        hasActiveCareOrBridge: false,
        lastMistakeBridgeAtMs: 0,
        nowMs: baseNow,
      })
    ).toBe(false);

    // 2 errors before fatigue threshold without rush should NOT interrupt
    expect(
      shouldOfferMistakeCareBridge({
        mode: 'auto_queue',
        bruteForceReason: null,
        consecutiveErrors: 2,
        activeFocusSeconds: FATIGUE_FOCUS_SECONDS_THRESHOLD - 1,
        isGuidedBreakActive: false,
        hasActiveCareOrBridge: false,
        lastMistakeBridgeAtMs: 0,
        nowMs: baseNow,
      })
    ).toBe(false);

    // rapid_clicks triggers even early in session
    expect(
      shouldOfferMistakeCareBridge({
        mode: 'auto_queue',
        bruteForceReason: 'rapid_clicks',
        consecutiveErrors: 1,
        activeFocusSeconds: 45,
        isGuidedBreakActive: false,
        hasActiveCareOrBridge: false,
        lastMistakeBridgeAtMs: 0,
        nowMs: baseNow,
      })
    ).toBe(true);

    // sequential_guessing triggers
    expect(
      shouldOfferMistakeCareBridge({
        mode: 'auto_queue',
        bruteForceReason: 'sequential_guessing',
        consecutiveErrors: 2,
        activeFocusSeconds: 120,
        isGuidedBreakActive: false,
        hasActiveCareOrBridge: false,
        lastMistakeBridgeAtMs: 0,
        nowMs: baseNow,
      })
    ).toBe(true);

    // fatigue: >= 2 consecutive errors AND >= 8 min active focus
    expect(
      shouldOfferMistakeCareBridge({
        mode: 'auto_queue',
        bruteForceReason: null,
        consecutiveErrors: 2,
        activeFocusSeconds: FATIGUE_FOCUS_SECONDS_THRESHOLD,
        isGuidedBreakActive: false,
        hasActiveCareOrBridge: false,
        lastMistakeBridgeAtMs: 0,
        nowMs: baseNow,
      })
    ).toBe(true);

    // Cooldown suppresses repeated bridges inside 3 minutes
    expect(
      shouldOfferMistakeCareBridge({
        mode: 'auto_queue',
        bruteForceReason: 'rapid_clicks',
        consecutiveErrors: 3,
        activeFocusSeconds: 600,
        isGuidedBreakActive: false,
        hasActiveCareOrBridge: false,
        lastMistakeBridgeAtMs: baseNow,
        nowMs: baseNow + MISTAKE_BRIDGE_COOLDOWN_MS - 1000,
      })
    ).toBe(false);
    expect(
      shouldOfferMistakeCareBridge({
        mode: 'auto_queue',
        bruteForceReason: 'rapid_clicks',
        consecutiveErrors: 3,
        activeFocusSeconds: 600,
        isGuidedBreakActive: false,
        hasActiveCareOrBridge: false,
        lastMistakeBridgeAtMs: baseNow,
        nowMs: baseNow + MISTAKE_BRIDGE_COOLDOWN_MS + 1000,
      })
    ).toBe(true);
  });

  it('builds Mentor boundary and mistake bridge prompts and renders CareRhythmBridgeModal', () => {
    const res = resolveNextCareExercise({ queueIndex: 0, gradeNum: 5, lastSlotKind: null });

    const boundaryPrompt = buildBoundaryBridgePrompt(res, {
      fromTitle: 'Дроби на практиці',
      toTitle: 'Задача про швидкість',
      activeFocusSeconds: 900,
      source: 'timer_step_boundary',
    });
    expect(boundaryPrompt.message).toContain('Дроби на практиці');
    expect(boundaryPrompt.message).toContain('Задача про швидкість');
    expect(boundaryPrompt.snoozeLabel).toBe('Відкласти на 5 хв');

    const mistakePrompt = buildMistakeBridgePrompt(res, 'rapid_clicks');
    expect(mistakePrompt.overrideDurationSec).toBe(15);
    expect(mistakePrompt.source).toBe('mistake_reset');

    const bridgeHtml = renderToStaticMarkup(
      React.createElement(CareRhythmBridgeModal, {
        prompt: boundaryPrompt,
        onAccept: () => undefined,
        onSnooze: () => undefined,
      })
    );
    expect(bridgeHtml).toContain(boundaryPrompt.headline);
    expect(bridgeHtml).toContain('Відкласти на 5 хв');
    expect(bridgeHtml).toContain(boundaryPrompt.primaryLabel);
  });

  it('records snoozed outcome when Mentor bridge is snoozed and blocks early-closed (<5s) completion', () => {
    useCareRhythmStore.setState({ activeFocusSeconds: 900, isDue: true });
    expect(
      useCareRhythmStore.getState().triggerDueBreakIfReady({
        gradeNum: 5,
        source: 'timer_step_boundary',
        fromTitle: 'Крок 1',
        toTitle: 'Крок 2',
      })
    ).toBe(true);

    useCareRhythmStore.getState().snoozePendingBridge(5);
    let st = useCareRhythmStore.getState();
    expect(st.pendingBridge).toBeNull();
    expect(st.recentOutcomes[0]?.outcome).toBe('snoozed');

    // Now launch directly and try to close after 2 seconds -> early_closed, no reset, no queue advance
    useCareRhythmStore.setState({ activeFocusSeconds: 420, snoozedUntilMs: 0, isDue: true, queueIndex: 0 });
    useCareRhythmStore.getState().openCareExerciseNow({ gradeNum: 5, source: 'manual_banner' });
    const result = useCareRhythmStore.getState().completeActiveCareExercise({ elapsedSec: 2 });

    expect(result.outcome).toBe('early_closed');
    st = useCareRhythmStore.getState();
    expect(st.activeFocusSeconds).toBe(420);
    expect(st.queueIndex).toBe(0);
    expect(st.recentOutcomes[0]?.outcome).toBe('early_closed');
  });

  it('syncs story_block completion via markExternalCareCompleted and respects early-close guard', () => {
    const res = resolveNextCareExercise({ queueIndex: 1, gradeNum: 5, lastSlotKind: 'eye_rest' });
    useCareRhythmStore.setState({ activeFocusSeconds: 500, isDue: true, queueIndex: 1, lastSlotKind: 'eye_rest' });

    useCareRhythmStore.getState().markExternalCareCompleted({
      scenarioId: res.scenario.id,
      slotKind: res.slotKind,
      source: 'story_block',
      elapsedSec: 2,
      isEarlyClose: true,
      advanceQueue: false,
      resetFocusTimer: false,
    });
    expect(useCareRhythmStore.getState().activeFocusSeconds).toBe(500);
    expect(useCareRhythmStore.getState().queueIndex).toBe(1);
    expect(useCareRhythmStore.getState().recentOutcomes[0]?.outcome).toBe('early_closed');

    useCareRhythmStore.getState().markExternalCareCompleted({
      scenarioId: res.scenario.id,
      slotKind: res.slotKind,
      source: 'story_block',
      elapsedSec: 18,
      isEarlyClose: false,
      advanceQueue: true,
      resetFocusTimer: true,
    });
    expect(useCareRhythmStore.getState().activeFocusSeconds).toBe(0);
    expect(useCareRhythmStore.getState().isDue).toBe(false);
    expect(useCareRhythmStore.getState().queueIndex).toBe(2);
    expect(useCareRhythmStore.getState().recentOutcomes[0]?.source).toBe('story_block');
    expect(useCareRhythmStore.getState().recentOutcomes[0]?.outcome).toBe('completed');
  });

  it('renders contextual care exercise title inside HintGate alternatives panel', () => {
    const html = renderToStaticMarkup(
      React.createElement(HintGate, {
        isOpen: true,
        onClose: () => undefined,
        mode: 'alternatives',
        onChangeMode: () => undefined,
        blockId: 'task-1',
        hintText: 'Зверніть увагу на знак.',
        question: {
          id: 'q1',
          question: 'Питання?',
          correctAnswer: 'А',
          explanation: 'Пояснення.',
          era: 'Самоперевірка',
        },
        isUnlocked: false,
        onUnlock: () => undefined,
        onRequestCareBreak: () => undefined,
        careExerciseTitle: 'Вітрячок плечима',
        careExerciseDurationSec: 20,
        captchaDurationSec: 10,
        captchaCyclesCompleted: 2,
        captchaMaxCycles: 2,
        bruteForceReason: 'rapid_clicks',
        onCompleteCaptcha: () => undefined,
        canReturnToTheory: false,
        resources: { wood: 10, stone: 10, energy: 10 },
      })
    );

    expect(html).toContain('Вітрячок плечима (20 с)');
  });

  it('renders step_cards progress bar & icons, voice pace toggles, manual next-step, and self-check in SomaticPauseModal', () => {
    const bodyPool = getScenariosForCareSlot('somatic_body', 5);
    const bodyScenario = bodyPool.find((sc) => sc.visualMode === 'step_cards') ?? bodyPool[0];
    const bodyHtml = renderToStaticMarkup(
      React.createElement(SomaticPauseModal, {
        isOpen: true,
        scenario: bodyScenario,
        inlinePreview: true,
        onComplete: () => undefined,
      })
    );
    expect(bodyHtml).toContain('Прогрес поточного кроку');

    const voiceScenario: DevelopmentalScenario = {
      id: 'test-voice-metronome',
      category: 'voice_and_speech',
      subkind: 'voice_resonance',
      activityId: 'vowel_sound_flow',
      title: 'Ритмічне дихання і дикція',
      subtitle: 'Спокійна розминка',
      instruction: 'Вимовляйте склади на видиху.',
      durationSec: 20,
      gradeRange: [5, 11],
      tags: ['voice'],
      visualMode: 'metronome_beats',
      breathPhases: [
        { kind: 'inhale', label: 'Вдих', hint: 'Плавно', durationSec: 4 },
        { kind: 'exhale', label: 'Видих', hint: 'М’яко', durationSec: 6 },
      ],
      speechPlay: {
        cues: ['Ба-бо-бу', 'Ма-мо-му'],
        bpm: 72,
        selfCheckPrompt: 'Чи стало легше говорити й дихати?',
      },
      reward: { resilienceXp: 10, trait: 'selfRegulation', traitPoints: 10 },
    };

    const voiceHtml = renderToStaticMarkup(
      React.createElement(SomaticPauseModal, {
        isOpen: true,
        scenario: voiceScenario,
        onComplete: () => undefined,
      })
    );
    expect(voiceHtml).toContain('Повільно');
    expect(voiceHtml).toContain('Середньо');
    expect(voiceHtml).toContain('Наступний крок →');
    expect(voiceHtml).toContain('Так, стало легше');
    expect(voiceHtml).toContain('Ще трохи потрібно');
    expect(voiceHtml).toContain('Для зарахування побудьте у вправі хоча б 5 секунд');
  });
});
