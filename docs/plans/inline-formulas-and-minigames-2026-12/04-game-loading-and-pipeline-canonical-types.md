# Етап 4: Прискорення завантаження ігор та узгодження типів блоків

## Мета
1. Прибрати спалах стану `"Завантаження Canvas-гри…"` для вбудованих (bundled) ігор при відкритті кроку або перемиканні слайдів.
2. Забезпечити безшовний прогрів сусідніх лінивих рушіїв (`EngineRegistry`) без порушення обмеження на розмір `useQuestNavigation.ts`.
3. Усунути розбіжність між `CANONICAL_TYPES` у `pipelineSanitizer.ts` та `CANONICAL_BLOCK_TYPES` у `blockCapabilities.ts` / `blockNormalizer.ts`, через яку 5 нових типів блоків зайво перемаплюються при кожній санітизації.

## Частина A: Синхронний старт вбудованих Canvas-ігор (`useResolvedCanvasGame.ts`)

### Діагноз
- `/src/engines/external-canvas/useResolvedCanvasGame.ts:42-70` при кожному відкритті гри:
  1. Одразу викликає `setIsLoading(true)`.
  2. Чекає асинхронний `await db.getCanvasGame(cleanId)` з IndexedDB.
  3. І **лише після цього** перевіряє синхронний `findBundledCanvasGame(cleanId, subjectId)`.
- Наслідок: навіть якщо гра вбудована прямо в бандл, користувач на кожному переході бачить миготіння лоадера `"Завантаження Canvas-гри…"`.

### Рішення
- У `useResolvedCanvasGame.ts`:
  1. Синхронно обчислити `bundledFallback = useMemo(() => findBundledCanvasGame(cleanId, subjectId), [cleanId, subjectId])` (перевірити точну сигнатуру в `/src/core/ingestion/bundledCanvasGamesIndex.ts`).
  2. Якщо `bundledFallback` знайдено:
     - Початково повертати його **одразу** з `isLoading: false` (жодного лоадера!).
     - Водночас у фоновому `useEffect` (із `cancelled`-прапором) перевіряти `db.getCanvasGame(cleanId)` на випадок, якщо користувач свідомо імпортував власну версію / override гри з тим самим `engineId`.
     - Якщо в IndexedDB є override (і він новіший або явно має пріоритет згідно з поточним контрактом `useResolvedCanvasGame.ts`), м'яко замінити об'єкт гри. **Важливо:** зафіксувати правило пріоритету (imported vs bundled) у коментарі та тесті, щоб не зламалась логіка користувацьких імпортів.
     - **Крайовий випадок:** якщо `db.getCanvasGame(cleanId)` знаходить override для вже запущеної bundled-гри, не перезапускати iframe посеред гри! Застосовувати override тільки якщо гра ще не надіслала `GAME_READY` або показувати оновлення при наступному запуску (вибрати просту й передбачувану політику: якщо `engineId` збігається з override, або перевіряти прапорець наявності override у швидкому in-memory індексі `canvasGameAvailabilityStore.ts`).
  3. Якщо `bundledFallback` немає (суто імпортована користувацька гра):
     - Зберегти поточний стан `isLoading: true` під час `await db.getCanvasGame(cleanId)`.
- Також перевірити `/src/engines/external-canvas/ExternalCanvasGameHost.tsx`: переконатися, що для миттєво знайденої bundled-гри проміжний стан не показує порожній/миготливий оверлей.

## Частина B: Опціональний прогрів сусідніх лінивих рушіїв (`EngineRegistry`)

### Діагноз
- `/src/engines/registry/loaders.ts` використовує `lazyWithRetry`, тож при першому переході на слайд із новим типом інтерактивного рушія виникає коротка затримка/флеш `Suspense`-fallback, доки завантажується JS-чанк.

### Архітектурне обмеження (Stage 9)
- Тест `/src/core/__tests__/stage9ModularArchitecture.test.ts:115` обмежує розмір файлів (350 рядків). Наразі `/src/features/story-player/pipeline/useQuestNavigation.ts` вже має **399 рядків** (pre-existing порушення!).
- **НЕ додавати новий код у `useQuestNavigation.ts`.**

### Рішення
- Створити окремий маленький хук, наприклад `/src/features/story-player/pipeline/useAdjacentBlockPreloader.ts` (підключається в `QuestPipeline.tsx` або `QuestStepsList.tsx`):
  - Приймає поточний список блоків і `activeIndex`.
  - В `requestIdleCallback` (з fallback `setTimeout(..., 150)`) переглядає наступні 1–2 кроки (`activeIndex + 1`, `activeIndex + 2`).
  - Якщо серед них є блоки з `engineId`, для яких у `loaders.ts` є `preloadEngine(engineId)` (додати просту карту loader-функцій, які викликаються без монтування), викликає їх fire-and-forget.
  - Це ж саме місце може викликати `preloadKatex()` (див. Етап 2), якщо у найближчих блоках виявлено `$` / `\\(` / LaTeX-патерн.

## Частина C: Узгодження `CANONICAL_TYPES` у `pipelineSanitizer.ts`

### Діагноз
- У `/src/services/content/pipelineSanitizer.ts:8-21` локальний `CANONICAL_TYPES` **не містить** 5 нових типів блоків:
  - `block_cloze_fill`
  - `block_matching_pairs`
  - `block_ordering_sequence`
  - `block_bias_detector`
  - `block_branching_decision`
- Натомість `/src/features/story-player/blocks/blockCapabilities.ts:12-28` (`CANONICAL_BLOCK_TYPES`) та `/src/services/yaml/blockNormalizer.ts:19-31` (`TASK_BLOCK_TYPES`) уже містять усі 5.
- Через цю розбіжність рядки `171-180` у `pipelineSanitizer.ts` при кожній санітизації даремно проганяють ці 5 типів через `YamlCurriculumParser.mapObjectBlocks` і виставляють `changed = true`.

### Рішення
- Використати **єдине джерело істини**:
  - Імпортувати `CANONICAL_BLOCK_TYPES` із `/src/features/story-player/blocks/blockCapabilities.ts` у `/src/services/content/pipelineSanitizer.ts` (спочатку перевірити, чи немає циклічної залежності між `services/content` і `features/story-player/blocks`; якщо є цикл — винести масив `CANONICAL_BLOCK_TYPES` у спільний модуль `/src/core/types/` або `/src/core/constants/blockTypes.ts`, і реекспортувати з `blockCapabilities.ts` та `pipelineSanitizer.ts`).
- Обов'язково звірити, що всі 5 типів (`block_cloze_fill`, `block_matching_pairs`, `block_ordering_sequence`, `block_bias_detector`, `block_branching_decision`) присутні й не зазнають зайвої трансформації, коли блок уже має канонічну структуру.
- Додати перевірку, що `changed` повертається як `false` для валідних канонічних блоків усіх 5 нових типів.

## Файли, які змінюються
- `/src/engines/external-canvas/useResolvedCanvasGame.ts`
- `/src/engines/registry/loaders.ts` (додати безпечний `preloadEngine`)
- Новий `/src/features/story-player/pipeline/useAdjacentBlockPreloader.ts` + підключення в `/src/features/story-player/QuestPipeline.tsx` (або `QuestStepsList.tsx`)
- `/src/services/content/pipelineSanitizer.ts` (та, за потреби уникнення циклу, спільна константа у `/src/core/...`)

## Критерії приймання
- Вбудовані ігри (`fraction-brew`, `rumb-great-escape`, `sorting-mayhem-rumb`) відкриваються без миготіння `"Завантаження Canvas-гри…"`.
- Користувацький override з IndexedDB продовжує працювати (і не перезавантажує активний iframe посеред гри).
- `useQuestNavigation.ts` не збільшено жодним рядком.
- `pipelineSanitizer.ts` не перемаплює жоден із 5 нових типів блоків і повертає `changed === false` для вже канонічних пайплайнів.
- Немає циклічних імпортів (перевірити збіркою `npm run build` і тестами).
