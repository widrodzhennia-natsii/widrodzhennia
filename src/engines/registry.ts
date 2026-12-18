import React from 'react';
import { EngineAdapter, EngineProps } from './adapter';
import {
  EducationDomainId,
  getDomainFallbackEngineSubjects,
} from '../core/curriculum/educationSubjectCatalog';
import { canonicalizeSubjectKey } from '../core/pedagogy/subjectIdentity';

function lazyEngine<T extends Record<string, any>>(
  loader: () => Promise<T>,
  exportName: keyof T
): React.ComponentType<EngineProps> {
  return React.lazy(() =>
    loader().then((m) => ({
      default: m[exportName] as unknown as React.ComponentType<EngineProps>,
    }))
  );
}

const BalancePhysicsEngine = lazyEngine(
  () => import('./balance-physics/BalancePhysicsEngine'),
  'BalancePhysicsEngine'
);
const NumberLineEngine = lazyEngine(
  () => import('./number-line/NumberLineEngine'),
  'NumberLineEngine'
);
const BallisticPhysicsEngine = lazyEngine(
  () => import('./ballistic-physics/BallisticPhysicsEngine'),
  'BallisticPhysicsEngine'
);
const GeometryCannonEngine = lazyEngine(
  () => import('./geometry-cannon/GeometryCannonEngine'),
  'GeometryCannonEngine'
);
const FractionSlicerEngine = lazyEngine(
  () => import('./fraction-slicer/FractionSlicerEngine'),
  'FractionSlicerEngine'
);
const ProtractorAngleEngine = lazyEngine(
  () => import('./protractor-angle/ProtractorAngleEngine'),
  'ProtractorAngleEngine'
);
const CoordinatePlaneEngine = lazyEngine(
  () => import('./coordinate-plane/CoordinatePlaneEngine'),
  'CoordinatePlaneEngine'
);
const PlaceValueAbacusEngine = lazyEngine(
  () => import('./place-value-abacus/PlaceValueAbacusEngine'),
  'PlaceValueAbacusEngine'
);
const NumberLineScalesEngine = lazyEngine(
  () => import('./number-line-scales/NumberLineScalesEngine'),
  'NumberLineScalesEngine'
);
const DragSorterProtocolEngine = lazyEngine(
  () => import('./drag-sorter-protocol/DragSorterProtocolEngine'),
  'DragSorterProtocolEngine'
);
const MusicSequencerEarEngine = lazyEngine(
  () => import('./music-sequencer-ear/MusicSequencerEarEngine'),
  'MusicSequencerEarEngine'
);
const ColorPerspectiveStudioEngine = lazyEngine(
  () => import('./color-perspective-studio/ColorPerspectiveStudioEngine'),
  'ColorPerspectiveStudioEngine'
);
const CircuitFlashlightEngine = lazyEngine(
  () => import('./circuit-flashlight/CircuitFlashlightEngine'),
  'CircuitFlashlightEngine'
);
const TimelineCompassMapEngine = lazyEngine(
  () => import('./timeline-compass-map/TimelineCompassMapEngine'),
  'TimelineCompassMapEngine'
);
const PixelEmbroideryGridEngine = lazyEngine(
  () => import('./pixel-embroidery-grid/PixelEmbroideryGridEngine'),
  'PixelEmbroideryGridEngine'
);
const ThesisOutlineBuilderEngine = lazyEngine(
  () => import('./base-extension/BaseExtensionEngines'),
  'ThesisOutlineBuilderEngine'
);
const DensityMassLabEngine = lazyEngine(
  () => import('./base-extension/BaseExtensionEngines'),
  'DensityMassLabEngine'
);
const EcoBalanceSimEngine = lazyEngine(
  () => import('./base-extension/BaseExtensionEngines'),
  'EcoBalanceSimEngine'
);
const ColumnArithmeticEngine = lazyEngine(
  () => import('./curriculum-1-12/ColumnArithmeticEngine'),
  'ColumnArithmeticEngine'
);
const PhoneticTranscriptionEngine = lazyEngine(
  () => import('./curriculum-1-12/PhoneticTranscriptionEngine'),
  'PhoneticTranscriptionEngine'
);
const PolyhedronNet3DEngine = lazyEngine(
  () => import('./curriculum-1-12/PolyhedronNet3DEngine'),
  'PolyhedronNet3DEngine'
);
const MatrixDeterminantLabEngine = lazyEngine(
  () => import('./curriculum-1-12/MatrixDeterminantLabEngine'),
  'MatrixDeterminantLabEngine'
);
const OpticsLensLabEngine = lazyEngine(
  () => import('./curriculum-1-12/OpticsLensLabEngine'),
  'OpticsLensLabEngine'
);
const PunnettGeneticsLabEngine = lazyEngine(
  () => import('./curriculum-1-12/PunnettGeneticsLabEngine'),
  'PunnettGeneticsLabEngine'
);
const LogicGatesTracerEngine = lazyEngine(
  () => import('./curriculum-1-12/LogicGatesTracerEngine'),
  'LogicGatesTracerEngine'
);
const MorphemeSyntaxEngine = lazyEngine(
  () => import('./morpheme-syntax/MorphemeSyntaxEngine'),
  'MorphemeSyntaxEngine'
);
const GeoboardAreaLabEngine = lazyEngine(
  () => import('./geoboard-area/GeoboardAreaLabEngine'),
  'GeoboardAreaLabEngine'
);
const HistoricalAtlasBcAdEngine = lazyEngine(
  () => import('./historical-atlas/HistoricalAtlasBcAdEngine'),
  'HistoricalAtlasBcAdEngine'
);
const SimpleMachinesLabEngine = lazyEngine(
  () => import('./simple-machines/SimpleMachinesLabEngine'),
  'SimpleMachinesLabEngine'
);
const SolarOrbitPhasesEngine = lazyEngine(
  () => import('./solar-orbit/SolarOrbitPhasesEngine'),
  'SolarOrbitPhasesEngine'
);
const MultiplicationArrayLabEngine = lazyEngine(
  () => import('./multiplication-array/MultiplicationArrayLabEngine'),
  'MultiplicationArrayLabEngine'
);
const ClockCalendarMoneyEngine = lazyEngine(
  () => import('./clock-calendar-money/ClockCalendarMoneyEngine'),
  'ClockCalendarMoneyEngine'
);
const BlueprintProjectionStudioEngine = lazyEngine(
  () => import('./blueprint-projection/BlueprintProjectionStudioEngine'),
  'BlueprintProjectionStudioEngine'
);
const DialoguePhraseBuilderEngine = lazyEngine(
  () => import('./dialogue-phrase/DialoguePhraseBuilderEngine'),
  'DialoguePhraseBuilderEngine'
);
const StoryArcComposerEngine = lazyEngine(
  () => import('./story-arc/StoryArcComposerEngine'),
  'StoryArcComposerEngine'
);
const SpreadsheetFormulaLabEngine = lazyEngine(
  () => import('./lite-sandbox/SpreadsheetFormulaLabEngine'),
  'SpreadsheetFormulaLabEngine'
);
const CodeRunnerLiteEngine = lazyEngine(
  () => import('./lite-sandbox/CodeRunnerLiteEngine'),
  'CodeRunnerLiteEngine'
);
const DataManipulatorXrayEngine = lazyEngine(
  () => import('./critical-literacy/DataManipulatorXrayEngine'),
  'DataManipulatorXrayEngine'
);
const SandboxGameBridgeEngine = lazyEngine(
  () => import('./sandbox-bridge/SandboxGameBridgeEngine'),
  'SandboxGameBridgeEngine'
);
const MotionKinematicsLabEngine = lazyEngine(
  () => import('./motion-kinematics/MotionKinematicsLabEngine'),
  'MotionKinematicsLabEngine'
);
const PercentRatioBalanceEngine = lazyEngine(
  () => import('./percent-ratio/PercentRatioBalanceEngine'),
  'PercentRatioBalanceEngine'
);
const OrthoPunctuationLabEngine = lazyEngine(
  () => import('./ortho-punctuation/OrthoPunctuationLabEngine'),
  'OrthoPunctuationLabEngine'
);
const HistoricalSourcesLabEngine = lazyEngine(
  () => import('./historical-sources/HistoricalSourcesLabEngine'),
  'HistoricalSourcesLabEngine'
);
const NaturePhenomenaLabEngine = lazyEngine(
  () => import('./nature-phenomena/NaturePhenomenaLabEngine'),
  'NaturePhenomenaLabEngine'
);
const AlgoGridRunnerEngine = lazyEngine(
  () => import('./algo-grid-runner/AlgoGridRunnerEngine'),
  'AlgoGridRunnerEngine'
);

const GRADES_1_4 = [1, 2, 3, 4];
const GRADES_1_6 = [1, 2, 3, 4, 5, 6];
const GRADES_5_9 = [5, 6, 7, 8, 9];
const GRADES_5_12 = [5, 6, 7, 8, 9, 10, 11, 12];
const GRADES_7_12 = [7, 8, 9, 10, 11, 12];
const GRADES_1_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export class EngineRegistry {
  private static registry = new Map<string, EngineAdapter>();

  public static registerEngine(adapter: EngineAdapter): void {
    this.registry.set(adapter.engineId, adapter);
  }

  public static getEngine(engineId: string): EngineAdapter | undefined {
    return this.registry.get(engineId);
  }

  public static hasEngine(engineId: string): boolean {
    return this.registry.has(engineId);
  }

  public static getComponent(engineId: string): React.ComponentType<EngineProps> | null {
    const adapter = this.getEngine(engineId);
    return adapter ? adapter.component : null;
  }

  public static getAllEngines(): EngineAdapter[] {
    return Array.from(this.registry.values());
  }

  public static getEnginesBySubjectAndGrade(
    subjectKey: string,
    gradeNum: number
  ): EngineAdapter[] {
    const canon = canonicalizeSubjectKey(subjectKey);
    const all = this.getAllEngines().filter(
      (eng) => eng.engineId !== 'measurement-scales' && eng.engineId !== 'khortytsia-cannon'
    );
    return all.filter((eng) => {
      const meta = eng.meta;
      if (!meta) return true;
      const gradeOk =
        !Number.isFinite(gradeNum) ||
        gradeNum <= 0 ||
        meta.grades.includes(gradeNum);
      const subjectOk =
        canon === 'all' ||
        canon === 'general' ||
        meta.subjects.includes('*') ||
        meta.subjects.includes(canon);
      return gradeOk && subjectOk;
    });
  }

  public static getRecommendedEnginesWithFallbacks(
    subjectKey: string,
    gradeNum: number,
    subjectDomain?: EducationDomainId
  ): {
    engines: EngineAdapter[];
    matchScope: 'exact' | 'domain_fallback' | 'grade_only';
  } {
    const canon = canonicalizeSubjectKey(subjectKey);
    const all = this.getAllEngines().filter(
      (eng) => eng.engineId !== 'measurement-scales' && eng.engineId !== 'khortytsia-cannon'
    );
    const gradeMatches = all.filter((eng) => {
      const meta = eng.meta;
      if (!meta) return true;
      return !Number.isFinite(gradeNum) || gradeNum <= 0 || meta.grades.includes(gradeNum);
    });

    if (canon === 'all' || canon === 'general') {
      return { engines: gradeMatches, matchScope: 'grade_only' };
    }

    const exact = gradeMatches.filter(
      (eng) => eng.meta && eng.meta.subjects.includes(canon)
    );
    if (exact.length > 0) {
      return { engines: exact, matchScope: 'exact' };
    }

    const fallbackSubjects = getDomainFallbackEngineSubjects(subjectKey, subjectDomain);
    const domainMatches = gradeMatches.filter(
      (eng) =>
        eng.meta &&
        (eng.meta.subjects.some((s) => fallbackSubjects.includes(s)) ||
          eng.meta.subjects.includes('*'))
    );
    if (domainMatches.length > 0) {
      return { engines: domainMatches, matchScope: 'domain_fallback' };
    }

    return { engines: gradeMatches, matchScope: 'grade_only' };
  }
}

EngineRegistry.registerEngine({
  engineId: 'balance-physics',
  title: 'Інтерактивні Терези',
  description: 'Баланс ваги, порівняння величин та прості рівняння з X',
  meta: {
    role: 'practice_verify',
    subjects: ['math', 'physics'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: BalancePhysicsEngine,
});

EngineRegistry.registerEngine({
  engineId: 'number-line',
  title: 'Числова Променева Вісь',
  description: 'Інтерактивні стрибки по числовій осі',
  meta: {
    role: 'practice_verify',
    subjects: ['math'],
    grades: GRADES_1_6,
    requiredConfigKeys: ['startNumber', 'addend'],
  },
  component: NumberLineEngine,
});

EngineRegistry.registerEngine({
  engineId: 'number-line-scales',
  title: 'Шкали й Прилади (Термометр / Мензурка / Годинник)',
  description: 'Вимірювання на шкалах із ціною поділки та налаштування годинника',
  meta: {
    role: 'practice_verify',
    subjects: ['math', 'science', 'physics'],
    grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    requiredConfigKeys: ['scaleType', 'targetValue'],
  },
  component: NumberLineScalesEngine,
});

EngineRegistry.registerEngine({
  engineId: 'measurement-scales',
  title: 'Вимірювальні Прилади (Alias)',
  description: 'Аліас рушія вимірювальних шкал',
  meta: {
    role: 'practice_verify',
    subjects: ['math', 'science', 'physics'],
    grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  },
  component: NumberLineScalesEngine,
});

EngineRegistry.registerEngine({
  engineId: 'drag-sorter-protocol',
  title: 'Сортувальник Категорій і Протоколів',
  description: 'Класифікація об’єктів по кошиках та впорядкування кроків безпеки',
  meta: {
    role: 'practice_verify',
    subjects: ['cybersecurity', 'informatics', 'science', 'ukrainian', 'history'],
    grades: GRADES_1_12,
    requiredConfigKeys: ['mode'],
  },
  component: DragSorterProtocolEngine,
});

EngineRegistry.registerEngine({
  engineId: 'music-sequencer-ear',
  title: 'Музичний Секвенсор і Слух',
  description: 'Пентатоніка на Web Audio, відтворення мелодій на слух та конструктор ритму',
  meta: {
    role: 'canvas_game',
    subjects: ['music'],
    grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    requiredConfigKeys: ['mode'],
  },
  component: MusicSequencerEarEngine,
});

EngineRegistry.registerEngine({
  engineId: 'color-perspective-studio',
  title: 'Студія Кольору та Перспективи',
  description: 'Коло Іттена, змішування відтінків, лінійна перспектива та світлотінь',
  meta: {
    role: 'practice_verify',
    subjects: ['art', 'technology'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: ColorPerspectiveStudioEngine,
});

EngineRegistry.registerEngine({
  engineId: 'ballistic-trajectory',
  title: 'Універсальний Балістичний Рушій',
  description: 'Балістична симуляція з фізикою польоту, гравітацією, вітром та опором повітря',
  meta: {
    role: 'canvas_game',
    subjects: ['physics', 'math', 'history'],
    grades: GRADES_5_12,
    requiredConfigKeys: ['targetDistanceMeters'],
  },
  component: BallisticPhysicsEngine,
});

// Backward-compatible alias for YAML files referencing khortytsia-cannon
EngineRegistry.registerEngine({
  engineId: 'khortytsia-cannon',
  title: 'Балістичний Рушій (Legacy Alias)',
  description: 'Аліас універсального балістичного рушія',
  meta: {
    role: 'canvas_game',
    subjects: ['physics', 'math', 'history'],
    grades: GRADES_5_12,
  },
  component: BallisticPhysicsEngine,
});

EngineRegistry.registerEngine({
  engineId: 'geometry-cannon',
  title: 'Геометричний Балістичний Кутомір',
  description: 'Розрахунок дальності та оптимального кута траєкторії',
  meta: {
    role: 'canvas_game',
    subjects: ['math', 'physics'],
    grades: GRADES_7_12,
    requiredConfigKeys: ['targetDistanceMeters'],
  },
  component: GeometryCannonEngine,
});

EngineRegistry.registerEngine({
  engineId: 'fraction-slicer',
  title: 'Тренажер Дробів (Нарізання часток)',
  description: 'Тактильне розбірання цілого на рівні дробові частки',
  meta: {
    role: 'practice_verify',
    subjects: ['math'],
    grades: GRADES_1_6,
    requiredConfigKeys: ['targetNumerator', 'targetDenominator'],
  },
  component: FractionSlicerEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'protractor-angle',
  title: 'Інтерактивний Транспортир',
  description: 'Вимірювання та побудова кутів у геометрії',
  meta: {
    role: 'practice_verify',
    subjects: ['math', 'technology'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['targetAngle'],
  },
  component: ProtractorAngleEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'coordinate-plane',
  title: 'Топографічна Координатна Сітка',
  description: 'Прокладання маршрутів за координатами (X, Y)',
  meta: {
    role: 'practice_verify',
    subjects: ['math', 'informatics'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['targetPoint'],
  },
  component: CoordinatePlaneEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'place-value-abacus',
  title: 'Тактильна Соробан-Рахівниця',
  description: 'Розклад натуральних та десяткових чисел на спицях розрядів',
  meta: {
    role: 'practice_verify',
    subjects: ['math'],
    grades: GRADES_1_6,
    requiredConfigKeys: ['targetValue'],
  },
  component: PlaceValueAbacusEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage 4: Completing 18 Base Engines ---
EngineRegistry.registerEngine({
  engineId: 'circuit-flashlight',
  title: 'Електричне Коло та Резистор',
  description: 'Закон Ома для Li-ion, резистора і захисту світлодіода від перегріву',
  meta: {
    role: 'practice_verify',
    subjects: ['physics', 'technology'],
    grades: GRADES_5_12,
    requiredConfigKeys: ['sourceVoltage', 'maxSafeCurrentMa'],
  },
  component: CircuitFlashlightEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'timeline-compass-map',
  title: 'Хронологічна Стрічка і Компас',
  description: 'Офлайн-азимут сторін світу та впорядкування історичних дат',
  meta: {
    role: 'practice_verify',
    subjects: ['history', 'science'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: TimelineCompassMapEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'pixel-embroidery-grid',
  title: 'Піксельна Вишиванка і Симетрія',
  description: 'Побудова симетричного орнаменту та цифрове кодування рядків',
  meta: {
    role: 'canvas_game',
    subjects: ['art', 'math', 'informatics'],
    grades: GRADES_1_6,
    requiredConfigKeys: ['rows', 'cols'],
  },
  component: PixelEmbroideryGridEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'thesis-outline-builder',
  title: 'Конструктор Текстів-Опор',
  description: 'Структурування конспекту: Теза → Аргумент → Факт → Висновок',
  meta: {
    role: 'practice_verify',
    subjects: ['ukrainian', 'literature', 'history'],
    grades: GRADES_5_12,
    requiredConfigKeys: ['cards'],
  },
  component: ThesisOutlineBuilderEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'density-mass-lab',
  title: 'Лабораторія Густини і Маси',
  description: 'Дослідження ρ = m / V та плавучості тіл у мензурці',
  meta: {
    role: 'practice_verify',
    subjects: ['physics', 'science'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['targetDensity'],
  },
  component: DensityMassLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'eco-balance-sim',
  title: 'Симулятор Екологічного Балансу',
  description: 'Баланс озеленення, водозбереження та чистої енергії',
  meta: {
    role: 'canvas_game',
    subjects: ['science', 'biology'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['minStability'],
  },
  component: EcoBalanceSimEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage 4: Grades 1-12 Subject Engines ---
EngineRegistry.registerEngine({
  engineId: 'column-arithmetic',
  title: 'Стовпчикова Арифметика (1–4 класи)',
  description: 'Порозрядне додавання і віднімання в стовпчик із перенесенням та позикою',
  meta: {
    role: 'practice_verify',
    subjects: ['math'],
    grades: GRADES_1_4,
    requiredConfigKeys: ['a', 'b', 'operator'],
  },
  component: ColumnArithmeticEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'phonetic-transcription',
  title: 'Фонетична Транскрипція (Мова)',
  description: 'Поділ на склади, наголос та звукові фішки у квадратних дужках',
  meta: {
    role: 'practice_verify',
    subjects: ['ukrainian'],
    grades: GRADES_1_6,
    requiredConfigKeys: ['word', 'targetSyllables'],
  },
  component: PhoneticTranscriptionEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'polyhedron-net-3d',
  title: '3D-Розгортки Многогранників і Об’єм',
  description: 'Згортання 2D-сітки у 3D-тіло, формула Ейлера V − E + F = 2 та об’єм V = a·b·c',
  meta: {
    role: 'practice_verify',
    subjects: ['math', 'technology'],
    grades: GRADES_5_12,
    requiredConfigKeys: ['shape'],
  },
  component: PolyhedronNet3DEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'matrix-determinant-lab',
  title: 'Лабораторія Матриць (10–12 класи)',
  description: 'Інтерактивний розрахунок визначника детермінанта матриць 2×2 та 3×3',
  meta: {
    role: 'practice_verify',
    subjects: ['math', 'informatics'],
    grades: [10, 11, 12],
    requiredConfigKeys: ['size', 'targetDet'],
  },
  component: MatrixDeterminantLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'optics-lens-lab',
  title: 'Геометрична Оптика: Лінзи',
  description: 'Хід променів у збиральній та розсіювальній лінзах (1/F = 1/d + 1/f)',
  meta: {
    role: 'practice_verify',
    subjects: ['physics'],
    grades: GRADES_7_12,
    requiredConfigKeys: ['focalLengthCm'],
  },
  component: OpticsLensLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'punnett-genetics-lab',
  title: 'Решітка Пеннета (Генетика)',
  description: 'Схрещування алелів батьків та розщеплення фенотипів у відсотках',
  meta: {
    role: 'practice_verify',
    subjects: ['biology', 'science'],
    grades: GRADES_7_12,
    requiredConfigKeys: ['targetDominantPct'],
  },
  component: PunnettGeneticsLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'logic-gates-tracer',
  title: 'Логічні Вентилі та Трасувальник Коду',
  description: 'Цифрова логіка AND/OR/XOR/NOT та покроковий стек змінних',
  meta: {
    role: 'practice_verify',
    subjects: ['informatics'],
    grades: GRADES_5_12,
    requiredConfigKeys: ['mode', 'targetGateOutput'],
  },
  component: LogicGatesTracerEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage A: Completing 5th Grade Coverage ---
EngineRegistry.registerEngine({
  engineId: 'morpheme-syntax-builder',
  title: 'Конструктор Морфем і Синтаксису',
  description: 'Будова слова (префікс, корінь, суфікс, закінчення) та члени речення (.sem-*)',
  meta: {
    role: 'practice_verify',
    subjects: ['ukrainian'],
    grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    requiredConfigKeys: ['mode'],
  },
  component: MorphemeSyntaxEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'geoboard-area-lab',
  title: 'Інтерактивний Геоборд (Площа і Периметр)',
  description: 'Побудова фігур на сітці кілочків та обчислення площі й периметра',
  meta: {
    role: 'practice_verify',
    subjects: ['math'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['targetArea'],
  },
  component: GeoboardAreaLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'historical-atlas-bc-ad',
  title: 'Контурна Карта і Лінія Часу «до н. е. ↔ н. е.»',
  description: 'Шари карти, вимірювання масштабу та хронологія без нульового року',
  meta: {
    role: 'practice_verify',
    subjects: ['history'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: HistoricalAtlasBcAdEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'simple-machines-lab',
  title: 'Лабораторія Простих Механізмів',
  description: 'Важіль (правило моментів), нерухомий/рухомий блоки та похила площина',
  meta: {
    role: 'practice_verify',
    subjects: ['physics', 'technology'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: SimpleMachinesLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'solar-orbit-phases',
  title: 'Астрономічний Симулятор: Сонце, Земля і Місяць',
  description: 'День/ніч, пори року через нахил осі (23,5°), фази Місяця та затемнення',
  meta: {
    role: 'canvas_game',
    subjects: ['science', 'physics'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: SolarOrbitPhasesEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage B: Elementary School (Grades 1-4) ---
EngineRegistry.registerEngine({
  engineId: 'multiplication-array-lab',
  title: 'Лабораторія Множення та Ділення з Остачею (2–4 кл.)',
  description: 'Прямокутні масиви плиток, розкладання площі та групування з остачею',
  meta: {
    role: 'practice_verify',
    subjects: ['math'],
    grades: GRADES_1_6,
    requiredConfigKeys: ['mode'],
  },
  component: MultiplicationArrayLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'clock-calendar-money-ua',
  title: 'Годинник, Календар і Побутові Розрахунки (1–4 кл.)',
  description: 'Тривалість подій на циферблаті, інтервали календаря та підрахунок решти',
  meta: {
    role: 'practice_verify',
    subjects: ['math'],
    grades: GRADES_1_6,
    requiredConfigKeys: ['mode'],
  },
  component: ClockCalendarMoneyEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage B: Technology, Foreign Languages & Literature ---
EngineRegistry.registerEngine({
  engineId: 'blueprint-projection-studio',
  title: 'Студія Креслення і Розкрою (Технології 5–9 кл.)',
  description: 'Три ортогональні проєкції деталі з прихованими лініями та економний розкрій листа',
  meta: {
    role: 'practice_verify',
    subjects: ['technology', 'math'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: BlueprintProjectionStudioEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'dialogue-phrase-builder',
  title: 'Конструктор Діалогу, Лексики та Часів (Іноземні мови)',
  description: 'Порядок слів у репліках (+ / ? / −), пари слово↔переклад, узгодження часів і озвучення фраз',
  meta: {
    role: 'practice_verify',
    subjects: ['foreign'],
    grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    requiredConfigKeys: ['mode'],
  },
  component: DialoguePhraseBuilderEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'story-arc-composer',
  title: 'Композиційна Дуга, Герої та Художні Засоби (Література)',
  description: 'Сюжетна крива, карта зв’язків героїв та аналіз епітетів, порівнянь і метафор',
  meta: {
    role: 'practice_verify',
    subjects: ['literature', 'ukrainian'],
    grades: GRADES_5_12,
    requiredConfigKeys: ['mode'],
  },
  component: StoryArcComposerEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Modern Stage 3: Lite Sandboxes ---
EngineRegistry.registerEngine({
  engineId: 'spreadsheet-formula-lab',
  title: 'Тренажер Електронних Таблиць (=SUM / =AVERAGE / =IF)',
  description: 'Інтерактивна сітка A1:E6 з живим перерахунком безпечних формул бюджету й даних',
  meta: {
    role: 'practice_verify',
    subjects: ['informatics', 'math'],
    grades: GRADES_5_12,
    requiredConfigKeys: ['targetCell', 'expectedValue'],
  },
  component: SpreadsheetFormulaLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'code-runner-lite',
  title: 'Пісочниця Алгоритмів і JS (Web Worker)',
  description: 'Ізольоване виконання коду з таймаутом 1000 мс та інспектором змінних trace()',
  meta: {
    role: 'practice_verify',
    subjects: ['informatics'],
    grades: GRADES_5_12,
    requiredConfigKeys: ['starterCode', 'expectedOutput'],
  },
  component: CodeRunnerLiteEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Modern Stage 4: Critical & Data Literacy ---
EngineRegistry.registerEngine({
  engineId: 'data-manipulator-xray',
  title: 'Рентген Даних і Медіаманіпуляцій',
  description: 'Викриття обрізаних осей Y, малої вибірки n та логічних хиб на графіках і новинах',
  meta: {
    role: 'practice_verify',
    subjects: ['cybersecurity', 'informatics', 'history', 'math'],
    grades: GRADES_5_12,
    requiredConfigKeys: ['headline', 'values'],
  },
  component: DataManipulatorXrayEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Combine v3 Stage 2: Sandbox Bridge & Grade 5 Complete Coverage ---
EngineRegistry.registerEngine({
  engineId: 'sandbox-game-bridge',
  title: 'Міст Міні-ігор Комбайна (Sandbox Game Bridge)',
  description: 'Спеціальний ігровий контейнер із підхопленням теми комбайна та перемикачем щадної палітри',
  meta: {
    role: 'sandbox_game',
    subjects: ['*'],
    grades: GRADES_1_12,
    requiredConfigKeys: [],
  },
  component: SandboxGameBridgeEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'motion-kinematics-lab',
  title: 'Тренажер Задач на Рух і Швидкості (S = v·t)',
  description: 'Зустрічний рух, у протилежних напрямках та навздогін на анімованій трасі-канвасі',
  meta: {
    role: 'canvas_game',
    subjects: ['math', 'physics'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: MotionKinematicsLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'percent-ratio-balance',
  title: 'Відсотки, Дроби та Середнє Арифметичне',
  description: 'Наочна сітка 10×10 зв’язку дріб ↔ десятковий ↔ відсоток та балансувальник середнього',
  meta: {
    role: 'practice_verify',
    subjects: ['math'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: PercentRatioBalanceEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'ortho-punctuation-lab',
  title: 'Лабораторія Орфографії, Наголосу та Пунктуації',
  description: 'Тренування сумнівних літер, наголосів у словах і розділових знаків при однорідних членах/діалогах',
  meta: {
    role: 'practice_verify',
    subjects: ['ukrainian'],
    grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    requiredConfigKeys: ['mode'],
  },
  component: OrthoPunctuationLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'historical-sources-lab',
  title: 'Лабораторія Історичних Джерел і Століть',
  description: 'Класифікація речових/писемних/усних джерел, факт vs судження та римські століття',
  meta: {
    role: 'practice_verify',
    subjects: ['history'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: HistoricalSourcesLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'nature-phenomena-lab',
  title: 'Лабораторія Природних Явищ і Речовин',
  description: 'Молекулярна симуляція агрегатних станів, кругообіг води та способи розділення сумішей',
  meta: {
    role: 'canvas_game',
    subjects: ['science', 'physics'],
    grades: GRADES_5_9,
    requiredConfigKeys: ['mode'],
  },
  component: NaturePhenomenaLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'algo-grid-runner',
  title: 'Візуальний Виконавець Алгоритмів (5 клас)',
  description: 'Блоки команд «Вперед / Поворот / Цикл 2× / Якщо стіна» на інтерактивній сітці-лабіринті',
  meta: {
    role: 'canvas_game',
    subjects: ['informatics'],
    grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    requiredConfigKeys: [],
  },
  component: AlgoGridRunnerEngine as unknown as React.ComponentType<EngineProps>,
});
