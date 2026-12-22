import { GradeBandId } from './promptTagRegistry';

export interface PromptFewShotExample {
  gradeBand: GradeBandId;
  label: string;
  subjectId: string;
  yaml: string;
}

export const PROMPT_FEW_SHOT_EXAMPLES: Record<GradeBandId, PromptFewShotExample> = {
  '1-4': {
    gradeBand: '1-4',
    label: '1–4 класи · Математика (Множення масивом)',
    subjectId: 'math',
    yaml: `id: "01-array-multiply-demo"
title: "Прямокутники множення"
subjectId: "math"
gradeId: "grade-03"
gradeBand: "1-4"
estimatedMinutes: 12
description: "Вчимося бачити добуток як прямокутну сітку плиток."
blocks:
  - id: "dlg-1"
    type: "block_dialogue"
    speaker: "Мудрий Їжак"
    avatar: "🦔"
    emote: "idea"
    text: "Розклади 24 горішки у 4 рівні ряди!"
  - id: "theory-1"
    type: "block_theory_rule"
    title: "Добуток у рядках і стовпцях"
    ruleSummary: "Коли є 4 ряди по 6 клітинок, усього 4 · 6 = 24 клітинки."
    formulaText: "4 · 6 = 24"
  - id: "sim-1"
    type: "block_interactive_sandbox"
    engineId: "multiplication-array-lab"
    instruction: "Склади прямокутник площею рівно 24 клітинки."
    engineConfig: { mode: "all", initialRows: 3, initialCols: 5, targetProduct: 24 }
  - id: "pause-1"
    type: "block_somatic_pause"
    activityId: "double_sigh"
    durationSec: 20`,
  },
  '5-6': {
    gradeBand: '5-6',
    label: '5–6 класи · Математика (Живі числа + наочна задача)',
    subjectId: 'math',
    yaml: `id: "01-rect-area-vars-demo"
title: "Площа прямокутника на практиці"
subjectId: "math"
gradeId: "grade-05"
gradeBand: "5-6"
estimatedMinutes: 15
teacherHook: "Де у квартирі потрібно знати площу перед покупкою матеріалів?"
familyMission: "Виміряйте рулеткою довжину й ширину робочого столу вдома."
description: "Повторюємо обчислення площі та периметра прямокутника."
blocks:
  - id: "theory-1"
    type: "block_theory_rule"
    title: "Формула площі прямокутника"
    ruleSummary: |
      [[thesis:Площа прямокутника дорівнює добутку його сторін.]]

      Змінюйте сторони {{tangle:var="a";min=2;max=10;value=6;unit="см"}} та {{tangle:var="b";min=2;max=8;value=4;unit="см"}} — площа оновиться автоматично: {{scope_expr:expr="a*b";label="S";unit="см²"}}.

      {{rect_geo:w=6;h=4;varW=a;varH=b;unit="см"}}
    formulaText: "S = a · b"
  - id: "task-1"
    type: "block_notebook_task"
    title: "Розрахунок у зошиті"
    conceptId: "math.rect_area"
    difficultyTier: "core"
    theoryRefId: "theory-1"
    vars:
      w: "randInt(4, 9)"
      h: "randInt(3, 7)"
      area: "w * h"
    generatorSpecs:
      where: "w != h"
      invariants:
        - "w > 0"
        - "h > 0"
        - "area > 0"
    notebookPrompt: |
      Обчисліть площу кімнати завширшки {{w}} м і завдовжки {{h}} м.

      {{rect_geo:w=6;h=4;unit="м"}}
    correctAnswer: "{{area}}"
    unit: "м²"
    hint: "Перемножте ширину та довжину: a · b."
    diagnosticTraps:
      - misconceptionTag: "perimeter_instead_area"
        diagnosticFeedback: "Ви додали сторони замість множення. Для площі перемножте a · b."`,
  },
  '7-9': {
    gradeBand: '7-9',
    label: '7–9 класи · Медіаграмотність та аргументація',
    subjectId: 'cybersecurity',
    yaml: `id: "01-chart-bias-demo"
title: "Аудит графіків у новинах"
subjectId: "cybersecurity"
gradeId: "grade-08"
gradeBand: "7-9"
estimatedMinutes: 18
description: "Розпізнаємо візуальні маніпуляції з віссю Y та вибіркою."
blocks:
  - id: "theory-1"
    type: "block_theory_rule"
    title: "Чесна шкала від нуля"
    ruleSummary: '[[thesis:Обрізана вісь Y спотворює реальний масштаб змін.]] {{arg_map:title="Ознаки маніпуляції";thesis="Перевір шкалу";branches="Вісь Y:Чи починається з 0?|Вибірка:Скільки людей опитали?"}}'
  - id: "bias-1"
    type: "block_bias_detector"
    title: "Перевірка заголовка"
    headline: "Попит зріс у 4 рази за місяць!"
    claimText: "На діаграмі показано показники 94, 95 і 97 при старті осі з 93."
    seriesLabels: ["Січ", "Лют", "Бер"]
    values: [94, 95, 97]
    truncatedMin: 93
    honestMin: 0
    maxVal: 100
    unit: "%"
    sampleSize: 18
    biasOptions: ["Обрізана вісь Y", "Мала вибірка (n < 30)", "Випадковий збіг"]
    expectedBiases: ["Обрізана вісь Y", "Мала вибірка (n < 30)"]
    explanation: "Вісь обрізана на 93, а 18 опитаних недостатньо для узагальнень."`,
  },
  '10-12': {
    gradeBand: '10-12',
    label: '10–12 класи · Алгебра (Матриці та рев’ю логіки)',
    subjectId: 'math',
    yaml: `id: "01-matrix-det-demo"
title: "Визначник матриці другого порядку"
subjectId: "math"
gradeId: "grade-10"
gradeBand: "10-12"
estimatedMinutes: 20
description: "Досліджуємо обчислення детермінанта матриці 2×2 та типові хиби."
blocks:
  - id: "theory-1"
    type: "block_theory_rule"
    title: "Формула детермінанта 2×2"
    ruleSummary: "Різниця добутків головної та побічної діагоналей: det(A) = a·d − b·c."
    formulaText: "det(A) = a·d - b·c"
  - id: "review-1"
    type: "block_logic_review"
    title: "Знайдіть помилку в обчисленні"
    claimedLabel: "Запис учня"
    claimedValue: "det = 23"
    scenarioPrompt: "Учень шукав det([[3, 2], [4, 5]]): головна діагональ 3·5 = 15, побічна 2·4 = 8, разом 15 + 8 = 23. Оцініть розв’язання:"
    expectedVerdict: "error_found"
    followUpQuestion: "Вкажіть правильне значення визначника:"
    followUpAnswer: "7"
    explanation: "Добуток побічної діагоналі потрібно віднімати, а не додавати: 3·5 − 2·4 = 7."
  - id: "sim-1"
    type: "block_interactive_sandbox"
    engineId: "matrix-determinant-lab"
    instruction: "Доберіть елементи матриці 2×2 так, щоб det = 10."
    engineConfig: { size: 2, targetDet: 10 }`,
  },
};
