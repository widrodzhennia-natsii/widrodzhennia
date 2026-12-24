# Етап 1 (P0): Стабільність, `ErrorBoundary`, `lazyWithRetry` та делікатна анімація очікування

## Обов’язкові умови для агента (інженерні правила)
- **Не роздувати наявні файли:** нові компоненти створювати окремими компактними файлами (`100–250` рядків). У великі файли (`MainHubRouter.tsx`, `ModalsContainer.tsx`, `SubjectHubView.tsx`, `BookshelfView.tsx`, `QuestPipeline.tsx`, `AuthorStudio.tsx`) додавати лише мінімальні імпорти й обгортки.
- **Слідувати `AGENT.md`:** без хардкоду кольорів (`var(--bg)`, `var(--surface)`, `var(--accent)`, `var(--border)`, `var(--text-muted)`), повна підтримка 12 тем, монохрому та `prefers-reduced-motion`.
- **Чиста файлова структура:** UI-примітиви розміщувати в `src/components/ui/`, не дублювати однакові fallback-блоки в різних сторінках.
- **Перевірка після змін:** `npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui`.

## Що потрібно виправити
1. Відсутній кореневий `ErrorBoundary` навколо `<App />` у `src/main.tsx` / `src/App.tsx`.
2. `src/features/shell/MainHubRouter.tsx` використовує звичайний `React.lazy` для всіх 6 основних екранів без `ErrorBoundary` і без `lazyWithRetry`.
3. `src/features/shell/ModalsContainer.tsx` обгортає всі 18 модалок одним спільним `LazyModalErrorBoundary`: збій в одній модалці ламає решту вікон разом із `GuidedScheduleHost` та `MicroFeedLaunchGate`.
4. Інші ліниві імпорти також не мають `lazyWithRetry` та ізольованих boundary:
   - `src/components/layout/SubjectHubView.tsx` (5 імпортів)
   - `src/components/layout/BookshelfView.tsx` (2 модалки)
   - `src/features/story-player/QuestPipeline.tsx` (`LessonBookExportModal`)
   - `src/features/story-player/blocks/BiasDetectorBlock.tsx`
   - `src/features/story-player/components/QuestCompletionSummary.tsx`
   - `src/features/author-studio/AuthorStudio.tsx` (`QuestGraphLazy`)
   - `src/engines/registry.ts` (усі рушії)
5. У `src/components/ui/LazyBoundary.tsx` текст помилки говорить про «втратив зв’язок із сервером», що вводить в оману в офлайн-застосунку для дітей.
6. Немає єдиного спокійного індикатора очікування для лінивого підвантаження модулів або коротких читань із локального сховища (IndexedDB / YAML).

## Як реалізувати
1. **Створити `src/components/ui/CalmLoader.tsx`** (`~80–120` рядків):
   - Підтримує режими `inline`, `card`, `overlay` (для модалок / переходів між екранами).
   - **Затримка появи `150–180 ms`**: якщо модуль або дані зі сховища підтягуються миттєво, анімація взагалі не блимає.
   - Делікатний пульсуючий індикатор / міні-скелет у стилі платформи (при `prefers-reduced-motion: reduce` або `data-calm-mode="true"` — статична акуратна картка без руху).
   - Доступні атрибути `role="status"`, `aria-live="polite"`, простий український підпис (наприклад: «Відкриваємо модуль…» або «Підчитуємо матеріали зі сховища…»).
2. **Оновити `src/components/ui/LazyBoundary.tsx`**:
   - Переформулювати офлайн-дружній текст помилки: пояснити, що модуль не вдалося відкрити локально (наприклад, після оновлення версії застосунку або нестачі пам’яті), з кнопками «Повторити» та (за потреби) «На головну».
   - Додати компактний варіант `inline` (`mode="inline" | "modal" | "page"`) — щоб збій віджета чи картки не перекривав увесь екран модалкою.
3. **Створити `src/components/ui/RouteFallbackBoundary.tsx`** (за потреби, або використати `mode="page"` із `LazyBoundary.tsx`):
   - Обгорнути `<App />` у кореневий boundary (`src/main.tsx` або `src/App.tsx`) з безпечним екраном відновлення й кнопкою повернення на двері класів без втрати прогресу.
   - Обгорнути кожен `case` у `MainHubRouter.tsx` у boundary + `Suspense fallback={<CalmLoader mode="page" label="..." />}`.
4. **Ізолювати модалки в `ModalsContainer.tsx`**:
   - Створити компактний допоміжний компонент `src/features/shell/ModalErrorSlot.tsx` (`<ModalErrorSlot title="..." onDismiss={...}>...</ModalErrorSlot>`) і обгорнути кожну важку модалку окремо, щоб помилка однієї не зачіпала інші.
5. **Уніфікувати `lazyWithRetry`**:
   - Замінити всі 16 прямих викликів `React.lazy(...)` на `lazyWithRetry(...)`.
   - У `lazyWithRetry` додати логіку безпечного повтору з короткою паузою (`250–350 ms`), без зайвих повідомлень у консоль.

## Критерії приймання
- Жодного необгорнутого `React.lazy` поза `lazyWithRetry`.
- Збій одного лінивого віджета або модалки показує локальну офлайн-дружню картку відновлення, а не білий екран і не ламає сусідні вікна.
- `<CalmLoader />` не блимає на швидких переходах (`<150 ms`) і вимикає рух у режимі зниженої анімації (`calmMode` / `prefers-reduced-motion`).
- Додано юніт-тест для `LazyBoundary` (`mode="inline" | "page" | "modal"`) та `CalmLoader`.
- Усі існуючі тести, `tsc --noEmit` і `npm run audit:ui` проходять без помилок.
