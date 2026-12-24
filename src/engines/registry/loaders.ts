import React from 'react';
import { EngineProps } from '../adapter';
import { lazyWithRetry } from '../../components/ui/LazyBoundary';

function lazyEngine<T extends Record<string, any>>(
  loader: () => Promise<T>,
  exportName: keyof T
): React.ComponentType<EngineProps> {
  return lazyWithRetry(() =>
    loader().then((m) => ({
      default: m[exportName] as unknown as React.ComponentType<EngineProps>,
    }))
  );
}

const NumberLineScalesEngine = lazyEngine(
  () => import('../number-line-scales/NumberLineScalesEngine'),
  'NumberLineScalesEngine'
);

const BallisticPhysicsEngine = lazyEngine(
  () => import('../ballistic-physics/BallisticPhysicsEngine'),
  'BallisticPhysicsEngine'
);

export const ENGINE_COMPONENT_LOADERS: Record<string, React.ComponentType<EngineProps>> = {
  'balance-physics': lazyEngine(
    () => import('../balance-physics/BalancePhysicsEngine'),
    'BalancePhysicsEngine'
  ),
  'number-line': lazyEngine(
    () => import('../number-line/NumberLineEngine'),
    'NumberLineEngine'
  ),
  'number-line-scales': NumberLineScalesEngine,
  'measurement-scales': NumberLineScalesEngine,
  'drag-sorter-protocol': lazyEngine(
    () => import('../drag-sorter-protocol/DragSorterProtocolEngine'),
    'DragSorterProtocolEngine'
  ),
  'music-sequencer-ear': lazyEngine(
    () => import('../music-sequencer-ear/MusicSequencerEarEngine'),
    'MusicSequencerEarEngine'
  ),
  'color-perspective-studio': lazyEngine(
    () => import('../color-perspective-studio/ColorPerspectiveStudioEngine'),
    'ColorPerspectiveStudioEngine'
  ),
  'ballistic-trajectory': BallisticPhysicsEngine,
  'khortytsia-cannon': BallisticPhysicsEngine,
  'geometry-cannon': lazyEngine(
    () => import('../geometry-cannon/GeometryCannonEngine'),
    'GeometryCannonEngine'
  ),
  'fraction-slicer': lazyEngine(
    () => import('../fraction-slicer/FractionSlicerEngine'),
    'FractionSlicerEngine'
  ),
  'protractor-angle': lazyEngine(
    () => import('../protractor-angle/ProtractorAngleEngine'),
    'ProtractorAngleEngine'
  ),
  'coordinate-plane': lazyEngine(
    () => import('../coordinate-plane/CoordinatePlaneEngine'),
    'CoordinatePlaneEngine'
  ),
  'place-value-abacus': lazyEngine(
    () => import('../place-value-abacus/PlaceValueAbacusEngine'),
    'PlaceValueAbacusEngine'
  ),
  'circuit-flashlight': lazyEngine(
    () => import('../circuit-flashlight/CircuitFlashlightEngine'),
    'CircuitFlashlightEngine'
  ),
  'timeline-compass-map': lazyEngine(
    () => import('../timeline-compass-map/TimelineCompassMapEngine'),
    'TimelineCompassMapEngine'
  ),
  'pixel-embroidery-grid': lazyEngine(
    () => import('../pixel-embroidery-grid/PixelEmbroideryGridEngine'),
    'PixelEmbroideryGridEngine'
  ),
  'thesis-outline-builder': lazyEngine(
    () => import('../base-extension/BaseExtensionEngines'),
    'ThesisOutlineBuilderEngine'
  ),
  'density-mass-lab': lazyEngine(
    () => import('../base-extension/BaseExtensionEngines'),
    'DensityMassLabEngine'
  ),
  'eco-balance-sim': lazyEngine(
    () => import('../base-extension/BaseExtensionEngines'),
    'EcoBalanceSimEngine'
  ),
  'column-arithmetic': lazyEngine(
    () => import('../curriculum-1-12/ColumnArithmeticEngine'),
    'ColumnArithmeticEngine'
  ),
  'phonetic-transcription': lazyEngine(
    () => import('../curriculum-1-12/PhoneticTranscriptionEngine'),
    'PhoneticTranscriptionEngine'
  ),
  'polyhedron-net-3d': lazyEngine(
    () => import('../curriculum-1-12/PolyhedronNet3DEngine'),
    'PolyhedronNet3DEngine'
  ),
  'matrix-determinant-lab': lazyEngine(
    () => import('../curriculum-1-12/MatrixDeterminantLabEngine'),
    'MatrixDeterminantLabEngine'
  ),
  'optics-lens-lab': lazyEngine(
    () => import('../curriculum-1-12/OpticsLensLabEngine'),
    'OpticsLensLabEngine'
  ),
  'punnett-genetics-lab': lazyEngine(
    () => import('../curriculum-1-12/PunnettGeneticsLabEngine'),
    'PunnettGeneticsLabEngine'
  ),
  'logic-gates-tracer': lazyEngine(
    () => import('../curriculum-1-12/LogicGatesTracerEngine'),
    'LogicGatesTracerEngine'
  ),
  'morpheme-syntax-builder': lazyEngine(
    () => import('../morpheme-syntax/MorphemeSyntaxEngine'),
    'MorphemeSyntaxEngine'
  ),
  'geoboard-area-lab': lazyEngine(
    () => import('../geoboard-area/GeoboardAreaLabEngine'),
    'GeoboardAreaLabEngine'
  ),
  'historical-atlas-bc-ad': lazyEngine(
    () => import('../historical-atlas/HistoricalAtlasBcAdEngine'),
    'HistoricalAtlasBcAdEngine'
  ),
  'simple-machines-lab': lazyEngine(
    () => import('../simple-machines/SimpleMachinesLabEngine'),
    'SimpleMachinesLabEngine'
  ),
  'solar-orbit-phases': lazyEngine(
    () => import('../solar-orbit/SolarOrbitPhasesEngine'),
    'SolarOrbitPhasesEngine'
  ),
  'multiplication-array-lab': lazyEngine(
    () => import('../multiplication-array/MultiplicationArrayLabEngine'),
    'MultiplicationArrayLabEngine'
  ),
  'clock-calendar-money-ua': lazyEngine(
    () => import('../clock-calendar-money/ClockCalendarMoneyEngine'),
    'ClockCalendarMoneyEngine'
  ),
  'blueprint-projection-studio': lazyEngine(
    () => import('../blueprint-projection/BlueprintProjectionStudioEngine'),
    'BlueprintProjectionStudioEngine'
  ),
  'dialogue-phrase-builder': lazyEngine(
    () => import('../dialogue-phrase/DialoguePhraseBuilderEngine'),
    'DialoguePhraseBuilderEngine'
  ),
  'story-arc-composer': lazyEngine(
    () => import('../story-arc/StoryArcComposerEngine'),
    'StoryArcComposerEngine'
  ),
  'spreadsheet-formula-lab': lazyEngine(
    () => import('../lite-sandbox/SpreadsheetFormulaLabEngine'),
    'SpreadsheetFormulaLabEngine'
  ),
  'code-runner-lite': lazyEngine(
    () => import('../lite-sandbox/CodeRunnerLiteEngine'),
    'CodeRunnerLiteEngine'
  ),
  'data-manipulator-xray': lazyEngine(
    () => import('../critical-literacy/DataManipulatorXrayEngine'),
    'DataManipulatorXrayEngine'
  ),
  'sandbox-game-bridge': lazyEngine(
    () => import('../sandbox-bridge/SandboxGameBridgeEngine'),
    'SandboxGameBridgeEngine'
  ),
  'motion-kinematics-lab': lazyEngine(
    () => import('../motion-kinematics/MotionKinematicsLabEngine'),
    'MotionKinematicsLabEngine'
  ),
  'percent-ratio-balance': lazyEngine(
    () => import('../percent-ratio/PercentRatioBalanceEngine'),
    'PercentRatioBalanceEngine'
  ),
  'ortho-punctuation-lab': lazyEngine(
    () => import('../ortho-punctuation/OrthoPunctuationLabEngine'),
    'OrthoPunctuationLabEngine'
  ),
  'historical-sources-lab': lazyEngine(
    () => import('../historical-sources/HistoricalSourcesLabEngine'),
    'HistoricalSourcesLabEngine'
  ),
  'nature-phenomena-lab': lazyEngine(
    () => import('../nature-phenomena/NaturePhenomenaLabEngine'),
    'NaturePhenomenaLabEngine'
  ),
  'algo-grid-runner': lazyEngine(
    () => import('../algo-grid-runner/AlgoGridRunnerEngine'),
    'AlgoGridRunnerEngine'
  ),
};
