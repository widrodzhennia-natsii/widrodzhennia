# Аналітичний звіт: незавершені етапи, розриви реалізації та технічні упущення

> **Дата аналізу:** 2026-11-20 · **Версія платформи:** `v0.1.0`  
> **Охоплення:** порівняння генерального плану (`MASTER_FUTURE_CHECKLIST.md`, детальні плани Етапів 1–6) із фактичним станом кодової бази (`src/`, `content/`, `scripts/`, `.github/workflows/`).

---

## 1. Незавершені позиції за генеральним планом (`[~]` та відкладені модулі)

| Етап / Модуль | Поточний стан у коді | Що ще не реалізовано |
| :--- | :--- | :--- |
| **Етап 3: Автономний картридж Економіки** | Є план `ECONOMICS_CARTRIDGE_FUTURE_PLAN.md`, папка `content/life-cartridges/economics/README.md` та файл типів `src/features/life-cartridges/economics/economicsCartridge.types.ts`. | Відсутня вкладка Економіки в `LifeCartridgesModal` та всі 4 практичні симулятори: комунальні розрахунки (двозонний лічильник), «Рентген покупок», інфляція / депозити / ОВДП, юніт-економіка ФОП. |
| **Етап 4: Модуль «Трудове навчання / Технології» (читання й побудова креслень)** | Є компонент відображення готового креслення `BlueprintDiagramCard` та 1 файл `01-timber-gate.yaml`. | Немає конструктора креслень у `AuthorStudio` (відсутні форми/редактор `Blueprint`), а також немає інтерактивного рушія для **побудови учнем власних креслень у різних проєкціях** (вигляд спереду, зверху, збоку, карта розкрою, припуски). |
| **Етап 5: Командна офлайн-гра (2–4 ролі з ротацією)** | Реалізовано сімейний режим «Пілот і Штурман» на 1 пристрої. Вкладка `team_blueprint` у `CoopTableView.tsx` показує лише оглядовий макет 4 ролей і транспортів. | Не реалізовано повний цикл командних квестів із ротацією 4 ролей (Інженер, Навігатор, Архіваріус, Економіст), режим Pass-and-Play на 2–4 гравців, режим класного проектора, кодування стану ходу в QR-коди та експериментальний канал Web Bluetooth. |
| **Етап 6: Трек Інформатики (7–12 класи: безпечний GitHub)** | Є папка-заготовка `content/grades/grade-07/subjects/informatics/github-safety/README.md`. | Немає YAML-уроків і практичних завдань із `noreply`, 2FA, `github.dev`, GitHub Pages та огляду GitHub Student Developer Pack. |
| **Етап 6: Офлайн-дистрибуція (PWA / Desktop)** | Є 2-рядковий файл контрактів `src/features/distribution/distribution.types.ts`. | Відсутні `manifest.webmanifest`, іконки застосунку, Service Worker (`vite-plugin-pwa` або кастомний SW) для повної офлайн-роботи після деплою на GitHub Pages, а також настільна збірка. |

---

## 2. Розриви між готовим кодом і реальною доступністю в інтерфейсі

Під час інспекції виявлено ситуації, коли функціональні модулі вже написані в `src/`, але учень не може до них дістатися або вони не працюють у повному циклі:

1. **17 із 25 зареєстрованих рушіїв не задіяні в уроках (`content/`):**
   - У `EngineRegistry` (`src/engines/registry.ts`) зареєстровано **25 рушіїв**.
   - У реальних `.yaml` файлах `content/` використовуються лише **7** (`ballistic-trajectory`, `music-sequencer-ear`, `color-perspective-studio`, `place-value-abacus`, `balance-physics`, `number-line-scales`, `drag-sorter-protocol`) та ще **1** (`eco-balance-sim`) вбудовано в `LifeCartridgesModal`.
   - Інші **17 рушіїв** (`fraction-slicer`, `protractor-angle`, `coordinate-plane`, `number-line`, `geometry-cannon`, `circuit-flashlight`, `timeline-compass-map`, `pixel-embroidery-grid`, `thesis-outline-builder`, `density-mass-lab`, `column-arithmetic`, `phonetic-transcription`, `polyhedron-net-3d`, `matrix-determinant-lab`, `optics-lens-lab`, `punnett-genetics-lab`, `logic-gates-tracer`) наразі доступні лише для перегляду в Студії автора, але не мають ані уроків у `content/`, ані окремого розділу «Лабораторія симуляторів» для учнів.
2. **Контент класів 1–4 та 6–12 порожній:**
   - У `ClassDoorsHall` показані двері 1–12 класів, але реальні предмети та уроки є лише для **5 класу**. Інші 11 класів містять тільки службові `README.md` і показують статус «Матеріали відсутні».
3. **Нелінійне розгалуження `QuestGraphLazy.tsx` не виконується у плеєрі (`QuestPipeline.tsx`):**
   - Граф переходів у Студії автора (`QuestGraphLazy.tsx`) дозволяє поєднувати кроки ребрами та записує поля `nextBlockId` і `graphPosition`.
   - Проте плеєр `QuestPipeline.tsx` не читає `nextBlockId` і переходить лише лінійно (`currentStepIndex + 1`).
   - Zod-схема `src/core/contracts/blocks.schema.ts` також не описує `nextBlockId` і `graphPosition` (через що `ContentValidator` або типізована серіалізація не перевіряє ці поля).
4. **Неповні пресети рушіїв у `AuthorStudio.tsx`:**
   - Словник `ENGINE_PRESETS` у `AuthorStudio.tsx` містить шаблони налаштувань лише для 17 із 25 рушіїв. Для 8 рушіїв (`drag-sorter-protocol`, `number-line-scales`, `thesis-outline-builder`, `density-mass-lab`, `eco-balance-sim`, `phonetic-transcription`, `matrix-determinant-lab`, `punnett-genetics-lab`) готові пресети відсутні.
5. **Матеріали життєвих картриджів зашиті в TSX замість YAML:**
   - Усі кейси для картриджів Право, Валеологія, Дикція та Арена Стресостійкості зберігаються у константах `LifeCartridgesModal.tsx` (`LAW_CASES`, `VALEOLOGY_CASES`, `TONGUE_TWISTERS`, `ARENA_CHALLENGES`), а папки `content/life-cartridges/*/` містять лише `README.md`. Вчителі не можуть поповнювати ці картриджі через YAML-файли чи Студію автора.

---

## 3. Упущені системні, технічні та UX-нюанси (рекомендовано додати в план і виправити)

1. **Відсутній CI-воркфлоу перевірок (`.github/workflows/ci.yml`):**
   - Файл `.github/workflows/README.md` описує `ci.yml`, але сам воркфлоу був видалений. Зараз при `push` / `pull_request` автоматично не виконуються `npm run lint`, `npm run audit:ui`, `npm run build` і пакетна Zod-валідація всіх `.yaml` файлів у `content/` (хоча сам валідатор `content-validator.ts` уже є, а в Етапі 6 передбачено CI для PR спільноти).
2. **Повна відсутність автоматизованих тестів (`0` тест-файлів):**
   - Немає жодного unit- чи integration-тесту для критичної бізнес-логіки: рекурсивно-спадного парсера `var-engine.ts`, парсерів `yamlCurriculumParser.ts` і `indentedDiagramParser.ts`, завантажувача `contentLoaderService.ts` та економічних транзакцій `useEconomyAccountsStore.ts`.
3. **Великі монолітні файли (`>1300` рядків):**
   - `AuthorStudio.tsx` (2343 рядки), `QuestPipeline.tsx` (2248 рядків), `yamlCurriculumParser.ts` (1660 рядків), `contentLoaderService.ts` (1357 рядків). Подальше додавання функцій (конструктор креслень, розгалуження `nextBlockId`, нові режими) суттєво ускладнить підтримку без попередньої декомпозиції на дрібні компоненти й модулі.
4. **Незамкнутий цикл економіки ресурсів (`details`, `tokens`, `investment`):**
   - Сховище `useEconomyAccountsStore` веде рахунки `operating`, `reserve`, `investment` та практичні ресурси (`details`, `tokens`), однак окрім оплати підказок із операційного бюджету зараз немає точок витрати чи інвестування накопичених `details`, `tokens` і `investment` (наприклад, розблокування проєктів майстерні або додаткових наборів у симуляторах).
5. **Клавіатурна доступність (`a11y`) у залі класів (`ClassDoorsHall.tsx`):**
   - Картки класів у `ClassDoorsHall.tsx` (рядки 81–84) реалізовані як `<div onClick={...}>` без `role="button"` та `tabIndex={0}` (або тегу `<button>`), тому недоступні при навігації клавіатурою (`Tab`/`Enter`).
6. **Точки входу в наявні інструменти поза поточним екраном:**
   - **Банк задач (`QuestionBankView`)** наразі відкривається лише із `SubjectHubView` (немає швидкого переходу з головного залу чи `BottomDock` для самостійного тренування).
   - **Лабораторія симуляторів:** відсутній окремий каталог-пісочниця, де учень або вчитель може вільно відкрити будь-який із 25 готових рушіїв без прив’язки до конкретного уроку.
   - **Перегляд історії версій у UI:** файл `src/resources/changelog.json` уже генерується скриптом `scripts/update-version.js`, але у `ProfileModal` показується лише поточний номер `v0.1.0` без перегляду списку змін.
7. **Документація проєкту (`README.md`):**
   - Корінний `README.md` має авторську помітку, що опис початковий, не точний і не повний — потребує поступового уточнення відповідно до фактичної методики та структури платформи.

---

## 4. Рекомендована черга наступних кроків

1. **Швидкі технічні правки (низькі витрати, висока віддача):**
   - Відновити `.github/workflows/ci.yml` (`npm run lint`, `npm run audit:ui`, `npm run build` + скрипт пакетної перевірки всіх `.yaml` у `content/`).
   - Додати базовий набір unit-тестів (Vitest) для `var-engine.ts`, `indentedDiagramParser.ts`, `content-validator.ts` і `yamlCurriculumParser.ts`.
   - Замінити `<div onClick>` у `ClassDoorsHall.tsx` на семантичні кнопки (`a11y`), додати відсутні 8 пресетів у `ENGINE_PRESETS` (`AuthorStudio.tsx`) та синхронізувати `blocks.schema.ts` з `nextBlockId` / `graphPosition`.
2. **Практичне розкриття вже створеного коду:**
   - Додати в інтерфейс учня режим **«Лабораторія симуляторів»** (доступ до всіх 25 готових рушіїв) та швидкий вхід у **Банк задач** із головного меню або полиці.
   - Реалізувати обробку `nextBlockId` у `QuestPipeline.tsx`, щоб візуальний граф Студії автора реально керував розгалуженими маршрутами уроків.
   - Перенести кейси `LifeCartridgesModal` із TSX у YAML-файли `content/life-cartridges/`.
3. **Планове завершення відкладених модулів:**
   - **PWA (Етап 6):** `manifest.webmanifest`, іконки та Service Worker для повної офлайн-роботи на GitHub Pages.
   - **Картридж Економіки (Етап 3+)** і **Трудове навчання / побудова креслень у проєкціях (Етап 4)**.
   - **Наповнення контентом 1–4, 6–12 класів** (включно з `github-safety` для 7 класу) та **Командний стіл 2–4 ролей (Етап 5)**.
