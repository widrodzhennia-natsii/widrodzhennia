# Етап 3 рефакторингу: Студія автора, імпортер та банк задач

> **Належить до:** [`REFACTORING_MASTER_PLAN.md`](./REFACTORING_MASTER_PLAN.md)  
> **Передумова:** Завершено [Етап 1](./REFACTORING_STAGE_1_CONTENT_AND_PARSERS.md) та [Етап 2](./REFACTORING_STAGE_2_QUEST_PIPELINE.md) (що дає готовий `StoryBlockRenderer` для прев’ю)  
> **Загальний обсяг до розбиття:** `4 724` рядки (`AuthorStudio.tsx` — 2 363, `DropZoneModal.tsx` — 1 074, `QuestionBankView.tsx` — 723, `AuthorGuidePanel.tsx` — 564)

---

## 1. Діагноз проблем

1. **`src/features/author-studio/AuthorStudio.tsx` (2 363 рядки — найбільший файл у `src/`):**
   - `ENGINE_CONFIG_PRESETS` (рядки `52–170`) і `BLOCK_TYPE_TEMPLATES` (рядки `227–340`) зашиті прямо в заголовку UI-файлу.
   - `SortableBlockChip` (`dnd-kit`, рядки `186–225`) змішаний із загальною логікою редактора.
   - Стан курсів/предметів/томів/розділів, експорт ZIP/YAML, прямий редактор YAML і `QuestGraphLazy` живуть у одному гігантському компоненті (`341–1340`).
   - Секція форм властивостей кроків (`1344–2169`): один тільки редактор `block_interactive_sandbox` займає **460 рядків** (`1523–1982`) через інлайн-контроли конфігурацій для десятків рушіїв.
   - Секція прев’ю (`2170–2310`) **дублює рендерер плеєра**, описуючи окремо ті самі `block_dialogue`, `block_theory_rule`, `block_recognition_quiz`, `block_notebook_task`, `block_interactive_sandbox`, `block_somatic_pause`.

2. **`src/features/importer/DropZoneModal.tsx` (1 074 рядки):**
   - Поєднує логіку розпакування ZIP (`fflate`), фільтрацію медіа-розширень (`MEDIA_EXTENSIONS`), парсинг мап світу, маніфестів, персонажів та квестів (`YamlCurriculumParser.*`), чергу файлів, вибір класу/предмету/тому та вкладки завантаження / вставки.

3. **`src/features/question-bank/QuestionBankView.tsx` (723 рядки):**
   - Тримає інтерфейс фільтрації банку задач, 4 зашиті параметричні шаблони (`PARAMETRIC_BANK_TEMPLATES`, рядки `63–148`), генерацію варіантів та `@media print` верстку А4.

4. **`src/features/author-studio/AuthorGuidePanel.tsx` (564 рядки):**
   - Статична довідка для авторів та шаблони інлайн-віджетів у одному великому компоненті.

---

## 2. Цільова структура модулів

### 2.1. Декомпозиція Студії автора `src/features/author-studio/`
- `src/features/author-studio/presets/engineConfigPresets.ts` (~140 рядків): `ENGINE_CONFIG_PRESETS` + дефолти для всіх 30+ рушіїв.
- `src/features/author-studio/presets/blockTemplates.ts` (~130 рядків): `BLOCK_TYPE_TEMPLATES`, `getUniqueBlockSortIds`.
- `src/features/author-studio/hooks/useAuthorStudioState.ts` (~280 рядків): стан вибраного класу/предмета/тому/глави, чернетка квесту, синхронізація `nush_storage_change`, експорт у `.yaml` / `.zip`.
- `src/features/author-studio/components/SortableBlockChip.tsx` (~60 рядків): картка перетягуваного кроку на базі `@dnd-kit`.
- `src/features/author-studio/components/AuthorCourseSidebar.tsx` (~220 рядків): дерево курсів/томів/розділів, створення нового тому або розділу.
- `src/features/author-studio/editors/` (папка форм редагування кроку):
  - `DialogueAndSomaticEditorForm.tsx` (~160 рядків);
  - `TheoryAndFactEditorForm.tsx` (~150 рядків);
  - `TextMarkingEditorForm.tsx` (~110 рядків);
  - `QuizEditorForm.tsx` (~150 рядків);
  - `NotebookAndBossEditorForm.tsx` (~170 рядків);
  - `InteractiveSandboxEditorForm.tsx` (~260 рядків + винесені схеми полів рушіїв у `sandboxFieldSchemas.ts`);
  - `BlockPropertyEditorSwitch.tsx` (~90 рядків): маршрутизатор форм.
- `src/features/author-studio/components/AuthorPreviewPane.tsx` (~120 рядків): **замість дублювання JSX** рендерить `StoryBlockRenderer` із Етапу 2 у режимі `previewMode`.
- `src/features/author-studio/AuthorStudio.tsx` (**~280–320 рядків**): верхній оркестратор вкладок (Візуальний конструктор / Прямий YAML / Вузловий граф `QuestGraphLazy` / Перегляд).

### 2.2. Декомпозиція Імпортера `src/features/importer/`
- `src/features/importer/zipCurriculumScanner.ts` (~240 рядків): розбір `File[]` та `.zip` (`fflate`), класифікація елементів (карта світу, маніфест, персонажі, уроки) без прив’язки до React-стану.
- `src/features/importer/ImportQueuePanel.tsx` (~200 рядків): список розпізнаних файлів, бейджі статусів і помилок.
- `src/features/importer/ImportDestinationForm.tsx` (~180 рядків): вибір класу, предмета та створення/доповнення тому (`registerCustomVolume`).
- `src/features/importer/DropZoneModal.tsx` (~260 рядків): модальна оболонка, перемикач вкладок (`upload` / `paste`) і зв’язок із `RawTextPasteTab`.

### 2.3. Декомпозиція Банку задач `src/features/question-bank/`
- `src/features/question-bank/parametricTemplates.ts` (~120 рядків): `PARAMETRIC_BANK_TEMPLATES` (підготовка до перенесення в YAML).
- `src/features/question-bank/bankExtraction.ts` (~140 рядків): вибір задач з уроків, `inferDifficulty`, генерація числових варіантів.
- `src/features/question-bank/BankPrintSheet.tsx` (~150 рядків): Ч/Б версія `@media print` формату А4.
- `src/features/question-bank/QuestionBankView.tsx` (~260 рядків): фільтри, список і прев’ю.

---

## 3. Конкретний чекліст робіт

- [x] Винести `ENGINE_CONFIG_PRESETS` (`presets/engineConfigPresets.ts`, 159) і `BLOCK_TYPE_TEMPLATES` (`presets/blockTemplates.ts`, 134) зі `src/features/author-studio/AuthorStudio.tsx`.
- [x] Винести `useAuthorStudioState` (`hooks/useAuthorStudioState.ts`, 410 + `hooks/authorCourseActions.ts`, 194), `SortableBlockChip` (`components/SortableBlockChip.tsx`, 45), `AuthorTopBar` (119), `AuthorGateDrawer` (103) і панель вибору курсу/тому `AuthorCourseBar` (184) в окремі файли.
- [x] Розбити форми редагування блоків у `src/features/author-studio/editors/*` (`BasicBlockEditorForms.tsx`, `BlockPropertyEditorSwitch.tsx`, `InteractiveSandboxEditorForm.tsx`, `SandboxQuickConfigPanels.tsx`), виокремивши 460-рядкову форму `block_interactive_sandbox`.
- [x] Замінити дубльований JSX прев’ю у `AuthorStudio.tsx` (`2 384 → 397` рядків) на єдиний `AuthorPreviewPane.tsx` (237) поверх `StoryBlockRenderer` з Етапу 2.
- [x] Виділити `zipCurriculumScanner.ts` (379), `ImportQueuePanel.tsx` (181), `ImportDestinationForm.tsx` (226) та `AiYamlPromptGuide.tsx` (134) із `DropZoneModal.tsx` (`1 075 → 351` рядків).
- [x] Винести параметричні шаблони (`parametricTemplates.ts`, 137), екстрактор задач (`bankExtraction.ts`, 152) та `@media print` аркуш (`BankPrintSheet.tsx`, 142) із `QuestionBankView.tsx` (`724 → 357`); розбити статичну довідку `AuthorGuidePanel.tsx` (`565 → 210`) на каталог `presets/authorGuideCatalog.ts` (361).
- [x] Пройти `npm run lint`, `npm run build`, `npm run audit:ui` (пройдено з 0 помилок) і протестувати у браузері: створення уроку в Студії автора, drag-and-drop `dnd-kit`, граф `QuestGraphLazy`, імпорт `.zip`/`.yaml` та друк банку задач.
