export interface BlockTypeTemplate {
  type: string;
  label: string;
  create: (idx: number) => any;
}

export const getUniqueBlockSortIds = (blocks: any[]): string[] => {
  const seen = new Set<string>();
  return blocks.map((blk, idx) => {
    const base = blk?.id ? String(blk.id) : `step_${idx}`;
    let candidate = base;
    let suffix = 1;
    while (seen.has(candidate)) {
      candidate = `${base}__${suffix}`;
      suffix += 1;
    }
    seen.add(candidate);
    return candidate;
  });
};

export const BLOCK_TYPE_TEMPLATES: BlockTypeTemplate[] = [
  {
    type: 'block_dialogue',
    label: '💬 Діалог персонажа',
    create: (i) => ({
      id: `dlg_${i}`,
      type: 'block_dialogue',
      speaker: 'Наставник',
      avatar: '👨‍🏫',
      emote: 'idea',
      text: 'Вітаю! Сьогодні розглянемо нову ідею на практиці.',
    }),
  },
  {
    type: 'block_anchor_fact',
    label: '📜 Контекстний факт',
    create: (i) => ({
      id: `fact_${i}`,
      type: 'block_anchor_fact',
      headline: 'Цікавий контекст',
      locationLabel: 'Довідка',
      contentSummary: 'Пояснення контексту {{deep_dive:title="Детальніше";text="Додаткова довідка"}}.',
    }),
  },
  {
    type: 'block_theory_rule',
    label: '📖 Правило теорії + SVG',
    create: (i) => ({
      id: `theory_${i}`,
      type: 'block_theory_rule',
      title: 'Опорне правило',
      ruleSummary: 'Формула та інтерактивна схема: {{rect_geo:w=6;h=4;unit="см"}}',
      formulaText: 'S = a · b',
      stepByStepBreakdown: ['Визначте відомі величини', 'Підставте у формулу'],
    }),
  },
  {
    type: 'block_text_marking',
    label: '✍️ Розбір речення та слів',
    create: (i) => ({
      id: `mark_${i}`,
      type: 'block_text_marking',
      title: 'Синтаксичний розбір',
      prompt: 'Позначте підмет і присудок у реченні.',
      sentence: '[[subj:Козаки]] впевнено [[pred:тримали]] оборону.',
      availableTools: ['subj', 'pred'],
      toleranceMode: 'exact',
      explanation: 'Хто? Козаки — підмет; що робили? тримали — присудок.',
    }),
  },
  {
    type: 'block_recognition_quiz',
    label: '🎯 Тест на розуміння',
    create: (i) => ({
      id: `quiz_${i}`,
      type: 'block_recognition_quiz',
      question: 'Оберіть правильне твердження:',
      options: [
        { text: 'Варіант А (точний)', isCorrect: true, feedbackSuccess: 'Саме так!' },
        { text: 'Варіант Б (хибний)', isCorrect: false, feedbackFail: 'Перевірте правило ще раз.' },
      ],
      explanation: 'Пояснення правильної відповіді.',
    }),
  },
  {
    type: 'block_notebook_task',
    label: '📝 Завдання у чернетці',
    create: (i) => ({
      id: `task_${i}`,
      type: 'block_notebook_task',
      title: 'Обчислення у чорновику',
      vars: { a: 'randInt(3, 9)', b: 'randInt(4, 8)', ans: 'a * b' },
      notebookPrompt: 'Знайдіть площу прямокутника зі сторонами {{a}} см і {{b}} см.',
      correctAnswer: '{{ans}}',
      unit: 'см²',
      hint: 'Перемножте сторони.',
    }),
  },
  {
    type: 'block_interactive_sandbox',
    label: '⚙️ Інтерактивний симулятор',
    create: (i) => ({
      id: `sandbox_${i}`,
      type: 'block_interactive_sandbox',
      engineId: 'ballistic-trajectory',
      instruction: 'Налаштуйте кут пострілу і досягніть цілі.',
      engineConfig: { targetDistanceMeters: 420, toleranceMeters: 40, gravity: 9.81 },
    }),
  },
  {
    type: 'block_somatic_pause',
    label: '🌿 Соматична пауза',
    create: (i) => ({
      id: `pause_${i}`,
      type: 'block_somatic_pause',
      activityId: 'vowel_sound_flow',
      durationSec: 20,
      guideVoiceText: 'Спокійний вдих і плавний видих на відкритих голосних А — О — У — І.',
    }),
  },
  {
    type: 'block_boss_challenge',
    label: '🏆 Підсумкова робота',
    create: (i) => ({
      id: `boss_${i}`,
      type: 'block_boss_challenge',
      title: 'Підсумкова перевірка',
      notebookPrompt: 'Обчисліть периметр квадрата зі стороною 7 см.',
      correctAnswer: '28',
      hint: 'P = 4 · a',
    }),
  },
  {
    type: 'block_cloze_fill',
    label: '🧩 Текст із пропусками',
    create: (i) => ({
      id: `cloze_${i}`,
      type: 'block_cloze_fill',
      title: 'Заповнення пропусків у контексті',
      prompt: 'Вставте правильні слова чи формули замість пропусків.',
      templateText: 'Сума кутів трикутника дорівнює [[gap:180]] градусів, а половина цього значення — [[gap:90]].',
      distractors: ['360', '45'],
      inputMode: 'hybrid',
      explanation: 'У плоскому трикутнику сума внутрішніх кутів завжди 180°.',
    }),
  },
  {
    type: 'block_matching_pairs',
    label: '🔗 Встановлення пар',
    create: (i) => ({
      id: `match_${i}`,
      type: 'block_matching_pairs',
      title: 'Встановлення відповідностей',
      prompt: 'З’єднайте поняття ліворуч із правильним визначенням праворуч.',
      pairs: [
        { id: 'p1', left: 'Площа прямокутника', right: 'S = a · b' },
        { id: 'p2', left: 'Периметр квадрата', right: 'P = 4 · a' },
        { id: 'p3', left: 'Шлях за часом і швидкістю', right: 'S = v · t' },
      ],
    }),
  },
  {
    type: 'block_ordering_sequence',
    label: '🔢 Впорядкування кроків',
    create: (i) => ({
      id: `order_${i}`,
      type: 'block_ordering_sequence',
      title: 'Впорядкування кроків алгоритму',
      prompt: 'Розташуйте дії у правильному порядку виконання.',
      directionLabel: 'Від першого кроку до результату',
      items: [
        'Прочитати умову та виділити дані',
        'Обрати формулу або план розв’язання',
        'Виконати обчислення й перевірити одиниці виміру',
      ],
    }),
  },
  {
    type: 'block_logic_review',
    label: '🕵️ Пошук помилки та аудит даних',
    create: (i) => ({
      id: `review_${i}`,
      type: 'block_logic_review',
      title: 'Перевірка розв’язання на помилку',
      claimedLabel: 'Запис учня у зошиті',
      claimedValue: '3 · (4 + 2) = 14',
      scenarioPrompt:
        'Учень розкрив дужки так: 3 · (4 + 2) = 3 · 4 + 2 = 12 + 2 = 14. Перевірте правильність міркування та оберіть висновок.',
      expectedVerdict: 'error_found',
      verdictOptions: [
        { id: 'already_solved', label: '✅ Запис точний — відповідь 14 правильна' },
        { id: 'error_found', label: '⚠️ У міркуванні є помилка — число 3 не помножили на 2' },
        { id: 'missing_data', label: '❓ Даних недостатньо для перевірки' },
      ],
      followUpQuestion: 'Запишіть правильний результат виразу 3 · (4 + 2):',
      followUpAnswer: '18',
      explanation: 'За розподільною властивістю множать кожен доданок: 3 · 4 + 3 · 2 = 12 + 6 = 18.',
      hint: 'Перевірте, чи обидва доданки в дужках помножено на 3.',
    }),
  },
  {
    type: 'block_bias_detector',
    label: '🔍 Детектор маніпуляцій',
    create: (i) => ({
      id: `bias_${i}`,
      type: 'block_bias_detector',
      title: 'Аналіз графіка та заголовка',
      headline: 'Продажі зросли у 5 разів за тиждень!',
      claimText: 'На графіку показано стрімкий стрибок з 92 до 96 одиниць при опитуванні n=5 осіб.',
      seriesLabels: ['Пн', 'Вт', 'Ср', 'Чт'],
      values: [92, 93, 95, 96],
      truncatedMin: 90,
      honestMin: 0,
      maxVal: 100,
      unit: '%',
      sampleSize: 5,
      biasOptions: ['Обрізана вісь Y', 'Мала вибірка', 'Кореляція ≠ причина'],
      expectedBiases: ['Обрізана вісь Y', 'Мала вибірка'],
      explanation: 'Обрізана вісь створює ілюзію 5-кратного росту при реальній зміні в 4%.',
    }),
  },
  {
    type: 'block_branching_decision',
    label: '🔀 Розвилка рішень',
    create: (i) => ({
      id: `branch_${i}`,
      type: 'block_branching_decision',
      title: 'Невідомий дзвінок із «банку»',
      situationTag: 'Кібергігієна',
      scenarioPrompt: 'Вам телефонують і просять назвати 3 цифри звороту картки та код з SMS, щоб «захистити рахунок».',
      initialMetrics: { safety: 60, trust: 50, time: 100 },
      choices: [
        {
          id: 'c1',
          label: 'Покласти слухавку та зателефонувати в банк самостійно',
          outcomeText: 'Правильна реакція! Справжній банк ніколи не питає CVV і коди SMS.',
          isOptimal: true,
          effects: { safety: 25, trust: 15, time: -10 },
        },
        {
          id: 'c2',
          label: 'Продиктувати код із SMS для «швидкої перевірки»',
          outcomeText: 'Небезпечно: шахраї отримали доступ до підтвердження операції.',
          isOptimal: false,
          effects: { safety: -40, trust: -15 },
        },
      ],
    }),
  },
];
