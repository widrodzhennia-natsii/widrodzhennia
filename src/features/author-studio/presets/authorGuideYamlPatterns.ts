import { SubjectFilterId } from './authorGuideCatalog';

export interface YamlPatternExample {
  title: string;
  subjects: SubjectFilterId[];
  code: string;
}

export const YAML_PATTERNS: YamlPatternExample[] = [
  {
    title: '1. Динамічні змінні (vars) — детермінована генерація для кожного учня',
    subjects: ['math', 'informatics', 'physics'],
    code: `id: "task-vars-demo"
type: "block_notebook_task"
title: "Індивідуальний розрахунок"
vars:
  w: "randInt(4, 9)"
  h: "pick(3, 6, 8)" # без [] всередині pick(...)
  area: "w * h"
notebookPrompt: "Знайдіть площу: {{rect_geo:w={{w}};h={{h}};unit=\\"см\\"}}"
correctAnswer: "{{area}}"
inputPlaceholder: "Наприклад: 15" # не підказуйте відповідь
unit: "см²"`,
  },
  {
    title: '2. Розбір речень і морфем усередині слова (block_text_marking)',
    subjects: ['ukrainian', 'cybersecurity'],
    code: `id: "ukr-morpheme-marking"
type: "block_text_marking"
title: "Морфемний розбір слова"
prompt: "Позначте префікс, корінь, суфікс і закінчення у слові:"
sentence: "[[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]]"
availableTools: ["prefix", "root", "suffix", "ending"]
toleranceMode: "exact"`,
  },
  {
    title: '3. Шкали й прилади: термометр, мензурка, годинник (number-line-scales)',
    subjects: ['math', 'science', 'physics'],
    code: `id: "scale-beaker-demo"
type: "block_interactive_sandbox"
engineId: "number-line-scales"
instruction: "Налийте в мензурку рівно 140 мл води (ціна поділки — 20 мл)."
engineConfig:
  scaleType: "beaker"
  min: 0
  max: 200
  step: 20
  initialValue: 40
  targetValue: 140
  unit: "мл"`,
  },
  {
    title: '4. Сортувальник категорій і протокол безпеки (drag-sorter-protocol)',
    subjects: ['cybersecurity', 'informatics', 'science'],
    code: `id: "cyber-sorter-demo"
type: "block_interactive_sandbox"
engineId: "drag-sorter-protocol"
instruction: "Розподіліть повідомлення на безпечні та шахрайські (фішинг):"
engineConfig:
  mode: "baskets"
  baskets:
    - { id: "safe", label: "Безпечно", symbol: "●" }
    - { id: "phish", label: "Фішинг", symbol: "▲" }
  items:
    - { id: "i1", text: "Щоденник на gov.ua", targetBasketId: "safe" }
    - { id: "i2", text: "Бонус 5000 ₴ — введіть PIN", targetBasketId: "phish" }`,
  },
  {
    title: '5. Реакції персонажа у симуляторах (reactionZones)',
    subjects: ['history', 'physics'],
    code: `reactionZones:
  - condition: "hit"
    speaker: "Дмитро Вишневецький (Байда)"
    avatar: "⚔️"
    emote: "joy"
    text: "Влучний залп! Ціль уражено!"
  - condition: "near_miss"
    speaker: "Джура Тарас"
    avatar: "🏹"
    emote: "idea"
    text: "Зовсім поруч! Змініть кут лише на 2–3°."
  - condition: "undershoot"
    speaker: "Джура Тарас"
    avatar: "🏹"
    emote: "sweat"
    text: "Недоліт! Додайте заряду."`,
  },
  {
    title: '6. Тести з індивідуальним фідбеком (multiSelect, copilotHint)',
    subjects: ['ukrainian', 'informatics', 'science', 'math', 'cybersecurity'],
    code: `type: "block_recognition_quiz"
multiSelect: true
question: "Оберіть УСІ правильні твердження:"
copilotHint: "Перевірте кожен варіант по черзі."
options:
  - text: "Правильний варіант А"
    isCorrect: true
    feedbackSuccess: "Точно!"
  - text: "Хибний варіант Б"
    isCorrect: false
    feedbackFail: "Пояснення, чому Б не підходить."`,
  },
  {
    title: '7. Музичний слуховий диктант та ритм (music-sequencer-ear)',
    subjects: ['music'],
    code: `id: "music-melody-demo"
type: "block_interactive_sandbox"
engineId: "music-sequencer-ear"
instruction: "Послухайте зразок і повторіть мелодію у подвійному позначенні (До/C4)."
engineConfig:
  mode: "ear_melody"
  gradeBand: "5-7"
  difficulty: "beginner"
  scale: "pentatonic"
  timbre: "piano"
  tempoBpm: 96
  targetNotes: ["До", "Мі", "Соль", "До5"]`,
  },
  {
    title: '8. Колористика, перспектива і світлотінь (color-perspective-studio)',
    subjects: ['art'],
    code: `id: "art-perspective-demo"
type: "block_interactive_sandbox"
engineId: "color-perspective-studio"
instruction: "Встановіть горизонт 38% і точку сходу F у центрі (50%)."
engineConfig:
  mode: "perspective"
  targetHorizon: 38
  targetVanishing: 50
  tolerance: 8`,
  },
];
