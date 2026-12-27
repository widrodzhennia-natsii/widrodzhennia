import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCareRhythmStore } from '../../../core/state/useCareRhythmStore';
import { EngineRegistry } from '../../../engines/registry';
import {
  createEmptyDevelopmentalBundle,
  YamlDevelopmentalParser,
} from '../../../services/yaml/yamlDevelopmentalParser';
import {
  buildArenaSeries,
  evaluateArenaNumericAnswer,
  parseArenaNumericInput,
  resolveArenaItemKind,
  shouldTriggerArenaCarePause,
} from '../resilience/arenaRoundPlanner';
import { ArenaSessionSummary } from '../resilience/ArenaSessionSummary';
import { ResilienceArenaTab } from '../resilience/ResilienceArenaTab';
import { DEFAULT_CARE_QUEUE } from '../../care-rhythm/careRhythm.types';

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

function loadRealResilienceChallenges() {
  const yamlPath = path.join(process.cwd(), 'content/life-cartridges/resilience/challenges.yaml');
  const raw = fs.readFileSync(yamlPath, 'utf8');
  const bundle = createEmptyDevelopmentalBundle();
  YamlDevelopmentalParser.parseIntoBundle(
    raw,
    'content/life-cartridges/resilience/challenges.yaml',
    'life_cartridge',
    'resilience',
    bundle
  );
  return bundle.lifeCases.filter((item) => item.domain === 'resilience');
}

describe('Resilience Arena Stage 3: stepped rounds, real tasks, trap detection, and engines', () => {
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

  it('parses the expanded challenges.yaml bank with all 4 task kinds and registered engines', () => {
    const cases = loadRealResilienceChallenges();
    expect(cases.length).toBeGreaterThanOrEqual(8);

    const kinds = new Set(cases.map((c) => resolveArenaItemKind(c)));
    expect(kinds.has('numeric_input')).toBe(true);
    expect(kinds.has('multi_step')).toBe(true);
    expect(kinds.has('engine_drill')).toBe(true);
    expect(kinds.has('choice')).toBe(true);

    const tiers = new Set(cases.map((c) => c.difficultyTier));
    expect(tiers.has('adaptive')).toBe(true);
    expect(tiers.has('resilience_arena')).toBe(true);

    const engineCases = cases.filter((c) => resolveArenaItemKind(c) === 'engine_drill');
    expect(engineCases.length).toBeGreaterThanOrEqual(2);
    for (const ec of engineCases) {
      expect(ec.engineId).toBeTruthy();
      expect(EngineRegistry.hasEngine(ec.engineId!)).toBe(true);
    }
  });

  it('parses Ukrainian decimal inputs and distinguishes exact answers from impulsive traps', () => {
    expect(parseArenaNumericInput('12,5')).toBe(12.5);
    expect(parseArenaNumericInput(' 48 км/год ')).toBe(48);
    expect(parseArenaNumericInput('abc')).toBeNull();

    expect(
      evaluateArenaNumericAnswer({ value: 8, expected: 8, tolerance: 0, trapValues: [10, 9] })
    ).toBe('correct');
    expect(
      evaluateArenaNumericAnswer({ value: 10, expected: 8, tolerance: 0, trapValues: [10, 9] })
    ).toBe('trap');
    expect(
      evaluateArenaNumericAnswer({ value: 5, expected: 8, tolerance: 0, trapValues: [10, 9] })
    ).toBe('incorrect');
  });

  it('builds 4-round series for mix_4, numeric_focus, and high_focus and triggers care pauses accurately', () => {
    const cases = loadRealResilienceChallenges();

    const mix = buildArenaSeries(cases, 'mix_4', 0);
    expect(mix).toHaveLength(4);
    const mixKinds = new Set(mix.map((c) => resolveArenaItemKind(c)));
    expect(mixKinds.has('numeric_input')).toBe(true);
    expect(mixKinds.has('multi_step')).toBe(true);
    expect(mixKinds.has('engine_drill')).toBe(true);

    const numFocus = buildArenaSeries(cases, 'numeric_focus', 0);
    expect(numFocus).toHaveLength(4);
    expect(
      numFocus.every((c) => {
        const k = resolveArenaItemKind(c);
        return k === 'numeric_input' || k === 'multi_step';
      })
    ).toBe(true);

    const highFocus = buildArenaSeries(cases, 'high_focus', 0);
    expect(highFocus).toHaveLength(4);
    expect(highFocus.filter((c) => c.difficultyTier === 'resilience_arena').length).toBeGreaterThanOrEqual(3);

    expect(
      shouldTriggerArenaCarePause({
        completedRoundsSincePause: 2,
        consecutiveTrapHits: 0,
        careIsDue: false,
        hasMoreRounds: true,
      })
    ).toEqual({ trigger: true, reason: 'rounds' });
    expect(
      shouldTriggerArenaCarePause({
        completedRoundsSincePause: 1,
        consecutiveTrapHits: 2,
        careIsDue: false,
        hasMoreRounds: true,
      })
    ).toEqual({ trigger: true, reason: 'traps' });
    expect(
      shouldTriggerArenaCarePause({
        completedRoundsSincePause: 0,
        consecutiveTrapHits: 0,
        careIsDue: true,
        hasMoreRounds: true,
      })
    ).toEqual({ trigger: true, reason: 'timer' });
    expect(
      shouldTriggerArenaCarePause({
        completedRoundsSincePause: 2,
        consecutiveTrapHits: 2,
        careIsDue: true,
        hasMoreRounds: false,
      })
    ).toEqual({ trigger: false, reason: null });
  });

  it('renders ResilienceArenaTab in stepped Round 1/4 mode by default with active care queue bar and summary screen', () => {
    const cases = loadRealResilienceChallenges();

    const seriesHtml = renderToStaticMarkup(
      React.createElement(ResilienceArenaTab, {
        resilienceCases: cases,
        answers: {},
        onSelectAnswer: () => undefined,
        resilienceBreathScenario: null,
        resilienceBreathPhases: [{ label: 'Вдих', durationMs: 4000 }],
        isBreathingActive: false,
        breathStepIdx: 0,
        breathCompletedCount: 0,
        onToggleBreathing: () => undefined,
        initialArenaMode: 'round_alternation',
      })
    );

    expect(seriesHtml).toContain('Раунд 1/4');
    expect(seriesHtml).toContain('Черга відновлення Арени:');
    expect(seriesHtml).toContain('наступне перемикання через 2 раунди');
    expect(seriesHtml).toContain('Тренувальна серія');
    expect(seriesHtml).toContain('Мікс 4 раундів');
    expect(seriesHtml).toContain('Точні числа');
    expect(seriesHtml).toContain('Високий фокус');
    expect(seriesHtml).toContain('data-arena-active-mode="round_alternation"');
    expect(seriesHtml).toContain('data-arena-tone="cycle_1"');
    expect(seriesHtml).toContain('Введіть число...');
    expect(seriesHtml).toContain('Перевірити відповідь');

    const summaryHtml = renderToStaticMarkup(
      React.createElement(ArenaSessionSummary, {
        outcomes: [
          {
            caseId: 'res_1',
            title: 'Равлик',
            kind: 'numeric_input',
            difficultyTier: 'adaptive',
            solvedCleanly: true,
            hitTrap: false,
            attempts: 1,
            paletteTone: 'cycle_1',
          },
          {
            caseId: 'res_2',
            title: 'Поїзд',
            kind: 'multi_step',
            difficultyTier: 'resilience_arena',
            solvedCleanly: false,
            hitTrap: true,
            attempts: 3,
            paletteTone: 'cycle_2',
          },
        ],
        carePauses: [
          {
            scenarioId: 'eye-focus-1',
            slotKind: 'eye_rest',
            title: 'Правило 20–20–20',
            isEarlyClose: false,
          },
        ],
        paletteModeLabel: 'Чергування по раундах',
        onStartNextSeries: () => undefined,
        onSwitchToOverview: () => undefined,
        onOpenDiary: () => undefined,
      })
    );

    expect(summaryHtml).toContain('Серію Арени Стресостійкості завершено');
    expect(summaryHtml).toContain('1/2');
    expect(summaryHtml).toContain('Правило 20–20–20');
    expect(summaryHtml).toContain('Відкрити Щоденник');
  });
});
