import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EngineRegistry } from '../registry';
import { MotionKinematicsLabEngine } from '../motion-kinematics/MotionKinematicsLabEngine';
import { PercentRatioBalanceEngine } from '../percent-ratio/PercentRatioBalanceEngine';
import { OrthoPunctuationLabEngine } from '../ortho-punctuation/OrthoPunctuationLabEngine';
import { HistoricalSourcesLabEngine } from '../historical-sources/HistoricalSourcesLabEngine';
import { NaturePhenomenaLabEngine } from '../nature-phenomena/NaturePhenomenaLabEngine';
import {
  AlgoGridRunnerEngine,
  simulateAlgoProgram,
} from '../algo-grid-runner/AlgoGridRunnerEngine';
import { SandboxGameBridgeEngine } from '../sandbox-bridge/SandboxGameBridgeEngine';
import { PolyhedronNet3DEngine } from '../curriculum-1-12/PolyhedronNet3DEngine';
import { DialoguePhraseBuilderEngine } from '../dialogue-phrase/DialoguePhraseBuilderEngine';
import { StoryArcComposerEngine } from '../story-arc/StoryArcComposerEngine';
import { ENGINE_CONFIG_PRESETS } from '../../features/author-studio/presets/engineConfigPresets';
import { getSimulatorCatalog } from '../../features/simulator-lab/simulatorPresetsCatalog';

const GRADE5_CANONICAL_SUBJECTS = [
  'math',
  'ukrainian',
  'literature',
  'foreign',
  'history',
  'science',
  'physics',
  'informatics',
  'cybersecurity',
  'technology',
  'music',
  'art',
] as const;

const NEW_STAGE2_ENGINE_IDS = [
  'sandbox-game-bridge',
  'motion-kinematics-lab',
  'percent-ratio-balance',
  'ortho-punctuation-lab',
  'historical-sources-lab',
  'nature-phenomena-lab',
  'algo-grid-runner',
] as const;

describe('Combine Engine v3 — Stage 2 Engine Contract v2 & Grade 5 Base Matrix', () => {
  it('registers all 47 EngineRegistry entries with complete EngineCapabilityMeta manifests', () => {
    const all = EngineRegistry.getAllEngines();
    expect(all).toHaveLength(47);

    for (const adapter of all) {
      expect(adapter.meta, `Missing meta on ${adapter.engineId}`).toBeDefined();
      expect(['practice_verify', 'canvas_game', 'sandbox_game']).toContain(adapter.meta?.role);
      expect(Array.isArray(adapter.meta?.subjects) && adapter.meta!.subjects.length > 0).toBe(true);
      expect(Array.isArray(adapter.meta?.grades) && adapter.meta!.grades.length > 0).toBe(true);
    }

    const catalog = getSimulatorCatalog();
    for (const id of NEW_STAGE2_ENGINE_IDS) {
      const adapter = EngineRegistry.getEngine(id);
      expect(adapter, `Missing engine ${id}`).toBeDefined();
      expect(ENGINE_CONFIG_PRESETS[id], `Missing author preset for ${id}`).toBeDefined();
      const catItem = catalog.find((item) => item.engineId === id);
      expect(catItem, `Missing simulator catalog item for ${id}`).toBeDefined();
      expect(catItem!.presets.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('covers all 12 Grade 5 subjects via EngineRegistry.getEnginesBySubjectAndGrade', () => {
    for (const subject of GRADE5_CANONICAL_SUBJECTS) {
      const engines = EngineRegistry.getEnginesBySubjectAndGrade(subject, 5);
      expect(
        engines.length,
        `Expected >= 2 engines for Grade 5 subject "${subject}"`
      ).toBeGreaterThanOrEqual(2);
      expect(
        engines.some((e) => e.engineId === 'sandbox-game-bridge'),
        `Expected sandbox-game-bridge to match Grade 5 subject "${subject}"`
      ).toBe(true);
    }

    const mathG5 = EngineRegistry.getEnginesBySubjectAndGrade('grade_5_math', 5).map(
      (e) => e.engineId
    );
    expect(mathG5).toContain('motion-kinematics-lab');
    expect(mathG5).toContain('percent-ratio-balance');
    expect(mathG5).toContain('polyhedron-net-3d');

    const ukG5 = EngineRegistry.getEnginesBySubjectAndGrade('ukrainian', 5).map((e) => e.engineId);
    expect(ukG5).toContain('ortho-punctuation-lab');

    const infG5 = EngineRegistry.getEnginesBySubjectAndGrade('informatics', 5).map((e) => e.engineId);
    expect(infG5).toContain('algo-grid-runner');

    const sciG5 = EngineRegistry.getEnginesBySubjectAndGrade('science', 5).map((e) => e.engineId);
    expect(sciG5).toContain('nature-phenomena-lab');

    const histG5 = EngineRegistry.getEnginesBySubjectAndGrade('history', 5).map((e) => e.engineId);
    expect(histG5).toContain('historical-sources-lab');
  });

  it('renders all 7 new engines and 3 upgraded Grade 5 engines cleanly in SSR without errors', () => {
    const noopState = () => {};
    const noopWrong = () => {};
    const noopHint = () => {};

    const htmlMotion = renderToStaticMarkup(
      React.createElement(MotionKinematicsLabEngine, {
        config: { mode: 'meeting', initialV1: 50, initialV2: 70, initialDistanceKm: 360, targetTimeH: 3 },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
        onHintRequest: noopHint,
        engineRole: 'practice_verify',
      })
    );
    expect(htmlMotion).toContain('Перевірити рух');

    const htmlPercent = renderToStaticMarkup(
      React.createElement(PercentRatioBalanceEngine, {
        config: { mode: 'percent_bar', targetPercent: 25, wholeValue: 80 },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
        onHintRequest: noopHint,
      })
    );
    expect(htmlPercent).toContain('%');

    const htmlOrtho = renderToStaticMarkup(
      React.createElement(OrthoPunctuationLabEngine, {
        config: { mode: 'orthogram' },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
        onHintRequest: noopHint,
      })
    );
    expect(htmlOrtho).toContain('Перевірити грамотність');

    const htmlHist = renderToStaticMarkup(
      React.createElement(HistoricalSourcesLabEngine, {
        config: {
          mode: 'century_timeline',
          yearChallenge: {
            id: 'y1',
            year: 1648,
            era: 'ad',
            eventLabel: 'Початок Визвольної війни',
            expectedCentury: 17,
            expectedMillennium: 2,
          },
        },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
        onHintRequest: noopHint,
      })
    );
    expect(htmlHist).toContain('Початок Визвольної війни');

    const htmlNature = renderToStaticMarkup(
      React.createElement(NaturePhenomenaLabEngine, {
        config: { mode: 'aggregate_states', targetState: 'gas' },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
        onHintRequest: noopHint,
      })
    );
    expect(htmlNature).toContain('Температура');

    const htmlAlgo = renderToStaticMarkup(
      React.createElement(AlgoGridRunnerEngine, {
        config: { cols: 6, rows: 5, start: { x: 0, y: 2, dir: 0 }, target: { x: 5, y: 2 } },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
        onHintRequest: noopHint,
      })
    );
    expect(htmlAlgo).toContain('Перевірити програму');

    const htmlSandboxTheme = renderToStaticMarkup(
      React.createElement(SandboxGameBridgeEngine, {
        config: { gameTitle: 'Космічний тест' },
        paletteMode: 'combine_theme',
        topicPayload: { gradeId: 'grade_5', subjectKey: 'math', chapterTitle: 'Дроби' },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
      })
    );
    expect(htmlSandboxTheme).toContain('Космічний тест');
    expect(htmlSandboxTheme).toContain('data-palette-mode="combine_theme"');

    const htmlSandboxNative = renderToStaticMarkup(
      React.createElement(SandboxGameBridgeEngine, {
        config: { gameTitle: 'Аркада' },
        paletteMode: 'native_game',
        topicPayload: { gradeId: 'grade_5', subjectKey: 'ukrainian', chapterTitle: 'Фонетика' },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
      })
    );
    expect(htmlSandboxNative).toContain('data-palette-mode="native_game"');

    const htmlCuboid = renderToStaticMarkup(
      React.createElement(PolyhedronNet3DEngine, {
        config: { shape: 'cuboid', mode: 'volume', a: 4, b: 3, c: 2, targetVolume: 24 },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
      })
    );
    expect(htmlCuboid).toContain('паралелепіпед');

    const htmlVocab = renderToStaticMarkup(
      React.createElement(DialoguePhraseBuilderEngine, {
        config: { mode: 'vocab_match' },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
      })
    );
    expect(htmlVocab).toContain('backpack');

    const htmlLit = renderToStaticMarkup(
      React.createElement(StoryArcComposerEngine, {
        config: { mode: 'literary_devices' },
        onStateChange: noopState,
        onWrongAttempt: noopWrong,
      })
    );
    expect(htmlLit).toContain('Епітет');
  });

  it('simulates AlgoGridRunner programs accurately (wall collisions, target hit, incomplete path)', () => {
    const walls = [{ x: 2, y: 0 }, { x: 2, y: 1 }];
    const start = { x: 0, y: 0, dir: 0 as const };
    const target = { x: 3, y: 2 };

    const wallRun = simulateAlgoProgram(['repeat2_forward'], 6, 5, start, target, walls);
    expect(wallRun.hitWall).toBe(true);
    expect(wallRun.reachedTarget).toBe(false);

    const shortRun = simulateAlgoProgram(['forward'], 6, 5, start, target, walls);
    expect(shortRun.hitWall).toBe(false);
    expect(shortRun.reachedTarget).toBe(false);
    expect(shortRun.finalPos).toEqual({ x: 1, y: 0, dir: 0 });

    const successRun = simulateAlgoProgram(
      ['forward', 'turn_right', 'repeat2_forward', 'turn_left', 'repeat2_forward'],
      6,
      5,
      start,
      target,
      walls
    );
    expect(successRun.hitWall).toBe(false);
    expect(successRun.reachedTarget).toBe(true);
    expect(successRun.finalPos).toEqual({ x: 3, y: 2, dir: 0 });
  });

  it('verifies all Stage 2 Grade 5 practice/game engines wire onWrongAttempt (no silent simulators)', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const engineFiles = [
      'motion-kinematics/MotionKinematicsLabEngine.tsx',
      'percent-ratio/PercentRatioBalanceEngine.tsx',
      'ortho-punctuation/OrthoPunctuationLabEngine.tsx',
      'historical-sources/HistoricalSourcesLabEngine.tsx',
      'nature-phenomena/NaturePhenomenaLabEngine.tsx',
      'algo-grid-runner/AlgoGridRunnerEngine.tsx',
      'sandbox-bridge/SandboxGameBridgeEngine.tsx',
      'curriculum-1-12/PolyhedronNet3DEngine.tsx',
      'dialogue-phrase/DialoguePhraseBuilderEngine.tsx',
      'story-arc/StoryArcComposerEngine.tsx',
      'simple-machines/SimpleMachinesLabEngine.tsx',
      'circuit-flashlight/CircuitFlashlightEngine.tsx',
      'ballistic-physics/BallisticPhysicsEngine.tsx',
      'drag-sorter-protocol/DragSorterProtocolEngine.tsx',
      'base-extension/BaseExtensionEngines.tsx',
      'geoboard-area/GeoboardAreaLabEngine.tsx',
      'historical-atlas/HistoricalAtlasBcAdEngine.tsx',
      'color-perspective-studio/ColorPerspectiveStudioEngine.tsx',
      'pixel-embroidery-grid/PixelEmbroideryGridEngine.tsx',
      'music-sequencer-ear/MusicSequencerEarEngine.tsx',
      'blueprint-projection/BlueprintProjectionStudioEngine.tsx',
      'critical-literacy/DataManipulatorXrayEngine.tsx',
    ];

    for (const rel of engineFiles) {
      const fullPath = path.join(rootDir, rel);
      const src = fs.readFileSync(fullPath, 'utf8');
      expect(src.includes('onWrongAttempt?.('), `${rel} must invoke onWrongAttempt`).toBe(true);
    }
  });
});
