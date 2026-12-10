# Майстер-план та чекліст 2.0: Мікрострічка, «Майстерня уроків» (контент), пресети, словники та фінальний відеоекспорт

> **Папка плану:** `fix_tech_patch/future_plans/micro_feed/`
> **Базовий майстер-план:** [`MICRO_FEED_MASTER_PLAN.md`](./MICRO_FEED_MASTER_PLAN.md) · [`MF_VOCABULARY_IMPORT_AND_TOUCH_CANVAS_PLAN.md`](./MF_VOCABULARY_IMPORT_AND_TOUCH_CANVAS_PLAN.md)
> **Узгодження з «Комбайн Engine v3»:** [`../combine_engine_v3/00_COMBINE_V3_MASTER_PLAN.md`](../combine_engine_v3/00_COMBINE_V3_MASTER_PLAN.md)

---

## 1. Узгодження з уже реалізованими модулями

Щоб уникнути дублювання між планами різних періодів, зафіксовано перетини з «Комбайн Engine v3» та Мікрострічкою 1.0:

1. **Вже реалізовано (`[x]`):**
   - **«Майстерня уроків»** (перейменування UI з «Студії автора», рольова розмітка блоків `blockRoleTag`, бюджет у `1–2` тези для автокартки в `microFeedExtractor.ts`, прив’язка `theoryRefId`, `ScenarioContractValidator` + `npm run audit:content`).
   - **Базові 5 етапів Мікрострічки 1.0:** вертикальний плеєр `MicroFeedModal`, `MicroFeedSettingsModal`, `CustomMicroSlideEditor`, `MicroFeedAuthorTab`, `microFeedDeckBuilder`.
   - **6 сенсорних режимів `TouchMicroFrameBody`:** `stress_tap`, `punctuation_tap`, `token_mark_tap`, `ortho_toggle_tap`, `svg_fraction_tap`, `svg_axis_drag`.
   - **Базовий одиночний експорт картки:** `MicroFeedExportModal`, `microCardCanvasRenderer.ts`, `microCardExporter.ts` (`9:16`, `1:1`, `16:9` у WebM/MP4/GIF).
2. **Виправлено в межах синхронізації (`[x]`):**
   - Виправлено логіку картки повторення FSRS («Перевірити свою нотатку»): власна нотатка не показується одразу до натискання кнопки, при натисканні розкривається блок пояснення й панель оцінювання FSRS (`1–4`) без хибного напису «Образ закріплено».

---

## 2. Етапи впровадження (чекліст)

### [x] Етап 1. Категорії контенту та незалежні пресети режимів
- [x] **1.1.** Додати `MicroFeedCategoryId` (`all`, `uk_vocab`, `foreign_vocab`, `rule_anchors`, `facts_dates`, `custom_topic`) та `MicroFeedPreset` у `microFeed.contract.ts`.
- [x] **1.2.** Реалізувати незалежні вбудовані й користувацькі пресети в `useMicroFeedStore.ts` (кожен пресет зберігає власний зріз налаштувань: фокус, категорії, ролі блоків, кількість карток, порядок подачі, таймер, джерела).
- [x] **1.3.** Додати перемикач категорій, швидкий вибір пресетів і збереження власного пресету в `MicroFeedSettingsModal.tsx` + фільтрацію за категоріями в `microFeedDeckBuilder.ts`.

### [x] Етап 2. Словникові картки (`vocabulary_card`), парний тап (`pair_canvas`) та імпорт паків у «Майстерні»
- [x] **2.1.** Розширити `microFeed.contract.ts`: `MicroVocabularyPayload` (`word`, `langCode`, `transcriptionOrStress`, `meaning`, `usageExample`, `synonymsOrNotes`, `practiceMode`), `MicroCardPack`, та режим `pair_canvas` для `TouchMicroInteraction`.
- [x] **2.2.** Реалізувати `VocabularyFrameBody.tsx` (1-тап переворот картки, вибір значення з 4 варіантів, складання слова/складів, мультимовне озвучення за `langCode`, збереження у словничок/FSRS).
- [x] **2.3.** Додати `pair_canvas` (з’єднання пар дотиком на SVG-сцені) у `TouchMicroFrameBody.tsx` та мультимовний вибір голосу в `MicroFeedSlideCard.tsx`.
- [x] **2.4.** Реалізувати `microPackParser.ts` (імпорт/експорт `CSV / TSV / YAML / JSON` із автодистракторами з пакета) і UI керування паками та картками в `MicroFeedSettingsModal` / `MicroFeedAuthorTab` / `CustomMicroSlideEditor`.

### [x] Етап 3. Архітектура під великі словники (`IndexedDB` / Dexie v6)
- [x] **3.1.** Оновити `EduCombineDatabase` (`src/core/storage/db.ts`, версія `6`) таблицями `microCardPacks` та `dictionaryEntries` (`kind`, `langCode`, `category`, `normalizedWord`, `packId`, `[kind+normalizedWord]`).
- [x] **3.2.** Створити `dictionaryService.ts` із пакетним (chunked) імпортом великих словників (`orthographic`, `explanatory`, `phraseology`, `foreign`) без перевантаження RAM та `localStorage`, індексованим пошуком і перетворенням вибраних записів у `vocabulary_card` фрейми.
- [x] **3.3.** Додати інтерфейс підключення та пошуку по базах словників (`MicroPacksAndDictionaryPanel.tsx`) у налаштуваннях стрічки без обов’язкового статичного наповнення великих баз.

### [x] Етап 4. Фінальний відеоекспорт (розмір виходу, покроковий запис дій і пакетний експорт)
- [x] **4.1.** Додати налаштування вихідного розміру відео/GIF (`exportResolutionScale`: `compact` / `standard` / `hd`) у `useMicroFeedStore.ts`, `MicroFeedSettingsModal.tsx` та `EXPORT_ASPECT_DIMENSIONS` / `resolveExportDimensions`.
- [x] **4.2.** Реалізувати в-пам’яті рекордер кроків взаємодії (`MicroRecordedAction[]` у сесії плеєра): фіксація вибору опцій квізу, заповнення пропусків, перевороту/вибору слова, розкриття нотатки/якоря та тапів у `TouchMicroFrameBody`.
- [x] **4.3.** Оновити `microCardCanvasRenderer.ts` і `microCardExporter.ts`: відтворення записаних кроків дії на таймлайні полотна + пакетний експорт пройдених карток сесії **окремими файлами на картку** або **одним змонтованим відео/GIF**.
- [x] **4.4.** Інтегрувати пакетний експорт у `MicroFeedExportModal.tsx` та підсумок раунду `MicroFeedRoundSummary.tsx`.
