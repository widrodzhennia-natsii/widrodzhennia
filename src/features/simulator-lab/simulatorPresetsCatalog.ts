import { EngineRegistry } from '../../engines/registry';
import { ENGINE_CONFIG_PRESETS } from '../author-studio/presets/engineConfigPresets';

export type LabGradeBand = '1-4' | '5-6' | '7-9' | '10-12';

export type LabSubjectId =
  | 'math'
  | 'physics'
  | 'science'
  | 'informatics'
  | 'cybersecurity'
  | 'ukrainian'
  | 'history'
  | 'music'
  | 'art'
  | 'tech'
  | 'foreign';

export interface SimulatorLabPreset {
  id: string;
  label: string;
  difficulty: 'Базовий' | 'Поглиблений' | 'Дослідницький';
  instruction: string;
  config: Record<string, any>;
  /** Optional investment cost for bonus research presets unlocked in Stage 2.4 */
  unlockCostInvestment?: number;
}

export interface SimulatorCatalogItem {
  engineId: string;
  title: string;
  description: string;
  subject: LabSubjectId;
  icon: string;
  gradeBands: LabGradeBand[];
  presets: SimulatorLabPreset[];
}

export const LAB_SUBJECT_FILTERS: Array<{ id: 'all' | LabSubjectId; label: string }> = [
  { id: 'all', label: 'Усі предмети' },
  { id: 'math', label: '📐 Математика' },
  { id: 'science', label: '🌿 Природознавство' },
  { id: 'physics', label: '⚛️ Фізика' },
  { id: 'informatics', label: '💻 Інформатика' },
  { id: 'cybersecurity', label: '🛡️ Кібербезпека' },
  { id: 'ukrainian', label: '📖 Мова і Література' },
  { id: 'history', label: '📜 Історія' },
  { id: 'foreign', label: '🌍 Іноземні мови' },
  { id: 'tech', label: '🛠️ Технології' },
  { id: 'music', label: '🎵 Музика' },
  { id: 'art', label: '🎨 Мистецтво' },
];

export const LAB_GRADE_FILTERS: Array<{ id: 'all' | LabGradeBand; label: string }> = [
  { id: 'all', label: 'Усі класи (1–12)' },
  { id: '1-4', label: '1–4 класи' },
  { id: '5-6', label: '5–6 класи' },
  { id: '7-9', label: '7–9 класи' },
  { id: '10-12', label: '10–12 класи' },
];

/** Backward-compatible alias IDs excluded from the 38 unique engine cards */
export const ALIAS_ENGINE_IDS = new Set(['measurement-scales', 'khortytsia-cannon']);

interface EngineMetaOverride {
  subject: LabSubjectId;
  icon: string;
  gradeBands: LabGradeBand[];
  extraPresets?: SimulatorLabPreset[];
}

const ENGINE_META: Record<string, EngineMetaOverride> = {
  'column-arithmetic': {
    subject: 'math',
    icon: '🧮',
    gradeBands: ['1-4'],
    extraPresets: [
      {
        id: 'sub-borrow',
        label: 'Віднімання з позикою',
        difficulty: 'Поглиблений',
        instruction: 'Виконайте віднімання 504 − 178 у стовпчик із переходом через розряд.',
        config: { left: 504, right: 178, operation: 'sub' },
      },
    ],
  },
  'multiplication-array-lab': {
    subject: 'math',
    icon: '🟦',
    gradeBands: ['1-4', '5-6'],
    extraPresets: [
      {
        id: 'array-36',
        label: 'Прямокутник 36',
        difficulty: 'Поглиблений',
        instruction: 'Побудуйте прямокутник добутком 36 (наприклад, 4×9 або 6×6).',
        config: { mode: 'all', initialRows: 4, initialCols: 4, targetProduct: 36 },
      },
    ],
  },
  'clock-calendar-money-ua': {
    subject: 'math',
    icon: '🕒',
    gradeBands: ['1-4', '5-6'],
    extraPresets: [
      {
        id: 'clock-110',
        label: 'Інтервал 1 год 50 хв',
        difficulty: 'Поглиблений',
        instruction: 'Відрахуйте 110 хвилин від 10:20 на годиннику.',
        config: { mode: 'all', startHour: 10, startMinute: 20, targetDurationMinutes: 110 },
      },
    ],
  },
  'number-line': {
    subject: 'math',
    icon: '📏',
    gradeBands: ['1-4', '5-6'],
    extraPresets: [
      {
        id: 'jump-neg',
        label: 'Стрибок до 18',
        difficulty: 'Поглиблений',
        instruction: 'Виконайте додавання 9 + 9 стрибком на числовому промені.',
        config: { startNumber: 9, addend: 9, max: 20 },
      },
    ],
  },
  'place-value-abacus': {
    subject: 'math',
    icon: '🪷',
    gradeBands: ['1-4', '5-6'],
    extraPresets: [
      {
        id: 'abacus-305',
        label: 'Десятковий 30,52',
        difficulty: 'Поглиблений',
        instruction: 'Виставте число 30,52 на розрядних спицях.',
        config: { allowDecimals: true, initialValue: 0, targetValue: 30.52 },
      },
    ],
  },
  'fraction-slicer': {
    subject: 'math',
    icon: '🍕',
    gradeBands: ['1-4', '5-6'],
    extraPresets: [
      {
        id: 'frac-5-8',
        label: 'Частка 5/8',
        difficulty: 'Поглиблений',
        instruction: 'Зафарбуйте рівно 5/8 цілого круга або смуги.',
        config: { targetNumerator: 5, targetDenominator: 8 },
      },
    ],
  },
  'balance-physics': {
    subject: 'math',
    icon: '⚖️',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'eq-29',
        label: 'Рівняння x + 13 = 31',
        difficulty: 'Поглиблений',
        instruction: 'Зрівноважте терези, знайшовши невідоме x у рівнянні x + 13 = 31.',
        config: { mode: 'equation', leftConstant: 13, unknownValue: 18, targetSum: 31, unitLabel: 'од.' },
      },
    ],
  },
  'protractor-angle': {
    subject: 'math',
    icon: '📐',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'obtuse-125',
        label: 'Тупий кут 125°',
        difficulty: 'Поглиблений',
        instruction: 'Побудуйте тупий кут 125° з точністю ±3°.',
        config: { targetAngle: 125, toleranceDegrees: 3 },
      },
    ],
  },
  'geoboard-area-lab': {
    subject: 'math',
    icon: '📌',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'area-18',
        label: 'Фігура площею 18 см²',
        difficulty: 'Поглиблений',
        instruction: 'Побудуйте багатокутник на геоборді площею рівно 18 см².',
        config: { targetArea: 18, unitLabel: 'см' },
      },
    ],
  },
  'coordinate-plane': {
    subject: 'math',
    icon: '🧭',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'coord-neg',
        label: 'Точка (-3; 4)',
        difficulty: 'Поглиблений',
        instruction: 'Позначте точку B(-3; 4) у другій чверті координатної площини.',
        config: { targetPoint: { x: -3, y: 4 } },
      },
    ],
  },
  'polyhedron-net-3d': {
    subject: 'math',
    icon: '🧊',
    gradeBands: ['5-6', '7-9', '10-12'],
    extraPresets: [
      {
        id: 'net-pyramid',
        label: 'Піраміда та формула Ейлера',
        difficulty: 'Поглиблений',
        instruction: 'Дослідіть розгортку та порахуйте вершини, ребра і грані піраміди.',
        config: { shape: 'pyramid' },
      },
    ],
  },
  'matrix-determinant-lab': {
    subject: 'math',
    icon: '🔢',
    gradeBands: ['10-12'],
    extraPresets: [
      {
        id: 'det-3x3',
        label: 'Матриця 3×3 (det = 12)',
        difficulty: 'Дослідницький',
        instruction: 'Налаштуйте матрицю 3×3 так, щоб її детермінант дорівнював 12.',
        config: { size: 3, targetDet: 12 },
        unlockCostInvestment: 10,
      },
    ],
  },
  'number-line-scales': {
    subject: 'science',
    icon: '🧪',
    gradeBands: ['1-4', '5-6', '7-9'],
    extraPresets: [
      {
        id: 'thermometer-38',
        label: 'Термометр (37 °C)',
        difficulty: 'Поглиблений',
        instruction: 'Встановіть на шкалі термометра температуру 37 °C (ціна поділки — 1 °C).',
        config: {
          scaleType: 'thermometer',
          min: 30,
          max: 42,
          step: 1,
          initialValue: 34,
          targetValue: 37,
          unit: '°C',
        },
      },
    ],
  },
  'density-mass-lab': {
    subject: 'science',
    icon: '⚗️',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'density-iron',
        label: 'Залізо (7,8 г/см³)',
        difficulty: 'Поглиблений',
        instruction: 'Підберіть масу й об’єм так, щоб густина становила 7,8 г/см³.',
        config: { targetDensity: 7.8, tolerance: 0.3 },
      },
    ],
  },
  'eco-balance-sim': {
    subject: 'science',
    icon: '🌿',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'eco-strict',
        label: 'Висока стійкість (88%)',
        difficulty: 'Дослідницький',
        instruction: 'Збалансуйте лісонасадження, воду та чисту енергію до індексу ≥ 88%.',
        config: { minStability: 88 },
        unlockCostInvestment: 8,
      },
    ],
  },
  'solar-orbit-phases': {
    subject: 'science',
    icon: '🪐',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'orbit-eclipse',
        label: 'Орбіта 2: Повня й затемнення',
        difficulty: 'Дослідницький',
        instruction: 'Смоделюйте повню та умови місячного затемнення.',
        config: { mode: 'both', focusPhase: 'full' },
        unlockCostInvestment: 10,
      },
    ],
  },
  'punnett-genetics-lab': {
    subject: 'science',
    icon: '🧬',
    gradeBands: ['7-9', '10-12'],
    extraPresets: [
      {
        id: 'punnett-50',
        label: 'Аналізуюче схрещування (50%)',
        difficulty: 'Поглиблений',
        instruction: 'Доберіть батьків, щоб отримати 50% домінантного і 50% рецесивного фенотипу.',
        config: { targetDominantPct: 50 },
      },
    ],
  },
  'ballistic-trajectory': {
    subject: 'physics',
    icon: '🎯',
    gradeBands: ['5-6', '7-9', '10-12'],
    extraPresets: [
      {
        id: 'ballistic-secret',
        label: 'Секретний полігон (600 м)',
        difficulty: 'Дослідницький',
        instruction: 'Вразіть далеку ціль на відстані 600 м із урахуванням вітру.',
        config: { targetDistanceMeters: 600, toleranceMeters: 35, gravity: 9.81 },
        unlockCostInvestment: 12,
      },
    ],
  },
  'geometry-cannon': {
    subject: 'physics',
    icon: '📐',
    gradeBands: ['7-9', '10-12'],
    extraPresets: [
      {
        id: 'gc-480',
        label: 'Дальність 480 м',
        difficulty: 'Поглиблений',
        instruction: 'Знайдіть кут запуску для дальності 480 м.',
        config: { targetDistanceMeters: 480, toleranceMeters: 35 },
      },
    ],
  },
  'circuit-flashlight': {
    subject: 'physics',
    icon: '💡',
    gradeBands: ['5-6', '7-9', '10-12'],
    extraPresets: [
      {
        id: 'circuit-9v',
        label: 'Батарея 9 В',
        difficulty: 'Поглиблений',
        instruction: 'Захистіть світлодіод від перегріву при живленні 9 В (струм ≤ 20 мА).',
        config: {
          sourceVoltage: 9,
          ledDropVoltage: 2.1,
          maxSafeCurrentMa: 20,
          availableResistorsOhm: [100, 330, 470, 1000],
        },
      },
    ],
  },
  'optics-lens-lab': {
    subject: 'physics',
    icon: '🔍',
    gradeBands: ['7-9', '10-12'],
    extraPresets: [
      {
        id: 'optics-magnify',
        label: 'Збільшене зображення',
        difficulty: 'Поглиблений',
        instruction: 'Розташуйте предмет між F і 2F (F = 10 см), щоб отримати збільшене зображення.',
        config: { focalLengthCm: 10, objectDistanceCm: 15 },
      },
    ],
  },
  'simple-machines-lab': {
    subject: 'physics',
    icon: '⚙️',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'lever-moments',
        label: 'Правило моментів',
        difficulty: 'Поглиблений',
        instruction: 'Зрівноважте нерівноплечий важіль, підбираючи масу та плече сили.',
        config: { mode: 'all', targetBalanced: true },
      },
    ],
  },
  'drag-sorter-protocol': {
    subject: 'cybersecurity',
    icon: '🛡️',
    gradeBands: ['1-4', '5-6', '7-9'],
    extraPresets: [
      {
        id: 'cyber-passwords',
        label: 'Надійні паролі та 2FA',
        difficulty: 'Поглиблений',
        instruction: 'Відділіть безпечні звички входу від ризикованих дій.',
        config: {
          mode: 'baskets',
          baskets: [
            { id: 'safe', label: 'Надійно', symbol: '●' },
            { id: 'risk', label: 'Ризик', symbol: '▲' },
          ],
          items: [
            { id: 'p1', text: 'Унікальна парольна фраза + 2FA', targetBasketId: 'safe' },
            { id: 'p2', text: 'Один пароль 123456 для всіх сайтів', targetBasketId: 'risk' },
          ],
        },
      },
    ],
  },
  'data-manipulator-xray': {
    subject: 'cybersecurity',
    icon: '🔎',
    gradeBands: ['5-6', '7-9', '10-12'],
    extraPresets: [
      {
        id: 'xray-small-sample',
        label: 'Мала вибірка n = 12',
        difficulty: 'Дослідницький',
        instruction: 'Викрийте маніпуляцію графіка з обрізаною віссю та малою вибіркою.',
        config: {
          audience: 'student',
          headline: '«9 із 10 підлітків обрали новий напій!»',
          claimText: 'Опитано лише 12 знайомих, але висновок поширено на всю країну.',
          seriesLabels: ['Так', 'Ні'],
          values: [9, 3],
          truncatedMin: 2,
          honestMin: 0,
          maxVal: 12,
          unit: 'осіб',
          sampleSize: 12,
          expectedTags: ['Мала вибірка (n < 30)'],
          tagOptions: ['Обрізана вісь Y', 'Мала вибірка (n < 30)', 'Помилка вижилого'],
        },
        unlockCostInvestment: 8,
      },
    ],
  },
  'logic-gates-tracer': {
    subject: 'informatics',
    icon: '🔌',
    gradeBands: ['5-6', '7-9', '10-12'],
    extraPresets: [
      {
        id: 'gate-and',
        label: 'Вентиль AND (A ∧ B = 1)',
        difficulty: 'Поглиблений',
        instruction: 'Увімкніть входи A і B так, щоб вихід вентиля AND дорівнював 1.',
        config: { gateType: 'AND', targetOutput: 1 },
      },
    ],
  },
  'spreadsheet-formula-lab': {
    subject: 'informatics',
    icon: '📊',
    gradeBands: ['5-6', '7-9', '10-12'],
    extraPresets: [
      {
        id: 'sheet-average',
        label: 'Середнє значення =AVERAGE',
        difficulty: 'Поглиблений',
        instruction: 'Обчисліть середній бал формулою =AVERAGE(B2:B5) у клітинці B6.',
        config: {
          targetCell: 'B6',
          expectedValue: 10,
          requireFormula: true,
          lockedCells: ['A1', 'B1', 'A2', 'B2', 'A3', 'B3', 'A4', 'B4', 'A5', 'B5', 'A6'],
          initialCells: {
            A1: 'Предмет',
            B1: 'Бал',
            A2: 'Математика',
            B2: '10',
            A3: 'Мова',
            B3: '11',
            A4: 'Історія',
            B4: '9',
            A5: 'Інформатика',
            B5: '10',
            A6: 'Середній',
            B6: '',
          },
        },
      },
    ],
  },
  'code-runner-lite': {
    subject: 'informatics',
    icon: '💻',
    gradeBands: ['5-6', '7-9', '10-12'],
    extraPresets: [
      {
        id: 'code-even',
        label: 'Сума парних до 8 (=20)',
        difficulty: 'Поглиблений',
        instruction: 'Запустіть або виправте цикл, щоб вивести суму парних чисел 2+4+6+8 (очікується: 20).',
        config: {
          starterCode:
            "let sum = 0;\nfor (let i = 2; i <= 8; i += 2) {\n  sum += i;\n  trace('Парне', { i, sum });\n}\nconsole.log(sum);",
          expectedOutput: '20',
          timeoutMs: 1000,
        },
      },
    ],
  },
  'phonetic-transcription': {
    subject: 'ukrainian',
    icon: '🗣️',
    gradeBands: ['1-4', '5-6'],
    extraPresets: [
      {
        id: 'phon-knyha',
        label: 'Слово «книга»',
        difficulty: 'Поглиблений',
        instruction: 'Поділіть слово «книга» на склади, оберіть наголос і транскрипцію.',
        config: {
          word: 'книга',
          targetSyllables: 'кни-га',
          targetStressedIndex: 1,
          targetTranscription: '[книга]',
        },
      },
    ],
  },
  'morpheme-syntax-builder': {
    subject: 'ukrainian',
    icon: '🧩',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'morph-both',
        label: 'Морфеми + Синтаксис',
        difficulty: 'Поглиблений',
        instruction: 'Виконайте розбір слова за будовою та визначте члени речення.',
        config: { mode: 'both' },
      },
    ],
  },
  'story-arc-composer': {
    subject: 'ukrainian',
    icon: '📚',
    gradeBands: ['5-6', '7-9', '10-12'],
    extraPresets: [
      {
        id: 'arc-climax',
        label: 'Дуга твору й персонажі',
        difficulty: 'Поглиблений',
        instruction: 'Вибудуйте експозицію, кульмінацію та розв’язку твору.',
        config: { mode: 'all' },
      },
    ],
  },
  'thesis-outline-builder': {
    subject: 'ukrainian',
    icon: '📝',
    gradeBands: ['5-6', '7-9', '10-12'],
    extraPresets: [
      {
        id: 'outline-energy',
        label: 'Аргументація про енергозбереження',
        difficulty: 'Поглиблений',
        instruction: 'Складіть переконливий конспект від тези до висновку.',
        config: {
          topic: 'Енергозбереження в школі',
          cards: [
            { id: 'c2', role: 'argument', text: 'Датчики руху вимикають світло у порожніх коридорах.' },
            { id: 'c4', role: 'conclusion', text: 'Тому розумне освітлення зменшує витрати без втрати комфорту.' },
            { id: 'c1', role: 'thesis', text: 'Автоматизація освітлення економить до третини електроенергії.' },
            { id: 'c3', role: 'fact', text: 'За місяць споживання в школі впало на 28%.' },
          ],
        },
      },
    ],
  },
  'timeline-compass-map': {
    subject: 'history',
    icon: '🧭',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'hist-kozak',
        label: 'Козацька доба',
        difficulty: 'Поглиблений',
        instruction: 'Впорядкуйте історичні дати й звірте напрямок за компасом.',
        config: {
          mode: 'timeline',
          events: ['1556: Заснування Січі', '1648: Жовтоводська битва', '1710: Конституція Пилипа Орлика'],
        },
      },
    ],
  },
  'historical-atlas-bc-ad': {
    subject: 'history',
    icon: '🗺️',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'atlas-bc-ad',
        label: 'Шкала до н. е. ↔ н. е.',
        difficulty: 'Поглиблений',
        instruction: 'Виміряйте масштаб шляху на карті та інтервал між датами різних ер.',
        config: { mode: 'both', kmPerUnit: 25 },
      },
    ],
  },
  'dialogue-phrase-builder': {
    subject: 'foreign',
    icon: '💬',
    gradeBands: ['1-4', '5-6', '7-9'],
    extraPresets: [
      {
        id: 'en-dialogue',
        label: 'Питання та Past Simple',
        difficulty: 'Поглиблений',
        instruction: 'Зберіть репліку у правильному порядку слів і прослухайте вимову.',
        config: { mode: 'all', langCode: 'en-US', verbKey: 'travel' },
      },
    ],
  },
  'blueprint-projection-studio': {
    subject: 'tech',
    icon: '📐',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'bp-step',
        label: 'Проєкції та розкрій листа',
        difficulty: 'Поглиблений',
        instruction: 'Створіть ортогональні види деталі й мінімізуйте відходи розкрою.',
        config: { mode: 'all', initialProfile: 'step_right', initialL: 90, initialW: 50, initialH: 60 },
      },
    ],
  },
  'pixel-embroidery-grid': {
    subject: 'art',
    icon: '🪡',
    gradeBands: ['1-4', '5-6', '7-9'],
    extraPresets: [
      {
        id: 'embroidery-8x8',
        label: 'Орнамент 8×8',
        difficulty: 'Поглиблений',
        instruction: 'Викладіть симетричний візерунок на полотні 8×8.',
        config: { size: 8, enforceSymmetry: 'vertical' },
      },
    ],
  },
  'color-perspective-studio': {
    subject: 'art',
    icon: '🎨',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'art-perspective',
        label: 'Перспектива та горизонт',
        difficulty: 'Поглиблений',
        instruction: 'Налаштуйте лінію горизонту (38%) і точку сходу F (50%).',
        config: { mode: 'perspective', targetHorizon: 38, targetVanishing: 50, tolerance: 8 },
      },
    ],
  },
  'music-sequencer-ear': {
    subject: 'music',
    icon: '🎵',
    gradeBands: ['1-4', '5-6', '7-9'],
    extraPresets: [
      {
        id: 'music-major',
        label: 'Ритм і мелодія (112 BPM)',
        difficulty: 'Поглиблений',
        instruction: 'Послухайте послідовність нот та відтворіть її на клавішах.',
        config: {
          mode: 'ear_melody',
          difficulty: 'intermediate',
          scale: 'major',
          tempoBpm: 112,
          targetNotes: ['До', 'Ре', 'Мі', 'Соль'],
        },
      },
    ],
  },
  'sandbox-game-bridge': {
    subject: 'informatics',
    icon: '🎮',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
  },
  'motion-kinematics-lab': {
    subject: 'math',
    icon: '🚆',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'kinematics-catchup',
        label: 'Рух навздогін',
        difficulty: 'Поглиблений',
        instruction: 'Налаштуйте швидкість переслідувача v₁ > v₂, щоб скоротити розрив.',
        config: { mode: 'catch_up', initialV1: 80, initialV2: 50, initialDistanceKm: 90, initialTimeH: 3, targetGapKm: 0 },
      },
    ],
  },
  'percent-ratio-balance': {
    subject: 'math',
    icon: '💯',
    gradeBands: ['5-6', '7-9'],
    extraPresets: [
      {
        id: 'percent-avg',
        label: 'Середнє арифметичне = 10',
        difficulty: 'Поглиблений',
        instruction: 'Вирівняйте значення стовпчиків так, щоб середнє арифметичне дорівнювало 10.',
        config: { mode: 'average_bars', targetAverage: 10 },
      },
    ],
  },
  'ortho-punctuation-lab': {
    subject: 'ukrainian',
    icon: '✍️',
    gradeBands: ['1-4', '5-6', '7-9'],
  },
  'historical-sources-lab': {
    subject: 'history',
    icon: '🏺',
    gradeBands: ['5-6', '7-9'],
  },
  'nature-phenomena-lab': {
    subject: 'science',
    icon: '💧',
    gradeBands: ['5-6', '7-9'],
  },
  'algo-grid-runner': {
    subject: 'informatics',
    icon: '🤖',
    gradeBands: ['1-4', '5-6', '7-9'],
  },
};

export function getSimulatorCatalog(): SimulatorCatalogItem[] {
  const registered = EngineRegistry.getAllEngines().filter(
    (eng) => !ALIAS_ENGINE_IDS.has(eng.engineId)
  );

  return registered.map((eng) => {
    const meta = ENGINE_META[eng.engineId] || {
      subject: 'science' as LabSubjectId,
      icon: '🧪',
      gradeBands: ['5-6' as LabGradeBand],
    };
    const basePresetData = ENGINE_CONFIG_PRESETS[eng.engineId];
    const basePreset: SimulatorLabPreset = {
      id: 'base',
      label: 'Базове тренування',
      difficulty: 'Базовий',
      instruction: basePresetData?.instruction || eng.description,
      config: basePresetData?.config || {},
    };
    return {
      engineId: eng.engineId,
      title: eng.title,
      description: eng.description,
      subject: meta.subject,
      icon: meta.icon,
      gradeBands: meta.gradeBands,
      presets: [basePreset, ...(meta.extraPresets || [])],
    };
  });
}
