import { EngineSchemaDefinition } from './engineSchemaTypes';

export const ENGINE_SCHEMAS_MATH: Record<string, EngineSchemaDefinition> = {
  'balance-physics': {
    engineId: 'balance-physics',
    summaryHint: 'Терези: режим сум чисел або рівняння з X, вага правої шальки та одиниця виміру.',
    params: [
      {
        key: 'mode',
        label: 'Режим терезів',
        hint: 'Чи підбирати просто рівну вагу, чи розв’язувати рівняння з невідомим X.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'equation',
        options: [
          { value: 'equation', label: 'Рівняння з невідомим X' },
          { value: 'weights', label: 'Підбір ваги (рівновага)' },
        ],
      },
      {
        key: 'leftConstant',
        label: 'Відоме число ліворуч',
        hint: 'Доданок поруч із невідомим X на лівій шальці.',
        role: 'initial_state',
        controlType: 'number',
        min: 0,
        max: 200,
        step: 1,
        defaultValue: 7,
        visibleWhenModes: ['equation'],
      },
      {
        key: 'unknownValue',
        label: 'Загадане значення X',
        hint: 'Яку вагу учень має покласти на шальку, щоб отримати рівняння.',
        role: 'target_goal',
        controlType: 'number',
        min: 1,
        max: 200,
        step: 1,
        defaultValue: 15,
        visibleWhenModes: ['equation'],
      },
      {
        key: 'targetSum',
        label: 'Вага правої шальки',
        hint: 'Загальна сума праворуч, яку треба врівноважити.',
        role: 'target_goal',
        controlType: 'number',
        min: 1,
        max: 400,
        step: 1,
        defaultValue: 22,
      },
      {
        key: 'initialTens',
        label: 'Початкові десятки (10)',
        hint: 'Скільки гирь по 10 уже стоїть на старті.',
        role: 'initial_state',
        controlType: 'number',
        min: 0,
        max: 15,
        defaultValue: 0,
      },
      {
        key: 'initialOnes',
        label: 'Початкові одиниці (1)',
        hint: 'Скільки гирь по 1 уже стоїть на старті.',
        role: 'initial_state',
        controlType: 'number',
        min: 0,
        max: 15,
        defaultValue: 0,
      },
      {
        key: 'unitLabel',
        label: 'Одиниця виміру',
        hint: 'Напис біля чисел (кг, г, од.).',
        role: 'visual_labels',
        controlType: 'text',
        defaultValue: 'кг',
      },
    ],
  },

  'number-line': {
    engineId: 'number-line',
    summaryHint: 'Числова вісь: старт, крок стрибка та верхня межа осі.',
    params: [
      { key: 'startNumber', label: 'Стартове число', hint: 'З якої точки на осі починається стрибок.', role: 'initial_state', controlType: 'number', min: 0, max: 100, defaultValue: 4 },
      { key: 'addend', label: 'Доданок (крок стрибка)', hint: 'Скільки треба додати, щоб дістатися цілі.', role: 'target_goal', controlType: 'number', min: 1, max: 50, defaultValue: 7 },
      { key: 'max', label: 'Максимум на осі', hint: 'Права межа числового променя.', role: 'difficulty_tolerance', controlType: 'number', min: 10, max: 150, defaultValue: 20 },
    ],
  },

  'number-line-scales': {
    engineId: 'number-line-scales',
    summaryHint: 'Прилад (термометр, мензурка, лінійка або годинник), межі шкали, ціна поділки та ціль.',
    params: [
      {
        key: 'scaleType',
        label: 'Тип приладу',
        hint: 'Яку шкалу або циферблат побачить учень.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'beaker',
        options: [
          { value: 'thermometer', label: '🌡️ Термометр' },
          { value: 'beaker', label: '🧪 Мензурка' },
          { value: 'ruler', label: '📏 Лінійка' },
          { value: 'clock', label: '🕒 Годинник' },
        ],
      },
      { key: 'min', label: 'Мінімум шкали', hint: 'Нижнє значення поділки.', role: 'initial_state', controlType: 'number', step: 1, defaultValue: 0 },
      { key: 'max', label: 'Максимум шкали', hint: 'Верхнє значення поділки.', role: 'initial_state', controlType: 'number', step: 1, defaultValue: 200 },
      { key: 'step', label: 'Ціна поділки', hint: 'Крок кожної риски на шкалі.', role: 'difficulty_tolerance', controlType: 'number', min: 0.1, step: 0.5, defaultValue: 20 },
      { key: 'initialValue', label: 'Початковий рівень', hint: 'Де стоїть позначка перед початком роботи.', role: 'initial_state', controlType: 'number', step: 1, defaultValue: 40 },
      { key: 'targetValue', label: 'Цільове значення', hint: 'Яку позначку учень повинен виставити.', role: 'target_goal', controlType: 'number', step: 1, defaultValue: 140 },
      { key: 'targetHour', label: 'Цільова година (годинник)', hint: 'Година (1–12), якщо обрано годинник.', role: 'target_goal', controlType: 'number', min: 1, max: 12, defaultValue: 3, visibleWhen: { key: 'scaleType', equals: 'clock' } },
      { key: 'targetMinute', label: 'Цільова хвилина (годинник)', hint: 'Хвилина (0–59), якщо обрано годинник.', role: 'target_goal', controlType: 'number', min: 0, max: 59, defaultValue: 30, visibleWhen: { key: 'scaleType', equals: 'clock' } },
      { key: 'hideDigital', label: 'Приховати електронний час', hint: 'Ускладнює завдання — треба читати лише стрілки.', role: 'difficulty_tolerance', controlType: 'boolean', defaultValue: false, visibleWhen: { key: 'scaleType', equals: 'clock' } },
      { key: 'tolerance', label: 'Допустима похибка', hint: 'Наскільки близько до цілі зараховується відповідь.', role: 'difficulty_tolerance', controlType: 'number', min: 0, step: 0.5, defaultValue: 1 },
      { key: 'unit', label: 'Одиниця виміру', hint: 'Наприклад: мл, °C, см.', role: 'visual_labels', controlType: 'text', defaultValue: 'мл' },
    ],
  },

  'fraction-slicer': {
    engineId: 'fraction-slicer',
    summaryHint: 'Дроби: чисельник (скільки зафарбувати), знаменник (на скільки поділити) і вигляд фігури.',
    params: [
      { key: 'targetNumerator', label: 'Чисельник (скільки взяти)', hint: 'Скільки рівних частин треба виділити.', role: 'target_goal', controlType: 'number', min: 1, max: 24, defaultValue: 3 },
      { key: 'targetDenominator', label: 'Знаменник (на скільки поділити)', hint: 'На скільки рівних часток ділиться ціле.', role: 'target_goal', controlType: 'number', min: 2, max: 24, defaultValue: 4 },
      {
        key: 'itemType',
        label: 'Образ цілого предмета',
        hint: 'Як візуально подати модель дробу.',
        role: 'visual_labels',
        controlType: 'select',
        defaultValue: 'bread_loaf',
        options: [
          { value: 'bread_loaf', label: '🍞 Хліб / коло' },
          { value: 'wooden_beam', label: '🪵 Брус / стрічка' },
          { value: 'bar', label: '🍫 Плитка' },
        ],
      },
      { key: 'customSuccessText', label: 'Повідомлення при успіху', hint: 'Власна похвала, коли дріб складено правильно.', role: 'visual_labels', controlType: 'text', defaultValue: '' },
    ],
  },

  'protractor-angle': {
    engineId: 'protractor-angle',
    summaryHint: 'Транспортир: цільовий кут у градусах, допустима похибка та режим (побудова чи вимірювання).',
    params: [
      {
        key: 'mode',
        label: 'Режим роботи',
        hint: 'Виміряти готовий кут чи самостійно побудувати промінь.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'build',
        options: [
          { value: 'build', label: 'Побудувати кут' },
          { value: 'measure', label: 'Виміряти кут' },
        ],
      },
      { key: 'targetAngle', label: 'Цільовий кут', hint: 'Градусна міра кута, який має утворитися.', role: 'target_goal', controlType: 'number', min: 5, max: 180, step: 1, unit: '°', defaultValue: 45 },
      { key: 'toleranceDegrees', label: 'Похибка (°)', hint: 'На скільки градусів можна відхилитися.', role: 'difficulty_tolerance', controlType: 'number', min: 1, max: 15, step: 1, unit: '°', defaultValue: 3 },
    ],
  },

  'coordinate-plane': {
    engineId: 'coordinate-plane',
    summaryHint: 'Координатна сітка: цільова точка (X; Y), чверті з мінусами, підписи і символ.',
    params: [
      { key: 'targetPoint', label: 'Цільова точка (X; Y)', hint: 'Координати точки, куди треба поставити мітку.', role: 'target_goal', controlType: 'point', defaultValue: { x: 4, y: 3 } },
      { key: 'allowNegative', label: 'Дозволити від’ємні координати', hint: 'Увімкніть для 6+ класів (усі 4 координатні чверті).', role: 'mode_behavior', controlType: 'boolean', defaultValue: false },
      { key: 'title', label: 'Заголовок сітки', hint: 'Назва поля або карти.', role: 'visual_labels', controlType: 'text', defaultValue: 'Координатна сітка' },
      { key: 'targetLabel', label: 'Назва цілі', hint: 'Підпис біля цільової точки.', role: 'visual_labels', controlType: 'text', defaultValue: 'Пункт призначення' },
      { key: 'vesselSymbol', label: 'Символ мітки', hint: 'Емодзі або знак на сітці.', role: 'visual_labels', controlType: 'text', defaultValue: '📍' },
    ],
  },

  'place-value-abacus': {
    engineId: 'place-value-abacus',
    summaryHint: 'Рахівниця розрядів: стартове число, цільове число та ввімкнення десяткових знаків.',
    params: [
      { key: 'allowDecimals', label: 'Використовувати десяткові розряди', hint: 'Додає спиці десятих та сотих після коми.', role: 'mode_behavior', controlType: 'boolean', defaultValue: true },
      { key: 'initialValue', label: 'Початкове число', hint: 'Скільки вже набрано на рахівниці.', role: 'initial_state', controlType: 'number', step: 0.01, defaultValue: 0 },
      { key: 'targetValue', label: 'Цільове число', hint: 'Яке число треба відкласти на спицях.', role: 'target_goal', controlType: 'number', step: 0.01, defaultValue: 12.45 },
    ],
  },

  'column-arithmetic': {
    engineId: 'column-arithmetic',
    summaryHint: 'Обчислення у стовпчик: перше число, друге число та дія (+ або −).',
    params: [
      {
        key: 'operator',
        label: 'Дія',
        hint: 'Додавання з перенесенням або віднімання з позикою.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: '+',
        options: [
          { value: '+', label: '➕ Додавання' },
          { value: '-', label: '➖ Віднімання' },
        ],
      },
      { key: 'a', label: 'Перше число', hint: 'Верхній доданок або зменшуване (10–9999).', role: 'initial_state', controlType: 'number', min: 10, max: 9999, defaultValue: 248 },
      { key: 'b', label: 'Друге число', hint: 'Нижній доданок або від’ємник (1–9999).', role: 'initial_state', controlType: 'number', min: 1, max: 9999, defaultValue: 175 },
    ],
  },

  'polyhedron-net-3d': {
    engineId: 'polyhedron-net-3d',
    summaryHint: '3D-многогранники: розгортки (V−E+F=2) або об’єм паралелепіпеда з ребрами a, b, c.',
    params: [
      {
        key: 'mode',
        label: 'Режим лабораторії',
        hint: 'Ейлер для розгорток чи обчислення об’єму паралелепіпеда.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'euler',
        options: [
          { value: 'all', label: 'Обидва режими' },
          { value: 'euler', label: '🧊 Розгортки і формула Ейлера' },
          { value: 'volume', label: '📦 Об’єм V = a·b·c' },
        ],
      },
      {
        key: 'shape',
        label: 'Фігура розгортки',
        hint: 'Яке геометричне тіло розгортати на екрані.',
        role: 'initial_state',
        controlType: 'select',
        defaultValue: 'cube',
        options: [
          { value: 'cube', label: 'Куб' },
          { value: 'cuboid', label: 'Паралелепіпед' },
          { value: 'prism', label: 'Трикутна призма' },
          { value: 'pyramid', label: 'Чотирикутна піраміда' },
        ],
      },
      { key: 'a', label: 'Довжина a (см)', hint: 'Початкова довжина першого ребра.', role: 'initial_state', controlType: 'number', min: 1, max: 10, defaultValue: 4, visibleWhenModes: ['volume', 'all'] },
      { key: 'b', label: 'Ширина b (см)', hint: 'Початкова ширина другого ребра.', role: 'initial_state', controlType: 'number', min: 1, max: 8, defaultValue: 3, visibleWhenModes: ['volume', 'all'] },
      { key: 'c', label: 'Висота c (см)', hint: 'Початкова висота третього ребра.', role: 'initial_state', controlType: 'number', min: 1, max: 8, defaultValue: 2, visibleWhenModes: ['volume', 'all'] },
      { key: 'targetVolume', label: 'Цільовий об’єм V (см³)', hint: 'Який об’єм має утворитися й бути обчисленим.', role: 'target_goal', controlType: 'number', min: 1, max: 640, defaultValue: 24, visibleWhenModes: ['volume', 'all'] },
      { key: 'requireSurfaceArea', label: 'Вимагати також площу поверхні S', hint: 'Додає поле для перевірки формули S = 2(ab+bc+ac).', role: 'difficulty_tolerance', controlType: 'boolean', defaultValue: false, visibleWhenModes: ['volume', 'all'] },
    ],
  },

  'matrix-determinant-lab': {
    engineId: 'matrix-determinant-lab',
    summaryHint: 'Матриці: розмір 2×2 або 3×3 та потрібне значення визначника (детермінанта).',
    params: [
      {
        key: 'size',
        label: 'Розмір матриці',
        hint: 'Для базового рівня 2×2, для профільного — 3×3.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 2,
        options: [
          { value: 2, label: '2 × 2' },
          { value: 3, label: '3 × 3' },
        ],
      },
      { key: 'targetDet', label: 'Цільовий детермінант', hint: 'Якого значення визначника треба досягти зміною чисел.', role: 'target_goal', controlType: 'number', min: -100, max: 100, defaultValue: 10 },
    ],
  },

  'geoboard-area-lab': {
    engineId: 'geoboard-area-lab',
    summaryHint: 'Геоборд: розмір сітки, потрібна площа, потрібний периметр та одиниці.',
    params: [
      { key: 'cols', label: 'Стовпців сітки', hint: 'Ширина поля кілочків (4–12).', role: 'initial_state', controlType: 'number', min: 4, max: 12, defaultValue: 8 },
      { key: 'rows', label: 'Рядків сітки', hint: 'Висота поля кілочків (4–10).', role: 'initial_state', controlType: 'number', min: 4, max: 10, defaultValue: 6 },
      { key: 'targetArea', label: 'Цільова площа', hint: 'Яку площу має охопити фігура.', role: 'target_goal', controlType: 'number', min: 1, max: 80, defaultValue: 12 },
      { key: 'targetPerimeter', label: 'Цільовий периметр (опц.)', hint: 'Якщо заповнено — учень додатково має влучити у периметр.', role: 'target_goal', controlType: 'number', min: 4, max: 60 },
      { key: 'unitLabel', label: 'Одиниця сторони клітинки', hint: 'Наприклад: см, м, дм.', role: 'visual_labels', controlType: 'text', defaultValue: 'см' },
    ],
  },

  'multiplication-array-lab': {
    engineId: 'multiplication-array-lab',
    summaryHint: 'Множення, поділ на частини та ділення з остачею.',
    params: [
      {
        key: 'mode',
        label: 'Режим таблиці',
        hint: 'Множення площею, розподільний закон чи ділення з остачею.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'all',
        options: [
          { value: 'all', label: 'Усі три вкладки' },
          { value: 'multiply', label: '✖️ Таблиця множення' },
          { value: 'split_area', label: '🧩 Розкладання на частини' },
          { value: 'division_remainder', label: '➗ Ділення з остачею' },
        ],
      },
      { key: 'initialRows', label: 'Рядків на старті', hint: 'Перший множник при відкритті.', role: 'initial_state', controlType: 'number', min: 1, max: 10, defaultValue: 3, visibleWhenModes: ['multiply', 'split_area', 'all'] },
      { key: 'initialCols', label: 'Стовпців на старті', hint: 'Другий множник при відкритті.', role: 'initial_state', controlType: 'number', min: 1, max: 12, defaultValue: 5, visibleWhenModes: ['multiply', 'split_area', 'all'] },
      { key: 'targetProduct', label: 'Цільовий добуток', hint: 'Скільки плиток має містити прямокутник.', role: 'target_goal', controlType: 'number', min: 2, max: 120, defaultValue: 24, visibleWhenModes: ['multiply', 'split_area', 'all'] },
      { key: 'initialDividend', label: 'Ділене на старті', hint: 'Скільки предметів ділимо на групи.', role: 'initial_state', controlType: 'number', min: 2, max: 60, defaultValue: 17, visibleWhenModes: ['division_remainder', 'all'] },
      { key: 'initialDivisor', label: 'Дільник на старті', hint: 'По скільки предметів у групі.', role: 'initial_state', controlType: 'number', min: 2, max: 10, defaultValue: 5, visibleWhenModes: ['division_remainder', 'all'] },
      { key: 'targetQuotient', label: 'Цільова частка (опц.)', hint: 'Скільки повних груп має вийти.', role: 'target_goal', controlType: 'number', min: 1, max: 30, visibleWhenModes: ['division_remainder', 'all'] },
      { key: 'targetRemainder', label: 'Цільова остача (опц.)', hint: 'Скільки має залишитись в остачі.', role: 'target_goal', controlType: 'number', min: 0, max: 9, visibleWhenModes: ['division_remainder', 'all'] },
    ],
  },

  'clock-calendar-money-ua': {
    engineId: 'clock-calendar-money-ua',
    summaryHint: 'Час на годиннику, інтервали календаря та розрахунок решти у гривнях.',
    params: [
      {
        key: 'mode',
        label: 'Розділ',
        hint: 'Оберіть: тривалість подій, календар або покупки за гривні.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'all',
        options: [
          { value: 'all', label: 'Усі 3 вкладки' },
          { value: 'clock_duration', label: '🕒 Годинник і тривалість' },
          { value: 'calendar', label: '📅 Календар' },
          { value: 'money_change', label: '💳 Покупка й решта (грн)' },
        ],
      },
      { key: 'startHour', label: 'Година старту', hint: 'Початок події (год).', role: 'initial_state', controlType: 'number', min: 0, max: 23, defaultValue: 9, visibleWhenModes: ['clock_duration', 'all'] },
      { key: 'startMinute', label: 'Хвилина старту', hint: 'Початок події (хв).', role: 'initial_state', controlType: 'number', min: 0, max: 59, defaultValue: 15, visibleWhenModes: ['clock_duration', 'all'] },
      { key: 'targetDurationMinutes', label: 'Тривалість (хв)', hint: 'Скільки хвилин потрібно відрахувати.', role: 'target_goal', controlType: 'number', min: 5, max: 300, step: 5, defaultValue: 45, visibleWhenModes: ['clock_duration', 'all'] },
      { key: 'month', label: 'Місяць (1–12)', hint: 'Який місяць показати в календарі.', role: 'initial_state', controlType: 'number', min: 1, max: 12, defaultValue: 5, visibleWhenModes: ['calendar', 'all'] },
      { key: 'startDay', label: 'Стартове число місяця', hint: 'День початку події.', role: 'initial_state', controlType: 'number', min: 1, max: 31, defaultValue: 4, visibleWhenModes: ['calendar', 'all'] },
      { key: 'targetDaysDelta', label: 'Інтервал (днів)', hint: 'Через скільки днів має настати ціль.', role: 'target_goal', controlType: 'number', min: 1, max: 28, defaultValue: 10, visibleWhenModes: ['calendar', 'all'] },
      { key: 'itemName', label: 'Назва товару', hint: 'Що купує учень.', role: 'visual_labels', controlType: 'text', defaultValue: 'Зошит та олівець', visibleWhenModes: ['money_change', 'all'] },
      { key: 'priceUah', label: 'Ціна товару (грн)', hint: 'Вартість покупки.', role: 'initial_state', controlType: 'number', min: 1, max: 500, step: 0.5, defaultValue: 34.5, visibleWhenModes: ['money_change', 'all'] },
      { key: 'paidUah', label: 'Сплачено (грн)', hint: 'Яку купюру дав покупець.', role: 'initial_state', controlType: 'number', min: 1, max: 500, step: 1, defaultValue: 50, visibleWhenModes: ['money_change', 'all'] },
    ],
  },

  'percent-ratio-balance': {
    engineId: 'percent-ratio-balance',
    summaryHint: 'Сітка 10×10 для відсотків і дробів або вирівнювання середнього арифметичного.',
    params: [
      {
        key: 'mode',
        label: 'Режим',
        hint: 'Відсотки від числа на сітці або середнє арифметичне стовпчиків.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'all',
        options: [
          { value: 'all', label: 'Обидва режими' },
          { value: 'percent_bar', label: '📊 Сітка відсотків 10×10' },
          { value: 'average', label: '⚖️ Середнє арифметичне' },
        ],
      },
      { key: 'wholeValue', label: 'Ціла величина (100%)', hint: 'Число, від якого шукаємо відсоток.', role: 'initial_state', controlType: 'number', min: 10, max: 1000, defaultValue: 200, visibleWhenModes: ['percent_bar', 'all'] },
      { key: 'initialPercent', label: 'Початковий відсоток (%)', hint: 'Скільки зафарбовано на старті.', role: 'initial_state', controlType: 'number', min: 0, max: 100, defaultValue: 10, visibleWhenModes: ['percent_bar', 'all'] },
      { key: 'targetPercent', label: 'Цільовий відсоток (%)', hint: 'Який відсоток потрібно виділити.', role: 'target_goal', controlType: 'number', min: 1, max: 100, defaultValue: 25, visibleWhenModes: ['percent_bar', 'all'] },
      { key: 'initialValues', label: 'Стартові стовпчики', hint: 'Числа через кому (наприклад: 10, 14, 18, 10).', role: 'initial_state', controlType: 'number_array', defaultValue: [10, 14, 18, 10], visibleWhenModes: ['average', 'all'] },
      { key: 'targetAverage', label: 'Цільове середнє', hint: 'Яке середнє арифметичне потрібно отримати.', role: 'target_goal', controlType: 'number', min: 1, max: 100, defaultValue: 15, visibleWhenModes: ['average', 'all'] },
    ],
  },
};
