import React from 'react';
import { EngineAdapter, EngineProps } from './adapter';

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
}

EngineRegistry.registerEngine({
  engineId: 'balance-physics',
  title: 'Інтерактивні Терези',
  description: 'Баланс ваги, порівняння величин та прості рівняння з X',
  component: BalancePhysicsEngine,
});

EngineRegistry.registerEngine({
  engineId: 'number-line',
  title: 'Числова Променева Вісь',
  description: 'Інтерактивні стрибки по числовій осі',
  component: NumberLineEngine,
});

EngineRegistry.registerEngine({
  engineId: 'number-line-scales',
  title: 'Шкали й Прилади (Термометр / Мензурка / Годинник)',
  description: 'Вимірювання на шкалах із ціною поділки та налаштування годинника',
  component: NumberLineScalesEngine,
});

EngineRegistry.registerEngine({
  engineId: 'measurement-scales',
  title: 'Вимірювальні Прилади (Alias)',
  description: 'Аліас рушія вимірювальних шкал',
  component: NumberLineScalesEngine,
});

EngineRegistry.registerEngine({
  engineId: 'drag-sorter-protocol',
  title: 'Сортувальник Категорій і Протоколів',
  description: 'Класифікація об’єктів по кошиках та впорядкування кроків безпеки',
  component: DragSorterProtocolEngine,
});

EngineRegistry.registerEngine({
  engineId: 'music-sequencer-ear',
  title: 'Музичний Секвенсор і Слух',
  description: 'Пентатоніка на Web Audio, відтворення мелодій на слух та конструктор ритму',
  component: MusicSequencerEarEngine,
});

EngineRegistry.registerEngine({
  engineId: 'color-perspective-studio',
  title: 'Студія Кольору та Перспективи',
  description: 'Коло Іттена, змішування відтінків, лінійна перспектива та світлотінь',
  component: ColorPerspectiveStudioEngine,
});

EngineRegistry.registerEngine({
  engineId: 'ballistic-trajectory',
  title: 'Універсальний Балістичний Рушій',
  description: 'Балістична симуляція з фізикою польоту, гравітацією, вітром та опором повітря',
  component: BallisticPhysicsEngine,
});

// Backward-compatible alias for YAML files referencing khortytsia-cannon
EngineRegistry.registerEngine({
  engineId: 'khortytsia-cannon',
  title: 'Балістичний Рушій (Legacy Alias)',
  description: 'Аліас універсального балістичного рушія',
  component: BallisticPhysicsEngine,
});

EngineRegistry.registerEngine({
  engineId: 'geometry-cannon',
  title: 'Геометричний Балістичний Кутомір',
  description: 'Розрахунок дальності та оптимального кута траєкторії',
  component: GeometryCannonEngine,
});

EngineRegistry.registerEngine({
  engineId: 'fraction-slicer',
  title: 'Тренажер Дробів (Нарізання часток)',
  description: 'Тактильне розбірання цілого на рівні дробові частки',
  component: FractionSlicerEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'protractor-angle',
  title: 'Інтерактивний Транспортир',
  description: 'Вимірювання та побудова кутів у геометрії',
  component: ProtractorAngleEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'coordinate-plane',
  title: 'Топографічна Координатна Сітка',
  description: 'Прокладання маршрутів за координатами (X, Y)',
  component: CoordinatePlaneEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'place-value-abacus',
  title: 'Тактильна Соробан-Рахівниця',
  description: 'Розклад натуральних та десяткових чисел на спицях розрядів',
  component: PlaceValueAbacusEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage 4: Completing 18 Base Engines ---
EngineRegistry.registerEngine({
  engineId: 'circuit-flashlight',
  title: 'Електричне Коло та Резистор',
  description: 'Закон Ома для Li-ion, резистора і захисту світлодіода від перегріву',
  component: CircuitFlashlightEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'timeline-compass-map',
  title: 'Хронологічна Стрічка і Компас',
  description: 'Офлайн-азимут сторін світу та впорядкування історичних дат',
  component: TimelineCompassMapEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'pixel-embroidery-grid',
  title: 'Піксельна Вишиванка і Симетрія',
  description: 'Побудова симетричного орнаменту та цифрове кодування рядків',
  component: PixelEmbroideryGridEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'thesis-outline-builder',
  title: 'Конструктор Текстів-Опор',
  description: 'Структурування конспекту: Теза → Аргумент → Факт → Висновок',
  component: ThesisOutlineBuilderEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'density-mass-lab',
  title: 'Лабораторія Густини і Маси',
  description: 'Дослідження ρ = m / V та плавучості тіл у мензурці',
  component: DensityMassLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'eco-balance-sim',
  title: 'Симулятор Екологічного Балансу',
  description: 'Баланс озеленення, водозбереження та чистої енергії',
  component: EcoBalanceSimEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage 4: Grades 1-12 Subject Engines ---
EngineRegistry.registerEngine({
  engineId: 'column-arithmetic',
  title: 'Стовпчикова Арифметика (1–4 класи)',
  description: 'Порозрядне додавання і віднімання в стовпчик із перенесенням та позикою',
  component: ColumnArithmeticEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'phonetic-transcription',
  title: 'Фонетична Транскрипція (Мова)',
  description: 'Поділ на склади, наголос та звукові фішки у квадратних дужках',
  component: PhoneticTranscriptionEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'polyhedron-net-3d',
  title: '3D-Розгортки Многогранників',
  description: 'Згортання 2D-сітки у 3D-тіло та формула Ейлера V − E + F = 2',
  component: PolyhedronNet3DEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'matrix-determinant-lab',
  title: 'Лабораторія Матриць (10–12 класи)',
  description: 'Інтерактивний розрахунок визначника детермінанта матриць 2×2 та 3×3',
  component: MatrixDeterminantLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'optics-lens-lab',
  title: 'Геометрична Оптика: Лінзи',
  description: 'Хід променів у збиральній та розсіювальній лінзах (1/F = 1/d + 1/f)',
  component: OpticsLensLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'punnett-genetics-lab',
  title: 'Решітка Пеннета (Генетика)',
  description: 'Схрещування алелів батьків та розщеплення фенотипів у відсотках',
  component: PunnettGeneticsLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'logic-gates-tracer',
  title: 'Логічні Вентилі та Трасувальник Коду',
  description: 'Цифрова логіка AND/OR/XOR/NOT та покроковий стек змінних',
  component: LogicGatesTracerEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage A: Completing 5th Grade Coverage ---
EngineRegistry.registerEngine({
  engineId: 'morpheme-syntax-builder',
  title: 'Конструктор Морфем і Синтаксису',
  description: 'Будова слова (префікс, корінь, суфікс, закінчення) та члени речення (.sem-*)',
  component: MorphemeSyntaxEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'geoboard-area-lab',
  title: 'Інтерактивний Геоборд (Площа і Периметр)',
  description: 'Побудова фігур на сітці кілочків та обчислення площі й периметра',
  component: GeoboardAreaLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'historical-atlas-bc-ad',
  title: 'Контурна Карта і Лінія Часу «до н. е. ↔ н. е.»',
  description: 'Шари карти, вимірювання масштабу та хронологія без нульового року',
  component: HistoricalAtlasBcAdEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'simple-machines-lab',
  title: 'Лабораторія Простих Механізмів',
  description: 'Важіль (правило моментів), нерухомий/рухомий блоки та похила площина',
  component: SimpleMachinesLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'solar-orbit-phases',
  title: 'Астрономічний Симулятор: Сонце, Земля і Місяць',
  description: 'День/ніч, пори року через нахил осі (23,5°), фази Місяця та затемнення',
  component: SolarOrbitPhasesEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage B: Elementary School (Grades 1-4) ---
EngineRegistry.registerEngine({
  engineId: 'multiplication-array-lab',
  title: 'Лабораторія Множення та Ділення з Остачею (2–4 кл.)',
  description: 'Прямокутні масиви плиток, розкладання площі та групування з остачею',
  component: MultiplicationArrayLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'clock-calendar-money-ua',
  title: 'Годинник, Календар і Побутові Розрахунки (1–4 кл.)',
  description: 'Тривалість подій на циферблаті, інтервали календаря та підрахунок решти',
  component: ClockCalendarMoneyEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Stage B: Technology, Foreign Languages & Literature ---
EngineRegistry.registerEngine({
  engineId: 'blueprint-projection-studio',
  title: 'Студія Креслення і Розкрою (Технології 5–9 кл.)',
  description: 'Три ортогональні проєкції деталі з прихованими лініями та економний розкрій листа',
  component: BlueprintProjectionStudioEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'dialogue-phrase-builder',
  title: 'Конструктор Діалогу і Граматичних Часів (Іноземні мови)',
  description: 'Порядок слів у репліках (+ / ? / −), узгодження часів і озвучення фраз',
  component: DialoguePhraseBuilderEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'story-arc-composer',
  title: 'Композиційна Дуга Твору і Карта Персонажів (Література)',
  description: 'Сюжетна крива (експозиція → кульмінація → розв’язка) та зв’язки між героями',
  component: StoryArcComposerEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Modern Stage 3: Lite Sandboxes ---
EngineRegistry.registerEngine({
  engineId: 'spreadsheet-formula-lab',
  title: 'Тренажер Електронних Таблиць (=SUM / =AVERAGE / =IF)',
  description: 'Інтерактивна сітка A1:E6 з живим перерахунком безпечних формул бюджету й даних',
  component: SpreadsheetFormulaLabEngine as unknown as React.ComponentType<EngineProps>,
});

EngineRegistry.registerEngine({
  engineId: 'code-runner-lite',
  title: 'Пісочниця Алгоритмів і JS (Web Worker)',
  description: 'Ізольоване виконання коду з таймаутом 1000 мс та інспектором змінних trace()',
  component: CodeRunnerLiteEngine as unknown as React.ComponentType<EngineProps>,
});

// --- Modern Stage 4: Critical & Data Literacy ---
EngineRegistry.registerEngine({
  engineId: 'data-manipulator-xray',
  title: 'Рентген Даних і Медіаманіпуляцій',
  description: 'Викриття обрізаних осей Y, малої вибірки n та логічних хиб на графіках і новинах',
  component: DataManipulatorXrayEngine as unknown as React.ComponentType<EngineProps>,
});
