# Етап 5 (P1): Спеціальні ключі для логування й тем у ШІ-промтах

**Майстер-план:** [`CHECKLIST.md`](./CHECKLIST.md)

## Мета
Оновити систему конструкторів промтів для ШІ, щоб при генерації **зовнішніх автономних HTML5/Canvas-ігор** та **уроків із вбудованими рушіями** ШІ гарантовано закладав правильні ключі й структури даних для точного пораундового логування результатів, збереження помилок та керування палітрою/складністю.

## Прив’язка до наявного коду
- `src/features/author-studio/presets/promptExternalGameSpec.ts`: формує промт для створення автономних Canvas-ігор (`index.html` + `game-passport` + `postMessage`).
- `src/features/author-studio/presets/promptFlowModules.ts`: модулі `MINIGAME_INTEGRATION_CONTRACT_BLOCK`, `COURSE_OUTPUT_SEQUENCE_BLOCK`.
- `src/features/author-studio/presets/promptSpecComposer.ts`: головний комбінатор промту для уроків і книг (Шар 1–4, `sandbox-game-bridge`, `block_interactive_sandbox`).
- `src/features/author-studio/presets/promptNarrativeModules.ts`: `buildMinigameBibleModule` (рядки описів `README.md`, `tasks[]`, `roundsLog[]`).
- `src/features/author-studio/presets/promptTagEngines.ts` та `src/features/author-studio/presets/engineSchemasHumanities.ts`: схеми параметрів `sandbox-game-bridge` і `drag-sorter-protocol`.
- `src/core/ingestion/canvasGamePassportParser.ts` і `src/core/ingestion/scenario-contract-validator.ts`: валідація при імпорті ігор та сценаріїв.

## Покрокові завдання
1. **Оновити `promptExternalGameSpec.ts` (специфікація автономних HTML5/Canvas-ігор):**
   - У розділі **«3. Міст `postMessage` + паспорт»** додати чіткий контракт ключів логування, щоб ШІ не обмежувався лише назвою `roundsLog[]`, а формував точні об’єкти:
     - На кожній помилці — обов’язково:
       `GAME_WRONG`: `{ type: 'GAME_WRONG', signature, expected, actual, misconceptionHint }` (явно вимагати **`expected` і `actual`** у читабельному вигляді!).
     - На завершенні сесії — обов’язково:
       `GAME_SUBMIT`: `{ type: 'GAME_SUBMIT', completed: true, score, missedItems: string[], roundsLog: [{ roundIndex, promptText, userAnswer, expectedAnswer, wrongAttempts: string[], attempts, firstTry, hintUsed?, practicalOutcome?, storyNote? }], practicalTotals?: Record<string, string | number>, reflectionSummary? }`.
     - Явно вказати правило **збереження історії при рестарті**: якщо у грі є внутрішній повтор чи скидання раунду в режимі `challenge`, масив `wrongAttempts` для відповідного раунду має **накопичуватися**, а не стиратися до фінального `GAME_SUBMIT`.
   - У розділі **«2. Теми, палітра…»**: закріпити `sandboxPalette: "combine_theme" | "game_native"` (за замовчуванням `"combine_theme"` для гармонії з темою, `"game_native"` — лише як стримана фокус-палітра через `PALETTE` / CSS-змінні без зашитого кислотного чи чужого синього), `themePolicy: "user_toggle"`.
   - Додати коротке 3-рядкове нагадування про ключі для `tasks[]` (`id`, `prompt`, `options[]`, `expected`, `hint`, `difficulty`) та обробку `COMBINE_INIT.config.depthMode`.
2. **Оновити `promptFlowModules.ts` та `promptNarrativeModules.ts`:**
   - У `MINIGAME_INTEGRATION_CONTRACT_BLOCK` уточнити точні поля `GAME_WRONG` (`{ signature, expected, actual, misconceptionHint }`) та структуру кожного елемента `roundsLog[]` (`roundIndex, promptText, userAnswer, expectedAnswer, wrongAttempts[], attempts, firstTry`).
   - Вказати спеціальний ключ сценарію для поведінки при помилці в поглибленому режимі: `preserveProgressOnError?: boolean` (для ігор/квізів, де прогрес не можна обнуляти навіть у `challenge`, наприклад великі сюжетні квізи).
   - У `README.md`-контракті (`promptNarrativeModules.ts`) фіксувати матрицю логування (`loggingKeys`: які поля віддаються в `roundsLog[]`, `practicalTotals`, `reflectionSummary`).
3. **Оновити `promptSpecComposer.ts`, `promptTagEngines.ts` та `engineSchemasHumanities.ts`:**
   - Для `sandbox-game-bridge` і `drag-sorter-protocol` додати у схему параметрів/підказок промту ключі:
     - `sandboxPalette: "combine_theme" | "game_native"` (рекомендовано `"combine_theme"` за замовчуванням),
     - `preserveProgressOnError?: boolean`,
     - `rounds[]` (`{ id, prompt, options[], correctIndex, hint }`), щоб ШІ не плутав формат і давав `hint` для кожного раунду (тоді в журналі є і підказки, і чіткі відповіді).
   - Для `block_interactive_sandbox` у Шарі 1 / Шарі 3 додати чітке правило: якщо блок підключає зовнішню Canvas-гру з `games/<engine-id>/index.html`, у сценарії блоку обов’язково задавати `tasks[]` (або `engineConfig.rounds`) і `storyContext`, щоб в іграх і в журналі не було порожніх/узагальнених назв раундів.
4. **Додати перевірку ключів телеметрії/логування при імпорті (неблокуючу):**
   - В `src/core/ingestion/archive-extractor.ts` / `zipCurriculumScanner.ts` (або при інспекції `index.html` у `canvasGamePassportParser.ts`): м’який діагностичний індикатор у черзі імпорту, чи містить HTML-гра виклик `GAME_SUBMIT` + `roundsLog` та `GAME_WRONG` (якщо ні — попередження автору перед імпортом: *«Гра не містить `roundsLog` — у журнал потрапить лише підсумковий бал»*).
   - В `src/core/ingestion/scenario-contract-validator.ts`: перевіряти, що для `block_interactive_sandbox` з `engineId: 'sandbox-game-bridge'` кожен раунд у `rounds[]` має валідні `options[]` і `correctIndex` у межах довжини масиву.

## Обмеження та сумісність
- Зберігати токен-бюджет промтів (`estimatePromptTokens` перевіряється у `modularPromptPipeline.test.ts` та `promptRegistryParity.test.ts`) — інструкції мають бути лаконічними, у форматі компактних схем ключів.
- Старі імпортовані ігри без `roundsLog` продовжують працювати без помилок через fallback у `recordTaskCompletion.ts`.

## Тести
- Оновити `src/features/author-studio/__tests__/modularPromptPipeline.test.ts`, `promptRegistryParity.test.ts`, `engineParameterSchemasParity.test.ts`:
  - перевірити, що промт `external_game` містить ключі `expected`, `actual`, `roundsLog`, `promptText`, `userAnswer`, `expectedAnswer`, `wrongAttempts`, `firstTry`, `practicalTotals`, `sandboxPalette`;
  - перевірити, що в схемі `sandbox-game-bridge` описані нові ключі без порушення лімітів токенів.

## Критерій приймання
- Згенеровані за оновленим промтом зовнішні міні-ігри та сценарії уроків містять повний набір ключів (`GAME_WRONG` з `expected`/`actual`, `GAME_SUBMIT` з `roundsLog[]`, `sandboxPalette`, `tasks[]`), і система одразу бачить деталі кожного раунду в журналі відповідей.
