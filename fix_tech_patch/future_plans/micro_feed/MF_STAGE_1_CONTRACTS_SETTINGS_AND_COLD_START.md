# Етап 1 (`P0`): Типізовані контракти, налаштування старту, вибір класів і схема БД

> **Батьківський план:** [`MICRO_FEED_MASTER_PLAN.md`](./MICRO_FEED_MASTER_PLAN.md)  
> **Статус етапу:** `[x]` Реалізовано (`5 / 5` підкроків)  
> **Залежності:** Існуючі `src/core/contracts/blocks.schema.ts`, `src/core/state/useSettingsStore.ts`, `src/core/storage/db.ts` (версія 4)

---

## Мета етапу

Закласти чистий, строго типізований фундамент для вертикальної стрічки мікронавчання так, щоб вона:
1. Підтримувала як **FSRS-повторення**, так і **нові системні мікроуроки / експрес-знайомства** з ключовими асоціативними якорями.
2. Повноцінно працювала на **«холодному старті»** (коли статистика повторень порожня, а учень лише обрав клас чи задав класи вручну).
3. Зберігала опціональні налаштування стартової поведінки локально, не навантажуючи наявні стори й не порушуючи зворотну сумісність старих YAML-курсів.

---

## Детальні підкроки реалізації

### 1.1. Контракт моделей у `src/core/contracts/microFeed.contract.ts`
Створити ізольований контрактний файл із чіткими інтерфейсами:

```ts
export type MicroFrameKind =
  | 'associative_anchor'   // Візуальний образ / метафора + короткий гачок пам'яті
  | 'express_concept'      // Стисле правило, формула, дата або алгоритм (5–25 сек)
  | 'quick_check'          // 1-тап квіз (2–4 варіанти) або Так/Ні з миттєвою діагностикою
  | 'micro_cloze_input'    // Коротке введення пропуску / числа з підтримкою var-engine
  | 'micro_sandbox';       // Міні-взаємодія з легким віджетом чи спрощеним пресетом рушія

export type MicroFeedSourceOrigin =
  | 'manual_yaml_anchor'   // Явно описано автором у YAML (microAnchors)
  | 'extracted_scenario'   // Автоматично витягнуто з кроків існуючого уроку
  | 'fsrs_due'             // Згенеровано з черги повторень / глосарію FSRS
  | 'misconception_repair' // Точкове усунення зафіксованої омани
  | 'interdisciplinary_seed'; // Вбудований якір при порожньому класі

export type MicroFeedStartMode = 'off' | 'prompt_on_start' | 'auto_on_start';
export type MicroFeedFocusMode = 'balanced' | 'new_systemic' | 'fsrs_review' | 'anchors_only';
export type MicroFeedGradeMode = 'follow_active_door' | 'manual';
```

- Кожен `MicroFrame` обов'язково містить:
  - `id: string` (стабільний ключ для дедуплікації та прогресу),
  - `gradeId`, `subjectId`, `subjectTitle`, `chapterId`, `chapterIndex`, `chapterTitle`, `stepIndex?`,
  - `conceptId?`, `conceptLabel?`,
  - `chainId?` і `chainOrder?` / `chainTotal?` (для системного показу серії пов'язаних фреймів, напр. `Крок 1/3: Образ-якір` → `2/3: Правило` → `3/3: Перевірка`),
  - `estimatedSec: number` (у діапазоні `5..60`),
  - `headline`, `associativeHook` (ключовий образ/асоціація), `bodyText`, `formulaText?`, `inlineWidgetMarkup?` (для рендера через існуючий `RichBlockText` / `WIDGET_REGISTRY`),
  - `interaction` (типізований union під `quick_check`, `micro_cloze_input`, `micro_sandbox` або самоперевірку «Зрозумів / Хочу приклад»),
  - `srsTermId?` (зв'язок із таблицею `srsCards` для прямого перерахунку FSRS).

### 1.2. Зворотно-сумісне розширення YAML-схем (`blocks.schema.ts`, `campaign.schema.ts`)
- У `ChapterManifestSchema` (глава уроку) додати опційне поле `microAnchors?: MicroAnchorSpec[]`, яке дозволяє автору або викладачу описати **системну мікро-стрічку глави** окремо від основного тексту або поверх нього:
  - `id?`, `title`, `targetConceptId?`, `estimatedSec` (дефолт `20`), `associativeHook`, `anchorVisualHint` (наприклад, маркер `[[...]]` чи `{{widget:...}}`), `explanation`, `miniCheck?` (швидке питання з 2–4 варіантами або короткою відповіддю), `sourceStepId?`.
- На рівні окремих блоків у `blocks.schema.ts` (через спільні метадані `GraphMetaSchemaFields`) додати опційні підказки для авто-екстрактора:
  - `microEligible?: boolean` (можливість явно вимкнути `false` або пріоритезувати `true` для мікрострічки),
  - `associativeHook?: string` (готова коротка асоціація до факту/правила),
  - `microSummary?: string` (стисла версія для 15-сек картки).
- Перевірити, що жоден із наявних 40+ YAML-уроків не ламає валідацію `YamlCurriculumParser`.

### 1.3. Персистентний стор налаштувань `src/core/state/useMicroFeedStore.ts`
Створити окремий компактний Zustand-стор (без роздування `useSettingsStore.ts` чи `useSessionStore.ts`), збережений у `localStorage` (`nush_micro_feed_prefs_v1`):

- **Режим запуску та повторного входу:**
  - `launchMode: 'manual_only' | 'auto_on_app_launch'` (`'manual_only'` за замовчуванням: вибір класу робить контент доступним через піктограму панелі, без нав'язливого запиту; якщо користувач увімкне `'auto_on_app_launch'`, показ спрацьовує при старті або повторному вході в застосунок).
  - `cardsPerLaunchSession: 3 | 5 | 7 | 10` (дефолт `5`).
  - `minReentryIntervalMinutes: number` (щоб не запускатись повторно при випадковому F5 протягом 1–2 хв, якщо вже переглянуто в поточному вікні, або спрацьовувати на кожну нову сесію).
- **Вибір класів і предметів (працює навіть без статистики):**
  - `gradeSelectionMode: 'follow_active_door' | 'manual'` (після вибору класу на Дверях контент цього класу стає готовим для стрічки автоматично; перемикач `'manual'` дозволяє обрати конкретні `manualGradeIds: string[]`, напр. `['grade_5', 'grade_6']`).
  - `manualGradeIds: string[]` (напр. `['grade_5']`).
  - `selectedSubjectCategories: string[]` (порожній масив = усі доступні предмети обраних класів).
- **Режим подачі та темпу:**
  - `focusMode: MicroFeedFocusMode` (дефолт `'balanced'`).
  - `preferSystemicChains: boolean` (дефолт `true` — подавати нові теми зв'язаними ланцюжками `2–4` фреймів, а не розрізненими картками).
  - `showPaceTimer: boolean` (дефолт `true` — м'який 5–60-сек індикатор; автоматично пригнічується при `calmMotion`).
- **Методи керування сесією (не персистентний runtime-стан):**
  - `isFeedOpen`, `activeFrames`, `currentIndex`, `sessionRoundCount`, `openFeed(overrideOptions?)`, `closeFeed()`.

### 1.4. Розширення Dexie IndexedDB (`src/core/storage/db.ts`, версія 5)
Додати нову таблицю `microFeedProgress` у `EduCombineDatabase` (`this.version(5).stores(...)` із перенесенням усіх таблиць v4):

```ts
export interface StoredMicroFeedProgress {
  frameId: string;           // первинний ключ
  gradeId: string;
  subjectId: string;
  chapterId: string;
  conceptId?: string;
  chainId?: string;
  origin: MicroFeedSourceOrigin;
  seenCount: number;
  completedInteractiveCount: number;
  lastOutcome: 'viewed' | 'anchor_saved' | 'check_passed' | 'check_missed';
  lastSeenAt: number;
  cooldownUntil: number;     // захист від занадто частого повторного показу та анти-фармінг
}
```

**Чому окрема таблиця, а не запис усякого перегляду в `srsCards`?**
- При **«холодному старті»** та експрес-знайомствах учень може переглянути 5–10 нових карток ще до того, як почне вчити тему. Якби всі вони одразу падали в `srsCards`, черга FSRS миттєво засмітилась би.
- Окрема таблиця `microFeedProgress` відстежує, які **експрес-знайомства** учень уже бачив і на якому кроці системного ланцюжка він зупинився, а в `srsCards` (та `useMasteryStore`) картка переноситься лише тоді, коли учень свідомо оцінив пригадування (FSRS `1..4`), пройшов перевірку або натиснув «Закріпити в FSRS».

### 1.5. Міграція та синхронізація бекапів
- Додати безпечне читання/запис `microFeedProgress` у методи класу `EduCombineDatabase` (із `try/catch` фолбеком).
- Включити налаштування `useMicroFeedStore` та таблицю `microFeedProgress` до модулів шифрованого локального бекапу (`.edu-backup`), щоб при перенесенні профілю між ПК/Android історія мікроуроків не губилася.

---

## Критерії завершення (Ворота Етапу 1)

- [x] Визначені типи в `microFeed.contract.ts` покривають усі 5 форматів фреймів, ланцюги якорів і режими старту.
- [x] Старі YAML-файли проходять `YamlCurriculumParser` без жодного попередження чи падіння.
- [x] `useMicroFeedStore` коректно персиститься та дозволяє обрати клас вручну при порожніх `srsCards` і `conceptMastery`.
- [x] Оновлення Dexie до `version(5)` не руйнує наявні дані версій 1–4.
