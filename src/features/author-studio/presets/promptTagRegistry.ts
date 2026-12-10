import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { ENGINE_CONFIG_PRESETS } from './engineConfigPresets';

export type GradeBandId = '1-4' | '5-6' | '7-9' | '10-12';

export type PromptSubjectId =
  | 'all'
  | 'math'
  | 'ukrainian'
  | 'literature'
  | 'foreign'
  | 'history'
  | 'science'
  | 'physics'
  | 'biology'
  | 'informatics'
  | 'cybersecurity'
  | 'technology'
  | 'music'
  | 'art';

export const ALIAS_PROMPT_ENGINE_IDS = new Set(['measurement-scales', 'khortytsia-cannon']);

export const GRADE_BAND_OPTIONS: Array<{
  id: GradeBandId;
  label: string;
  title: string;
  defaultGradeId: string;
  pedagogicalNotes: string;
}> = [
  {
    id: '1-4',
    label: '1–4 класи',
    title: 'Початкова школа (1–4 класи)',
    defaultGradeId: 'grade-02',
    pedagogicalNotes:
      'Короткі речення (1–2 на блок), наочні схеми без формул зі змінними, соматична пауза кожні 4–5 кроків, без bias_detector.',
  },
  {
    id: '5-6',
    label: '5–6 класи',
    title: 'Адаптаційний цикл НУШ (5–6 класи)',
    defaultGradeId: 'grade-05',
    pedagogicalNotes:
      'Повна базова палітра НУШ: прості vars-формули, синтаксичний і морфемний розбір, хронологія, фінансова/медійна безпека, прості симулятори.',
  },
  {
    id: '7-9',
    label: '7–9 класи',
    title: 'Базова середня школа (7–9 класи)',
    defaultGradeId: 'grade-08',
    pedagogicalNotes:
      'Усі 15 блоків, графіки функцій, теорема Піфагора, оптика, електрокола, детектор маніпуляцій, розгалужені дилеми з метриками.',
  },
  {
    id: '10-12',
    label: '10–12 класи',
    title: 'Профільна школа (10–12 класи)',
    defaultGradeId: 'grade-10',
    pedagogicalNotes:
      'Мінімум декоративних діалогів, акцент на дослідницькі симуляції (матриці, генетика, аудит даних), багатокрокові розрахунки та логічний рев’ю.',
  },
];

export const PROMPT_SUBJECT_OPTIONS: Array<{ id: PromptSubjectId; label: string }> = [
  { id: 'all', label: 'Усі предмети' },
  { id: 'math', label: '📐 Математика' },
  { id: 'ukrainian', label: '📖 Українська мова' },
  { id: 'literature', label: '📚 Література' },
  { id: 'foreign', label: '🇬🇧 Іноземна мова' },
  { id: 'history', label: '📜 Історія та громадянська' },
  { id: 'science', label: '🌿 Природознавство' },
  { id: 'physics', label: '⚛️ Фізика' },
  { id: 'biology', label: '🧬 Біологія' },
  { id: 'informatics', label: '💻 Інформатика' },
  { id: 'cybersecurity', label: '🛡️ Кібербезпека' },
  { id: 'technology', label: '🛠️ Технології' },
  { id: 'music', label: '🎵 Музичне мистецтво' },
  { id: 'art', label: '🎨 Образотворче мистецтво' },
];

export function gradeIdToBand(gradeId?: string): GradeBandId {
  const num = Number(String(gradeId || '').replace(/[^0-9]/g, ''));
  if (num >= 1 && num <= 4) return '1-4';
  if (num >= 7 && num <= 9) return '7-9';
  if (num >= 10) return '10-12';
  return '5-6';
}

export function normalizePromptSubject(subjectId?: string): PromptSubjectId {
  const raw = String(subjectId || '')
    .replace(/^grade_\d+_/i, '')
    .trim()
    .toLowerCase();
  if (!raw || raw === 'all' || raw === 'усі') return 'all';
  if (
    raw.includes('math') ||
    raw.includes('algebra') ||
    raw.includes('geometry') ||
    raw.includes('матем') ||
    raw.includes('алгебр') ||
    raw.includes('геометр')
  ) {
    return 'math';
  }
  if (
    raw.includes('ukrainian') ||
    raw.includes('mova') ||
    raw.includes('україн') ||
    raw.includes('мова')
  ) {
    return 'ukrainian';
  }
  if (raw.includes('literature') || raw.includes('літер')) return 'literature';
  if (
    raw.includes('foreign') ||
    raw.includes('english') ||
    raw.includes('інозем') ||
    raw.includes('англ')
  ) {
    return 'foreign';
  }
  if (
    raw.includes('history') ||
    raw.includes('civic') ||
    raw.includes('істор') ||
    raw.includes('громад')
  ) {
    return 'history';
  }
  if (raw.includes('physics') || raw.includes('фізик')) return 'physics';
  if (raw.includes('biology') || raw.includes('біолог')) return 'biology';
  if (
    raw.includes('science') ||
    raw.includes('nature') ||
    raw.includes('природ') ||
    raw.includes('пізнаєм')
  ) {
    return 'science';
  }
  if (raw.includes('informatics') || raw.includes('cs') || raw.includes('інформ')) {
    return 'informatics';
  }
  if (raw.includes('cyber') || raw.includes('кібер')) return 'cybersecurity';
  if (raw.includes('tech') || raw.includes('технолог') || raw.includes('труд')) return 'technology';
  if (raw.includes('music') || raw.includes('музич')) return 'music';
  if (raw.includes('art') || raw.includes('draw') || raw.includes('мист') || raw.includes('образот')) {
    return 'art';
  }
  return 'all';
}

export type BlockCategory = 'narrative' | 'theory' | 'practice' | 'critical' | 'branching';
export type ComplexityTier = 'core' | 'intermediate' | 'advanced';

export interface CanonicalBlockSpec {
  type: StoryBlock['type'];
  label: string;
  category: BlockCategory;
  complexityTier: ComplexityTier;
  gradeBands: GradeBandId[];
  subjects: 'all' | PromptSubjectId[];
  requiredFieldsSummary: string;
  compactYamlExample: string;
}

export const CANONICAL_BLOCK_SPECS: CanonicalBlockSpec[] = [
  {
    type: 'block_anchor_fact',
    label: '📜 Контекст / Якірний факт',
    category: 'narrative',
    complexityTier: 'core',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, headline, contentSummary (+ locationLabel?, formulaText?, stepByStepBreakdown?)',
    compactYamlExample: `- id: "fact-1"
  type: "block_anchor_fact"
  headline: "Короткий заголовок факту"
  locationLabel: "Довідка"
  contentSummary: "Факт із реального життя чи історії."`,
  },
  {
    type: 'block_dialogue',
    label: '💬 Діалог персонажа',
    category: 'narrative',
    complexityTier: 'core',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, speaker, avatar, text (+ emote?: idea|joy|question|sweat)',
    compactYamlExample: `- id: "dlg-1"
  type: "block_dialogue"
  speaker: "Наставник"
  avatar: "👨‍🏫"
  emote: "idea"
  text: "Стисла репліка-супровід (1–2 речення)."`,
  },
  {
    type: 'block_theory_rule',
    label: '📖 Опорне правило / Теорія',
    category: 'theory',
    complexityTier: 'core',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, title, ruleSummary (+ formulaText?, codeSnippet?, codeLanguage?, stepByStepBreakdown[])',
    compactYamlExample: `- id: "theory-1"
  type: "block_theory_rule"
  title: "Назва правила"
  ruleSummary: "Чітке правило + інлайн-схема або [[ortho:...]]."
  stepByStepBreakdown:
    - "Крок 1: ..."
    - "Крок 2: ..."`,
  },
  {
    type: 'block_recognition_quiz',
    label: '🎯 Тест із поясненням (Quiz)',
    category: 'practice',
    complexityTier: 'core',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, question, options[{text, isCorrect, feedbackSuccess?, feedbackFail?, theoryRefId?}], explanation',
    compactYamlExample: `- id: "quiz-1"
  type: "block_recognition_quiz"
  question: "Чітке запитання?"
  options:
    - { text: "Правильний варіант", isCorrect: true, feedbackSuccess: "Точно!" }
    - { text: "Типова помилка", isCorrect: false, feedbackFail: "Перевірте правило." }
  explanation: "Коротке пояснення."`,
  },
  {
    type: 'block_notebook_task',
    label: '📝 Задача у чорновику',
    category: 'practice',
    complexityTier: 'core',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, title, notebookPrompt, correctAnswer (+ unit?, hint?, answerTolerance?)',
    compactYamlExample: `- id: "task-1"
  type: "block_notebook_task"
  title: "Обчислення в зошиті"
  notebookPrompt: "Умова задачі..."
  correctAnswer: "24"
  unit: "см²"
  hint: "Підказка без готової відповіді."`,
  },
  {
    type: 'block_interactive_sandbox',
    label: '⚙️ Інтерактивний симулятор',
    category: 'practice',
    complexityTier: 'intermediate',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, engineId, instruction, engineConfig (+ reactionZones?)',
    compactYamlExample: `- id: "sim-1"
  type: "block_interactive_sandbox"
  engineId: "fraction-slicer"
  instruction: "Завдання у симуляторі."
  engineConfig: { targetNumerator: 3, targetDenominator: 4 }`,
  },
  {
    type: 'block_somatic_pause',
    label: '🌿 Соматична / голосова пауза',
    category: 'narrative',
    complexityTier: 'core',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, activityId (double_sigh|eye_eight|muscle_squeeze|vocal_humming|vowel_sound_flow), durationSec',
    compactYamlExample: `- id: "pause-1"
  type: "block_somatic_pause"
  activityId: "double_sigh"
  durationSec: 20`,
  },
  {
    type: 'block_boss_challenge',
    label: '🏆 Підсумковий виклик',
    category: 'practice',
    complexityTier: 'intermediate',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, title, notebookPrompt, correctAnswer (+ unit?, hint?)',
    compactYamlExample: `- id: "boss-1"
  type: "block_boss_challenge"
  title: "Фінальна перевірка"
  notebookPrompt: "Підсумкове завдання уроку..."
  correctAnswer: "36"`,
  },
  {
    type: 'block_cloze_fill',
    label: '🧩 Пропуски у тексті (Cloze)',
    category: 'practice',
    complexityTier: 'core',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, title, prompt, templateText ([[gap:ans]]), distractors[], inputMode (bank|typing|hybrid)',
    compactYamlExample: `- id: "cloze-1"
  type: "block_cloze_fill"
  title: "Вставте пропущене"
  prompt: "Доповніть правило:"
  templateText: "Периметр квадрата P = [[gap:4]] · a."
  distractors: ["2", "a"]
  inputMode: "hybrid"`,
  },
  {
    type: 'block_matching_pairs',
    label: '🔗 Відповідність пар (Matching)',
    category: 'practice',
    complexityTier: 'core',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, title, prompt, pairs[{id, left, right}]',
    compactYamlExample: `- id: "match-1"
  type: "block_matching_pairs"
  title: "Поєднайте пари"
  prompt: "З’єднайте поняття та визначення:"
  pairs:
    - { id: "p1", left: "Поняття А", right: "Значення А" }
    - { id: "p2", left: "Поняття Б", right: "Значення Б" }`,
  },
  {
    type: 'block_text_marking',
    label: '✍️ Розбір слів / морфем у реченні',
    category: 'practice',
    complexityTier: 'intermediate',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian', 'literature', 'foreign', 'history', 'cybersecurity'],
    requiredFieldsSummary: 'id, type, title, prompt, sentence ([[subj:...]] або [[morpheme_parts:...]]), availableTools[], toleranceMode',
    compactYamlExample: `- id: "mark-1"
  type: "block_text_marking"
  title: "Морфемний або синтаксичний розбір"
  prompt: "Позначте частини:"
  sentence: "[[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]]"
  availableTools: ["prefix", "root", "suffix", "ending"]
  toleranceMode: "exact"`,
  },
  {
    type: 'block_ordering_sequence',
    label: '🔢 Впорядкування кроків / подій',
    category: 'practice',
    complexityTier: 'intermediate',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, title, prompt, directionLabel, items[] (у правильному порядку)',
    compactYamlExample: `- id: "order-1"
  type: "block_ordering_sequence"
  title: "Хронологія або алгоритм"
  prompt: "Впорядкуйте від першого до останнього:"
  directionLabel: "Раніше → Пізніше"
  items: ["Крок 1", "Крок 2", "Крок 3"]`,
  },
  {
    type: 'block_logic_review',
    label: '🔎 Пошук помилки в розв’язанні',
    category: 'critical',
    complexityTier: 'intermediate',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, title, prompt, steps[{id, text, isFlawed, flawReason?}], explanation',
    compactYamlExample: `- id: "review-1"
  type: "block_logic_review"
  title: "Знайдіть хибний крок"
  prompt: "Натисніть на крок із помилкою:"
  steps:
    - { id: "s1", text: "Дано: P = 2*(a+b)", isFlawed: false }
    - { id: "s2", text: "P = a * b", isFlawed: true, flawReason: "Це формула площі, а не периметра." }`,
  },
  {
    type: 'block_bias_detector',
    label: '📊 Детектор маніпуляцій у даних',
    category: 'critical',
    complexityTier: 'advanced',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['cybersecurity', 'informatics', 'history', 'math', 'biology'],
    requiredFieldsSummary: 'id, type, title, headline, claimText, seriesLabels[], values[], truncatedMin, honestMin, maxVal, biasOptions[], expectedBiases[]',
    compactYamlExample: `- id: "bias-1"
  type: "block_bias_detector"
  title: "Аудит графіка"
  headline: "Гучний заголовок"
  claimText: "Пояснення маніпуляції."
  seriesLabels: ["Січ", "Лют", "Бер"]
  values: [95, 96, 98]
  truncatedMin: 94
  honestMin: 0
  maxVal: 100
  biasOptions: ["Обрізана вісь Y", "Мала вибірка"]
  expectedBiases: ["Обрізана вісь Y"]`,
  },
  {
    type: 'block_branching_decision',
    label: '🔀 Розвилка рішень із наслідками',
    category: 'branching',
    complexityTier: 'advanced',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary: 'id, type, title, situationTag, scenarioPrompt, initialMetrics{}, choices[{id, label, outcomeText, isOptimal, effects{}, nextBlockId?}]',
    compactYamlExample: `- id: "branch-1"
  type: "block_branching_decision"
  title: "Вибір стратегії"
  situationTag: "Рішення"
  scenarioPrompt: "Опис дилеми..."
  initialMetrics: { safety: 60, trust: 50 }
  choices:
    - { id: "c1", label: "Обережний варіант", outcomeText: "Наслідок 1", isOptimal: true, effects: { safety: 20 } }
    - { id: "c2", label: "Ризикований варіант", outcomeText: "Наслідок 2", isOptimal: false, effects: { safety: -25 } }`,
  },
];

export interface InlineTextTagSpec {
  id: string;
  label: string;
  syntax: string;
  context: 'rich_text' | 'text_marking' | 'reactive_scope' | 'cloze';
  gradeBands: GradeBandId[];
  subjects: 'all' | PromptSubjectId[];
  snippet: string;
  hint: string;
}

export const INLINE_TEXT_TAG_SPECS: InlineTextTagSpec[] = [
  {
    id: 'ortho',
    label: 'Орфограма / Глосарій',
    syntax: '[[ortho:з[е/и]лений]]',
    context: 'rich_text',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: ['ukrainian', 'literature', 'foreign'],
    snippet: '[[ortho:з[е/и]лений]]',
    hint: 'Орфограма з двома клікабельними підказками в глосарії (також аліас [[term:...]]).',
  },
  {
    id: 'morpheme',
    label: 'Морфеми (візуально в тексті)',
    syntax: '[[morpheme:prefix:при|root:кордон|suffix:н|ending:ий]]',
    context: 'rich_text',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['ukrainian'],
    snippet: '[[morpheme:prefix:при|root:кордон|suffix:н|ending:ий]]',
    hint: 'Графічні позначки над словом у теорії/діалогах.',
  },
  {
    id: 'morpheme_parts',
    label: 'Морфеми (інтерактив у block_text_marking)',
    syntax: '[[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]]',
    context: 'text_marking',
    gradeBands: ['5-6', '7-9'],
    subjects: ['ukrainian'],
    snippet: '[[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]]',
    hint: 'Клікабельні частини слова виключно всередині sentence у block_text_marking.',
  },
  {
    id: 'subj',
    label: 'Підмет ═',
    syntax: '[[subj:слово]]',
    context: 'rich_text',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian'],
    snippet: '[[subj:слово]]',
    hint: 'Підмет (одна суцільна лінія, Ч/Б-сумісно).',
  },
  {
    id: 'pred',
    label: 'Присудок ≡',
    syntax: '[[pred:дієслово]]',
    context: 'rich_text',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian'],
    snippet: '[[pred:дієслово]]',
    hint: 'Присудок (подвійна лінія).',
  },
  {
    id: 'attr',
    label: 'Означення ∿',
    syntax: '[[attr:який]]',
    context: 'rich_text',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian'],
    snippet: '[[attr:який]]',
    hint: 'Означення (хвиляста лінія).',
  },
  {
    id: 'obj',
    label: 'Додаток --',
    syntax: '[[obj:кого]]',
    context: 'rich_text',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian'],
    snippet: '[[obj:кого]]',
    hint: 'Додаток (пунктирна лінія).',
  },
  {
    id: 'adv',
    label: 'Обставина ·-·',
    syntax: '[[adv:де]]',
    context: 'rich_text',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian'],
    snippet: '[[adv:де]]',
    hint: 'Обставина (штрихпунктир).',
  },
  {
    id: 'quote',
    label: 'Цитата «»',
    syntax: '[[quote:Пряма цитата]]',
    context: 'rich_text',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: ['literature', 'history', 'ukrainian', 'foreign'],
    snippet: '[[quote:Пряма цитата автора]]',
    hint: 'Блок-цитата з декоративною рискою.',
  },
  {
    id: 'thesis',
    label: 'Теза ✓',
    syntax: '[[thesis:Головна думка]]',
    context: 'rich_text',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: 'all',
    snippet: '[[thesis:Ключове положення уроку]]',
    hint: 'Акцентна теза (підсилюється лінзою «Факти»).',
  },
  {
    id: 'law_warn',
    label: 'Увага / Виняток !',
    syntax: '[[law_warn:Важливий виняток]]',
    context: 'rich_text',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    snippet: '[[law_warn:Важливий виняток із правила]]',
    hint: 'Попередження або пастка-виняток (також аліас [[warn:...]]).',
  },
  {
    id: 'evidence',
    label: 'Історичний / науковий доказ',
    syntax: '[[evidence:фраза]]',
    context: 'text_marking',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['history', 'science', 'biology', 'literature'],
    snippet: '[[evidence:археологічна знахідка]]',
    hint: 'Роль доказу всередині sentence у block_text_marking.',
  },
  {
    id: 'fine_print',
    label: 'Дрібний шрифт (маніпуляція)',
    syntax: '[[fine_print:умова]]',
    context: 'text_marking',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['cybersecurity', 'history', 'math'],
    snippet: '[[fine_print:підозріле посилання]]',
    hint: 'Прихована умова або фейковий маркер у block_text_marking.',
  },
  {
    id: 'gap',
    label: 'Пропуск для Cloze',
    syntax: '[[gap:відповідь]]',
    context: 'cloze',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: 'all',
    snippet: '[[gap:правильна відповідь]]',
    hint: 'Використовується лише в templateText усередині block_cloze_fill.',
  },
  {
    id: 'tangle',
    label: 'Реактивне число (Tangle)',
    syntax: '{{tangle:var="x";min=1;max=12;value=6;unit="см"}}',
    context: 'reactive_scope',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['math', 'physics', 'science', 'informatics'],
    snippet: '{{tangle:var="x";min=1;max=12;value=6;unit="см"}}',
    hint: 'Інтерактивне число прямо у реченні; змінює пов’язаний {{scope_expr:...}} і віджети.',
  },
  {
    id: 'scope_expr',
    label: 'Жива формула (LessonScope)',
    syntax: '{{scope_expr:expr="x * 2";label="P";unit="см"}}',
    context: 'reactive_scope',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['math', 'physics', 'science', 'informatics'],
    snippet: '{{scope_expr:expr="x * 2";label="P";unit="см"}}',
    hint: 'Автоматично перераховується при русі повзунка {{tangle:...}}.',
  },
];

export interface WidgetTagSpec {
  id: string;
  label: string;
  gradeBands: GradeBandId[];
  subjects: PromptSubjectId[];
  signatureSummary: string;
  snippet: string;
  notes: string;
}

export const WIDGET_TAG_SPECS: WidgetTagSpec[] = [
  {
    id: 'compare',
    label: 'Порівняння',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: ['math', 'science', 'history', 'biology'],
    signatureSummary: 'a=12;b=8;labelA="...";labelB="..."',
    snippet: '{{compare:a=12;b=8;labelA="Перше";labelB="Друге"}}',
    notes: 'Порівнює дві величини у вигляді штрихованих смуг.',
  },
  {
    id: 'split',
    label: 'Частина і ціле',
    gradeBands: ['1-4', '5-6'],
    subjects: ['math', 'science'],
    signatureSummary: 'total=100;left=35',
    snippet: '{{split:total=100;left=35}}',
    notes: 'Розклад цілого на дві частини зі слайдерами.',
  },
  {
    id: 'rect_geo',
    label: 'Прямокутник (S, P)',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['math', 'technology'],
    signatureSummary: 'w=8;h=5;unit="см"',
    snippet: '{{rect_geo:w=8;h=5;unit="см"}}',
    notes: 'Сітка клітинок + автоматичні S і P (підтримує varW/varH).',
  },
  {
    id: 'tape',
    label: 'Стрічкова схема',
    gradeBands: ['1-4', '5-6'],
    subjects: ['math'],
    signatureSummary: 'parts="18|12";labels="А|Б";whole="30"',
    snippet: '{{tape:parts="18|12";labels="Фрагмент 1|Фрагмент 2";whole="Усього 30"}}',
    notes: 'Складена стрічка відрізків через «|».',
  },
  {
    id: 'fraction',
    label: 'Дроби (коло/смуга)',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['math', 'science'],
    signatureSummary: 'num=3;den=4;mode="pie"|"bar"',
    snippet: '{{fraction:num=3;den=4;mode="pie"}}',
    notes: 'Візуалізує частки цілого; підтримує varNum/varDen.',
  },
  {
    id: 'angle',
    label: 'Кут',
    gradeBands: ['5-6', '7-9'],
    subjects: ['math', 'physics', 'technology'],
    signatureSummary: 'deg=45',
    snippet: '{{angle:deg=45}}',
    notes: 'Визначає тип кута зі слайдером; підтримує varDeg.',
  },
  {
    id: 'axis',
    label: 'Числова пряма',
    gradeBands: ['1-4', '5-6'],
    subjects: ['math'],
    signatureSummary: 'min=0;max=20;start=5;jump=7',
    snippet: '{{axis:min=0;max=20;start=5;jump=7}}',
    notes: 'Стрибки по числовій осі для додавання й віднімання.',
  },
  {
    id: 'balance',
    label: 'Важільні терези',
    gradeBands: ['5-6', '7-9'],
    subjects: ['math', 'physics'],
    signatureSummary: 'leftVal=15;rightVal=15;leftExpr="x + 5";rightExpr="15"',
    snippet: '{{balance:leftVal=15;rightVal=15;leftExpr="x + 5";rightExpr="15"}}',
    notes: 'Динамічні терези для рівнянь.',
  },
  {
    id: 'grid',
    label: 'Координатна сітка',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['math', 'informatics'],
    signatureSummary: 'rows=3;cols=4;points="1:2|3:1"',
    snippet: '{{grid:rows=3;cols=4;points="1:2|3:1"}}',
    notes: 'Сітка клітинок з опорними координатами.',
  },
  {
    id: 'formula',
    label: 'Картка формули',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['math', 'physics', 'informatics', 'biology'],
    signatureSummary: 'expr="S = v · t";legend="S — шлях; v — швидкість"',
    snippet: '{{formula:expr="S = v · t";legend="S — шлях; v — швидкість; t — час"}}',
    notes: 'Акцентна формула з розшифровкою величин.',
  },
  {
    id: 'vectors',
    label: 'Вектори сил',
    gradeBands: ['7-9', '10-12'],
    subjects: ['physics', 'math'],
    signatureSummary: 'f1=16;f2=7;dir="opposite"|"same"',
    snippet: '{{vectors:f1=16;f2=7;dir="opposite"}}',
    notes: 'Рахує рівнодійну двох векторів.',
  },
  {
    id: 'machine',
    label: 'Функція-автомат',
    gradeBands: ['5-6', '7-9'],
    subjects: ['math', 'informatics'],
    signatureSummary: 'in=5;factor=3;add=2 (або op="2*x+1")',
    snippet: '{{machine:in=5;factor=3;add=2}}',
    notes: 'Модель «Вхід → Операція → Вихід».',
  },
  {
    id: 'scale_gauge',
    label: 'Шкала / Термометр / Мензурка',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['science', 'physics', 'math'],
    signatureSummary: 'type="thermometer"|"beaker";min=-10;max=40;value=22;step=2;unit="°C"',
    snippet: '{{scale_gauge:type="thermometer";min=-10;max=40;value=22;step=2;unit="°C"}}',
    notes: 'Шкала приладу з інтерактивним повзунком.',
  },
  {
    id: 'clock_face',
    label: 'Аналоговий годинник',
    gradeBands: ['1-4', '5-6'],
    subjects: ['math'],
    signatureSummary: 'hour=3;minute=15',
    snippet: '{{clock_face:hour=3;minute=15}}',
    notes: 'Циферблат зі стрілками та кутом між ними.',
  },
  {
    id: 'timeline',
    label: 'Хронологічна стрічка',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['history', 'literature'],
    signatureSummary: 'events="1556:Січ|1648:Гетьманщина|1991:Незалежність"',
    snippet: '{{timeline:events="1556:Заснування Січі|1557:Перша облога|1648:Жовті Води"}}',
    notes: 'Події у форматі Дата:Підпис через «|».',
  },
  {
    id: 'venn',
    label: 'Діаграма Ейлера–Венна',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['science', 'ukrainian', 'math', 'biology', 'informatics'],
    signatureSummary: 'a="А";b="Б";both="Перетин"',
    snippet: '{{venn:a="Рослини";b="Тварини";both="Клітини"}}',
    notes: 'Штриховані множини для Ч/Б сумісності.',
  },
  {
    id: 'tree',
    label: 'Ієрархічне дерево',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian', 'history', 'science', 'biology'],
    signatureSummary: 'root="Корінь";children="Гілка 1|Гілка 2|Гілка 3"',
    snippet: '{{tree:root="Речення";children="Підмет|Присудок|Другорядні"}}',
    notes: 'Центральне поняття та дочірні гілки.',
  },
  {
    id: 'flow',
    label: 'Ланцюжок кроків',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['informatics', 'history', 'science', 'technology'],
    signatureSummary: 'steps="Крок 1|Крок 2|Крок 3"',
    snippet: '{{flow:steps="Початок|Умова|Дія|Результат"}}',
    notes: 'Лінійна послідовність зі стрілками.',
  },
  {
    id: 'deep_dive',
    label: 'Розкривна довідка',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['history', 'science', 'ukrainian', 'literature', 'biology'],
    signatureSummary: 'title="Заголовок";body="Додаткове пояснення"',
    snippet: '{{deep_dive:title="Цікавий факт";body="Додаткове пояснення"}}',
    notes: 'Компактний акордеон, щоб не перевантажувати екран.',
  },
  {
    id: 'protocol_steps',
    label: 'Протокол безпеки / Дій',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: ['cybersecurity', 'informatics', 'science', 'technology'],
    signatureSummary: 'title="Порядок дій";steps="Крок 1|Крок 2|Крок 3"',
    snippet: '{{protocol_steps:title="Якщо знайшли фейк";steps="Перевірте домен|Не переходьте за посиланням|Повідомте дорослих"}}',
    notes: 'Нумерований алгоритм безпечної поведінки.',
  },
  {
    id: 'algorithm_trace',
    label: 'Таблиця трасування',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['informatics'],
    signatureSummary: 'vars="x = 2";steps="x = x + 3:x = 5|Вивід x:5"',
    snippet: '{{algorithm_trace:vars="x = 2";steps="x = x + 3:x = 5|Вивід x:5"}}',
    notes: 'Покрокова зміна значень змінних алгоритму.',
  },
  {
    id: 'binary_bits',
    label: '8-бітний регістр',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['informatics'],
    signatureSummary: 'value=13 (або bits="00001101")',
    snippet: '{{binary_bits:value=13}}',
    notes: 'Клікабельні біти 128..1 для двійкової системи.',
  },
  {
    id: 'circuit',
    label: 'Електричне коло',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['physics', 'technology'],
    signatureSummary: 'voltage=12;resistance=4;closed=1',
    snippet: '{{circuit:voltage=12;resistance=4;closed=1}}',
    notes: 'Закон Ома I = U / R з повзунками.',
  },
  {
    id: 'cycle_diagram',
    label: 'Природний цикл',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['science', 'biology'],
    signatureSummary: 'nodes="Етап 1|Етап 2|Етап 3|Етап 4";title="Цикл"',
    snippet: '{{cycle_diagram:nodes="Випаровування|Конденсація|Опади|Стік";title="Вода"}}',
    notes: 'До 4 циклічних вузлів по еліпсу.',
  },
  {
    id: 'atom_shell',
    label: 'Модель атома Бора',
    gradeBands: ['7-9', '10-12'],
    subjects: ['physics', 'science'],
    signatureSummary: 'element="Карбон (C)";protons=6;electrons="2|4"',
    snippet: '{{atom_shell:element="Карбон (C)";protons=6;electrons="2|4"}}',
    notes: 'Ядро й електронні оболонки.',
  },
  {
    id: 'morpheme_builder',
    label: 'Морфемна картка слова',
    gradeBands: ['1-4', '5-6'],
    subjects: ['ukrainian'],
    signatureSummary: 'parts="prefix:під|root:сніж|suffix:ник|ending:и"',
    snippet: '{{morpheme_builder:parts="prefix:під|root:сніж|suffix:ник|ending:и"}}',
    notes: 'Окремі морфемні чіпи з позначками.',
  },
  {
    id: 'music_rhythm',
    label: 'Музичний ритм і такт',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['music', 'literature'],
    signatureSummary: 'pattern="2|1|0|1";bpm=96',
    snippet: '{{music_rhythm:pattern="2|1|0|1";bpm=96}}',
    notes: 'Web Audio синтезатор тактів (2-сильна, 1-слабка, 3-восьма, 0-пауза).',
  },
  {
    id: 'perspective_guide',
    label: 'Лінійна перспектива',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['art', 'technology'],
    signatureSummary: 'horizon=40;vanishing=50',
    snippet: '{{perspective_guide:horizon=40;vanishing=50}}',
    notes: 'Лінія горизонту та точка сходу F.',
  },
  {
    id: 'before_after',
    label: 'Шторка До / Після',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['history', 'science', 'art', 'ukrainian'],
    signatureSummary: 'title="...";beforeLabel="До";afterLabel="Після";beforeText="...";afterText="..."',
    snippet: '{{before_after:title="Зміна стану";beforeLabel="До";afterLabel="Після";beforeText="Початковий стан.";afterText="Оновлений стан."}}',
    notes: 'Інтерактивна картка порівняння двох станів.',
  },
  {
    id: 'arg_map',
    label: 'Карта аргументів',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian', 'history', 'cybersecurity', 'literature'],
    signatureSummary: 'title="...";thesis="...";branches="Аргумент:Пояснення|..."',
    snippet: '{{arg_map:title="Доведення тези";thesis="Перевіряй джерело до переходу";branches="Домен:Звір адресу|Відправник:Перевір пошту"}}',
    notes: 'Теза й згортувані гілки доказів та контраргументів.',
  },
  {
    id: 'mindmap',
    label: 'Інтелект-карта понять',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['ukrainian', 'science', 'history', 'informatics', 'biology', 'literature'],
    signatureSummary: 'title="...";root="Тема";branches="Гілка:Деталі|..."',
    snippet: '{{mindmap:title="Опорна схема";root="Іменник";branches="Рід:Чол., жін., сер.|Число:Однина й множина"}}',
    notes: 'Опорний конспект у вигляді ментальної карти.',
  },
  {
    id: 'hotspot_diagram',
    label: 'Схема з інтерактивними пінами',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['science', 'physics', 'biology'],
    signatureSummary: 'title="...";kind="cell"|"circuit";points="x,y,Назва:Опис|..."',
    snippet: '{{hotspot_diagram:title="Клітина";kind="cell";points="105,72,Ядро:Керує клітиною|176,84,Мітохондрія:Енергія"}}',
    notes: 'Клікабельні мітки на SVG-підкладці.',
  },
  {
    id: 'pythagoras_squares',
    label: 'Теорема Піфагора',
    gradeBands: ['7-9', '10-12'],
    subjects: ['math'],
    signatureSummary: 'a=3;b=4',
    snippet: '{{pythagoras_squares:a=3;b=4}}',
    notes: 'Квадрати на катетах і гіпотенузі (a² + b² = c²).',
  },
  {
    id: 'circle_theorem',
    label: 'Властивості кола і кутів',
    gradeBands: ['7-9', '10-12'],
    subjects: ['math'],
    signatureSummary: 'deg=80;r=5',
    snippet: '{{circle_theorem:deg=80;r=5}}',
    notes: 'Центральний і вписаний кути в колі.',
  },
  {
    id: 'express_graph',
    label: 'Експрес-графік функції',
    gradeBands: ['7-9', '10-12'],
    subjects: ['math', 'physics'],
    signatureSummary: 'a=0;k=1.5;b=-1',
    snippet: '{{express_graph:k=1.5;b=-1;a=0}}',
    notes: 'Пряма та парабола y = ax² + kx + b зі слайдерами.',
  },
  {
    id: 'flow_diagram',
    label: 'Схема з тексту (->)',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['informatics', 'math', 'science', 'technology'],
    signatureSummary: 'title="...";spec="Крок 1 -> Крок 2 -> Крок 3"',
    snippet: '{{flow_diagram:title="Алгоритм";spec="Дано (умова) -> Формула -> Обчислення -> Відповідь"}}',
    notes: 'Автоматична SVG DAG-діаграма з короткого тексту.',
  },
  {
    id: 'indented_diagram',
    label: 'Ієрархія з відступами',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['informatics', 'ukrainian', 'history', 'biology'],
    signatureSummary: 'title="...";spec="Корінь|  Гілка А -> Деталь|  Гілка Б"',
    snippet: '{{indented_diagram:title="Частини мови";spec="Слова|  Самостійні -> Іменник|  Службові -> Прийменник"}}',
    notes: 'Деревоподібна діаграма з відступами та стрілками.',
  },
];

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
    configSchemaSummary: '{ left: number, right: number, operation: "add"|"sub" }',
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
    configSchemaSummary: '{ shape: "cube"|"cuboid"|"tetrahedron"|"prism", mode?: "explore"|"volume", targetVolume?: number, dimensions?: { a: number; b: number; c: number } }',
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
    configSchemaSummary: '{ word: string, targetSyllables: string, targetStressedIndex: number, targetTranscription: string }',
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
    configSchemaSummary: '{ mode: "all"|"plot_arc"|"character_map"|"literary_devices", excerpts?: Array<{ id, quote, targetDevice }> }',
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
    configSchemaSummary: '{ mode: "baskets", baskets: Array<{id, label, symbol}>, items: Array<{id, text, targetBasketId}> }',
  },
  'logic-gates-tracer': {
    title: 'Логічні вентилі AND/OR/XOR/NOT',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: ['informatics'],
    configSchemaSummary: '{ gateType: "AND"|"OR"|"XOR"|"NOT", targetOutput: 0|1 }',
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
    configSchemaSummary: '{ size: number, enforceSymmetry: "vertical"|"horizontal"|"none" }',
  },
  'color-perspective-studio': {
    title: 'Колір Іттена та перспектива',
    gradeBands: ['5-6', '7-9'],
    subjects: ['art'],
    configSchemaSummary: '{ mode: "color_mix"|"perspective", targetColor?, targetHorizon?, targetVanishing? }',
  },
  'music-sequencer-ear': {
    title: 'Музичний секвенсор і слух',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['music'],
    configSchemaSummary: '{ mode: "ear_melody"|"rhythm", difficulty: "beginner"|"intermediate", scale: string, tempoBpm: number, targetNotes: string[] }',
  },
  'sandbox-game-bridge': {
    title: 'Міст зовнішніх і тематичних міні-ігор',
    gradeBands: ['1-4', '5-6', '7-9', '10-12'],
    subjects: ['all'],
    configSchemaSummary: '{ gameTitle?: string, targetScore?: number, rounds?: Array<{ prompt, options[], correctIndex }> }',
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
    configSchemaSummary: '{ mode: "percent_grid"|"average_bars"|"all", targetPercent?, targetAverage? }',
  },
  'ortho-punctuation-lab': {
    title: 'Орфографія, наголоси й пунктуація',
    gradeBands: ['1-4', '5-6', '7-9'],
    subjects: ['ukrainian'],
    configSchemaSummary: '{ mode: "orthogram"|"stress"|"punctuation"|"all", orthograms?, stressWords?, punctuationItems? }',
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

export function getAllowedBlocksForContext(
  gradeBand: GradeBandId | 'all',
  subject: PromptSubjectId
): CanonicalBlockSpec[] {
  return CANONICAL_BLOCK_SPECS.filter((blk) => {
    const okGrade = gradeBand === 'all' || blk.gradeBands.includes(gradeBand);
    const okSubject =
      subject === 'all' || blk.subjects === 'all' || blk.subjects.includes(subject);
    return okGrade && okSubject;
  });
}

export function getAllowedWidgetsForContext(
  gradeBand: GradeBandId | 'all',
  subject: PromptSubjectId
): WidgetTagSpec[] {
  return WIDGET_TAG_SPECS.filter((w) => {
    const okGrade = gradeBand === 'all' || w.gradeBands.includes(gradeBand);
    const okSubject = subject === 'all' || w.subjects.includes(subject);
    return okGrade && okSubject;
  });
}

export function getAllowedInlineTagsForContext(
  gradeBand: GradeBandId | 'all',
  subject: PromptSubjectId
): InlineTextTagSpec[] {
  return INLINE_TEXT_TAG_SPECS.filter((tag) => {
    const okGrade = gradeBand === 'all' || tag.gradeBands.includes(gradeBand);
    const okSubject =
      subject === 'all' || tag.subjects === 'all' || tag.subjects.includes(subject);
    return okGrade && okSubject;
  });
}

export function getRecommendedEnginesForContext(
  gradeBand: GradeBandId | 'all',
  subject: PromptSubjectId
): EnginePromptSpec[] {
  return ENGINE_PROMPT_SPECS.filter((eng) => {
    const okGrade = gradeBand === 'all' || eng.gradeBands.includes(gradeBand);
    const okSubject = subject === 'all' || eng.subjects.includes(subject);
    return okGrade && okSubject;
  });
}
