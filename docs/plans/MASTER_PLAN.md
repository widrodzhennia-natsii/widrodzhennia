# Майстер-план: медіа-ілюстрації, легкий імпорт Canvas-ігор і шаблони у комбінаторі ШІ-промтів

## Файли окремих етапів
- **Етап 1 (схема та макети медіа):** `docs/plans/01-media-schema-and-layouts.md`
- **Етап 2 (відображення, Pan/Zoom, SVG-мітки, експорт):** `docs/plans/02-media-viewer-zoom-and-svg-overlay.md`
- **Етап 3 (імпорт асетів, прив’язка шляхів і валідатор):** `docs/plans/03-media-importer-and-asset-binding.md`
- **Етап 4 (легкий імпорт HTML5/Canvas-ігор + системні/власні теми):** `docs/plans/04-canvas-game-easy-import.md`
- **Етап 5 (окрема закладка/шаблон у комбінаторі ШІ-промтів):** `docs/plans/05-prompt-combinator-media-and-game-tab.md`

## Чекліст виконання

### Етап 1 — Схема та макети `media`
- [ ] Додати типи `MediaItem`, `MediaGroup`, `MediaHotspot`, `MediaLayout` (вкл. `icon_grid`, `selectable`, `selectionMode` і `options[].media` для квізів із зображеннями) → `docs/plans/01-media-schema-and-layouts.md`
- [ ] Розширити `GraphMetaSchemaFields` у `src/core/contracts/blocks.schema.ts`
- [ ] Синхронізувати типи у `src/core/contracts/campaign.contract.ts`
- [ ] Пропустити поле `media` у `src/services/yaml/blockNormalizer.ts`
- [ ] Додати нормалізатор одиночного `media` ↔ групового `{ layout, items[] }`
- [ ] Додати юніт-тести парсингу й валідації `media`

### Етап 2 — Відображення, масштабування та SVG-мітки
- [ ] Створити `<BlockMediaSlot />` (макети `banner`, `inline`, `split`, `row`, `compare`, `carousel`, `source_sheet`, `icon_grid` із режимом вибору для квізів) → `docs/plans/02-media-viewer-zoom-and-svg-overlay.md`
- [ ] Створити `<MediaLightbox />` (Pan & Zoom `1×–4×`, коліщатко/щипок/кнопки, `Esc`)
- [ ] Створити `<MediaHotspotOverlay />` (SVG-шар `viewBox="0 0 100 100"` поверх растру)
- [ ] Створити `<MediaPresetBackdrop />` (легкі SVG/Canvas-пресети + заглушка `visualHint`)
- [ ] Підключити `<BlockMediaSlot />` у `src/features/story-player/blocks/StoryBlockRenderer.tsx`
- [ ] Додати спрощення груп до 1 кадру в `src/core/pedagogy/microFeedExtractor.ts`
- [ ] Підтримати `<figure>/<figcaption>` у `src/features/export/lessonBookExporter.ts`
- [ ] Пакувати реальні файли медіа з `db.assets` і `content/**/assets/` у контейнер EPUB (`OEBPS/images/` + `content.opf`) у `src/features/export/exportEpubGenerator.ts`
- [ ] Для `forEpub` у `src/features/export/exportThemeStyles.ts` підставляти фінальні hex-кольори замість `var(--exp-...)` та прості блокові стилі замість `display: grid`
- [ ] Додати опційну конвертацію `<svg>`-схем, креслень і розгорток інлайнових віджетів у `PNG` перед пакуванням в EPUB (сумісність із фізичними та простими рідерами)

### Етап 3 — Імпорт медіафайлів і перевірка посилань
- [x] Узгодити єдину папку предмета (`subject.yaml`, `chapters/`, `blueprints/`, `assets/`, `games/`) для `content/` і ZIP → `docs/plans/03-media-importer-and-asset-binding.md`
- [ ] Нормалізувати відносні шляхи (`./assets/...`) при збереженні в `db.saveAssetBlob`
- [ ] Додати двоконтурний резолвер від кореня папки предмета (IndexedDB + вбудовані `content/**/assets/`) із пріоритетом **точного шляху/імені з розширенням** (резерв за `id`/основою лише за однозначного збігу) і парою `thumbSrc` + `src` у `ContentResolver`
- [ ] Додати неблокуючі попередження про відсутні та неоднозначні медіафайли (`MISSING_MEDIA_ASSET`, `AMBIGUOUS_MEDIA_ASSET`) включно з `options[].media` у `src/core/ingestion/scenario-contract-validator.ts`
- [ ] Показати лічильник/статус прив’язаних медіа у `src/features/importer/ImportQueuePanel.tsx`
- [ ] Написати тести відповідності шляхів ZIP ↔ YAML ↔ IndexedDB

### Етап 4 — Ресурсні та імпортні Canvas-ігри в папці предмета + контракт тем
- [x] Додати `fileType: 'canvas_game'` у `src/core/ingestion/archive-extractor.ts` → `docs/plans/04-canvas-game-easy-import.md`
- [x] Додати таблицю/сховище паспортів кастомних ігор у `src/core/storage/db.ts`
- [x] Створити парсер паспорта гри (HTML-коментар або `game.json`)
- [x] Створити індекс вбудованих ресурсних ігор `src/core/ingestion/bundledCanvasGamesIndex.ts` (`content/**/games/`)
- [x] Розпізнавати `.html` та `games/`-підпапки у `src/features/importer/zipCurriculumScanner.ts`
- [x] Зберігати й реєструвати гру з `campaignId` предмета у `src/features/importer/zipCurriculumCommitter.ts`
- [x] Створити безпечний раннер `<ExternalCanvasGameHost />` (`iframe sandbox="allow-scripts"` + `postMessage`)
- [x] Реалізувати ін’єкцію системної теми (`combine_theme` + `isMono`) та ізольованої власної теми (`game_native`)
- [x] Підключити 3-рівневий пошук (`EngineRegistry` → `db.canvasGames` → `bundledCanvasGamesIndex`) у `InteractiveSandboxBlock.tsx` і `BossChallengeBlock.tsx`
- [x] Написати тести безпеки, парсингу паспорта й передачі теми

### Етап 5 — Закладка шаблонів у комбінаторі ШІ-промтів
- [ ] Створити `src/features/author-studio/presets/promptMediaAndGameTemplates.ts` → `docs/plans/05-prompt-combinator-media-and-game-tab.md`
- [ ] Розширити `PromptComposeOptions` у `src/features/author-studio/presets/promptSpecHelpers.ts`
- [ ] Підключити умовні блоки медіа й Canvas-ігор у `src/features/author-studio/presets/promptSpecComposer.ts`
- [ ] Узгодити паспорт із `src/features/author-studio/presets/promptExternalGameSpec.ts`
- [ ] Додати закладку/секцію «Медіа та Canvas-ігри» (із опцією квізів `options[].media` та точними назвами файлів із розширенням) у `src/features/importer/PromptCombinatorialPalette.tsx`
- [ ] Оновити відображення активних опцій у `src/features/importer/TieredPromptBuilder.tsx`
- [ ] Додати тести паритету промтів і контрактів

## Фінальна перевірка
- [ ] Прогнати `npm test`
- [ ] Прогнати `npm run build` і `tsc --noEmit`
- [ ] Перевірити сценарій: імпорт ZIP (урок + 3 фото в ряд + карта з мітками + HTML5 Canvas-гра) → перемикання системна/власна тема → офлайн-перезавантаження сторінки
