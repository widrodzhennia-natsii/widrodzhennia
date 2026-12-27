# Етап 3 (P0/P1): Повне пораундове логування (`roundsLog[]` + історія спроб при скиданні)

**Майстер-план:** [`CHECKLIST.md`](./CHECKLIST.md)

## Мета
Досягти повного паритету логування між автономними HTML5/Canvas-іграми та внутрішніми React-рушіями, щоб по завершенні серії з 4 питань або сортування в журналі було чітко зафіксовано: **яке саме питання було, що учень обрав, які були хибні спроби (навіть якщо серія скидалася на 1-й крок!) і яка правильна відповідь**.

## Прив’язка до наявного коду
- `src/core/contracts/solutionLog.contract.ts`: інтерфейс `GameRoundLogItem` (`roundIndex`, `promptText`, `userAnswer`, `expectedAnswer`, `wrongAttempts?`, `attempts`, `firstTry`, `hintUsed?`, `practicalOutcome?`, `storyNote?`).
- `src/core/state/useSolutionLogStore.ts`: `buildMiniGameRoundEntries` (рядки 115–199) і `recordWrongInput` / `wrongDrafts`.
- `src/features/story-player/pipeline/recordTaskCompletion.ts` (рядки 142–160): гілка `isMiniGame` зараз НЕ передає `accumulatedWrong` у `buildMiniGameRoundEntries`, коли `roundsLog` відсутній.
- `src/features/story-player/blocks/InteractiveSandboxBlock.tsx` (рядки 248–255) та `BossChallengeBlock.tsx` (рядки 275–284): гілка `EngineComp` відкидає `res?.roundsLog` і `res?.practicalTotals`, передаючи лише `score` та `missedItems`.
- `src/engines/external-canvas/ExternalCanvasGameHost.tsx` (рядки 398–473): вже валідує `roundsLog` і `practicalTotals` із `GAME_SUBMIT`.
- `src/engines/sandbox-bridge/SandboxGameBridgeEngine.tsx`: зараз зберігає тільки `missedIds: string[]`, які ще й обнуляються при рестарті.
- `src/engines/drag-sorter-protocol/DragSorterProtocolEngine.tsx`: зараз викликає `onSubmitAnswer(assignments)` без `roundsLog` і `score`.

## Покрокові завдання
1. **Прокинути повний результат для `EngineComp` у хост-блоках:**
   - У `InteractiveSandboxBlock.tsx` (гілка `EngineComp`) і `BossChallengeBlock.tsx` (гілка `EngineComp`) прокидати:
     ```ts
     roundsLog: res?.roundsLog,
     practicalTotals: res?.practicalTotals,
     reflectionSummary: res?.reflectionSummary || resolvedReflection,
     ```
     точно так само, як це вже зроблено для `ExternalCanvasGameHost`.
   - У колбеці `handleEngineWrongAttempt` (і в `BossChallengeBlock.onWrongAttempt`) якщо `details.actual !== undefined`, перетворювати `details.actual` на читабельний текст і зберігати у `useSolutionLogStore.getState().recordWrongInput(draftKey, actualLabel)` — це дає запасний слід помилок навіть для зовнішніх ігор або вправ, перерваних до фінішу.
2. **Акумулятор пораундової історії в `SandboxGameBridgeEngine.tsx`:**
   - Додати постійний на час спроби завдання журнал-акумулятор (`attemptHistoryRef`, скидається **лише** при зміні `configSignature` / ручному перепроходженні після фінішу, але **НЕ** при суворому рестарті через помилку в режимі `challenge`):
     - Для кожного `roundId`: масив `wrongAttempts: string[]` (які варіанти натискалися до перемоги або перед рестартом, без втрати жодного кліку), `attemptsCount`, `lastChosenAnswer`, `hintUsed`.
   - При успішному завершенні всіх раундів формувати повноцінний масив `roundsLog: GameRoundLogItem[]` для кожного з N питань:
     - `roundIndex`: 0..N-1
     - `promptText`: текст конкретного питання
     - `userAnswer`: обрана на фініші відповідь
     - `expectedAnswer`: еталонний варіант
     - `wrongAttempts`: усі хибні вибори на цьому питанні (включно з тими, що були зроблені до рестарту серії!)
     - `attempts`: `wrongAttempts.length + 1`
     - `firstTry`: `wrongAttempts.length === 0`
     - `storyNote`: напр., якщо серія скидалась у складному режимі — коротка примітка *«Успішно після повернення серії на початок»*.
   - Передавати `onSubmitAnswer?.({ score, completed: true, missedItems, roundsLog, practicalTotals })`.
3. **Пораундове/покарткове логування в `DragSorterProtocolEngine.tsx`:**
   - Зберігати історію помилок по кожній картці (`item.id`) чи кроку протоколу (`step.id`) через спроби натискання «Перевірити».
   - При успішній перевірці формувати `roundsLog[]`:
     - У режимі `baskets`: 1 елемент на кожну картку (`promptText = item.text`, `userAnswer = label обраного кошика`, `expectedAnswer = label вірного кошика`, `wrongAttempts = назви попередніх невірних кошиків`).
     - У режимі `protocol`: 1 елемент на кожен крок або зведений лог кроків із зафіксованими помилками позицій.
   - Передавати `{ completed: true, score, missedItems, roundsLog, assignments }`.
4. **Застрахувати `recordTaskCompletion.ts` та `useSolutionLogStore.ts`:**
   - У `recordTaskCompletion.ts` для гілки `isMiniGame` без `roundsLog`: об’єднувати `p.logMeta?.missedItems` і `accumulatedWrong` (`combinedWrong`), щоб навіть прості або старі зовнішні Canvas-ігри без `roundsLog` показували фактичні помилкові відповіді користувача.
   - У `buildMiniGameRoundEntries` (`useSolutionLogStore.ts`): дозволити передачу `fallbackWrongAttempts?: string[]` для fallback-запису.
5. **Універсальний хелпер для решти внутрішніх рушіїв (`src/engines/shared/roundLogBuilder.ts`):**
   - Винести чисту функцію `createRoundLogAccumulator` для поступового підключення в інших покрокових React-рушіях (`HistoricalSourcesLabEngine`, `OrthoPunctuationLabEngine`, `MorphemeSyntaxEngine` тощо).

## Обмеження та сумісність
- Не ламати існуючі рушії, де `onSubmitAnswer` приймає примітив (число, `{ x, y }` тощо): `InteractiveSandboxBlock` і `BossChallengeBlock` безпечно перевіряють `res && typeof res === 'object' && Array.isArray(res.roundsLog)`.
- Для конфіденційності та легковагості сховища обмежувати кількість збережених хибних рядків на 1 раунд (наприклад, до 10 записів), як у `ExternalCanvasGameHost`.

## Тести
- Розширити `src/core/__tests__/stage5SolutionLogAndRewards.test.ts` та створити тест для `SandboxGameBridgeEngine` + `DragSorterProtocolEngine`:
  - 4-раундовий сценарій із 2 помилками та рестартом у `challenge`: після фінішу `roundsLog` має довжину 4 і містить точні `wrongAttempts` і `userAnswer` для кожного питання;
  - перевірити, що `recordCompletedTaskAndComputeReward` створює 4 окремі записи в `useSolutionLogStore` для внутрішнього рушія так само, як для зовнішньої Canvas-гри.

## Критерій приймання
- По завершенні 4-питальної міні-гри або сортування (як зовнішньої Canvas, так і внутрішньої React) у «Моєму журналі вправ» видно кожне з 4 питань, фінальну відповідь та всі попередні хибні вибори.
- Навіть при скиданні серії до 1-го питання в режимі `challenge` інформація про те, що учень помилявся на попередніх спробах, не зникає з журналу.
