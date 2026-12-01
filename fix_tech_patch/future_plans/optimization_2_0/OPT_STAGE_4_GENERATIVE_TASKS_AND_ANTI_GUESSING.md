# [x] Етап 4 (`P1`). Опціональний генератор завдань під рівень складності й анти-вгадування

> **Пріоритет:** `P1` (Унеможливлення механічного зазубрювання відповідей і реальна адаптація ЗНР)  
> **Складність:** Висока · **Ресурсозатратність:** Велика (**6 підкроків**)  
> **Передумова:** Завершено [Етап 1](./OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md) та базові тести [Етапу 2](./OPT_STAGE_2_CORE_SURFACES_ECONOMY_AND_TESTING.md).  
> **Ключовий принцип:** Генеративність є **повністю опційною** (`difficultyProfiles` / `generatorSpecs` / `inverseVariants`) — статичні класичні уроки без цих полів продовжують працювати без змін.

---

## [x] Підкрок 4.1. Типобезпечне перетворення числових `vars` для рушіїв (`resolveTypedVarsValue`)
* **Файли:**
  * `src/core/vars/var-engine.ts`
  * `src/features/story-player/blocks/InteractiveSandboxBlock.tsx`
* **Проблема зараз:** `resolveObjectVars()` рекурсивно перетворює шаблони `"{{totalCm}}"` на **рядки** (`"120"`), через що движки в `engineConfig`, які очікують `number` (`totalHeight`, `expectedAngle`, `targetDenominator`), отримують `string` і потребують захисних парсерів.
* **Що робимо:**
  1. Додати функцію `resolveTypedVarsValue(value, scope, exprContext)`:
     - якщо шаблон має вигляд рівно одного чистого виразу `"{{varName}}"` або `"{{expr:a+b}}"` і обчислений результат скінченно конвертується у `number` — повертати **справжній `number`** (а не `string`);
     - якщо рядок містить змішаний текст (`"Довжина {{a}} см"`) або параметр за схемою є текстовим — залишати `string`.
  2. Застосувати `resolveTypedVarsValue` у `InteractiveSandboxBlock.tsx` для `engineConfig` та `successCondition`.
* **Критерій приймання:** `resolveObjectVars` повертає `number` для `{ targetSum: '{{a+b}}' }`, але зберігає `string` для `{ title: 'Завдання {{n}}' }` і строкових префіксів на кшталт кодів.

---

## [x] Підкрок 4.2. Трирівневі `difficultyProfiles` (`scaffold` / `core` / `extension`) + зв’язка з `ZpdRouter`
* **Файли:**
  * `src/core/contracts/blocks.schema.ts`
  * `src/core/pedagogy/zpdRouter.ts`
  * `src/core/vars/var-engine.ts`
  * `src/features/story-player/QuestPipeline.tsx`
* **Що робимо:**
  1. Додати в `BaseBlockSchema` опційний об’єкт `difficultyProfiles?: Partial<Record<'scaffold' | 'core' | 'extension', Record<string, VarRangeSpec | string | number>>>`:
     - `scaffold` — менші/кругліші числа, без від’ємних дробів чи винятків;
     - `core` — стандарт програми;
     - `extension` — багатоетапні або нестандартні параметри (дробові, обхідні умови).
  2. У `QuestPipeline.tsx` запитувати рекомендацію з `zpdRouter`:
     - за замовчуванням обирається `core`;
     - після `>= 2` помилок підряд на поточному чи попередньому кроці активується `scaffold`;
     - при впевненому проходженні (`masteryScore >= 0.85` без підказок) пропонується або автоматично підставляється `extension` (із бейджем режиму у картці блоку).
  3. Пропускати обраний профіль поверх базового `block.vars` у `generateVarScope()` із урахуванням `variantNonce`.

---

## [x] Підкрок 4.3. Декларативні `generatorSpecs` та `inverseVariants` у YAML
* **Файли:**
  * `src/core/contracts/blocks.schema.ts`
  * `src/features/question-bank/parametricTemplates.ts`
  * `src/features/question-bank/bankExtraction.ts`
  * `src/core/vars/inverseTaskBuilder.ts` *(новий)*
* **Проблема зараз:** `PARAMETRIC_BANK_TEMPLATES` у `parametricTemplates.ts` має 4 жорстко зашиті `.ts`-шаблони, а `bankExtraction.ts:65–74` містить одиничний `if (vars.totalCm && vars.leafCm && vars.frameCm)` лише для квесту `timber-gate`.
* **Що робимо:**
  1. Додати в схему практичних блоків і `QuestionBank`:
     - `generatorSpecs` — декларативні шаблони для Банку задач (`pick`, `range`, `step`, `where` для відсіювання тривіальних/нульових значень, `answerFormula`, `unit`);
     - `inverseVariants` — опис оберненої постановки (яку змінну сховати `targetVar`, як переписати `promptTemplate`, які параметри показати як відомі).
  2. Мігрувати 4 жорстко зашиті шаблони `PARAMETRIC_BANK_TEMPLATES` у YAML-ресурс або спеціалізований каталог банку, залишивши в TS лише універсальний інтерпретатор.
  3. Замінити одиничну перевірку `timber-gate` у `bankExtraction.ts` на виклик `buildInverseQuestion(task, vars)` через декларативний `inverseVariants`.

---

## [x] Підкрок 4.4. Движок анти-вгадування для квізів (`Anti-Guessing Distractor Generator`)
* **Файли:**
  * `src/core/vars/distractorGenerator.ts` *(новий)*
  * `src/core/contracts/blocks.schema.ts`
  * `src/features/story-player/blocks/QuizAndRecognitionBlock.tsx`
  * `src/features/story-player/blocks/StandardInputBlock.tsx`
* **Що робимо:**
  1. Додати опційну декларативну властивість `distractorSpecs` (масив `{ formula?: string; pickFrom?: string[]; misconceptionTag: string; feedback: string }`) або `generatedOptions` для `block_recognition_quiz` / `block_quiz`.
  2. Реалізувати детерміноване PRNG-перемішування варіантів (`seededShuffle(options, seed)` на базі `questId + blockId + variantNonce`) — правильна відповідь більше не застрягає на індексі `0`/`1`, але при цьому стабільна в межах однієї спроби.
  3. Генерувати **правдоподібні дистрактори з типових оман** (наприклад, для площі `a*b` → дистрактор периметра `2*(a+b)` з тегом `area_vs_perimeter`; для об’єднання дробів → сума чисельників і знаменників із тегом `fraction_naive_sum`), автоматично прив’язуючи діагностичний фідбек і `theoryRefId`.
  4. Виключити дублікати між правильною відповіддю та згенерованими дистракторами (`Set` із авто-корекцією кроку).

---

## [x] Підкрок 4.5. Нематематичні генератори (Мова, Інформатика, Історія, Природознавство)
* **Файли:**
  * `src/core/vars/var-engine.ts`
  * `src/core/vars/domainGenerators.ts` *(новий)*
  * `src/core/contracts/blocks.schema.ts`
* **Що робимо:** Розширити `var-engine` за межі арифметики, щоб гуманітарні та природничі предмети також мали живі варіанти:
  1. **Українська / Іноземна мова:** пули `pick` із кортежів слів для `block_cloze_fill` і `block_text_marking` (`{ wordMasked: "з[е/и]мовий", answer: "е", checkWord: "зи́ми", orthoRuleId: "unstressed_e_i" }`), випадковий порядок пар у `block_matching_pairs`.
  2. **Інформатика:** параметризоване трасування циклів/умов або переведення `N`-бітних двійкових чисел (`range` 4..63 → двійковий рядок + дистрактори зі зміщенням розряду).
  3. **Історія:** генерація пар подій «до н. е. ↔ н. е.» для `historical-atlas-bc-ad` (вираховування тривалості без «нульового року» з дистрактором на `±1` рік).
  4. **Природознавство / Фізика:** динамічна ціна поділки у `scale_gauge` / `number-line-scales` (зміна `step` із перерахунком показника приладу) та густини/маси речовин із таблиці.

---

## [x] Підкрок 4.6. «Перевірка правила на свіжих числах» (`Regenerate on Retry`) + тести + Ворота Етапу 4
* **Файли:**
  * `src/features/story-player/hooks/useQuestStepState.ts` & `QuestPipeline.tsx`
  * `src/features/story-player/blocks/StandardInputBlock.tsx` & `QuizAndRecognitionBlock.tsx`
  * `src/core/vars/__tests__/generatorAndDistractor.test.ts` *(новий)*
* **Що робимо:**
  1. Додати опційну поведінку (або кнопку у UI): після **прямої підказки** або після переходу в `scaffold` учень може пройти **перевірочний повтор із новим `variantNonce`** («Закріпи правило на нових числах»), щоб отримати повне відновлення балу майстерності `masteryScore` без вгадування старої відповіді.
  2. Додати `>= 15` юніт-тестів у `Vitest`:
     - типізована підстановка чисел;
     - стабільність `seededShuffle` та відсутність колізій у дистракторах;
     - перемикання `scaffold`/`core`/`extension`;
     - коректність обчислень `inverseVariants` і нематематичних генераторів.
* **Ворота Етапу 4:**
  * `npm test` (усього `>= 40` зелених тестів), `tsc --noEmit`, `npm run lint`, `npm run audit:ui`, `npm run build` — `PASS`.
  * Кнопка «Новий варіант» у `QuestPipeline` і `QuestionBankView` перегенерує математичні, мовні та історичні завдання без дублікатів серед варіантів відповіді.
