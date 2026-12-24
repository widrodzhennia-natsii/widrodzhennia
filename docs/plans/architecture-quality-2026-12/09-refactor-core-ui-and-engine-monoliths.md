# Етап 9 (P2): Рефакторинг великих сторінок, модалок, імпортера, контрактів і рушіїв

## Обов’язкові умови для агента (інженерні правила)
- **Суворий ліміт розміру файлів:** розбивати моноліти на сфокусовані модулі по `150–320` рядків. Не складати «новий моноліт» із тих самих блоків в іншому місці.
- **Чітке розділення шарів (UI / стан / доменна логіка):**
  - *UI-компоненти* — тільки відображення й події;
  - *Hooks (`use*.ts`)* — локальний стан, ефекти, збереження чернетки вікна (Етап 3);
  - *Pure helpers / validators* — без React-імпортів, легко покриваються unit-тестами;
  - *Types / schemas* — окремі файли контрактів.
- **Правило JSON → YAML в імпортері:** під час рефакторингу `RawTextPasteTab` і `useImporterState` не втратити й чітко закріпити розподіл модулів: детектор формату (JSON vs YAML), конвертер `JSON → YAML`, валідація схеми й відображення статусу для користувача (див. Етап 4).
- **Атомарний рефакторинг:** один файл/папка за прохід, обов’язково зберігати поведінку й зовнішні експорти, не робити попутний редизайн без потреби.
- **Перевірка після змін:** `npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui`, `npm run build`.

## Цільові моноліти (фактичні розміри)
### А. Інтерфейсні сторінки, модалки та імпортер
- `src/features/story-player/QuestPipeline.tsx` — **1323** рядки (також топ-файл за кількістю `any`: **25**)
- `src/features/micro-feed/MicroFeedExportModal.tsx` — **1191** рядок
- `src/features/diary/DiaryAndScheduleModal.tsx` — **1163** рядки
- `src/features/coop/CoopTableView.tsx` — **857** рядків
- `src/features/importer/RawTextPasteTab.tsx` — **810** рядків
- `src/features/importer/useImporterState.ts` — **616** рядків

### Б. Рушії та реєстр рушіїв
- `src/engines/story-arc/StoryArcComposerEngine.tsx` — **1101** рядок
- `src/engines/blueprint-projection/BlueprintProjectionStudioEngine.tsx` — **1056** рядків
- `src/engines/dialogue-phrase/DialoguePhraseBuilderEngine.tsx` — **969** рядків
- `src/engines/registry.ts` — **916** рядків

### В. Ядро, контракти й математика
- `src/core/curriculum/attributionHelper.ts` — **940** рядків
- `src/core/math/mathEquivalence.ts` — **828** рядків
- `src/core/contracts/blocks.schema.ts` — **800** рядків

## Як реалізувати

### Група А: Сторінки, модалки та імпортер
1. **`src/features/story-player/QuestPipeline.tsx`** → підпапка `src/features/story-player/pipeline/`:
   - `useQuestNavigation.ts` (переходи, відновлення кроку, історія, збереження прогресу);
   - `useTaskSubmission.ts` (перевірка, підказки, нарахування досягнень, без `any`);
   - `QuestStepRenderer.tsx` (диспетчер відображення блоків і лінивого рушія через `<CalmLoader />`);
   - `QuestHeaderBar.tsx` / `QuestFooterControls.tsx` (прогрес, навігація, адаптивна панель);
   - `QuestPipeline.tsx` стає чистим оркестратором (`~180–250` рядків).
2. **`src/features/micro-feed/MicroFeedExportModal.tsx`** → підпапка `src/features/micro-feed/export-modal/`:
   - `useMicroFeedExport.ts` (стан параметрів, генерація, скасування, стани очікування);
   - `CardPreviewPane.tsx` (живе прев’ю з дебаунсом);
   - `ExportSettingsPanel.tsx` (формат, тема, співвідношення сторін, пакетний режим);
   - `ExportProgressOverlay.tsx` (спокійний прогрес рендеру карток).
3. **`src/features/diary/DiaryAndScheduleModal.tsx`** → підпапка `src/features/diary/modal/`:
   - розділити вкладки (`ScheduleTab.tsx`, `DiaryEntriesTab.tsx`, `WeeklyReviewTab.tsx`), форму запису (`EntryForm.tsx`) та `useDiaryModalState.ts` (із персистом активної вкладки та чернетки — Етап 3).
4. **`src/features/coop/CoopTableView.tsx`** → підпапка `src/features/coop/table/`:
   - винести логіку стану/раундів у `useCoopTableSession.ts`, ігрове поле/сітку в окремий компонент, панель гравців і підсумки — окремо.
5. **`src/features/importer/RawTextPasteTab.tsx` та `useImporterState.ts`**:
   - розбити стан на `useImportDraft.ts` (чернетка + формат), `useImportParser.ts` (автовизначення `JSON → YAML`, валідація схеми, підказки виправлень), `useImportCommit.ts` (запис у сховище YAML-пакетів);
   - розділити UI на `FormatGuideBanner.tsx` (чітко: «ШІ видає JSON → система конвертує у YAML»), `RawCodeEditorPane.tsx`, `ImportValidationReport.tsx` і `ImportPreviewSummary.tsx`.

### Група Б: Рушії та реєстр
6. **3 великі рушії** (`story-arc/`, `blueprint-projection/`, `dialogue-phrase/`):
   - для кожного виділити: `types.ts`, `use*State.ts` (логіка взаємодії + перевірка + чернетка кроку), чисту математику/логіку перевірки у `engineLogic.ts`, візуальну сцену й панель керування у 2–3 компактних компоненти.
7. **`src/engines/registry.ts` (`916` рядків)** → папка `src/engines/registry/`:
   - `metadata/` — легкі метадані (id, назва, іконка, предмет, вік, друкований режим), які можна швидко читати без завантаження важкого коду рушія;
   - `loaders.ts` — мапа лінивих `import()` для кожного рушія (загорнутих у `lazyWithRetry` з Етапу 1);
   - `index.ts` — публічні методи пошуку/отримання рушія.

### Група В: Ядро, контракти й математика
8. **`src/core/curriculum/attributionHelper.ts` (`940`)** → папка `src/core/curriculum/attribution/`:
   - `types.ts` (схема походження, внесків, ліцензій, рівнів перевірки), `normalize.ts`, `formatBadges.ts` (короткі значки для книг і тем), `licenseNotice.ts` (офлайн-безпечний текст без обов’язкових зовнішніх переходів).
9. **`src/core/math/mathEquivalence.ts` (`828`)** → папка `src/core/math/equivalence/`:
   - `tokenize.ts` / `parseExpression.ts`, `numericCompare.ts`, `symbolicNormalize.ts`, `unitsAndFractions.ts`, `index.ts`.
10. **`src/core/contracts/blocks.schema.ts` (`800`)** → папка `src/core/contracts/blocks/`:
    - `base.schema.ts`, `contentBlocks.schema.ts`, `mathScienceBlocks.schema.ts`, `interactiveEngineBlocks.schema.ts`, `assessmentBlocks.schema.ts`, `index.ts` (реекспорт об’єднаної Zod-схеми та типів).

## Критерії приймання
- Усі 13 цільових файлів декомпозовані на чисті папки та модулі по `~150–320` рядків.
- Покращено тестованість: логіка імпорту, атрибуції, еквівалентності виразів та навігації квестом не залежить від React.
- Легкі метадані `engines/registry/metadata` більше не тягнуть за собою важкі залежності при читанні списків рушіїв.
- У `QuestPipeline.tsx` помітно зменшено кількість `any` (базова підготовка до Етапу 10).
- Проходять `npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui` і `npm run build`.
