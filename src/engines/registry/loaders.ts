import React from 'react';
import { EngineProps } from '../adapter';
import { lazyWithRetry } from '../../components/ui/LazyBoundary';

type EngineModuleLoader = () => Promise<Record<string, unknown>>;

const ENGINE_MODULE_LOADERS: Record<string, EngineModuleLoader> = {};
const ENGINE_PRELOAD_CACHE = new Map<string, Promise<void>>();

function registerLazyEngine<T extends Record<string, unknown>>(
  engineIds: string | string[],
  loader: () => Promise<T>,
  exportName: keyof T
): React.ComponentType<EngineProps> {
  const ids = Array.isArray(engineIds) ? engineIds : [engineIds];
  for (const id of ids) {
    ENGINE_MODULE_LOADERS[id] = loader as EngineModuleLoader;
  }
  return lazyWithRetry(() =>
    loader().then((m) => ({
      default: m[exportName] as unknown as React.ComponentType<EngineProps>,
    }))
  );
}

/**
 * Fires and caches the dynamic chunk import for an interactive engine ID
 * without mounting it. Safe for idle/adjacent-step prewarming.
 */
export function preloadEngine(engineId: string | undefined): Promise<void> {
  const cleanId = String(engineId || '').trim().toLowerCase();
  if (!cleanId) return Promise.resolve();
  const loader = ENGINE_MODULE_LOADERS[cleanId];
  if (!loader) return Promise.resolve();

  const existing = ENGINE_PRELOAD_CACHE.get(cleanId);
  if (existing) return existing;

  const promise = loader()
    .then(() => undefined)
    .catch(() => {
      ENGINE_PRELOAD_CACHE.delete(cleanId);
    });
  ENGINE_PRELOAD_CACHE.set(cleanId, promise);
  return promise;
}

const NumberLineScalesEngine = registerLazyEngine(
  ['number-line-scales', 'measurement-scales'],
  () => import('../number-line-scales/NumberLineScalesEngine'),
  'NumberLineScalesEngine'
);

const BallisticPhysicsEngine = registerLazyEngine(
  ['ballistic-trajectory', 'khortytsia-cannon'],
  () => import('../ballistic-physics/BallisticPhysicsEngine'),
  'BallisticPhysicsEngine'
);

export const ENGINE_COMPONENT_LOADERS: Record<string, React.ComponentType<EngineProps>> = {
  'balance-physics': registerLazyEngine(
    'balance-physics',
    () => import('../balance-physics/BalancePhysicsEngine'),
    'BalancePhysicsEngine'
  ),
  'number-line': registerLazyEngine(
    'number-line',
    () => import('../number-line/NumberLineEngine'),
    'NumberLineEngine'
  ),
  'number-line-scales': NumberLineScalesEngine,
  'measurement-scales': NumberLineScalesEngine,
  'drag-sorter-protocol': registerLazyEngine(
    'drag-sorter-protocol',
    () => import('../drag-sorter-protocol/DragSorterProtocolEngine'),
    'DragSorterProtocolEngine'
  ),
  'music-sequencer-ear': registerLazyEngine(
    'music-sequencer-ear',
    () => import('../music-sequencer-ear/MusicSequencerEarEngine'),
    'MusicSequencerEarEngine'
  ),
  'color-perspective-studio': registerLazyEngine(
    'color-perspective-studio',
    () => import('../color-perspective-studio/ColorPerspectiveStudioEngine'),
    'ColorPerspectiveStudioEngine'
  ),
  'ballistic-trajectory': BallisticPhysicsEngine,
  'khortytsia-cannon': BallisticPhysicsEngine,
  'geometry-cannon': registerLazyEngine(
    'geometry-cannon',
    () => import('../geometry-cannon/GeometryCannonEngine'),
    'GeometryCannonEngine'
  ),
  'fraction-slicer': registerLazyEngine(
    'fraction-slicer',
    () => import('../fraction-slicer/FractionSlicerEngine'),
    'FractionSlicerEngine'
  ),
  'protractor-angle': registerLazyEngine(
    'protractor-angle',
    () => import('../protractor-angle/ProtractorAngleEngine'),
    'ProtractorAngleEngine'
  ),
  'coordinate-plane': registerLazyEngine(
    'coordinate-plane',
    () => import('../coordinate-plane/CoordinatePlaneEngine'),
    'CoordinatePlaneEngine'
  ),
  'place-value-abacus': registerLazyEngine(
    'place-value-abacus',
    () => import('../place-value-abacus/PlaceValueAbacusEngine'),
    'PlaceValueAbacusEngine'
  ),
  'circuit-flashlight': registerLazyEngine(
    'circuit-flashlight',
    () => import('../circuit-flashlight/CircuitFlashlightEngine'),
    'CircuitFlashlightEngine'
  ),
  'timeline-compass-map': registerLazyEngine(
    'timeline-compass-map',
    () => import('../timeline-compass-map/TimelineCompassMapEngine'),
    'TimelineCompassMapEngine'
  ),
  'pixel-embroidery-grid': registerLazyEngine(
    'pixel-embroidery-grid',
    () => import('../pixel-embroidery-grid/PixelEmbroideryGridEngine'),
    'PixelEmbroideryGridEngine'
  ),
  'thesis-outline-builder': registerLazyEngine(
    'thesis-outline-builder',
    () => import('../base-extension/BaseExtensionEngines'),
    'ThesisOutlineBuilderEngine'
  ),
  'density-mass-lab': registerLazyEngine(
    'density-mass-lab',
    () => import('../base-extension/BaseExtensionEngines'),
    'DensityMassLabEngine'
  ),
  'eco-balance-sim': registerLazyEngine(
    'eco-balance-sim',
    () => import('../base-extension/BaseExtensionEngines'),
    'EcoBalanceSimEngine'
  ),
  'column-arithmetic': registerLazyEngine(
    'column-arithmetic',
    () => import('../curriculum-1-12/ColumnArithmeticEngine'),
    'ColumnArithmeticEngine'
  ),
  'phonetic-transcription': registerLazyEngine(
    'phonetic-transcription',
    () => import('../curriculum-1-12/PhoneticTranscriptionEngine'),
    'PhoneticTranscriptionEngine'
  ),
  'polyhedron-net-3d': registerLazyEngine(
    'polyhedron-net-3d',
    () => import('../curriculum-1-12/PolyhedronNet3DEngine'),
    'PolyhedronNet3DEngine'
  ),
  'matrix-determinant-lab': registerLazyEngine(
    'matrix-determinant-lab',
    () => import('../curriculum-1-12/MatrixDeterminantLabEngine'),
    'MatrixDeterminantLabEngine'
  ),
  'optics-lens-lab': registerLazyEngine(
    'optics-lens-lab',
    () => import('../curriculum-1-12/OpticsLensLabEngine'),
    'OpticsLensLabEngine'
  ),
  'punnett-genetics-lab': registerLazyEngine(
    'punnett-genetics-lab',
    () => import('../curriculum-1-12/PunnettGeneticsLabEngine'),
    'PunnettGeneticsLabEngine'
  ),
  'logic-gates-tracer': registerLazyEngine(
    'logic-gates-tracer',
    () => import('../curriculum-1-12/LogicGatesTracerEngine'),
    'LogicGatesTracerEngine'
  ),
  'morpheme-syntax-builder': registerLazyEngine(
    'morpheme-syntax-builder',
    () => import('../morpheme-syntax/MorphemeSyntaxEngine'),
    'MorphemeSyntaxEngine'
  ),
  'geoboard-area-lab': registerLazyEngine(
    'geoboard-area-lab',
    () => import('../geoboard-area/GeoboardAreaLabEngine'),
    'GeoboardAreaLabEngine'
  ),
  'historical-atlas-bc-ad': registerLazyEngine(
    'historical-atlas-bc-ad',
    () => import('../historical-atlas/HistoricalAtlasBcAdEngine'),
    'HistoricalAtlasBcAdEngine'
  ),
  'simple-machines-lab': registerLazyEngine(
    'simple-machines-lab',
    () => import('../simple-machines/SimpleMachinesLabEngine'),
    'SimpleMachinesLabEngine'
  ),
  'solar-orbit-phases': registerLazyEngine(
    'solar-orbit-phases',
    () => import('../solar-orbit/SolarOrbitPhasesEngine'),
    'SolarOrbitPhasesEngine'
  ),
  'multiplication-array-lab': registerLazyEngine(
    'multiplication-array-lab',
    () => import('../multiplication-array/MultiplicationArrayLabEngine'),
    'MultiplicationArrayLabEngine'
  ),
  'clock-calendar-money-ua': registerLazyEngine(
    'clock-calendar-money-ua',
    () => import('../clock-calendar-money/ClockCalendarMoneyEngine'),
    'ClockCalendarMoneyEngine'
  ),
  'blueprint-projection-studio': registerLazyEngine(
    'blueprint-projection-studio',
    () => import('../blueprint-projection/BlueprintProjectionStudioEngine'),
    'BlueprintProjectionStudioEngine'
  ),
  'dialogue-phrase-builder': registerLazyEngine(
    'dialogue-phrase-builder',
    () => import('../dialogue-phrase/DialoguePhraseBuilderEngine'),
    'DialoguePhraseBuilderEngine'
  ),
  'story-arc-composer': registerLazyEngine(
    'story-arc-composer',
    () => import('../story-arc/StoryArcComposerEngine'),
    'StoryArcComposerEngine'
  ),
  'spreadsheet-formula-lab': registerLazyEngine(
    'spreadsheet-formula-lab',
    () => import('../lite-sandbox/SpreadsheetFormulaLabEngine'),
    'SpreadsheetFormulaLabEngine'
  ),
  'code-runner-lite': registerLazyEngine(
    'code-runner-lite',
    () => import('../lite-sandbox/CodeRunnerLiteEngine'),
    'CodeRunnerLiteEngine'
  ),
  'data-manipulator-xray': registerLazyEngine(
    'data-manipulator-xray',
    () => import('../critical-literacy/DataManipulatorXrayEngine'),
    'DataManipulatorXrayEngine'
  ),
  'sandbox-game-bridge': registerLazyEngine(
    'sandbox-game-bridge',
    () => import('../sandbox-bridge/SandboxGameBridgeEngine'),
    'SandboxGameBridgeEngine'
  ),
  'motion-kinematics-lab': registerLazyEngine(
    'motion-kinematics-lab',
    () => import('../motion-kinematics/MotionKinematicsLabEngine'),
    'MotionKinematicsLabEngine'
  ),
  'percent-ratio-balance': registerLazyEngine(
    'percent-ratio-balance',
    () => import('../percent-ratio/PercentRatioBalanceEngine'),
    'PercentRatioBalanceEngine'
  ),
  'ortho-punctuation-lab': registerLazyEngine(
    'ortho-punctuation-lab',
    () => import('../ortho-punctuation/OrthoPunctuationLabEngine'),
    'OrthoPunctuationLabEngine'
  ),
  'historical-sources-lab': registerLazyEngine(
    'historical-sources-lab',
    () => import('../historical-sources/HistoricalSourcesLabEngine'),
    'HistoricalSourcesLabEngine'
  ),
  'nature-phenomena-lab': registerLazyEngine(
    'nature-phenomena-lab',
    () => import('../nature-phenomena/NaturePhenomenaLabEngine'),
    'NaturePhenomenaLabEngine'
  ),
  'algo-grid-runner': registerLazyEngine(
    'algo-grid-runner',
    () => import('../algo-grid-runner/AlgoGridRunnerEngine'),
    'AlgoGridRunnerEngine'
  ),
};
