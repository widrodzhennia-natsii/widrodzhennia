import { MicroFrame } from '../contracts/microFeed.contract';

interface SeedTemplate {
  seedKey: string;
  gradeBand: 'elementary' | 'middle' | 'senior' | 'all';
  subjectCategory: string;
  subjectTitle: string;
  topicLabel: string;
  kind: MicroFrame['kind'];
  estimatedSec: number;
  headline: string;
  associativeHook: string;
  bodyText: string;
  fullBodyText?: string;
  formulaText?: string;
  illustrationKind?: MicroFrame['illustrationKind'];
  comicScene?: MicroFrame['comicScene'];
  inlineWidgetMarkup?: string;
  interaction: MicroFrame['interaction'];
}

const INTERDISCIPLINARY_SEEDS: SeedTemplate[] = [
  {
    seedKey: 'seed_uk_cafe_ptah',
    gradeBand: 'all',
    subjectCategory: 'ukrainian',
    subjectTitle: 'Українська мова',
    topicLabel: 'Префікси з-, с-',
    kind: 'associative_anchor',
    illustrationKind: 'bird_cafe',
    estimatedSec: 20,
    headline: 'Сизий ПТаХ у КаФе',
    associativeHook:
      'У затишному КаФе сів Сизий ПТаХ. Його Сизий колір підказує префікс «С-» перед літерами К, Ф, П, Т, Х.',
    bodyText:
      'Перед усіма іншими приголосними та голосними пишемо префікс З- (зробити, зшити). Лише перед К, П, Т, Ф, Х ставимо С-.',
    interaction: {
      kind: 'quick_check',
      question: 'Який префікс оберемо в слові «(_)фотографувати»?',
      options: ['С- (бо «ф» є в КаФе ПТаХ)', 'З- (бо слово довге)', 'Зі- (бо зручніше вимовляти)'],
      correctIndex: 0,
      explanation: 'Літера «Ф» входить до фрази КаФе ПТаХ — отже пишемо префікс С-: сфотографувати.',
    },
  },
  {
    seedKey: 'seed_math_fractions',
    gradeBand: 'elementary',
    subjectCategory: 'math',
    subjectTitle: 'Математика',
    topicLabel: 'Звичайні дроби',
    kind: 'associative_anchor',
    illustrationKind: 'fraction_pie',
    estimatedSec: 20,
    headline: 'Знам’я на землі, лічильник угорі',
    associativeHook:
      'ЗНАМЕННИК стоїть унизу, на землі — показує, на скільки рівних шматків порізали ціле. ЧИСЕЛЬНИК угорі — скільки взяли.',
    bodyText: 'Щоб не плутати верх і низ дробу, уяви яблуко чи піцу, розділену на рівні частини.',
    formulaText: '\\frac{\\text{чисельник (скільки взяли)}}{\\text{знаменник (на скільки поділили)}}',
    interaction: {
      kind: 'quick_check',
      question: 'Торт розрізали на 8 рівних шматків і взяли 3. Де стоїть число 8?',
      options: ['У знаменнику (внизу)', 'У чисельнику (угорі)', 'Перед дробом'],
      correctIndex: 0,
      explanation: '8 — це кількість рівних частин, на яку поділили ціле, тобто знаменник (внизу).',
    },
  },
  {
    seedKey: 'seed_math_percent',
    gradeBand: 'middle',
    subjectCategory: 'math',
    subjectTitle: 'Математика',
    topicLabel: 'Відсотки',
    kind: 'express_concept',
    estimatedSec: 20,
    headline: '1% — це одна копійка від гривні',
    associativeHook:
      'У слові відСОТок захована СОТня: 1% = 1/100 частина цілого, як 1 копійка у 100-копійчаній гривні.',
    bodyText: 'Щоб знайти 10% від будь-якого числа, достатньо просто поділити його на 10 (перенести кому вліво).',
    formulaText: '1\\% = 0.01 = \\frac{1}{100}',
    interaction: {
      kind: 'quick_check',
      question: 'Скільки становить 10% від 250 грн?',
      options: ['25 грн', '2.5 грн', '50 грн'],
      correctIndex: 0,
      explanation: '10% — це десята частина: 250 : 10 = 25 грн.',
    },
  },
  {
    seedKey: 'seed_physics_pressure',
    gradeBand: 'middle',
    subjectCategory: 'physics',
    subjectTitle: 'Фізика',
    topicLabel: 'Тиск твердих тіл',
    kind: 'associative_anchor',
    illustrationKind: 'ski_pressure',
    estimatedSec: 25,
    headline: 'Лижі проти підборів на снігу',
    associativeHook:
      'Широкі лижі розподіляють вагу на велику площу S, тому тиск малий і ти не провалюєшся в замети.',
    bodyText: 'Сила тяжіння однакова, але що менша площа опори, то сильніше вона тисне в одну точку.',
    formulaText: 'p = \\frac{F}{S}',
    interaction: {
      kind: 'self_recall',
      prompt: 'Згадай: якщо площу опори збільшити вдвічі за тієї самої сили, тиск…',
      revealText: 'Зменшиться вдвічі! Тиск обернено пропорційний площі S.',
      actionLabel: 'Перевірити відповідь',
    },
  },
  {
    seedKey: 'seed_senior_quadratic_vieta',
    gradeBand: 'senior',
    subjectCategory: 'math',
    subjectTitle: 'Алгебра',
    topicLabel: 'Теорема Вієта',
    kind: 'express_concept',
    estimatedSec: 25,
    headline: 'Вієт: сума з мінусом, добуток як є',
    associativeHook:
      'У зведеному рівнянні x² + bx + c = 0: добуток коренів стоїть «чесно» (+c), а сума завжди «перевертає знак» (-b).',
    bodyText: 'Спершу шукай пару чисел за добутком c, а потім перевіряй знаком суми -b.',
    formulaText: 'x_1 + x_2 = -b,\\quad x_1 \\cdot x_2 = c',
    interaction: {
      kind: 'quick_check',
      question: 'Для рівняння x² - 5x + 6 = 0 добуток коренів дорівнює:',
      options: ['6', '-5', '5'],
      correctIndex: 0,
      explanation: 'У теоремі Вієта добуток коренів дорівнює вільному члену c = 6 (а корені 2 і 3).',
    },
  },
  {
    seedKey: 'seed_bio_chlorophyll',
    gradeBand: 'all',
    subjectCategory: 'science',
    subjectTitle: 'Природознавство / Біологія',
    topicLabel: 'Фотосинтез',
    kind: 'associative_anchor',
    illustrationKind: 'leaf_sun',
    estimatedSec: 20,
    headline: 'Зелена сонячна кухня',
    associativeHook:
      'Листок — це міні-кухня: світло Сонця гріє «плиту» хлорофілу, з води та вуглекислого газу готується цукор і кисень.',
    bodyText: 'Саме завдяки цьому процесу рослини самі створюють собі живлення та освіжають повітря киснем.',
    interaction: {
      kind: 'quick_check',
      question: 'Правда чи міф: під час фотосинтезу рослина виділяє кисень?',
      options: ['Правда', 'Міф'],
      correctIndex: 0,
      isBinaryDuel: true,
      explanation: 'Правда! Кисень (O₂) та глюкоза утворюються з води й CO₂ під дією світла.',
    },
  },
  {
    seedKey: 'seed_uk_touch_stress',
    gradeBand: 'all',
    subjectCategory: 'ukrainian',
    subjectTitle: 'Українська мова · Наголоси',
    topicLabel: 'Сенсорний тренажер наголосів',
    kind: 'touch_micro',
    estimatedSec: 15,
    headline: 'Наголос у слові «випадок»',
    associativeHook: 'Типовий тест ЗНО/НМТ: це не «випа́док», а «ви́падок» — наголос падає на перший склад!',
    bodyText: 'Торкнись наголошеної голосної літери прямо у слові:',
    interaction: {
      kind: 'touch_micro',
      mode: 'stress_tap',
      prompt: 'Де стоїть наголос у слові?',
      explanation: 'Правильно: ви́падок (наголос на «и»). Запам’ятай: «ВИ́падок — як ВИ́хід».',
      stressWord: {
        word: 'випадок',
        stressCharIndex: 1,
      },
    },
  },
  {
    seedKey: 'seed_uk_touch_punctuation',
    gradeBand: 'all',
    subjectCategory: 'ukrainian',
    subjectTitle: 'Українська мова · Пунктуація',
    topicLabel: 'Сенсорна пунктуація',
    kind: 'touch_micro',
    estimatedSec: 20,
    headline: 'Кома перед «але»',
    associativeHook: 'Перед протиставними сполучниками «а», «але», «проте» завжди ставимо кому — вони ніби розводять дві думки.',
    bodyText: 'Торкнись проміжку між словами, де потрібна кома:',
    interaction: {
      kind: 'touch_micro',
      mode: 'punctuation_tap',
      prompt: 'Постав кому в потрібному місці речення:',
      explanation: 'Перед сполучником «але» ставимо кому: «Сонце світило, але вітер був холодний».',
      punctuationData: {
        tokens: ['Сонце', 'світило', 'але', 'вітер', 'був', 'холодний.'],
        gapAnswers: { 1: ',' },
        availableMarks: [','],
      },
    },
  },
  {
    seedKey: 'seed_uk_touch_syntax',
    gradeBand: 'all',
    subjectCategory: 'ukrainian',
    subjectTitle: 'Українська мова · Синтаксис',
    topicLabel: 'Сенсорний розбір речення',
    kind: 'touch_micro',
    estimatedSec: 25,
    headline: 'Знайди граматичну основу',
    associativeHook: 'Граматична основа — це «хто/що?» (підмет) і «що робить?» (присудок).',
    bodyText: 'Обери мітку й торкнись слів основи в реченні:',
    interaction: {
      kind: 'touch_micro',
      mode: 'token_mark_tap',
      prompt: 'Познач підмет (───) і присудок (═══):',
      explanation: '«Вітер» (що?) — підмет; «несе» (що робить?) — присудок.',
      tokenMarkingData: {
        tools: [
          { id: 'subj', label: 'Підмет', preview: '───' },
          { id: 'pred', label: 'Присудок', preview: '═══' },
        ],
        tokens: [
          { text: 'Осінній', targetRole: null },
          { text: 'вітер', targetRole: 'subj' },
          { text: 'тихо', targetRole: null },
          { text: 'несе', targetRole: 'pred' },
          { text: 'листя.', targetRole: null },
        ],
      },
    },
  },
  {
    seedKey: 'seed_uk_touch_ortho',
    gradeBand: 'all',
    subjectCategory: 'ukrainian',
    subjectTitle: 'Українська мова · Правопис',
    topicLabel: 'Сенсорний правопис пре- / при-',
    kind: 'touch_micro',
    estimatedSec: 20,
    headline: 'Пре- чи При- у слові?',
    associativeHook: 'Якщо слово означає «біля чогось» або «наближення» — пишемо «при-». Якщо «дуже» — пишемо «пре-».',
    bodyText: 'Торкнись виділеної букви, щоб обрати правильний префікс:',
    interaction: {
      kind: 'touch_micro',
      mode: 'ortho_toggle_tap',
      prompt: 'Обери правильну літеру (розташоване біля моря):',
      explanation: '«Приморський» — розташований біля моря (наближення), отже пишемо ПРИ-.',
      orthoData: {
        segments: [
          { text: 'пр' },
          { text: 'е', options: ['е', 'и'], correctOption: 'и' },
          { text: 'морський' },
        ],
      },
    },
  },
  {
    seedKey: 'seed_math_touch_fraction',
    gradeBand: 'elementary',
    subjectCategory: 'math',
    subjectTitle: 'Математика',
    topicLabel: 'Сенсорні дроби (SVG)',
    kind: 'touch_micro',
    estimatedSec: 20,
    headline: 'Зафарбуй дріб 3/5',
    associativeHook: 'Знаменник 5 — це 5 рівних частин, чисельник 3 — скільки секторів потрібно зафарбувати дотиком.',
    bodyText: 'Торкнись секторів кола, щоб отримати дріб 3/5:',
    interaction: {
      kind: 'touch_micro',
      mode: 'svg_fraction_tap',
      prompt: 'Зафарбуй рівно 3/5 круга прямо на схемі:',
      explanation: '3 зафарбовані сектори з 5 рівних дають дріб 3/5 (60% цілого).',
      fractionData: {
        targetNum: 3,
        den: 5,
        initialNum: 1,
        shape: 'pie',
      },
    },
  },
  {
    seedKey: 'seed_math_touch_axis',
    gradeBand: 'middle',
    subjectCategory: 'math',
    subjectTitle: 'Математика',
    topicLabel: 'Сенсорна числова вісь',
    kind: 'touch_micro',
    estimatedSec: 20,
    headline: 'Стрибок по числовій осі',
    associativeHook: 'Додати +4 на числовій осі означає пересунути точку на 4 поділки праворуч.',
    bodyText: 'Перетягни точку від 3 на 4 одиниці вправо:',
    interaction: {
      kind: 'touch_micro',
      mode: 'svg_axis_drag',
      prompt: 'Стартуємо в 3 і робимо крок +4. Постав маркер у правильну точку:',
      explanation: '3 + 4 = 7: точка зупиняється на поділці 7.',
      axisData: {
        min: 0,
        max: 10,
        start: 3,
        target: 7,
        step: 1,
      },
    },
  },
  {
    seedKey: 'seed_math_comic_angles',
    gradeBand: 'all',
    subjectCategory: 'math',
    subjectTitle: 'Математика · Геометрія',
    topicLabel: 'Види кутів (комікс)',
    kind: 'associative_anchor',
    estimatedSec: 25,
    headline: 'Хто тут тупий? Таємниця кутів',
    associativeHook:
      'Кут 40° — гострий, 90° — прямий мов край зошита, а >90° — тупий (не образливий, просто широко розкрився!).',
    bodyText:
      'Гострий кут менший за 90°, прямий дорівнює 90°, а тупий лежить між 90° та 180°.',
    fullBodyText:
      'Повний орієнтир для геометрії: гострий кут (від 0° до 90°) нагадує гострий носик ножиць; прямий кут (рівно 90°) утворюють сторінка зошита та стіна; тупий кут (від 90° до 180°) розкривається широко, наче спинка крісла для відпочинку; розгорнутий (180°) лягає в рівну пряму.',
    comicScene: {
      sceneType: 'angle_humor',
      isPlayfulHumor: true,
      speaker: 'Транспортирчик',
      avatar: '📐',
      defaultEmote: 'question',
      keyframes: [
        {
          label: 'Гострий',
          paramLabel: 'Кут α',
          paramValue: 40,
          unit: '°',
          bubbleText: 'Я 40° — гострий! Поки менше 90°, я вузький і колючий.',
          emote: 'joy',
          durationMs: 2600,
        },
        {
          label: 'Прямий',
          paramLabel: 'Кут α',
          paramValue: 90,
          unit: '°',
          bubbleText: 'Рівно 90° — прямий кут! Як рівний кут твоєї книжки.',
          emote: 'idea',
          durationMs: 2600,
        },
        {
          label: 'Тупий',
          paramLabel: 'Кут α',
          paramValue: 132,
          unit: '°',
          bubbleText: 'Ей, хто тут тупий?! Я 132° — просто розкрився ширше за 90°!',
          emote: 'question',
          durationMs: 3200,
        },
      ],
    },
    interaction: {
      kind: 'quick_check',
      question: 'Який із цих кутів називають тупим?',
      options: ['125° (більший за 90°, менший за 180°)', '45° (менший за 90°)', '90° (рівний прямому)'],
      correctIndex: 0,
      explanation: 'Тупий кут завжди більший за 90° і менший за 180°, як 125°.',
    },
  },
  {
    seedKey: 'seed_physics_comic_pendulum',
    gradeBand: 'middle',
    subjectCategory: 'physics',
    subjectTitle: 'Фізика · Енергія',
    topicLabel: 'Коливання маятника (комікс)',
    kind: 'associative_anchor',
    estimatedSec: 25,
    headline: 'Гойдалка енергії маятника',
    associativeHook:
      'Угорі маятник завмирає із запасом висоти, а внизу пролітає з найбільшою швидкістю.',
    bodyText: 'Потенціальна енергія висоти плавно переходить у кінетичну енергію руху і назад.',
    fullBodyText:
      'У крайніх точках відхилення (+32° і -32°) швидкість маятника на мить падає до нуля, бо вся енергія стала потенціальною. Проходячи нижню точку 0°, уся накопичена енергія перетворюється на кінетичну енергію руху.',
    comicScene: {
      sceneType: 'pendulum_motion',
      isPlayfulHumor: false,
      speaker: 'Професор Маятник',
      avatar: '🧭',
      defaultEmote: 'idea',
      keyframes: [
        {
          label: 'Лівий пік',
          paramLabel: 'Кут θ',
          paramValue: -32,
          unit: '°',
          bubbleText: 'Угорі завмер на мить: максимум потенціальної енергії висоти!',
          emote: 'idea',
          durationMs: 2500,
        },
        {
          label: 'Центр',
          paramLabel: 'Кут θ',
          paramValue: 0,
          unit: '°',
          bubbleText: 'Пролітаю низ на повній швидкості — уся енергія кінетична!',
          emote: 'joy',
          durationMs: 2500,
        },
        {
          label: 'Правий пік',
          paramLabel: 'Кут θ',
          paramValue: 32,
          unit: '°',
          bubbleText: 'І знову нагору — швидкість 0, запас висоти повернувся.',
          emote: 'idea',
          durationMs: 2500,
        },
      ],
    },
    interaction: {
      kind: 'self_recall',
      prompt: 'Де швидкість маятника найбільша під час гойдання?',
      revealText: 'У найнижчій точці траєкторії (0°), де потенціальна енергія стала кінетичною.',
      actionLabel: 'Зрозумів, закріпити',
    },
  },
];

function resolveGradeBand(gradeId: string): SeedTemplate['gradeBand'] {
  const num = Number(gradeId.replace(/\D+/g, '')) || 5;
  if (num <= 5) return 'elementary';
  if (num <= 8) return 'middle';
  return 'senior';
}

export interface SeedPoolFilterOptions {
  enableAnimatedComicCards?: boolean;
  enablePlayfulComicHumor?: boolean;
}

export function getInterdisciplinarySeedsForGrade(
  gradeId: string,
  gradeLabel: string,
  subjectCategoryFilter?: string[],
  comicOptions?: SeedPoolFilterOptions
): MicroFrame[] {
  const allowComic = comicOptions?.enableAnimatedComicCards !== false;
  const allowHumor = comicOptions?.enablePlayfulComicHumor !== false;
  const band = resolveGradeBand(gradeId);
  const matching = INTERDISCIPLINARY_SEEDS.filter((seed) => {
    if (seed.comicScene && !allowComic) return false;
    if (seed.comicScene?.isPlayfulHumor && !allowHumor) return false;
    const bandOk = seed.gradeBand === 'all' || seed.gradeBand === band;
    const catOk =
      !subjectCategoryFilter ||
      subjectCategoryFilter.length === 0 ||
      subjectCategoryFilter.includes(seed.subjectCategory);
    return bandOk && catOk;
  });

  const pool =
    matching.length > 0
      ? matching
      : INTERDISCIPLINARY_SEEDS.filter(
          (s) => (!s.comicScene || allowComic) && (!s.comicScene?.isPlayfulHumor || allowHumor)
        );
  return pool.map((seed, idx) => ({
    id: `${gradeId}::${seed.seedKey}`,
    kind: seed.kind,
    origin: 'interdisciplinary_seed',
    gradeId,
    gradeLabel,
    subjectId: `${gradeId}_${seed.subjectCategory}`,
    subjectTitle: seed.subjectTitle,
    subjectCategory: seed.subjectCategory,
    chapterId: `${seed.seedKey}_seed`,
    chapterIndex: idx,
    chapterTitle: seed.topicLabel,
    estimatedSec: seed.estimatedSec,
    headline: seed.headline,
    associativeHook: seed.associativeHook,
    bodyText: seed.bodyText,
    fullBodyText: seed.fullBodyText,
    formulaText: seed.formulaText,
    illustrationKind: seed.illustrationKind,
    comicScene: allowComic ? seed.comicScene : undefined,
    inlineWidgetMarkup: seed.inlineWidgetMarkup,
    interaction: seed.interaction,
    rewardSignature: `seed:${seed.seedKey}`,
  }));
}
