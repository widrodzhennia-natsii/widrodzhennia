# Етап 2 (P0): Стабільність стану рушіїв та прив’язка скидання прогресу до рівнів складності

**Майстер-план:** [`CHECKLIST.md`](./CHECKLIST.md)

## Мета
Повністю усунути баг випадкового скидання відповідей, раундів і карток у сортувальниках та покрокових іграх при будь-якій помилці (через перерендер батьківського компонента) і замінити його свідомою педагогічною логікою за рівнем складності (`support` / `standard` / `challenge`).

## Прив’язка до наявного коду
- `src/features/story-player/blocks/InteractiveSandboxBlock.tsx` (рядки 57–74): створює `mergedConfig = resolveTypedVarsValue(rawMergedConfig, ctx.resolvedVars)` при кожному рендері.
- `src/features/story-player/blocks/BossChallengeBlock.tsx` (рядки 62–69): створює `engineConfig` при кожному рендері.
- `src/engines/sandbox-bridge/SandboxGameBridgeEngine.tsx` (рядки 154–161): `useEffect(..., [config, topicPayload?.chapterId])` обнуляє `roundIdx`, `score`, `streak`, `missedIds`, коли змінюється посилання на `config`.
- `src/engines/drag-sorter-protocol/DragSorterProtocolEngine.tsx` (рядки 73–106, 143–158): створює нові масиви `baskets`, `basketItems`, `targetProtocolSteps`, після чого `useEffect(..., [resolvedMode, basketItems, targetProtocolSteps, clearBasketSelection])` скидає `assignments` у `{}` і перетасовує кроки.
- Інші рушії з потенційним `[config]`-скиданням:
  - `src/engines/historical-sources/HistoricalSourcesLabEngine.tsx`
  - `src/engines/ortho-punctuation/OrthoPunctuationLabEngine.tsx`
  - `src/engines/morpheme-syntax/MorphemeSyntaxEngine.tsx`
  - `src/engines/algo-grid-runner/AlgoGridRunnerEngine.tsx`
  - `src/engines/nature-phenomena/NaturePhenomenaLabEngine.tsx`
  - `src/engines/timeline-compass/TimelineCompassMapEngine.tsx`
- `src/core/pedagogy/depthModeHelper.ts`: профіль складності (`support`, `standard`, `challenge`) і функція `resolveDepthBehavior`.

## Покрокові завдання
1. **Стабілізація посилань `config` на рівні хост-блоків:**
   - В `InteractiveSandboxBlock.tsx` та `BossChallengeBlock.tsx` обгорнути побудову `mergedConfig` / `engineConfig` у `useMemo` із залежностями від ідентифікатора блоку, `ctx.variantNonce`, `ctx.depthMode`, `ctx.resolvedVars`, `s.engineConfig`, `s.config`, `s.tasks`.
   - Переконатися, що виклик `ctx.onSetStepFeedback(...)` або `ctx.onStepWrong(...)` після помилки НЕ змінює посилання на `mergedConfig` / `engineConfig`.
2. **Стабільний ключ скидання всередині рушіїв (Content-Identity Reset):**
   - В `SandboxGameBridgeEngine`, `DragSorterProtocolEngine` та перелічених вище рушіях вичисляти детермінований строковий ключ завдання `configSignature = JSON.stringify(...)` або стабільний `roundsSignature` (без залежності від посилання на об’єкт `config`).
   - Скидати внутрішній стан лише тоді, коли реально змінився `configSignature` або `topicPayload?.chapterId` (тобто перейшли на інший урок/згенерували новий варіант), а не при ререндері.
   - У `DragSorterProtocolEngine` прибрати `baskets` із зайвих залежностей і стабілізувати `clearBasketSelection` / залежності `useEffect`.
3. **Політика помилок за рівнем складності (`depthMode` / `difficultyTier`):**
   - Додати в `depthModeHelper.ts` (або в спільний helper `src/engines/shared/errorProgressPolicy.ts`) правило:
     ```ts
     export type ErrorResetPolicy = 'preserve_all' | 'keep_progress_reset_streak' | 'restart_sequence_on_error';
     ```
   - За замовчуванням:
     - **`support` (Легкий):** `'preserve_all'` — у 4-раундових питаннях лишаємось на поточному питанні, показуємо підказку; у сортувальнику `DragSorterProtocolEngine` усі правильно розкладені картки/кроки залишаються на місцях, позначаються лише помилкові (`⚠`).
     - **`standard` (Основний):** `'keep_progress_reset_streak'` — у раундах залишаємось на поточному питанні, але скидається комбо-серія (`streak = 0`); у сортувальнику при помилці вірні картки залишаються у своїх кошиках, а невірні повертаються в пул (або чітко підсвічуються для переміщення).
     - **`challenge` (Поглиблений):** `'restart_sequence_on_error'` (якщо у конфігу блоку явно не задано `preserveProgressOnError: true` або `allowDifficultyReset: false`):
       - Для `SandboxGameBridgeEngine` (серія послідовних питань): при помилці на N-му питанні показуємо короткий зворотний зв’язок і переводимо серію назад на 1-ше питання (`roundIdx = 0`, `score = 0`, `streak = 0`), **НЕ стираючи накопичений лог спроб** (див. Етап 3).
       - Для `DragSorterProtocolEngine` (режим `baskets` / `protocol`): при помилці скидаємо призначення/послідовність на старт, щоб тренувати зібраність та цілісну перевірку перед натисканням «Перевірити».
4. **Захист автономних і вставлених зовнішніх міні-ігор:**
   - Зовнішні HTML5/Canvas-ігри (`ExternalCanvasGameHost`) та блоки типу «відкрита гра-квіз» не підлягають примусовому зовнішньому скиданню при `GAME_WRONG`. Їм просто передається `depthMode` у `COMBINE_INIT.config`.

## Обмеження та сумісність
- Старі YAML-уроки без прапорця `allowDifficultyReset` у `standard` та `support` працюють м’яко без втрати прогресу; суворе повернення до початку активується тільки в `challenge` (або коли автор явно увімкнув суворий режим у блоці).
- Перед початком ручного скидання серії в `challenge` користувач має чітко бачити пояснення (чому серію повернено на початок: *«Помилка на кроці X — у поглибленому режимі проходимо серію без збоїв із початку»*).

## Тести
- Написати тести (`src/engines/__tests__/engineStateStabilityAndDifficultyReset.test.ts`):
  - симулювати `onWrongAttempt` + зміну пропсів/ререндер батька в `SandboxGameBridgeEngine` і `DragSorterProtocolEngine` → в `support` і `standard` стан НЕ скидається;
  - перевірити в `challenge` повернення `roundIdx` на `0` / очищення кошиків зі збереженням повідомлення зворотного зв’язку.

## Критерій приймання
- У легкому та стандартному режимах помилка в одному питанні чи картці ніколи не скидає весь попередній прогрес завдання.
- У поглибленому режимі (`challenge`) послідовні вбудовані вправи свідомо вимагають безпомилкового проходження серії від 1-го кроку, але без непередбачуваних обнулень вбудованих HTML Canvas-ігор.
