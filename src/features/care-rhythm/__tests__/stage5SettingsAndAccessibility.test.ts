import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { CareRhythmSettingsSection } from '../../../components/comfort/CareRhythmSettingsSection';
import { useCareRhythmStore } from '../../../core/state/useCareRhythmStore';
import { STORAGE_KEYS } from '../../../core/storage/storageRegistry';
import { computeCalmAmplitude } from '../../story-player/SomaticPauseModal';
import { ArenaChallengeCard } from '../../life-cartridges/resilience/ArenaChallengeCard';
import { resolveArenaCardPalette } from '../../life-cartridges/resilience/arenaPaletteResolver';
import type { LifeCaseItem } from '../../../core/contracts/developmental.schema';

function createMockStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
}

const SAMPLE_NUMERIC_CASE: LifeCaseItem = {
  id: 'res_num_a11y',
  domain: 'resilience',
  difficultyTier: 'resilience_arena',
  kind: 'numeric_input',
  title: 'Задача на знижку',
  prompt: 'Скільки коштуватиме набір за 200 грн зі знижкою 20%?',
  options: [],
  correctIdx: 0,
  expectedNumber: 160,
  unit: 'грн',
  trapValues: [40],
  trapHint: '40 грн — це лише розмір знижки, а не кінцева ціна.',
  explanation: '200 - 40 = 160 грн.',
};

describe('Stage 5: Care Rhythm settings, accessibility (calmMode/mono/keypad), and modal guards', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMockStorage(),
      configurable: true,
    });
    useCareRhythmStore.setState({
      mode: 'auto_queue',
      intervalMinutes: 15,
      enabledSlots: ['eye_rest', 'somatic_body', 'voice_speech', 'breath_or_brain'],
      queueIndex: 0,
      lastSlotKind: null,
      activeFocusSeconds: 0,
      isDue: false,
      snoozedUntilMs: 0,
      isInputFocused: false,
      activeSomaticModalCount: 0,
      activeCareScenario: null,
      pendingBridge: null,
    });
  });

  it('renders CareRhythmSettingsSection with all modes, intervals, and 4 channels', () => {
    const html = renderToStaticMarkup(React.createElement(CareRhythmSettingsSection));
    expect(html).toContain('Ритм турботи й перемикань');
    expect(html).toContain('За часом і сюжетом (рекомендовано)');
    expect(html).toContain('Тільки сюжетні нагадування');
    expect(html).toContain('Вимкнути фоновий таймер');
    expect(html).toContain('10 хв');
    expect(html).toContain('15 хв · базово');
    expect(html).toContain('20 хв');
    expect(html).toContain('25 хв');
    expect(html).toContain('Очі та розфокусування');
    expect(html).toContain('Тіло й рухливість');
    expect(html).toContain('Мовленнєвий апарат і дикція');
    expect(html).toContain('Дихання і когнітивне перемикання');
  });

  it('persists interval and channel preferences and always keeps at least 1 active channel', () => {
    const store = useCareRhythmStore.getState();
    store.setCarePreferences({
      mode: 'soft_cue',
      intervalMinutes: 20,
      enabledSlots: ['eye_rest', 'somatic_body', 'breath_or_brain'],
    });
    const next = useCareRhythmStore.getState();
    expect(next.mode).toBe('soft_cue');
    expect(next.intervalMinutes).toBe(20);
    expect(next.enabledSlots).not.toContain('voice_speech');

    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.CARE_RHYTHM_PREFS) || '{}');
    expect(raw.intervalMinutes).toBe(20);
    expect(raw.mode).toBe('soft_cue');
    expect(raw.enabledSlots).toEqual(['eye_rest', 'somatic_body', 'breath_or_brain']);

    // Guard against empty array
    store.setCarePreferences({ enabledSlots: [] });
    expect(useCareRhythmStore.getState().enabledSlots.length).toBeGreaterThanOrEqual(1);
  });

  it('dampens visual amplitudes in calmMode while keeping normal mode intact', () => {
    expect(computeCalmAmplitude(1.32, 1, false, 0.35)).toBeCloseTo(1.32, 5);
    expect(computeCalmAmplitude(1.32, 1, true, 0.35)).toBeCloseTo(1.112, 5);
    expect(computeCalmAmplitude(22, 0, true, 0.38)).toBeCloseTo(8.36, 5);
  });

  it('prevents overlapping care break modals when any blocking modal or guided break is active', () => {
    useCareRhythmStore.setState({ isDue: true, mode: 'auto_queue' });
    expect(
      useCareRhythmStore.getState().canPresentCareBreakNow({ isBlockingModalOpen: true })
    ).toBe(false);
    expect(
      useCareRhythmStore.getState().canPresentCareBreakNow({ isGuidedBreakActive: true })
    ).toBe(false);
    expect(
      useCareRhythmStore.getState().canPresentCareBreakNow({
        isBlockingModalOpen: false,
        isGuidedBreakActive: false,
      })
    ).toBe(true);
  });

  it('renders numeric keypad toggle and dual-coding badge in mono mode on ArenaChallengeCard', () => {
    const monoPalette = resolveArenaCardPalette('difficulty_swapped', 'resilience_arena', 0, {
      themeMode: 'mono-light',
      isMono: true,
    });
    const html = renderToStaticMarkup(
      React.createElement(ArenaChallengeCard, {
        caseItem: SAMPLE_NUMERIC_CASE,
        palette: monoPalette,
        onChoiceAnswer: () => {},
      })
    );
    expect(html).toContain('Подвійне кодування');
    expect(html).toContain('Клавіатура');
    expect(html).toContain('data-arena-monochrome="true"');
  });
});
