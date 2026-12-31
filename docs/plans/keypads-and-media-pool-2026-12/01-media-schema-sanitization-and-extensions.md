# Етап 1: Схема сховища асетів, санітизація SVG та єдиний список форматів

## Мета
Закласти безпечну, узгоджену та придатну для пошуку модель зберігання зображень, SVG, аудіо та ресурсів ігор у `IndexedDB` (`Dexie`) без прив'язки до ручного розкладання файлів по папках.

## Проблеми, які усуваються
1. У `src/core/storage/db.ts` таблиця `assets` має лише поля `path`, `campaignId`, `mimeType`, `blob`, `createdAt` — немає індексів за іменем файлу (`basename`), категорією (`avatar`, `illustration`, `background`, `audio`, `game_asset`) або областю видимості (`subject` чи `shared`).
2. У `src/core/ingestion/archive-extractor.ts` (`ALLOWED_EXTENSIONS`) відсутні `avif`, `mp3`, `wav`, `ogg`, хоча `src/features/importer/zipCurriculumScanner.ts` (`MEDIA_EXTENSIONS`) їх уже приймає.
3. Обидва імпортери зберігають файли `.svg` як сирі `Blob` без очищення через `sanitizeSvgMarkup()` (`src/utils/sanitizeExportHtml.ts`), що створює ризик потрапляння `<script>`, `on*`-атрибутів, `foreignObject` або зовнішніх посилань у векторну графіку.

## Архітектурні зміни

### 1. Єдиний реєстр підтримуваних медіа-форматів
Створити легкий модуль `src/core/ingestion/mediaAssetTypes.ts`:
- Єдині множини розширень: `IMAGE_EXTENSIONS` (`png`, `jpg`, `jpeg`, `webp`, `avif`, `svg`, `gif`), `AUDIO_EXTENSIONS` (`mp3`, `wav`, `ogg`), `MEDIA_EXTENSIONS` (об'єднання), а також мапа `MIME_BY_EXTENSION`.
- Підключити ці константи в `archive-extractor.ts`, `zipCurriculumScanner.ts` та атрибут `accept` у `ImportFileUploadArea.tsx` (додавши `.avif`, `.gif` за потреби).
- Типи метаданих асету:
  - `AssetScope = 'subject' | 'shared'`
  - `AssetCategory = 'avatar' | 'illustration' | 'background' | 'audio' | 'game_asset' | 'other'`
- Чисті допоміжні функції:
  - `normalizeAssetPath(rawPath: string): string` (видалення `./`, уніфікація `/`, відкидання `..`, збереження нижнього регістру ключа).
  - `extractAssetBasename(rawPath: string): string` (ім'я файлу з розширенням у нижньому регістрі).
  - `extractAssetStem(rawPath: string): string` (ім'я без розширення для м'якого резервного пошуку).
  - `inferAssetCategoryFromPath(rawPath: string, mimeType: string): AssetCategory` (евристика: `/avatars/` або префікс `avatar_`/`char_` → `avatar`; `/audio/` або `audio/*` → `audio`; `/bg/` або `backdrop_` → `background`; `/games/` → `game_asset`; інакше `illustration`).

### 2. Оновлення схеми Dexie (`src/core/storage/db.ts`)
Додати нову версію схеми (`version(8)`) із зворотною сумісністю для існуючих записів:
- Розширити інтерфейс `StoredAsset` необов'язковими полями:
  - `scope?: 'subject' | 'shared'`
  - `subjectId?: string`
  - `gradeId?: string`
  - `category?: AssetCategory`
  - `basename?: string`
  - `stem?: string`
  - `displayName?: string`
  - `sizeBytes?: number`
- Оновити індекси таблиці `assets`:
  `assets: 'path, campaignId, subjectId, scope, category, basename, mimeType, createdAt'`
- Додати метод міграції в `.upgrade(tx => ...)` для автоматичного заповнення `basename`, `stem`, `category` та `sizeBytes` у вже збережених записів.
- Додати сервісні методи на `EduCombineDatabase`:
  - `saveAssetRecord(...)` (зберігає або оновлює метадані + `blob`);
  - `rebindAssetMetadata(path, patch)` (перенесення файлу між предметом і спільним пулом або зміна категорії без перезапису `Blob`);
  - `findAssetsByBasename(basename, opts?)` та `listAssetsByFilter({ campaignId, subjectId, scope, category })`;
  - `deleteAssetByPath(path)` (видалення одного файлу).

### 3. Обов'язкова санітизація SVG при імпорті
Створити функцію `sanitizeSvgBlobIfNeeded(blob: Blob, extOrMime: string): Promise<{ blob: Blob; wasSanitized: boolean; warning?: string }>` у `src/core/ingestion/mediaAssetTypes.ts`:
- Для `svg` / `image/svg+xml`: читати текст, перевіряти обмеження розміру (наприклад, до 2 МБ на окремий SVG), пропускати через `sanitizeSvgMarkup()`, додатково вирізати зовнішні `http(s):` / `//` / `javascript:` у `href` та `xlink:href`, а також небезпечні елементи (`<script>`, `<foreignObject>`, `<iframe>`).
- Якщо після санітизації розмір або розмітка змінилися — повертати новий `Blob` з `type: 'image/svg+xml'` і попередження для черги імпорту.
- Якщо файл пошкоджений або не є валідним `<svg>` — повертати зрозумілу помилку замість тихого збереження небезпечного XML.

## Файли, які створюються або оновлюються
- `src/core/ingestion/mediaAssetTypes.ts` (новий)
- `src/core/storage/db.ts` (версія 8 + методи роботи з метаданими асетів)
- `src/core/ingestion/archive-extractor.ts` (єдині розширення + санітизація SVG)
- `src/features/importer/zipCurriculumScanner.ts` (єдині розширення + санітизація SVG)
- `src/features/importer/components/ImportFileUploadArea.tsx` (синхронізований `accept`)

## Критерії завершення
- Файли `avif`, `mp3`, `wav`, `ogg`, `svg`, `webp`, `png`, `jpg`, `gif` однаково розпізнаються і з ZIP, і при прямому виборі файлів.
- Небезпечні конструкції в `.svg` (`<script>`, `onclick`, `foreignObject`, зовнішні `href`) автоматично вирізаються ще до збереження в IndexedDB.
- Існуючі записи в `db.assets` без втрат проходять міграцію на версію 8 і отримують `basename`, `category` та `sizeBytes`.
- Юніт-тести покривають нормалізацію шляхів, визначення категорій і санітизацію SVG.
