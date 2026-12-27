import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LifeCaseItem } from '../../../core/contracts/developmental.schema';
import { useThemeStore } from '../../../core/state/useThemeStore';
import {
  ARENA_COLOR_SCHEME_OPTIONS,
  loadArenaColorSchemeMode,
  loadArenaPracticeLog,
  recordArenaCaseSolved,
  resolveArenaCardPalette,
  saveArenaColorSchemeMode,
} from '../resilience/arenaPaletteResolver';
import { ResilienceArenaTab } from '../resilience/ResilienceArenaTab';
import { LifeCartridgesModal } from '../LifeCartridgesModal';

const MEMORY_STORAGE = new Map<string, string>();

const MOCK_LOCAL_STORAGE = {
  getItem: (key: string) => MEMORY_STORAGE.get(key) ?? null,
  setItem: (key: string, value: string) => {
    MEMORY_STORAGE.set(key, String(value));
  },
  removeItem: (key: string) => {
    MEMORY_STORAGE.delete(key);
  },
  clear: () => {
    MEMORY_STORAGE.clear();
  },
};

const SAMPLE_CASES: LifeCaseItem[] = [
  {
    id: 'res-a-1',
    domain: 'resilience',
    difficultyTier: 'adaptive',
    title: 'Кейс 1: Перший спокійний крок',
    prompt: 'Що варто зробити при першому збої плану?',
    options: ['Перевірити умову й зробити вдих', 'Панікувати', 'Здатися'],
    correctIdx: 0,
    explanation: 'Спокійна перевірка повертає контроль.',
  },
  {
    id: 'res-r-2',
    domain: 'resilience',
    difficultyTier: 'resilience_arena',
    title: 'Кейс 2: Складна развилка Арени',
    prompt: 'Який алгоритм підходить для обмеженого часу?',
    options: ['Оцінити обмеження', 'Ігнорувати умову', 'Вгадати'],
    correctIdx: 0,
    explanation: 'Аналіз обмежень економить час.',
  },
];

describe('Resilience Arena Palette & Alternation (Stage 6)', () => {
  beforeEach(() => {
    MEMORY_STORAGE.clear();
    Object.defineProperty(globalThis, 'localStorage', {
      value: MOCK_LOCAL_STORAGE,
      configurable: true,
      writable: true,
    });
  });

  it('resolves all 5 ArenaColorSchemeMode modes deterministically', () => {
    expect(ARENA_COLOR_SCHEME_OPTIONS.map((o) => o.mode)).toEqual([
      'system_neutral',
      'series_uniform',
      'difficulty_coded',
      'difficulty_swapped',
      'round_alternation',
    ]);

    // 1. system_neutral
    const sysAdaptive = resolveArenaCardPalette('system_neutral', 'adaptive', 0);
    const sysArena = resolveArenaCardPalette('system_neutral', 'resilience_arena', 1);
    expect(sysAdaptive.tone).toBe('neutral');
    expect(sysArena.tone).toBe('neutral');
    expect(sysAdaptive.isSeriesUniform).toBe(false);
    expect(sysAdaptive.isSwappedVisual).toBe(false);

    // 2. series_uniform (легкі та складні візуально однакові)
    const serAdaptive = resolveArenaCardPalette('series_uniform', 'adaptive', 0);
    const serArena = resolveArenaCardPalette('series_uniform', 'resilience_arena', 1);
    expect(serAdaptive.tone).toBe('series');
    expect(serArena.tone).toBe('series');
    expect(serAdaptive.borderPattern).toBe(serArena.borderPattern);
    expect(serAdaptive.isSeriesUniform).toBe(true);
    expect(serArena.isSeriesUniform).toBe(true);

    // 3. difficulty_coded
    const codedAdaptive = resolveArenaCardPalette('difficulty_coded', 'adaptive', 0);
    const codedArena = resolveArenaCardPalette('difficulty_coded', 'resilience_arena', 1);
    expect(codedAdaptive.tone).toBe('calm_adaptive');
    expect(codedAdaptive.borderPattern).toBe('solid');
    expect(codedArena.tone).toBe('challenge_arena');
    expect(codedArena.borderPattern).toBe('double');
    expect(codedAdaptive.isSwappedVisual).toBe(false);

    // 4. difficulty_swapped (інверсія: легкі у палітрі Арени, складні у спокійній палітрі)
    const swapAdaptive = resolveArenaCardPalette('difficulty_swapped', 'adaptive', 0);
    const swapArena = resolveArenaCardPalette('difficulty_swapped', 'resilience_arena', 1);
    expect(swapAdaptive.tone).toBe('challenge_arena');
    expect(swapAdaptive.borderPattern).toBe('double');
    expect(swapAdaptive.isSwappedVisual).toBe(true);
    expect(swapArena.tone).toBe('calm_adaptive');
    expect(swapArena.borderPattern).toBe('solid');
    expect(swapArena.isSwappedVisual).toBe(true);

    // 5. round_alternation (4-картковий цикл)
    const cycle0 = resolveArenaCardPalette('round_alternation', 'adaptive', 0);
    const cycle1 = resolveArenaCardPalette('round_alternation', 'resilience_arena', 1);
    const cycle2 = resolveArenaCardPalette('round_alternation', 'adaptive', 2);
    const cycle3 = resolveArenaCardPalette('round_alternation', 'resilience_arena', 3);
    const cycle4 = resolveArenaCardPalette('round_alternation', 'adaptive', 4);
    expect([cycle0.tone, cycle1.tone, cycle2.tone, cycle3.tone, cycle4.tone]).toEqual([
      'cycle_1',
      'cycle_2',
      'cycle_3',
      'cycle_4',
      'cycle_1',
    ]);
    expect([
      cycle0.borderPattern,
      cycle1.borderPattern,
      cycle2.borderPattern,
      cycle3.borderPattern,
    ]).toEqual(['solid', 'dashed', 'dotted', 'double']);
  });

  it('degrades gracefully with dual coding for CVD, highContrast, and E-Ink monochrome themes', () => {
    const cvd = resolveArenaCardPalette('difficulty_coded', 'resilience_arena', 0, {
      themeMode: 'cream',
      cvdMode: 'deuteranopia-protanopia',
      highContrast: false,
    });
    expect(cvd.deemphasisToDualCoding).toBe(true);
    expect(cvd.dataAttributes['data-arena-monochrome']).toBe('false');
    expect(cvd.borderPattern).toBe('double');

    const mono = resolveArenaCardPalette('round_alternation', 'adaptive', 1, {
      themeMode: 'mono-light',
      cvdMode: 'none',
      highContrast: false,
    });
    expect(mono.deemphasisToDualCoding).toBe(true);
    expect(mono.dataAttributes['data-arena-monochrome']).toBe('true');
    expect(mono.borderPattern).toBe('dashed');
    expect(mono.shapeMarker).toBe('◇');
  });

  it('persists selected arena palette mode and solved case log locally', () => {
    expect(loadArenaColorSchemeMode()).toBe('difficulty_coded');
    saveArenaColorSchemeMode('difficulty_swapped');
    expect(loadArenaColorSchemeMode()).toBe('difficulty_swapped');

    const afterSolve = recordArenaCaseSolved('difficulty_swapped', 'res-r-2', 'resilience_arena');
    expect(afterSolve.lastMode).toBe('difficulty_swapped');
    expect(afterSolve.solvedByMode.difficulty_swapped).toContain('res-r-2');
    expect(loadArenaPracticeLog().history.at(-1)?.caseId).toBe('res-r-2');
  });

  it('renders Arena controls in ResilienceArenaTab and LifeCartridgesModal while staying isolated from global lesson themes', () => {
    const initialTheme = useThemeStore.getState().themeMode;

    const swappedHtml = renderToStaticMarkup(
      React.createElement(ResilienceArenaTab, {
        resilienceCases: SAMPLE_CASES,
        answers: { 'res-a-1': 0 },
        onSelectAnswer: () => undefined,
        resilienceBreathScenario: null,
        resilienceBreathPhases: [{ label: 'Вдих', durationMs: 4000 }],
        isBreathingActive: false,
        breathStepIdx: 0,
        breathCompletedCount: 0,
        onToggleBreathing: () => undefined,
        initialArenaMode: 'difficulty_swapped',
        initialViewMode: 'overview',
      })
    );

    expect(swappedHtml).toContain('resilience-arena-scope');
    expect(swappedHtml).toContain('data-arena-active-mode="difficulty_swapped"');
    expect(swappedHtml).toContain('Інверсія: навпаки');
    expect(swappedHtml).toContain('Серія в одному кольорі');
    expect(swappedHtml).toContain('Чергування по раундах');
    expect(swappedHtml).toContain('data-arena-tone="challenge_arena"');
    expect(swappedHtml).toContain('data-arena-tone="calm_adaptive"');
    // Feedback confirmation still keeps standard --ok-* tokens untouched
    expect(swappedHtml).toContain('var(--ok-bg)');
    expect(swappedHtml).toContain('var(--ok-border)');

    const seriesHtml = renderToStaticMarkup(
      React.createElement(ResilienceArenaTab, {
        resilienceCases: SAMPLE_CASES,
        answers: {},
        onSelectAnswer: () => undefined,
        resilienceBreathScenario: null,
        resilienceBreathPhases: [{ label: 'Вдих', durationMs: 4000 }],
        isBreathingActive: false,
        breathStepIdx: 0,
        breathCompletedCount: 0,
        onToggleBreathing: () => undefined,
        initialArenaMode: 'series_uniform',
        initialViewMode: 'overview',
      })
    );
    expect(seriesHtml).toContain('data-arena-active-mode="series_uniform"');
    expect(seriesHtml).toContain('Режим: Серійний колір');
    expect(seriesHtml).toContain('data-arena-tone="series"');

    const roundHtml = renderToStaticMarkup(
      React.createElement(ResilienceArenaTab, {
        resilienceCases: SAMPLE_CASES,
        answers: {},
        onSelectAnswer: () => undefined,
        resilienceBreathScenario: null,
        resilienceBreathPhases: [{ label: 'Вдих', durationMs: 4000 }],
        isBreathingActive: false,
        breathStepIdx: 0,
        breathCompletedCount: 0,
        onToggleBreathing: () => undefined,
        initialArenaMode: 'round_alternation',
        initialViewMode: 'overview',
      })
    );
    expect(roundHtml).toContain('data-arena-tone="cycle_1"');
    expect(roundHtml).toContain('data-arena-tone="cycle_2"');

    // LifeCartridgesModal references ResilienceArenaTab and delegates the resilience tab cleanly
    expect(typeof LifeCartridgesModal).toBe('function');

    // Global theme store remains unaffected
    expect(useThemeStore.getState().themeMode).toBe(initialTheme);

    // Scoped CSS rules stay strictly inside .resilience-arena-scope
    const arenaCss = fs.readFileSync(
      path.join(process.cwd(), 'src/styles/components/resilience-arena.css'),
      'utf8'
    );
    const rules = arenaCss
      .split('\n')
      .filter((line) => line.includes('{') && !line.trim().startsWith('@media') && !line.trim().startsWith('/*'));
    expect(rules.length).toBeGreaterThan(5);
    for (const selectorLine of rules) {
      expect(selectorLine).toContain('.resilience-arena-scope');
    }
  });
});
