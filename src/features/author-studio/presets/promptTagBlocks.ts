import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { GradeBandId, PromptSubjectId } from './promptTagTypes';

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
    requiredFieldsSummary:
      'id, type, title, notebookPrompt (+{{віджет}}), correctAnswer, unit?, hint?, blueprint?, calculationSteps[]',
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
    requiredFieldsSummary: 'id, type, engineId, instruction, engineConfig, reactionZones?',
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
    requiredFieldsSummary:
      'id, type, title, notebookPrompt (+{{...}}|blueprint), correctAnswer, unit?, hint?, engineId?',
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
    label: '🔎 Пошук помилки та аудит рішення',
    category: 'critical',
    complexityTier: 'intermediate',
    gradeBands: ['5-6', '7-9', '10-12'],
    subjects: 'all',
    requiredFieldsSummary:
      'id, type, title, scenarioPrompt, claimedLabel?, claimedValue?, expectedVerdict ("already_solved"|"error_found"|"missing_data"), verdictOptions?, followUpQuestion?, followUpAnswer?, explanation',
    compactYamlExample: `- id: "review-1"
  type: "block_logic_review"
  title: "Перевірка формули периметра"
  claimedLabel: "Запис учня"
  claimedValue: "P = a * b"
  scenarioPrompt: "Учень шукав периметр прямокутника і записав P = a * b. Оцініть цей запис:"
  expectedVerdict: "error_found"
  followUpQuestion: "Яка правильна формула периметра прямокутника?"
  followUpAnswer: "2*(a+b)"
  explanation: "a * b — це площа, а периметр дорівнює 2*(a+b)."`,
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
