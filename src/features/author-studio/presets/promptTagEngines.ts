import { ENGINE_CONFIG_PRESETS } from './engineConfigPresets';
import { GradeBandId, PromptSubjectId } from './promptTagTypes';

export interface EnginePromptSpec {
  engineId: string;
  title: string;
  gradeBands: GradeBandId[];
  subjects: PromptSubjectId[];
  configSchemaSummary: string;
  presetInstruction: string;
  presetConfig: Record<string, any>;
}

const ENGINE_METADATA_MAP: Record<
  string,
  {
    title: string;
    gradeBands: GradeBandId[];
    subjects: PromptSubjectId[];
    configSchemaSummary: string;
  }
> = {
  'column-arithmetic': {
    title: 'Стовпчикова арифметика',
    gradeBands: ['1-4'],
    subjects: ['math'],
    configSchemaSummary: '{ a: number, b: number, operator: "+"|"-" }',
  },
  'multiplication-array-lab': {
    title: 'Лабораторія множення і остачі',
    gradeBands: ['1-4', '5-6'],
    subjects: ['math'],
    configSchemaSummary: '{ mode: "all", initialRows: number, initialCols: number, targetProduct: number }',
  },
  'clock-calendar-money-ua': {
    title: 'Годинник, календар і решта',
    gradeBands: ['1-4', '5-6'],
    subjects: ['math'],
    configSchemaSummary: '{ mode: "all", startHour: number, startMinute: number, targetDurationMinutes: number }',
  },
  'number-line': {
    title: 'Числова променева вісь',
    gradeBands: ['1-4', '5-6'],
    subjects: ['math'],
    configSchemaSummary: '{ startNumber: number, addend: number, max: number }',
  },
  'place-value-abacus': {
    title: 'Соробан-рахівниця розрядів',
    gradeBands: ['1-4', '5-6'],
    subjects: ['math'],
    configSchemaSummary: '{ allowDecimals: boolean, initialValue: number, targetValue: number }',
  },
  'fraction-slicer': {
    title: 'Тренажер дробів',
    gradeBands: ['1-4', '5-6'],
    subjects: ['math'],
    configSchemaSummary: '{ targetNumerator: number, targetDenominator: number }',
  },
  'protractor-angle': {
    title: 'Інтерактивний транспортир',
    gradeBands: ['5-6', '7-9'],
    subjects: ['math', 'technology'],
    configSchemaSummary: '{ targetAngle: number, toleranceDegrees: number }',
  },
  'geoboard-area-lab': {
    title: 'Геоборд (площа і периметр)',
    gradeBands: ['5-6', '7-9'],
    subjects: ['math'],
    configSchemaSummary: '{ targetArea: number, unitLabel: "см" }',
  },
  'coordinate-plane': {
    title: 'Координатна площина',
    gradeBands: ['5-6', '7-9'],
    subjects: ['math', 'informatics'],
    configSchemaSummary: '{ targetPoint: { x: number, y: number } }',
  },
  'balance-physics': {
    title: 'Терези та рівняння',
    gradeBands: ['5-6', '7-9'],
    subjects: ['math', 'physics'],
    configSchemaSummary: '{ mode: "equation", leftConstant: number, unknownValue: number, targetSum: number, unitLabel: string }',
  },
  'number-line-scales': {
    title: 'Шкали й прилади (мензурка/термометр)',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['math', 'science', 'physics'],
    configSchemaSummary: '{ scaleType: "beaker"|"thermometer", min: number, max: number, step: number, initialValue: number, targetValue: number, unit: string }',
  },
  'geometry-cannon': {
    title: 'Геометричний балістичний кутомір',
    gradeBands: ['7-9'],
    subjects: ['math', 'physics'],
    configSchemaSummary: '{ targetDistanceMeters: number, toleranceMeters: number }',
  },
  'polyhedron-net-3d': {
    title: '3D-розгортки многогранників та об’єм',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['math', 'technology'],
    configSchemaSummary: '{ mode?: "euler"|"volume"|"all", shape: "cube"|"cuboid"|"prism"|"pyramid", a?: number, b?: number, c?: number, targetVolume?: number, requireSurfaceArea?: boolean }',
  },
  'matrix-determinant-lab': {
    title: 'Лабораторія матриць 2×2 / 3×3',
    gradeBands: ['10-12'],
    subjects: ['math', 'informatics'],
    configSchemaSummary: '{ size: 2|3, targetDet: number }',
  },
  'ballistic-trajectory': {
    title: 'Балістична траєкторія',
    gradeBands: ['7-9', '10-12'],
    subjects: ['physics', 'math'],
    configSchemaSummary: '{ targetDistanceMeters: number, toleranceMeters: number, gravity: number }',
  },
  'simple-machines-lab': {
    title: 'Прості механізми (важіль, блок)',
    gradeBands: ['5-6', '7-9'],
    subjects: ['physics', 'technology'],
    configSchemaSummary: '{ mode: "all", targetBalanced: true }',
  },
  'density-mass-lab': {
    title: 'Лабораторія густини ρ = m / V',
    gradeBands: ['5-6', '7-9'],
    subjects: ['physics', 'science'],
    configSchemaSummary: '{ targetDensity: number, tolerance: number }',
  },
  'circuit-flashlight': {
    title: 'Електричне коло і резистор',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['physics', 'technology'],
    configSchemaSummary: '{ sourceVoltage: number, ledDropVoltage: number, maxSafeCurrentMa: number, availableResistorsOhm: number[] }',
  },
  'optics-lens-lab': {
    title: 'Геометрична оптика (лінзи)',
    gradeBands: ['7-9', '10-12'],
    subjects: ['physics'],
    configSchemaSummary: '{ focalLengthCm: number, objectDistanceCm: number }',
  },
  'solar-orbit-phases': {
    title: 'Орбіта Землі та фази Місяця',
    gradeBands: ['5-6', '7-9'],
    subjects: ['science', 'physics'],
    configSchemaSummary: '{ mode: "both" }',
  },
  'eco-balance-sim': {
    title: 'Екологічний баланс',
    gradeBands: ['5-6', '7-9'],
    subjects: ['science', 'biology'],
    configSchemaSummary: '{ minStability: number }',
  },
  'punnett-genetics-lab': {
    title: 'Решітка Пеннета (генетика)',
    gradeBands: ['7-9', '10-12'],
    subjects: ['biology'],
    configSchemaSummary: '{ targetDominantPct: number }',
  },
  'phonetic-transcription': {
    title: 'Фонетична транскрипція',
    gradeBands: ['1-4', '5-6'],
    subjects: ['ukrainian'],
    configSchemaSummary: '{ word: string, targetSyllables: string, targetStressedIndex: number, targetTranscription: string, hideHelperNotes?: boolean }',
  },
  'morpheme-syntax-builder': {
    title: 'Конструктор морфем і синтаксису',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['ukrainian'],
    configSchemaSummary: '{ mode: "both"|"morpheme"|"syntax" }',
  },
  'thesis-outline-builder': {
    title: 'Конструктор тез-опор',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian', 'literature', 'history'],
    configSchemaSummary: '{ topic: string, cards: Array<{ id, role: "thesis"|"argument"|"fact"|"conclusion", text }> }',
  },
  'story-arc-composer': {
    title: 'Композиційна дуга твору та художні засоби',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['literature', 'ukrainian'],
    configSchemaSummary: '{ mode: "all"|"plot_arc"|"character_map"|"literary_devices", excerpts?: Array<{ id, quote, expectedDevice }> }',
  },
  'dialogue-phrase-builder': {
    title: 'Конструктор англійських реплік',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['foreign'],
    configSchemaSummary: '{ mode: "all", langCode: "en-US", verbKey: string }',
  },
  'timeline-compass-map': {
    title: 'Хронологія і компас',
    gradeBands: ['5-6', '7-9'],
    subjects: ['history'],
    configSchemaSummary: '{ mode: "timeline", events: string[] }',
  },
  'historical-atlas-bc-ad': {
    title: 'Лінія часу «до н. е. ↔ н. е.»',
    gradeBands: ['5-6', '7-9'],
    subjects: ['history'],
    configSchemaSummary: '{ mode: "both", kmPerUnit: number }',
  },
  'drag-sorter-protocol': {
    title: 'Сортувальник категорій і протоколів',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: ['cybersecurity', 'informatics', 'science', 'ukrainian', 'history'],
    configSchemaSummary: '{ mode: "baskets", baskets: Array<{id, label, symbol}>, items: Array<{id, text, targetBasketId}>, sandboxPalette?: "combine_theme"|"game_native", preserveProgressOnError?: boolean }',
  },
  'logic-gates-tracer': {
    title: 'Логічні вентилі AND/OR/XOR/NOT',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['informatics'],
    configSchemaSummary: '{ mode: "gates"|"tracer", gateType?: "AND"|"OR"|"XOR"|"NAND", targetGateOutput: 0|1 }',
  },
  'spreadsheet-formula-lab': {
    title: 'Електронні таблиці (=SUM / =IF)',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['informatics', 'math'],
    configSchemaSummary: '{ targetCell: string, expectedValue: number, requireFormula: boolean, lockedCells: string[], initialCells: Record<string,string> }',
  },
  'code-runner-lite': {
    title: 'Пісочниця JS/алгоритмів + trace()',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['informatics'],
    configSchemaSummary: '{ starterCode: string, expectedOutput: string, timeoutMs: number }',
  },
  'data-manipulator-xray': {
    title: 'Рентген графіків і маніпуляцій',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['cybersecurity', 'informatics', 'history', 'math'],
    configSchemaSummary: '{ headline, claimText, seriesLabels[], values[], truncatedMin, honestMin, maxVal, expectedTags[], tagOptions[] }',
  },
  'blueprint-projection-studio': {
    title: 'Креслення і розкрій деталі',
    gradeBands: ['5-6', '7-9'],
    subjects: ['technology', 'math'],
    configSchemaSummary: '{ mode: "all", initialProfile: string, initialL: number, initialW: number, initialH: number }',
  },
  'pixel-embroidery-grid': {
    title: 'Піксельна вишиванка й симетрія',
    gradeBands: ['1-4', '5-6'],
    subjects: ['art', 'math', 'informatics'],
    configSchemaSummary: '{ rows: number, cols: number, symmetry: "none"|"mirror_x"|"mirror_xy", targetMinActiveCells?: number }',
  },
  'color-perspective-studio': {
    title: 'Колір Іттена та перспектива',
    gradeBands: ['5-6', '7-9'],
    subjects: ['art'],
    configSchemaSummary: '{ mode: "color_mix"|"perspective"|"shading", targetColor?, targetHorizon?, targetVanishing?, targetLightAngle? }',
  },
  'music-sequencer-ear': {
    title: 'Музичний секвенсор і слух',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['music'],
    configSchemaSummary: '{ mode: "ear_melody"|"rhythm_grid", difficulty: "beginner"|"intermediate"|"advanced", scale: "pentatonic"|"major"|"minor", tempoBpm: number, targetNotes: string[] }',
  },
  'sandbox-game-bridge': {
    title: 'Міст зовнішніх і тематичних міні-ігор',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: ['all'],
    configSchemaSummary: '{ gameTitle?: string, targetScorePct?: number, sandboxPalette?: "combine_theme"|"game_native", preserveProgressOnError?: boolean, rounds?: Array<{ id, prompt, options[], correctIndex, hint? }> }',
  },
  'motion-kinematics-lab': {
    title: 'Тренажер задач на рух і швидкості',
    gradeBands: ['5-6', '7-9'],
    subjects: ['math', 'physics'],
    configSchemaSummary: '{ mode: "meeting"|"opposite"|"catch_up"|"all", initialV1, initialV2, initialDistanceKm, targetTimeH?, targetGapKm? }',
  },
  'percent-ratio-balance': {
    title: 'Відсотки, дроби та середнє арифметичне',
    gradeBands: ['5-6', '7-9'],
    subjects: ['math'],
    configSchemaSummary: '{ mode: "percent_bar"|"average"|"all", targetPercent?, targetAverage?, wholeValue? }',
  },
  'ortho-punctuation-lab': {
    title: 'Орфографія, наголоси й пунктуація',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['ukrainian'],
    configSchemaSummary: '{ mode: "orthogram"|"stress"|"punctuation"|"all", orthoItems?, stressItems?, punctuationItem? }',
  },
  'historical-sources-lab': {
    title: 'Історичні джерела, факти і століття',
    gradeBands: ['5-6', '7-9'],
    subjects: ['history'],
    configSchemaSummary: '{ mode: "sources_classify"|"fact_vs_judgment"|"century_timeline"|"all", sources?, statements?, yearChallenge? }',
  },
  'nature-phenomena-lab': {
    title: 'Природні явища, агрегатні стани й суміші',
    gradeBands: ['5-6', '7-9'],
    subjects: ['science', 'physics'],
    configSchemaSummary: '{ mode: "aggregate_states"|"water_cycle"|"mixture_separation"|"all", targetState?, mixtures? }',
  },
  'algo-grid-runner': {
    title: 'Візуальний виконавець алгоритмів на сітці',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['informatics'],
    configSchemaSummary: '{ cols?: number, rows?: number, start?: {x,y,dir}, target?: {x,y}, walls?: Array<{x,y}> }',
  },
};

export const ENGINE_PROMPT_SPECS: EnginePromptSpec[] = Object.entries(ENGINE_METADATA_MAP).map(
  ([engineId, meta]) => {
    const preset = ENGINE_CONFIG_PRESETS[engineId];
    return {
      engineId,
      title: meta.title,
      gradeBands: meta.gradeBands,
      subjects: meta.subjects,
      configSchemaSummary: meta.configSchemaSummary,
      presetInstruction: preset?.instruction || meta.title,
      presetConfig: preset?.config || {},
    };
  }
);
