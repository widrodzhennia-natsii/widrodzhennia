export interface EngineConfigPreset {
  instruction: string;
  config: Record<string, any>;
}

export const ENGINE_CONFIG_PRESETS: Record<string, EngineConfigPreset> = {
  'number-line-scales': {
    instruction: 'Налийте у мензурку рівно 140 мл води (ціна поділки — 20 мл).',
    config: {
      scaleType: 'beaker',
      min: 0,
      max: 200,
      step: 20,
      initialValue: 40,
      targetValue: 140,
      unit: 'мл',
    },
  },
  'drag-sorter-protocol': {
    instruction: 'Розподіліть приклади на безпечні та підозрілі.',
    config: {
      mode: 'baskets',
      baskets: [
        { id: 'safe', label: 'Безпечно', symbol: '●' },
        { id: 'risk', label: 'Загроза', symbol: '▲' },
      ],
      items: [
        { id: 'i1', text: 'Офіційний шкільний портал', targetBasketId: 'safe' },
        { id: 'i2', text: 'Прохання ввести PIN-код картки', targetBasketId: 'risk' },
      ],
    },
  },
  'place-value-abacus': {
    instruction: 'Виставте на рахівниці десятковий дріб 12,45.',
    config: { allowDecimals: true, initialValue: 0, targetValue: 12.45 },
  },
  'balance-physics': {
    instruction: 'Знайдіть невідоме X, зрівноваживши обидві шальки терезів.',
    config: { mode: 'equation', leftConstant: 7, unknownValue: 15, targetSum: 22, unitLabel: 'од.' },
  },
  'fraction-slicer': {
    instruction: 'Зафарбуйте рівно 3/4 цілого.',
    config: { targetNumerator: 3, targetDenominator: 4 },
  },
  'number-line': {
    instruction: 'Виконайте додавання стрибком на числовому промені.',
    config: { startNumber: 4, addend: 7, max: 20 },
  },
  'protractor-angle': {
    instruction: 'Побудуйте гострий кут 45°.',
    config: { targetAngle: 45, toleranceDegrees: 3 },
  },
  'coordinate-plane': {
    instruction: 'Позначте точку A(4; 3) на координатній площині.',
    config: { targetPoint: { x: 4, y: 3 } },
  },
  'ballistic-trajectory': {
    instruction: 'Налаштуйте кут і заряд для влучання в ціль.',
    config: { targetDistanceMeters: 420, toleranceMeters: 40, gravity: 9.81 },
  },
  'geometry-cannon': {
    instruction: 'Підберіть оптимальний кут запуску.',
    config: { targetDistanceMeters: 350, toleranceMeters: 35 },
  },
  'music-sequencer-ear': {
    instruction: 'Послухайте мелодію та відтворіть її на звуковій панелі.',
    config: {
      mode: 'ear_melody',
      difficulty: 'beginner',
      scale: 'pentatonic',
      tempoBpm: 96,
      targetNotes: ['До', 'Мі', 'Соль', 'До5'],
    },
  },
  'color-perspective-studio': {
    instruction: 'Оберіть дві основні фарби, щоб отримати зелений колір.',
    config: {
      mode: 'color_mix',
      targetColor: 'green',
      availablePigments: ['yellow', 'red', 'blue', 'white', 'black'],
    },
  },
  'circuit-flashlight': {
    instruction: 'Оберіть резистор, щоб струм через LED не перевищував 25 мА.',
    config: {
      sourceVoltage: 4.5,
      ledDropVoltage: 2.1,
      maxSafeCurrentMa: 25,
      availableResistorsOhm: [47, 150, 470],
    },
  },
  'timeline-compass-map': {
    instruction: 'Впорядкуйте історичні події від найдавнішої до найновішої.',
    config: {
      mode: 'timeline',
      events: ['988: Хрещення Русі', '1648: Початок Визвольної війни', '1991: Незалежність України'],
    },
  },
  'pixel-embroidery-grid': {
    instruction: 'Відтворіть симетричний орнамент вишиванки по вертикальній осі.',
    config: { rows: 6, cols: 6, symmetry: 'mirror_x', targetMinActiveCells: 8 },
  },
  'column-arithmetic': {
    instruction: 'Виконайте порозрядне додавання чисел у стовпчик.',
    config: { a: 248, b: 175, operator: '+' },
  },
  'polyhedron-net-3d': {
    instruction: 'Перевірте співвідношення Ейлера V − E + F = 2 для куба.',
    config: { mode: 'euler', shape: 'cube' },
  },
  'optics-lens-lab': {
    instruction: 'Налаштуйте відстань предмета d, щоб отримати чітке зображення.',
    config: { focalLengthCm: 10, objectDistanceCm: 20 },
  },
  'logic-gates-tracer': {
    instruction: 'Встановіть вхідні сигнали A та B для активації схеми.',
    config: { mode: 'gates', gateType: 'XOR', targetGateOutput: 1 },
  },
  'morpheme-syntax-builder': {
    instruction: 'Розберіть слово за будовою та визначте головні й другорядні члени речення.',
    config: { mode: 'both' },
  },
  'geoboard-area-lab': {
    instruction: 'Побудуйте на геоборді фігуру площею рівно 12 см².',
    config: { targetArea: 12, unitLabel: 'см' },
  },
  'historical-atlas-bc-ad': {
    instruction: 'Дослідіть маршрут на контурній карті та впорядкуйте дати «до н. е. ↔ н. е.».',
    config: { mode: 'both', kmPerUnit: 15 },
  },
  'simple-machines-lab': {
    instruction: 'Врівноважте важіль за правилом моментів або порівняйте блоки й похилу площину.',
    config: { mode: 'all', targetBalanced: true },
  },
  'solar-orbit-phases': {
    instruction: 'Продемонструйте зміну пір року через нахил осі та знайдіть потрібну фазу Місяця.',
    config: { mode: 'both' },
  },
  'multiplication-array-lab': {
    instruction: 'Побудуйте прямокутник добутком 24 (наприклад, 4×6 або 3×8) або дослідіть ділення з остачею.',
    config: { mode: 'all', initialRows: 3, initialCols: 5, targetProduct: 24 },
  },
  'clock-calendar-money-ua': {
    instruction: 'Відрахуйте 45 хвилин від 09:15 на годиннику або розв’яжіть задачу з календарем чи рештою.',
    config: { mode: 'all', startHour: 9, startMinute: 15, targetDurationMinutes: 45 },
  },
  'blueprint-projection-studio': {
    instruction: 'Побудуйте східчасту деталь 80×50×60 мм у трьох проєкціях або оптимізуйте розкрій заготовок із припуском 3 мм.',
    config: { mode: 'all', initialProfile: 'step_right', initialL: 80, initialW: 50, initialH: 60 },
  },
  'dialogue-phrase-builder': {
    instruction: 'Складіть запитальну репліку у правильному порядку слів або узгодьте дієслово в потрібному часі.',
    config: { mode: 'all', langCode: 'en-US', verbKey: 'study' },
  },
  'story-arc-composer': {
    instruction: 'Розташуйте епізоди твору на композиційній дузі та визначте характер зв’язків між героями.',
    config: { mode: 'all' },
  },
  'spreadsheet-formula-lab': {
    instruction: 'У клітинці B6 обчисліть загальні витрати формулою =SUM(B2:B5).',
    config: {
      targetCell: 'B6',
      expectedValue: 1850,
      requireFormula: true,
      lockedCells: ['A1', 'B1', 'A2', 'B2', 'A3', 'B3', 'A4', 'B4', 'A5', 'B5', 'A6'],
      initialCells: {
        A1: 'Стаття',
        B1: 'Сума, грн',
        A2: 'Продукти',
        B2: '950',
        A3: 'Транспорт',
        B3: '250',
        A4: 'Книги',
        B4: '400',
        A5: 'Комунальні',
        B5: '250',
        A6: 'Разом',
        B6: '',
      },
    },
  },
  'code-runner-lite': {
    instruction: 'Запустіть цикл та виведіть суму чисел від 1 до 5 (очікується: 15).',
    config: {
      starterCode:
        "let sum = 0;\nfor (let i = 1; i <= 5; i++) {\n  sum += i;\n  trace('Крок ' + i, { i, sum });\n}\nconsole.log(sum);",
      expectedOutput: '15',
      timeoutMs: 1000,
    },
  },
  'data-manipulator-xray': {
    instruction: 'Вирівняйте шкалу графіка до 0 і позначте прийоми маніпуляції даними.',
    config: {
      audience: 'adult',
      headline: '«Стрімкий стрибок продажів за рік!»',
      claimText: 'Вісь Y обрізано на рівні 96, щоб 102 здавалося вп’ятеро більшим за 97.',
      seriesLabels: ['I кв.', 'II кв.', 'III кв.', 'IV кв.'],
      values: [97, 98, 99, 102],
      truncatedMin: 96,
      honestMin: 0,
      maxVal: 110,
      unit: 'од.',
      sampleSize: 1200,
      expectedTags: ['Обрізана вісь Y'],
      tagOptions: ['Обрізана вісь Y', 'Мала вибірка (n < 30)', 'Помилка вижилого', 'Незалежний аудит'],
    },
  },
  'thesis-outline-builder': {
    instruction: 'Зберіть логічний конспект у порядку: Теза → Аргумент → Факт → Висновок.',
    config: {
      topic: 'Вода у природі та житті людини',
      cards: [
        { id: 'c3', role: 'fact', text: 'Наприклад, вода вкриває близько 71% поверхні Землі.' },
        { id: 'c4', role: 'conclusion', text: 'Отже, збереження чистої прісної води — ключ до стійкості екосистем.' },
        { id: 'c1', role: 'thesis', text: 'Вода є універсальним розчинником і основою біосфери.' },
        { id: 'c2', role: 'argument', text: 'Молекули води переносять поживні речовини та регулюють клімат планети.' },
      ],
    },
  },
  'density-mass-lab': {
    instruction: 'Доберіть масу (m) та об’єм (V) зразка, щоб його густина ρ = m / V дорівнювала 2,7 г/см³ (алюміній).',
    config: {
      targetDensity: 2.7,
      tolerance: 0.25,
    },
  },
  'eco-balance-sim': {
    instruction: 'Досягніть стабільності екосистеми не нижче 82%, поєднуючи озеленення, водозбереження та чисту енергію.',
    config: {
      minStability: 82,
    },
  },
  'phonetic-transcription': {
    instruction: 'Поділіть слово «місто» на склади, визначте наголошений склад і складіть фонетичну транскрипцію.',
    config: {
      word: 'місто',
      targetSyllables: 'міс-то',
      targetStressedIndex: 1,
      targetTranscription: '[місто]',
    },
  },
  'matrix-determinant-lab': {
    instruction: 'Змініть елементи матриці 2×2 так, щоб її детермінант дорівнював 10.',
    config: {
      size: 2,
      targetDet: 10,
    },
  },
  'punnett-genetics-lab': {
    instruction: 'Доберіть генотипи батьків у решітці Пеннета, щоб домінантний фенотип проявився у 75% нащадків.',
    config: {
      targetDominantPct: 75,
    },
  },
  'measurement-scales': {
    instruction: 'Виміряйте об’єм води на шкалі мензурки з ціною поділки 20 мл (аліас number-line-scales).',
    config: {
      scaleType: 'beaker',
      min: 0,
      max: 200,
      step: 20,
      initialValue: 40,
      targetValue: 140,
      unit: 'мл',
    },
  },
  'khortytsia-cannon': {
    instruction: 'Налаштуйте кут і заряд гармати для влучання по цілі на відстані 420 м (аліас ballistic-trajectory).',
    config: {
      targetDistanceMeters: 420,
      toleranceMeters: 40,
      gravity: 9.81,
    },
  },
  'sandbox-game-bridge': {
    instruction: 'Проведіть швидкий тематичний бліц у міні-грі з опційним вибором щадної палітри комбайна.',
    config: {
      targetScorePct: 60,
      gameTitle: 'Тематичний бліц-міст',
    },
  },
  'motion-kinematics-lab': {
    instruction: 'Налаштуйте швидкості v₁, v₂ та час руху t, щоб об’єкти зустрілися рівно за 2 год на ділянці 200 км.',
    config: {
      mode: 'meeting',
      initialV1: 60,
      initialV2: 40,
      initialDistanceKm: 200,
      initialTimeH: 1,
      targetTimeH: 2,
      targetGapKm: 0,
    },
  },
  'percent-ratio-balance': {
    instruction: 'Закрасьте на сітці 10×10 рівно 25% (1/4 = 0,25) або вирівняйте середнє арифметичне стовпчиків.',
    config: {
      mode: 'all',
      targetPercent: 25,
    },
  },
  'ortho-punctuation-lab': {
    instruction: 'Оберіть правильні літери в сумнівних позиціях, поставте наголос або розставте розділові знаки.',
    config: {
      mode: 'all',
    },
  },
  'historical-sources-lab': {
    instruction: 'Класифікуйте історичні джерела, відрізніть факт від судження та визначте століття події.',
    config: {
      mode: 'all',
    },
  },
  'nature-phenomena-lab': {
    instruction: 'Змініть температуру для переходу води у водяну пару (≥ 100 °C) або зберіть кругообіг води.',
    config: {
      mode: 'all',
      initialTempC: 20,
      targetState: 'gas',
    },
  },
  'algo-grid-runner': {
    instruction: 'Проведіть виконавця від старту (0;2) до зірки (4;1), обійшовши стіни за допомогою циклів і поворотів.',
    config: {
      cols: 6,
      rows: 5,
      start: { x: 0, y: 2, dir: 0 },
      target: { x: 4, y: 1 },
    },
  },
};
