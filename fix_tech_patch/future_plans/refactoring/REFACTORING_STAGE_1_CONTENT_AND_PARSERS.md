# Етап 1 рефакторингу: Контентний шар, парсери та маршрутизація YAML

> **Належить до:** [`REFACTORING_MASTER_PLAN.md`](./REFACTORING_MASTER_PLAN.md)  
> **Порядок виконання:** Перший (фундамент залежностей — від цих файлів залежать `QuestPipeline`, `AuthorStudio`, `DropZoneModal`, `QuestionBankView`, `offlineGlossaryService` і `registry.ts`)  
> **Загальний обсяг до розбиття:** `3 850` рядків (`yamlCurriculumParser.ts` — 1 660, `contentLoaderService.ts` — 1 357, `text-shorthand-parser.ts` — 833)

---

## 1. Діагноз проблем

1. **`src/services/yamlCurriculumParser.ts` (1 660 рядків):**
   - Поєднує 5 різних шарів в одному класі `YamlCurriculumParser` + супутньому `YamlBlueprintParser`:
     1) Санітизацію сирого YAML (`stripCodeFence`, `autoQuoteProblematicColons`, `escapeBadDoubleQuoteBackslashes`, `safeLoadYaml`, рядки `45–172`);
     2) Витягування полів і нормалізацію типів/блоків (`normalizeBlockType`, `mapObjectBlocks`, `mapObjectBlock`, рядки `197–1175` — **майже 980 рядків!**);
     3) Збірку `ParsedYamlQuest`, `parseSubjectManifest`, `parseCharacterYaml` (рядки `1176–1553`);
     4) Автоматичне розкладання координат карти світу без накладань (`normalizeWorldMapObject`, `resolveMapNodeCollisions`, `generateNonOverlappingMapLayout`);
     5) Окремий `YamlBlueprintParser` (рядки `1605–1660`).
2. **`src/services/contentLoaderService.ts` (1 357 рядків):**
   - Тримає в одному статичному класі кеш бандлових файлів (`import.meta.glob`), парсер шляхів (`parseContentPath` — жорстко прив’язаний до шкільних предметів), санітайзер блоків (`sanitizePipelineBlocks`), `localStorage`-CRUD (`nush_custom_books_v1`, `nush_subject_overlays_v1`), fallback-словник назв/іконок предметів (`getFallbackSubjectLabel`) та форматування `formatQuestToChapter`.
   - Дублює логіку `mapObjectBlocks` / `mapObjectBlock` через ручні обходи всередині `sanitizePipelineBlocks` і `sanitizeStoredVolumes`.
3. **`src/core/ingestion/text-shorthand-parser.ts` (833 рядки):**
   - Поєднує регулярні правила розпізнавання, побудову структури квесту та генерацію YAML-рядків.

---

## 2. Цільова структура модулів

### 2.1. Декомпозиція `src/services/yaml/` (замість монолітного `yamlCurriculumParser.ts`)
- `src/services/yaml/yamlSyntaxSanitizer.ts` (~160 рядків): `stripCodeFence`, `autoQuoteProblematicColons`, `escapeBadDoubleQuoteBackslashes`, `safeLoadYaml`, `looksLikeYaml`, `naturalCompare`.
- `src/services/yaml/yamlFieldExtractors.ts` (~180 рядків): `extractTextField`, `firstNonEmptyText`, `extractStepsArray`, `extractCodeSnippet`, `normalizeEmote`, `parseHintsArray`.
- `src/services/yaml/blockNormalizer.ts` (~420 рядків → при потребі розбити за групами типів):
  - `normalizeBlockType`, `mapObjectBlocks`, **`canonicalizeStoryBlock(raw, index, defaults)`**.
  - **Ключове покращення:** гарантує єдині канонічні поля (наприклад, для теорії, факту, тесту, зошита, боса, рев’ю, паузи), щоб `QuestPipeline` і `AuthorStudio` більше не писали 5–8-рівневі ланцюжки `ruleSummary || summary || rule || theory || ...`.
- `src/services/yaml/worldMapParser.ts` (~200 рядків): `parseWorldMapContent`, `resolveMapNodeCollisions`, `generateNonOverlappingMapLayout`.
- `src/services/yaml/blueprintParser.ts` (~100 рядків): `YamlBlueprintParser`.
- `src/services/yaml/questAndManifestParser.ts` (~220 рядків): `parseQuestYaml`, `parseSubjectManifest`, `parseCharacterYaml`.
- `src/services/yamlCurriculumParser.ts` (~60 рядків, **тонкий фасад**): реекспортує класи `YamlCurriculumParser` та `YamlBlueprintParser` зі збереженням 100% сумісності всіх статичних методів.

### 2.2. Декомпозиція `src/services/content/` (замість монолітного `contentLoaderService.ts`)
- `src/services/content/contentPathRouter.ts` (~140 рядків):
  - Розділяє `/content/**/*.yaml` на три незалежні контури:
    - `curriculum` (`/content/grades/grade-XX/subjects/<id>/...`);
    - `developmental` (`/content/developmental/...`) — не потрапляє до шкільних предметів;
    - `life_cartridge` (`/content/life-cartridges/...`).
- `src/services/content/bundledContentCache.ts` (~180 рядків): ініціалізація `import.meta.glob`, індекси квестів, маніфестів, блупрінтів, персонажів та нового індексу `developmentalScenarios`.
- `src/services/content/customStorageRepository.ts` (~280 рядків): читання/запис/санітизація `nush_custom_books_v1` і `nush_subject_overlays_v1`, `registerCustomVolume`, `upsertChapterInVolume`, `delete*`, `reorderVolumeChapters`.
- `src/services/content/subjectFallbackCatalog.ts` (~120 рядків): `getSubjectCategoryName`, `getFallbackSubjectLabel`, `normalizeGradeId`.
- `src/services/content/chapterAndPipelineFormatter.ts` (~260 рядків): `sanitizePipelineBlocks`, `formatQuestToChapter`.
- `src/services/contentLoaderService.ts` (~140 рядків, **фасад**): делегує до підмодулів, зберігаючи поточні публічні методи `ContentLoaderService.*`.

### 2.3. Декомпозиція `src/core/ingestion/shorthand/`
- `shorthandPatterns.ts` (~120 рядків): regex-шаблони й словники маркерів.
- `shorthandBlockClassifier.ts` (~320 рядків): розпізнавання діалогів, правил, тестів і задач зі звичайного тексту.
- `text-shorthand-parser.ts` (~240 рядків): фасад `TextShorthandParser`.

---

## 3. Конкретний чекліст робіт

- [x] Виділити `yaml/yamlTypes.ts` (40), `yaml/yamlSyntaxSanitizer.ts` (143), `yaml/yamlFieldExtractors.ts` (231), `yaml/blockTypeClassifier.ts` (246), `yaml/worldMapParser.ts` (192), `yaml/blueprintParser.ts` (59), `yaml/questAndManifestParser.ts` (205) і `yaml/blockNormalizer.ts` + `blockNarrativeMapper.ts` / `blockTaskMapper.ts`, скоротивши `yamlCurriculumParser.ts` з 1 660 до **76 рядків** фасаду.
- [x] Закріпити канонізацію полів `StoryBlock` у `blockNormalizer.ts` і прибрати дублювання всередині `pipelineSanitizer.ts` (313 рядків).
- [x] Рознести `contentLoaderService.ts` (1 357 → **333 рядки** фасаду) на `content/contentTypes.ts` (72), `content/contentPathRouter.ts` (78), `content/bundledContentCache.ts` (131), `content/customStorageRepository.ts` (326), `content/subjectFallbackCatalog.ts` (43) і `content/chapterAndPipelineFormatter.ts` (147).
- [x] Забезпечити ізоляцію не-предметних течок `/content/developmental/**` та `/content/life-cartridges/**` у `contentPathRouter.ts` і окремих індексах `bundledContentCache.ts` (із методом `ContentLoaderService.getDevelopmentalScenarios`).
- [x] Розбити `text-shorthand-parser.ts` (834 → **107 рядків**) на `shorthand/shorthandPatterns.ts` (145), `shorthand/shorthandHeaderParser.ts` (131), `shorthand/shorthandBlockClassifier.ts` (267) та `shorthand/shorthandBlockWidgets.ts` (225).
- [x] Пройдено `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`) та `npm run audit:ui` (0 помилок); ручну перевірку у браузері завантаження 1–12 класів і імпорту можна виконати на етапі тестування.

