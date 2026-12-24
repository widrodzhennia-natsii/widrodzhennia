import {
  EngineMetadataEntry,
  GRADES_1_6,
  GRADES_1_12,
  GRADES_5_9,
  GRADES_5_12,
  GRADES_7_12,
} from './types';

export const CORE_ENGINE_METADATA: EngineMetadataEntry[] = [
  {
    engineId: 'balance-physics',
    title: 'Інтерактивні Терези',
    description: 'Баланс ваги, порівняння величин та прості рівняння з X',
    meta: {
      role: 'practice_verify',
      subjects: ['math', 'physics'],
      grades: GRADES_5_9,
      requiredConfigKeys: ['mode'],
    },
  },
  {
    engineId: 'number-line',
    title: 'Числова Променева Вісь',
    description: 'Інтерактивні стрибки по числовій осі',
    meta: {
      role: 'practice_verify',
      subjects: ['math'],
      grades: GRADES_1_6,
      requiredConfigKeys: ['startNumber', 'addend'],
    },
  },
  {
    engineId: 'number-line-scales',
    title: 'Шкали й Прилади (Термометр / Мензурка / Годинник)',
    description: 'Вимірювання на шкалах із ціною поділки та налаштування годинника',
    meta: {
      role: 'practice_verify',
      subjects: ['math', 'science', 'physics'],
      grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      requiredConfigKeys: ['scaleType', 'targetValue'],
    },
  },
  {
    engineId: 'measurement-scales',
    title: 'Вимірювальні Прилади (Alias)',
    description: 'Аліас рушія вимірювальних шкал',
    meta: {
      role: 'practice_verify',
      subjects: ['math', 'science', 'physics'],
      grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    },
  },
  {
    engineId: 'drag-sorter-protocol',
    title: 'Сортувальник Категорій і Протоколів',
    description: 'Класифікація об’єктів по кошиках та впорядкування кроків безпеки',
    meta: {
      role: 'practice_verify',
      subjects: ['cybersecurity', 'informatics', 'science', 'ukrainian', 'history'],
      grades: GRADES_1_12,
      requiredConfigKeys: ['mode'],
    },
  },
  {
    engineId: 'music-sequencer-ear',
    title: 'Музичний Секвенсор і Слух',
    description: 'Пентатоніка на Web Audio, відтворення мелодій на слух та конструктор ритму',
    meta: {
      role: 'canvas_game',
      subjects: ['music'],
      grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      requiredConfigKeys: ['mode'],
    },
  },
  {
    engineId: 'color-perspective-studio',
    title: 'Студія Кольору та Перспективи',
    description: 'Коло Іттена, змішування відтінків, лінійна перспектива та світлотінь',
    meta: {
      role: 'practice_verify',
      subjects: ['art', 'technology'],
      grades: GRADES_5_9,
      requiredConfigKeys: ['mode'],
    },
  },
  {
    engineId: 'ballistic-trajectory',
    title: 'Універсальний Балістичний Рушій',
    description: 'Балістична симуляція з фізикою польоту, гравітацією, вітром та опором повітря',
    meta: {
      role: 'canvas_game',
      subjects: ['physics', 'math', 'history'],
      grades: GRADES_5_12,
      requiredConfigKeys: ['targetDistanceMeters'],
    },
  },
  {
    engineId: 'khortytsia-cannon',
    title: 'Балістичний Рушій (Legacy Alias)',
    description: 'Аліас універсального балістичного рушія',
    meta: {
      role: 'canvas_game',
      subjects: ['physics', 'math', 'history'],
      grades: GRADES_5_12,
    },
  },
  {
    engineId: 'geometry-cannon',
    title: 'Геометричний Балістичний Кутомір',
    description: 'Розрахунок дальності та оптимального кута траєкторії',
    meta: {
      role: 'canvas_game',
      subjects: ['math', 'physics'],
      grades: GRADES_7_12,
      requiredConfigKeys: ['targetDistanceMeters'],
    },
  },
  {
    engineId: 'fraction-slicer',
    title: 'Тренажер Дробів (Нарізання часток)',
    description: 'Тактильне розбірання цілого на рівні дробові частки',
    meta: {
      role: 'practice_verify',
      subjects: ['math'],
      grades: GRADES_1_6,
      requiredConfigKeys: ['targetNumerator', 'targetDenominator'],
    },
  },
  {
    engineId: 'protractor-angle',
    title: 'Інтерактивний Транспортир',
    description: 'Вимірювання та побудова кутів у геометрії',
    meta: {
      role: 'practice_verify',
      subjects: ['math', 'technology'],
      grades: GRADES_5_9,
      requiredConfigKeys: ['targetAngle'],
    },
  },
  {
    engineId: 'coordinate-plane',
    title: 'Топографічна Координатна Сітка',
    description: 'Прокладання маршрутів за координатами (X, Y)',
    meta: {
      role: 'practice_verify',
      subjects: ['math', 'informatics'],
      grades: GRADES_5_9,
      requiredConfigKeys: ['targetPoint'],
    },
  },
  {
    engineId: 'place-value-abacus',
    title: 'Тактильна Соробан-Рахівниця',
    description: 'Розклад натуральних та десяткових чисел на спицях розрядів',
    meta: {
      role: 'practice_verify',
      subjects: ['math'],
      grades: GRADES_1_6,
      requiredConfigKeys: ['targetValue'],
    },
  },
  {
    engineId: 'circuit-flashlight',
    title: 'Електричне Коло та Резистор',
    description: 'Закон Ома для Li-ion, резистора і захисту світлодіода від перегріву',
    meta: {
      role: 'practice_verify',
      subjects: ['physics', 'technology'],
      grades: GRADES_5_12,
      requiredConfigKeys: ['sourceVoltage', 'maxSafeCurrentMa'],
    },
  },
  {
    engineId: 'timeline-compass-map',
    title: 'Хронологічна Стрічка і Компас',
    description: 'Офлайн-азимут сторін світу та впорядкування історичних дат',
    meta: {
      role: 'practice_verify',
      subjects: ['history', 'science'],
      grades: GRADES_5_9,
      requiredConfigKeys: ['mode'],
    },
  },
  {
    engineId: 'pixel-embroidery-grid',
    title: 'Піксельна Вишиванка і Симетрія',
    description: 'Побудова симетричного орнаменту та цифрове кодування рядків',
    meta: {
      role: 'canvas_game',
      subjects: ['art', 'math', 'informatics'],
      grades: GRADES_1_6,
      requiredConfigKeys: ['rows', 'cols'],
    },
  },
  {
    engineId: 'thesis-outline-builder',
    title: 'Конструктор Текстів-Опор',
    description: 'Структурування конспекту: Теза → Аргумент → Факт → Висновок',
    meta: {
      role: 'practice_verify',
      subjects: ['ukrainian', 'literature', 'history'],
      grades: GRADES_5_12,
      requiredConfigKeys: ['cards'],
    },
  },
  {
    engineId: 'density-mass-lab',
    title: 'Лабораторія Густини і Маси',
    description: 'Дослідження ρ = m / V та плавучості тіл у мензурці',
    meta: {
      role: 'practice_verify',
      subjects: ['physics', 'science'],
      grades: GRADES_5_9,
      requiredConfigKeys: ['targetDensity'],
    },
  },
  {
    engineId: 'eco-balance-sim',
    title: 'Симулятор Екологічного Балансу',
    description: 'Баланс озеленення, водозбереження та чистої енергії',
    meta: {
      role: 'canvas_game',
      subjects: ['science', 'biology'],
      grades: GRADES_5_9,
      requiredConfigKeys: ['minStability'],
    },
  },
];
