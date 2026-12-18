import { EngineSchemaDefinition } from './engineSchemaTypes';

export const ENGINE_SCHEMAS_SCIENCE_TECH: Record<string, EngineSchemaDefinition> = {
  'ballistic-trajectory': {
    engineId: 'ballistic-trajectory',
    summaryHint: 'Балістика: дальність цілі, гравітація (Земля/Місяць), вітер, похибка влучання і тема сцени.',
    params: [
      { key: 'targetDistanceMeters', label: 'Відстань до цілі', hint: 'На якій дальності стоїть мішень.', role: 'target_goal', controlType: 'number', min: 50, max: 1500, step: 10, unit: 'м', defaultValue: 420 },
      { key: 'toleranceMeters', label: 'Радіус влучання', hint: 'На скільки метрів можна відхилитися від центру цілі.', role: 'difficulty_tolerance', controlType: 'number', min: 5, max: 120, step: 5, unit: 'м', defaultValue: 40 },
      { key: 'gravity', label: 'Прискорення тяжіння g', hint: 'Земля = 9.81, Місяць = 1.62, Марс = 3.71.', role: 'mode_behavior', controlType: 'number', min: 1, max: 25, step: 0.1, unit: 'м/с²', defaultValue: 9.81 },
      { key: 'windSpeedMs', label: 'Вітер (м/с)', hint: 'Додатний — попутний, від’ємний — зустрічний.', role: 'difficulty_tolerance', controlType: 'number', min: -20, max: 20, step: 1, unit: 'м/с', defaultValue: 0 },
      { key: 'airDragCoeff', label: 'Опір повітря', hint: '0 — ідеальний вакуум; більше 0 — реальне гальмування.', role: 'difficulty_tolerance', controlType: 'number', min: 0, max: 0.05, step: 0.002, defaultValue: 0 },
      { key: 'initialAngle', label: 'Початковий кут (°)', hint: 'Стартове положення прицілу при відкритті.', role: 'initial_state', controlType: 'number', min: 5, max: 85, unit: '°', defaultValue: 42 },
      { key: 'initialPower', label: 'Початкова швидкість (м/с)', hint: 'Стартова сила пострілу при відкритті.', role: 'initial_state', controlType: 'number', min: 20, max: 150, unit: 'м/с', defaultValue: 72 },
      {
        key: 'themePreset',
        label: 'Пейзаж сцени',
        hint: 'Зовнішній вигляд фону траєкторії.',
        role: 'visual_labels',
        controlType: 'select',
        defaultValue: 'field',
        options: [
          { value: 'field', label: 'Поле / полігон' },
          { value: 'river', label: 'Річка' },
          { value: 'fortress', label: 'Фортеця' },
          { value: 'space', label: 'Космос' },
          { value: 'lab', label: 'Лабораторія' },
        ],
      },
      { key: 'launcherLabel', label: 'Підпис пускової позиції', hint: 'Назва лівої точки.', role: 'visual_labels', controlType: 'text', defaultValue: 'Старт' },
      { key: 'targetLabel', label: 'Підпис мішені', hint: 'Назва правої точки.', role: 'visual_labels', controlType: 'text', defaultValue: 'Ціль' },
    ],
  },

  'geometry-cannon': {
    engineId: 'geometry-cannon',
    summaryHint: 'Геометричний кутомір: дальність цілі, орієнтовний кут, допустима похибка та підписи.',
    params: [
      { key: 'targetDistanceMeters', label: 'Відстань до цілі (м)', hint: 'Горизонтальна відстань на схемі.', role: 'target_goal', controlType: 'number', min: 50, max: 1000, step: 10, unit: 'м', defaultValue: 350 },
      { key: 'correctAngle', label: 'Орієнтовний правильний кут (°)', hint: 'Який кут очікується для точного влучання.', role: 'target_goal', controlType: 'number', min: 10, max: 80, unit: '°', defaultValue: 45 },
      { key: 'toleranceMeters', label: 'Похибка дальності (м)', hint: 'Ширина зони зарахування влучання.', role: 'difficulty_tolerance', controlType: 'number', min: 10, max: 100, unit: 'м', defaultValue: 35 },
      { key: 'targetLabel', label: 'Підпис цілі', hint: 'Що позначено на мішені.', role: 'visual_labels', controlType: 'text', defaultValue: 'Ціль' },
      { key: 'launcherLabel', label: 'Підпис старту', hint: 'Що позначено на позиції.', role: 'visual_labels', controlType: 'text', defaultValue: 'Позиція' },
    ],
  },

  'circuit-flashlight': {
    engineId: 'circuit-flashlight',
    summaryHint: 'Електроколо з LED: напруга джерела, падіння на LED, безпечний діапазон струму та набір резисторів.',
    params: [
      { key: 'sourceVoltage', label: 'Напруга батареї (В)', hint: 'Живлення кола (наприклад, 4.5 або 3.7 В).', role: 'initial_state', controlType: 'number', min: 1.5, max: 12, step: 0.1, unit: 'В', defaultValue: 4.5 },
      { key: 'ledDropVoltage', label: 'Падіння на світлодіоді (В)', hint: 'Робоча напруга самого світлодіода.', role: 'initial_state', controlType: 'number', min: 1.2, max: 4, step: 0.1, unit: 'В', defaultValue: 2.1 },
      { key: 'targetCurrentMinMa', label: 'Мінімальний струм (мА)', hint: 'Нижче цього порога світлодіод не світить.', role: 'target_goal', controlType: 'number', min: 1, max: 30, defaultValue: 8 },
      { key: 'maxSafeCurrentMa', label: 'Макс. безпечний струм (мА)', hint: 'Вище цього порога LED перегорить.', role: 'target_goal', controlType: 'number', min: 5, max: 60, defaultValue: 25 },
      { key: 'availableResistorsOhm', label: 'Резистори на вибір (Ом)', hint: 'Список номіналів через кому (наприклад: 47, 150, 470).', role: 'initial_state', controlType: 'number_array', defaultValue: [47, 150, 470] },
    ],
  },

  'density-mass-lab': {
    engineId: 'density-mass-lab',
    summaryHint: 'Лабораторія густини ρ = m / V: цільова густина речовини та похибка.',
    params: [
      { key: 'targetDensity', label: 'Цільова густина (г/см³)', hint: 'Наприклад: вода = 1.0, алюміній = 2.7, залізо = 7.8.', role: 'target_goal', controlType: 'number', min: 0.2, max: 20, step: 0.1, unit: 'г/см³', defaultValue: 2.7 },
      { key: 'tolerance', label: 'Допустима похибка', hint: 'Наскільки густина може відрізнятися від еталону.', role: 'difficulty_tolerance', controlType: 'number', min: 0.05, max: 2, step: 0.05, defaultValue: 0.25 },
    ],
  },

  'eco-balance-sim': {
    engineId: 'eco-balance-sim',
    summaryHint: 'Екосистема: мінімальний поріг стабільності (%), який треба досягти.',
    params: [
      { key: 'minStability', label: 'Необхідна стабільність (%)', hint: 'Мінімальний індекс екологічного балансу для перемоги.', role: 'target_goal', controlType: 'number', min: 50, max: 100, step: 1, unit: '%', defaultValue: 82 },
    ],
  },

  'optics-lens-lab': {
    engineId: 'optics-lens-lab',
    summaryHint: 'Оптика: тип лінзи, фокусна відстань F та стартова відстань до предмета d.',
    params: [
      {
        key: 'lensType',
        label: 'Тип лінзи',
        hint: 'Збиральна (опукла) або розсіювальна (увігнута).',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'converging',
        options: [
          { value: 'converging', label: 'Збиральна лінза' },
          { value: 'diverging', label: 'Розсіювальна лінза' },
        ],
      },
      { key: 'focalLengthCm', label: 'Фокусна відстань F (см)', hint: 'Головний параметр лінзи.', role: 'initial_state', controlType: 'number', min: 2, max: 30, unit: 'см', defaultValue: 10 },
      { key: 'objectDistanceCm', label: 'Стартова відстань предмета d', hint: 'Де стоїть предмет при запуску.', role: 'initial_state', controlType: 'number', min: 4, max: 60, unit: 'см', defaultValue: 20 },
      { key: 'targetImageDistCm', label: 'Цільова відстань зображення f (опц.)', hint: 'Якщо задано — треба отримати точне f.', role: 'target_goal', controlType: 'number', min: 2, max: 100, unit: 'см' },
    ],
  },

  'punnett-genetics-lab': {
    engineId: 'punnett-genetics-lab',
    summaryHint: 'Решітка Пеннета: очікуваний відсоток домінантного фенотипу (0%, 25%, 50%, 75% або 100%).',
    params: [
      {
        key: 'targetDominantPct',
        label: 'Цільова частка домінантного фенотипу',
        hint: 'Наприклад, 75% — це класичне розщеплення 3:1 (Aa × Aa).',
        role: 'target_goal',
        controlType: 'select',
        defaultValue: 75,
        options: [
          { value: 0, label: '0% (лише рецесивні aa)' },
          { value: 50, label: '50% (аналізуюче схрещування Aa × aa)' },
          { value: 75, label: '75% (другий закон Менделя Aa × Aa)' },
          { value: 100, label: '100% (одноманітність гібридів)' },
        ],
      },
    ],
  },

  'logic-gates-tracer': {
    engineId: 'logic-gates-tracer',
    summaryHint: 'Цифрова логіка: вентилі (AND/OR/XOR/NAND) з цільовим виходом 0 або 1, або трасувальник циклу.',
    params: [
      {
        key: 'mode',
        label: 'Режим',
        hint: 'Логічна схема з перемикачами чи покрокове трасування коду.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'gates',
        options: [
          { value: 'gates', label: '🔌 Логічні вентилі' },
          { value: 'tracer', label: '🪜 Трасувальник коду' },
        ],
      },
      {
        key: 'gateType',
        label: 'Початковий вентиль',
        hint: 'Який вентиль вибрано при старті.',
        role: 'initial_state',
        controlType: 'select',
        defaultValue: 'XOR',
        visibleWhenModes: ['gates'],
        options: [
          { value: 'AND', label: 'AND (І)' },
          { value: 'OR', label: 'OR (АБО)' },
          { value: 'XOR', label: 'XOR (Виключне АБО)' },
          { value: 'NAND', label: 'NAND (І-НЕ)' },
        ],
      },
      {
        key: 'targetGateOutput',
        label: 'Потрібний сигнал на виході Q',
        hint: 'Що має з’явитися на лампочці (1 — увімк., 0 — вимк.).',
        role: 'target_goal',
        controlType: 'select',
        defaultValue: 1,
        visibleWhenModes: ['gates'],
        options: [
          { value: 1, label: '1 (HIGH / Увімкнено)' },
          { value: 0, label: '0 (LOW / Вимкнено)' },
        ],
      },
    ],
  },

  'simple-machines-lab': {
    engineId: 'simple-machines-lab',
    summaryHint: 'Прості механізми: важіль (рівновага), блок (рухомий/нерухомий) чи похила площина.',
    params: [
      {
        key: 'mode',
        label: 'Тип механізму',
        hint: 'Один конкретний механізм чи всі три вкладки.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'all',
        options: [
          { value: 'all', label: 'Усі механізми' },
          { value: 'lever', label: '⚖️ Важіль (моменти сил)' },
          { value: 'pulley', label: '🪢 Блоки (виграш у силі)' },
          { value: 'inclined_plane', label: '📐 Похила площина' },
        ],
      },
      { key: 'targetBalanced', label: 'Вимагати повної рівноваги важеля', hint: 'Учень має урівняти добутки F₁·d₁ = F₂·d₂.', role: 'target_goal', controlType: 'boolean', defaultValue: true, visibleWhenModes: ['lever', 'all'] },
      { key: 'targetLoadN', label: 'Вага вантажу (Н)', hint: 'Маса/сила вантажу, який піднімають.', role: 'initial_state', controlType: 'number', min: 20, max: 500, step: 10, unit: 'Н', defaultValue: 120 },
      {
        key: 'targetPulleyType',
        label: 'Цільовий тип блока',
        hint: 'Нерухомий змінює напрямок; рухомий дає виграш удвічі.',
        role: 'target_goal',
        controlType: 'select',
        defaultValue: 'movable',
        visibleWhenModes: ['pulley', 'all'],
        options: [
          { value: 'movable', label: 'Рухомий блок (виграш 2×)' },
          { value: 'fixed', label: 'Нерухомий блок' },
        ],
      },
      { key: 'maxRampEffortN', label: 'Макс. сила на схилі (Н)', hint: 'Обмеження зусилля для проходження похилої площини.', role: 'difficulty_tolerance', controlType: 'number', min: 10, max: 300, step: 5, unit: 'Н', defaultValue: 60, visibleWhenModes: ['inclined_plane', 'all'] },
    ],
  },

  'solar-orbit-phases': {
    engineId: 'solar-orbit-phases',
    summaryHint: 'Астрономія: пори року (нахил земної осі) та фази Місяця / затемнення.',
    params: [
      {
        key: 'mode',
        label: 'Режим симуляції',
        hint: 'Оберіть: пори року, фази Місяця або обидві вкладки.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'both',
        options: [
          { value: 'both', label: 'Обидва розділи' },
          { value: 'day_night_seasons', label: '🌍 Пори року й нахил осі' },
          { value: 'moon_phases_eclipses', label: '🌒 Фази Місяця і затемнення' },
        ],
      },
      {
        key: 'targetSeason',
        label: 'Цільова пора року (опц.)',
        hint: 'Яку пору року учень має виставити на орбіті.',
        role: 'target_goal',
        controlType: 'select',
        defaultValue: 'summer',
        visibleWhenModes: ['day_night_seasons', 'both'],
        options: [
          { value: 'spring', label: '🌸 Весна' },
          { value: 'summer', label: '☀️ Літо' },
          { value: 'autumn', label: '🍂 Осінь' },
          { value: 'winter', label: '❄️ Зима' },
        ],
      },
      {
        key: 'targetMoonPhase',
        label: 'Цільова фаза Місяця (опц.)',
        hint: 'Яку фазу або затемнення треба знайти.',
        role: 'target_goal',
        controlType: 'select',
        defaultValue: 'full',
        visibleWhenModes: ['moon_phases_eclipses', 'both'],
        options: [
          { value: 'new', label: '🌑 Новий Місяць' },
          { value: 'first_quarter', label: '🌓 Перша чверть' },
          { value: 'full', label: '🌕 Повня' },
          { value: 'last_quarter', label: '🌗 Остання чверть' },
          { value: 'solar_eclipse', label: '🌘 Сонячне затемнення' },
          { value: 'lunar_eclipse', label: '🌕 Місячне затемнення' },
        ],
      },
    ],
  },

  'blueprint-projection-studio': {
    engineId: 'blueprint-projection-studio',
    summaryHint: 'Креслення та розкрій: профіль деталі, габарити L×W×H (мм), припуск і кількість заготовок.',
    params: [
      {
        key: 'mode',
        label: 'Режим студії',
        hint: 'Ортогональні проєкції чи економний розкрій листа.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'all',
        options: [
          { value: 'all', label: 'Обидва режими' },
          { value: 'projections', label: '📐 Три проєкції деталі' },
          { value: 'cutting_layout', label: '✂️ Розкрій матеріалу' },
        ],
      },
      {
        key: 'initialProfile',
        label: 'Початковий профіль деталі',
        hint: 'Форма заготовки на кресленні.',
        role: 'initial_state',
        controlType: 'select',
        defaultValue: 'step_right',
        visibleWhenModes: ['projections', 'all'],
        options: [
          { value: 'block', label: 'Прямокутний брусок' },
          { value: 'step_right', label: 'Сходинка праворуч' },
          { value: 'step_left', label: 'Сходинка ліворуч' },
          { value: 'u_slot', label: 'П-подібний паз' },
        ],
      },
      { key: 'initialL', label: 'Довжина L (мм)', hint: 'Початкова довжина деталі.', role: 'initial_state', controlType: 'number', min: 20, max: 150, step: 5, unit: 'мм', defaultValue: 80, visibleWhenModes: ['projections', 'all'] },
      { key: 'initialW', label: 'Ширина W (мм)', hint: 'Початкова ширина деталі.', role: 'initial_state', controlType: 'number', min: 20, max: 120, step: 5, unit: 'мм', defaultValue: 50, visibleWhenModes: ['projections', 'all'] },
      { key: 'initialH', label: 'Висота H (мм)', hint: 'Початкова висота деталі.', role: 'initial_state', controlType: 'number', min: 20, max: 120, step: 5, unit: 'мм', defaultValue: 60, visibleWhenModes: ['projections', 'all'] },
      { key: 'targetL', label: 'Цільова довжина L (опц.)', hint: 'До якого розміру треба змінити деталь.', role: 'target_goal', controlType: 'number', min: 20, max: 150, step: 5, unit: 'мм', visibleWhenModes: ['projections', 'all'] },
      { key: 'targetW', label: 'Цільова ширина W (опц.)', hint: 'Цільова ширина.', role: 'target_goal', controlType: 'number', min: 20, max: 120, step: 5, unit: 'мм', visibleWhenModes: ['projections', 'all'] },
      { key: 'targetH', label: 'Цільова висота H (опц.)', hint: 'Цільова висота.', role: 'target_goal', controlType: 'number', min: 20, max: 120, step: 5, unit: 'мм', visibleWhenModes: ['projections', 'all'] },
      { key: 'minCount', label: 'Мін. кількість заготовок', hint: 'Скільки деталей має поміститися на листі.', role: 'target_goal', controlType: 'number', min: 1, max: 30, defaultValue: 6, visibleWhenModes: ['cutting_layout', 'all'] },
      { key: 'maxWastePct', label: 'Макс. відходи (%)', hint: 'Максимально допустимий відсоток обрізків.', role: 'difficulty_tolerance', controlType: 'number', min: 5, max: 60, unit: '%', defaultValue: 25, visibleWhenModes: ['cutting_layout', 'all'] },
    ],
  },

  'spreadsheet-formula-lab': {
    engineId: 'spreadsheet-formula-lab',
    summaryHint: 'Таблиці: цільова клітинка (наприклад B6), очікуване число, вимога формули та стартова сітка.',
    params: [
      { key: 'targetCell', label: 'Цільова клітинка', hint: 'Клітинка, куди учень має вписати відповідь або формулу (напр. B6).', role: 'target_goal', controlType: 'text', defaultValue: 'B6' },
      { key: 'expectedValue', label: 'Очікуване значення', hint: 'Який результат обчислення має вийти у цільовій клітинці.', role: 'target_goal', controlType: 'text', defaultValue: '1850' },
      { key: 'requireFormula', label: 'Вимагати саме формулу (=SUM / =IF)', hint: 'Не зараховує просто вписане число без знаку «=».', role: 'difficulty_tolerance', controlType: 'boolean', defaultValue: true },
      { key: 'lockedCells', label: 'Заблоковані клітинки', hint: 'Назви клітинок через кому, які не можна змінювати.', role: 'initial_state', controlType: 'string_array', defaultValue: ['A1', 'B1', 'A2', 'B2', 'A3', 'B3', 'A4', 'B4', 'A5', 'B5', 'A6'] },
      { key: 'initialCells', label: 'Стартові дані таблиці', hint: 'Пари «Комірка → Значення».', role: 'initial_state', controlType: 'grid_cells', defaultValue: { A1: 'Стаття', B1: 'Сума, грн', A6: 'Разом', B6: '' } },
    ],
  },

  'code-runner-lite': {
    engineId: 'code-runner-lite',
    summaryHint: 'Пісочниця коду: початковий шаблон JS-коду, очікуваний вивід console.log та таймаут.',
    params: [
      { key: 'starterCode', label: 'Стартовий код', hint: 'Що побачить учень у редакторі перед запуском.', role: 'initial_state', controlType: 'textarea', defaultValue: 'console.log(15);' },
      { key: 'expectedOutput', label: 'Очікуваний результат (console.log)', hint: 'Рядок, який програма повинна вивести для зарахування.', role: 'target_goal', controlType: 'text', defaultValue: '15' },
      { key: 'timeoutMs', label: 'Ліміт часу (мс)', hint: 'Захист від нескінченних циклів.', role: 'difficulty_tolerance', controlType: 'number', min: 200, max: 3000, step: 100, unit: 'мс', defaultValue: 1000 },
    ],
  },

  'data-manipulator-xray': {
    engineId: 'data-manipulator-xray',
    summaryHint: 'Рентген графіків: маніпулятивний заголовок, значення стовпчиків, обрізана вісь Y та правильні мітки.',
    params: [
      { key: 'headline', label: 'Заголовок статті / реклами', hint: 'Гучний маніпулятивний заголовок для аналізу.', role: 'visual_labels', controlType: 'text', defaultValue: '«Стрімкий стрибок продажів за рік!»' },
      { key: 'claimText', label: 'Твердження в матеріалі', hint: 'Пояснення, що саме подано на графіку.', role: 'initial_state', controlType: 'textarea', defaultValue: 'Вісь Y обрізано на рівні 96.' },
      { key: 'seriesLabels', label: 'Підписи стовпчиків', hint: 'Назви категорій через кому.', role: 'initial_state', controlType: 'string_array', defaultValue: ['I кв.', 'II кв.', 'III кв.', 'IV кв.'] },
      { key: 'values', label: 'Значення стовпчиків', hint: 'Числа висоти стовпчиків через кому.', role: 'initial_state', controlType: 'number_array', defaultValue: [97, 98, 99, 102] },
      { key: 'truncatedMin', label: 'Обрізаний мінімум осі Y', hint: 'З якого числа хитро починається графік.', role: 'initial_state', controlType: 'number', defaultValue: 96 },
      { key: 'honestMin', label: 'Чесний мінімум осі Y', hint: 'З якого числа має починатися чесний графік (зазвичай 0).', role: 'target_goal', controlType: 'number', defaultValue: 0 },
      { key: 'maxVal', label: 'Максимум осі Y', hint: 'Верхня межа шкали.', role: 'initial_state', controlType: 'number', defaultValue: 110 },
      { key: 'tagOptions', label: 'Варіанти помилок для вибору', hint: 'Список тегів через кому.', role: 'initial_state', controlType: 'string_array', defaultValue: ['Обрізана вісь Y', 'Мала вибірка (n < 30)', 'Незалежний аудит'] },
      { key: 'expectedTags', label: 'Які теги є правильними', hint: 'Які саме маніпуляції учень має позначити.', role: 'target_goal', controlType: 'string_array', defaultValue: ['Обрізана вісь Y'] },
    ],
  },

  'motion-kinematics-lab': {
    engineId: 'motion-kinematics-lab',
    summaryHint: 'Задачі на рух: режим (зустрічний, протилежний, навздогін), швидкості v₁/v₂, відстань і цільовий час.',
    params: [
      {
        key: 'mode',
        label: 'Тип руху',
        hint: 'Зустрічний рух, у протилежні боки чи навздогін.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'meeting',
        options: [
          { value: 'meeting', label: '🚗← →🚙 Зустрічний рух' },
          { value: 'opposite', label: '←🚗 🚙→ У протилежних напрямках' },
          { value: 'catch_up', label: '🚗→ 🚙→ Навздогін' },
          { value: 'all', label: 'Усі режими' },
        ],
      },
      { key: 'initialV1', label: 'Швидкість v₁ (км/год)', hint: 'Стартова швидкість першого об’єкта.', role: 'initial_state', controlType: 'number', min: 5, max: 180, unit: 'км/год', defaultValue: 60 },
      { key: 'initialV2', label: 'Швидкість v₂ (км/год)', hint: 'Стартова швидкість другого об’єкта.', role: 'initial_state', controlType: 'number', min: 5, max: 180, unit: 'км/год', defaultValue: 40 },
      { key: 'initialDistanceKm', label: 'Початкова відстань S₀ (км)', hint: 'Відстань між об’єктами на старті.', role: 'initial_state', controlType: 'number', min: 0, max: 600, step: 10, unit: 'км', defaultValue: 200 },
      { key: 'targetTimeH', label: 'Цільовий час (год)', hint: 'За який час має настати зустріч чи дистанція.', role: 'target_goal', controlType: 'number', min: 0.5, max: 10, step: 0.5, unit: 'год', defaultValue: 2 },
      { key: 'targetGapKm', label: 'Цільова відстань між тілами (км)', hint: '0 — для зустрічі або наздоганяння.', role: 'target_goal', controlType: 'number', min: 0, max: 600, step: 5, unit: 'км', defaultValue: 0 },
      { key: 'toleranceKm', label: 'Похибка відстані (км)', hint: 'Допуск точності.', role: 'difficulty_tolerance', controlType: 'number', min: 0, max: 30, unit: 'км', defaultValue: 5 },
    ],
  },

  'nature-phenomena-lab': {
    engineId: 'nature-phenomena-lab',
    summaryHint: 'Природознавство: агрегатні стани води (температура), кругообіг води або розділення сумішей.',
    params: [
      {
        key: 'mode',
        label: 'Розділ лабораторії',
        hint: 'Три в одному чи конкретний дослід.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'all',
        options: [
          { value: 'all', label: 'Усі досліди' },
          { value: 'aggregate_states', label: '🌡️ Агрегатні стани (лід/вода/пара)' },
          { value: 'water_cycle', label: '🌧️ Кругообіг води' },
          { value: 'mixture_separation', label: '🧪 Розділення сумішей' },
        ],
      },
      { key: 'initialTempC', label: 'Початкова температура (°C)', hint: 'Від чого стартує нагрівання/охолодження.', role: 'initial_state', controlType: 'number', min: -40, max: 140, unit: '°C', defaultValue: 20, visibleWhenModes: ['aggregate_states', 'all'] },
      {
        key: 'targetState',
        label: 'Цільовий агрегатний стан',
        hint: 'У який стан треба перевести воду.',
        role: 'target_goal',
        controlType: 'select',
        defaultValue: 'gas',
        visibleWhenModes: ['aggregate_states', 'all'],
        options: [
          { value: 'solid', label: '■ Лід (≤ 0 °C)' },
          { value: 'liquid', label: '● Рідина (1–99 °C)' },
          { value: 'gas', label: '▲ Водяна пара (≥ 100 °C)' },
        ],
      },
    ],
  },

  'algo-grid-runner': {
    engineId: 'algo-grid-runner',
    summaryHint: 'Виконавець на сітці: розмір поля, координати старту й зірки та максимальна кількість команд.',
    params: [
      { key: 'cols', label: 'Ширина сітки (клітинок)', hint: 'Кількість стовпців (3–10).', role: 'initial_state', controlType: 'number', min: 3, max: 10, defaultValue: 6 },
      { key: 'rows', label: 'Висота сітки (клітинок)', hint: 'Кількість рядків (3–8).', role: 'initial_state', controlType: 'number', min: 3, max: 8, defaultValue: 5 },
      { key: 'target', label: 'Координати цілі (зірки)', hint: 'Клітинка (x; y), куди має дійти виконавець.', role: 'target_goal', controlType: 'point', defaultValue: { x: 4, y: 1 } },
      { key: 'maxCommands', label: 'Ліміт блоків команд', hint: 'Стимулює використовувати цикли замість десятків повторів.', role: 'difficulty_tolerance', controlType: 'number', min: 2, max: 20, defaultValue: 8 },
    ],
  },

  'pixel-embroidery-grid': {
    engineId: 'pixel-embroidery-grid',
    summaryHint: 'Піксельна вишиванка: розміри сітки (рядки × стовпці), режим симетрії та мінімум хрестиків.',
    params: [
      { key: 'rows', label: 'Рядків сітки', hint: 'Висота полотна (4–12).', role: 'initial_state', controlType: 'number', min: 4, max: 12, defaultValue: 6 },
      { key: 'cols', label: 'Стовпців сітки', hint: 'Ширина полотна (4–12).', role: 'initial_state', controlType: 'number', min: 4, max: 12, defaultValue: 6 },
      {
        key: 'symmetry',
        label: 'Симетрія малювання',
        hint: 'Чи дзеркаляться стібки автоматично.',
        role: 'mode_behavior',
        controlType: 'select',
        defaultValue: 'mirror_x',
        options: [
          { value: 'mirror_x', label: '◫ Вертикальне дзеркало' },
          { value: 'mirror_xy', label: '❖ Чотирибічна симетрія (4×)' },
          { value: 'none', label: 'Вільне малювання без симетрії' },
        ],
      },
      { key: 'targetMinActiveCells', label: 'Мінімум заповнених клітинок', hint: 'Скільки стібків треба для зарахування орнаменту.', role: 'target_goal', controlType: 'number', min: 2, max: 60, defaultValue: 8 },
    ],
  },
};
