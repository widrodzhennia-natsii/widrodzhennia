import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCareRhythmStore } from '../../../core/state/useCareRhythmStore';
import { GuidedBreakModal } from '../../diary/GuidedBreakModal';
import {
  getScenariosForCareSlot,
  inferSlotKindFromScenario,
  resolveNextCareExercise,
} from '../careQueueResolver';
import { CARE_INACTIVITY_TIMEOUT_MS, DEFAULT_CARE_QUEUE } from '../careRhythm.types';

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

describe('Care Rhythm Stage 1: 4-phase queue, focus timer, and safe boundaries', () => {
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
      isInputFocused: false,
      activeSomaticModalCount: 0,
      pendingBridge: null,
      activeCareScenario: null,
      activeCareSlotKind: null,
      activeCareSource: null,
      activeCareNextQueueIndex: null,
      activeCareDurationSec: null,
      lastMistakeBridgeAtMs: 0,
      recentOutcomes: [],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('cycles strictly through all 4 physiological channels and loads body_mobility YAML scenarios', () => {
    const bodyPool = getScenariosForCareSlot('somatic_body', 5);
    expect(bodyPool.length).toBeGreaterThanOrEqual(3);
    expect(bodyPool.some((sc) => sc.id === 'body-windmill-wings')).toBe(true);
    expect(bodyPool.every((sc) => inferSlotKindFromScenario(sc) === 'somatic_body')).toBe(true);

    const visitedSlots: string[] = [];
    let queueIndex = 0;
    let lastSlotKind: ReturnType<typeof resolveNextCareExercise>['slotKind'] | null = null;
    const recentIds: string[] = [];

    for (let i = 0; i < 5; i += 1) {
      const res = resolveNextCareExercise({
        queueIndex,
        gradeNum: 5,
        lastSlotKind,
        recentScenarioIds: recentIds,
      });
      visitedSlots.push(res.slotKind);
      recentIds.unshift(res.scenario.id);
      lastSlotKind = res.slotKind;
      queueIndex = res.nextQueueIndex;
    }

    expect(visitedSlots).toEqual([
      'eye_rest',
      'somatic_body',
      'voice_speech',
      'breath_or_brain',
      'eye_rest',
    ]);
  });

  it('prevents repeating the same slot back-to-back even when preferredSlot matches lastSlotKind', () => {
    const res = resolveNextCareExercise({
      queueIndex: 0,
      preferredSlot: 'eye_rest',
      lastSlotKind: 'eye_rest',
      gradeNum: 6,
      recentScenarioIds: [],
    });

    expect(res.slotKind).toBe('somatic_body');
    expect(res.slotKind).not.toBe('eye_rest');
  });

  it('counts active focus only when visible, learning, unpaused, and recently active (<=90s)', () => {
    const baseMs = 1_000_000;
    const store = useCareRhythmStore.getState();
    store.setCarePreferences({ intervalMinutes: 1, mode: 'auto_queue' });
    store.recordUserActivity(baseMs);

    for (let i = 0; i < 30; i += 1) {
      useCareRhythmStore.getState().tickFocusSecond({
        isVisible: true,
        isLearningContext: true,
        isOtherPauseActive: false,
        nowMs: baseMs + i * 1000,
      });
    }
    expect(useCareRhythmStore.getState().activeFocusSeconds).toBe(30);
    expect(useCareRhythmStore.getState().isDue).toBe(false);

    useCareRhythmStore.getState().tickFocusSecond({
      isVisible: false,
      isLearningContext: true,
      isOtherPauseActive: false,
      nowMs: baseMs + 31_000,
    });
    expect(useCareRhythmStore.getState().activeFocusSeconds).toBe(30);
    expect(useCareRhythmStore.getState().isCountingFocus).toBe(false);

    useCareRhythmStore.getState().tickFocusSecond({
      isVisible: true,
      isLearningContext: false,
      isOtherPauseActive: false,
      nowMs: baseMs + 32_000,
    });
    expect(useCareRhythmStore.getState().activeFocusSeconds).toBe(30);

    useCareRhythmStore.getState().tickFocusSecond({
      isVisible: true,
      isLearningContext: true,
      isOtherPauseActive: false,
      nowMs: baseMs + CARE_INACTIVITY_TIMEOUT_MS + 1000,
    });
    expect(useCareRhythmStore.getState().activeFocusSeconds).toBe(30);

    const resumedMs = baseMs + CARE_INACTIVITY_TIMEOUT_MS + 5000;
    useCareRhythmStore.getState().recordUserActivity(resumedMs);
    for (let i = 0; i < 30; i += 1) {
      useCareRhythmStore.getState().tickFocusSecond({
        isVisible: true,
        isLearningContext: true,
        isOtherPauseActive: false,
        nowMs: resumedMs + i * 1000,
      });
    }
    expect(useCareRhythmStore.getState().activeFocusSeconds).toBe(60);
    expect(useCareRhythmStore.getState().isDue).toBe(true);
  });

  it('never interrupts active input, blocking modals, or guided break; shows bridge on safe boundary and resets on complete', () => {
    const store = useCareRhythmStore.getState();
    store.setCarePreferences({ intervalMinutes: 1, mode: 'auto_queue' });
    useCareRhythmStore.setState({ activeFocusSeconds: 60, isDue: true });

    store.setInputFocused(true);
    expect(
      useCareRhythmStore.getState().triggerDueBreakIfReady({
        gradeNum: 5,
        source: 'timer_step_boundary',
      })
    ).toBe(false);
    expect(useCareRhythmStore.getState().isDue).toBe(true);
    expect(useCareRhythmStore.getState().pendingBridge).toBeNull();
    expect(useCareRhythmStore.getState().activeCareScenario).toBeNull();

    store.setInputFocused(false);
    expect(
      useCareRhythmStore.getState().triggerDueBreakIfReady({
        gradeNum: 5,
        source: 'timer_step_boundary',
        isBlockingModalOpen: true,
      })
    ).toBe(false);
    expect(
      useCareRhythmStore.getState().triggerDueBreakIfReady({
        gradeNum: 5,
        source: 'timer_step_boundary',
        isGuidedBreakActive: true,
      })
    ).toBe(false);

    expect(
      useCareRhythmStore.getState().triggerDueBreakIfReady({
        gradeNum: 5,
        source: 'timer_step_boundary',
      })
    ).toBe(true);
    expect(useCareRhythmStore.getState().pendingBridge).not.toBeNull();
    expect(useCareRhythmStore.getState().pendingBridge?.slotKind).toBe('eye_rest');
    expect(useCareRhythmStore.getState().activeCareScenario).toBeNull();

    useCareRhythmStore.getState().acceptPendingBridge();
    expect(useCareRhythmStore.getState().activeCareScenario).not.toBeNull();
    expect(useCareRhythmStore.getState().activeCareSlotKind).toBe('eye_rest');

    useCareRhythmStore.getState().completeActiveCareExercise({ elapsedSec: 12 });
    const after = useCareRhythmStore.getState();
    expect(after.activeCareScenario).toBeNull();
    expect(after.activeFocusSeconds).toBe(0);
    expect(after.isDue).toBe(false);
    expect(after.queueIndex).toBe(1);
    expect(after.lastSlotKind).toBe('eye_rest');
  });

  it('syncs external Guided Schedule break completion and launches SomaticPauseModal immediately inside GuidedBreakModal', () => {
    useCareRhythmStore.setState({
      activeFocusSeconds: 500,
      isDue: true,
      queueIndex: 1,
      lastSlotKind: 'eye_rest',
    });

    const next = resolveNextCareExercise({
      queueIndex: 1,
      gradeNum: 5,
      lastSlotKind: 'eye_rest',
    });
    expect(next.slotKind).toBe('somatic_body');

    const modalHtml = renderToStaticMarkup(
      React.createElement(GuidedBreakModal, {
        isOpen: true,
        breakMinutes: 5,
        fullBreakTimer: true,
        activityId: 'muscle_squeeze',
        scenario: next.scenario,
        soundMode: 'silent',
        soundVolume: 0,
        onComplete: () => undefined,
        onSkip: () => undefined,
      })
    );

    expect(modalHtml).toContain('🧘 Соматична пауза та мовленнєва розминка');
    expect(modalHtml).toContain(next.scenario.title);

    const noScenarioHtml = renderToStaticMarkup(
      React.createElement(GuidedBreakModal, {
        isOpen: true,
        breakMinutes: 5,
        fullBreakTimer: true,
        activityId: 'eye_eight',
        soundMode: 'silent',
        soundVolume: 0,
        onComplete: () => undefined,
        onSkip: () => undefined,
      })
    );
    expect(noScenarioHtml).toContain('🧘 Перерва для руху та відпочинку');

    useCareRhythmStore.getState().markExternalCareCompleted({
      scenarioId: next.scenario.id,
      slotKind: next.slotKind,
      nextQueueIndex: next.nextQueueIndex,
      advanceQueue: true,
      resetFocusTimer: true,
    });

    const state = useCareRhythmStore.getState();
    expect(state.activeFocusSeconds).toBe(0);
    expect(state.isDue).toBe(false);
    expect(state.queueIndex).toBe(2);
    expect(state.lastSlotKind).toBe('somatic_body');
  });
});
