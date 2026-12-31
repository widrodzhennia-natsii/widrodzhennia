# Етап 2: Автоматична маршрутизація медіа у ZIP і плоских наборах файлів (мобільний UX)

## Мета
Забезпечити однаково зручний імпорт зображень і SVG як у структурованих ZIP-архівах предмета, так і у вигляді простого плоского набору файлів (критично для смартфонів і планшетів у браузері та Android/Tauri, де немає змоги вручну класти файли в папку предмета).

## Проблеми, які усуваються
1. У `archive-extractor.ts` медіафайли зберігаються в `db.assets` під час розпакування, коли `manifest` із YAML (`subject.yaml`) ще не сформований, тому `campaignId` майже завжди дорівнює `undefined`.
2. Обидва сканери ставлять `mediaPersisted: true`, через що `zipCurriculumCommitter.ts` пропускає медіафайли та ніколи не прив'язує їх до обраного предмета (`currentVolumeId`).
3. При виборі кількох файлів на мобільному (`lesson.yaml`, `beaver.svg`, `map.webp`) немає автоматичного розпізнавання, що `beaver.svg` — це аватар персонажа, а `map.webp` — ілюстрація уроку.
4. У `ImportQueuePanel.tsx` медіа показуються без мініатюр, вибору призначення (`предмет` / `спільний пул`, `аватар` / `ілюстрація` / `фон`) та без перевірки відсутніх посилань.

## Архітектурні зміни

### 1. Відкладене фінальне збереження і маршрутизація при коміті
Змінити потік імпорту так, щоб сканери (`archive-extractor.ts`, `zipCurriculumScanner.ts`) повертали `ExtractedLessonItem` із `mediaBlob`, попередніми `assetCategory`, `assetScope`, `assetBasename` та `telemetryWarning` (якщо SVG санітизовано), а **остаточний запис або переприв'язка в `db.assets` виконувались у `zipCurriculumCommitter.ts`**, коли вже точно відомі:
- `currentVolumeId` (`campaignId`);
- `selectedSubjectCategory` (`subjectId`);
- `selectedGrade` (`gradeId`);
- користувацькі перевизначення `assetScope` (`subject` | `shared`) і `assetCategory` із черги імпорту.

### 2. Правила автоматичної класифікації (контекстний роутер `src/features/importer/mediaAutoRouter.ts`)
Створити чистий сервіс, який аналізує **всю чергу імпорту разом** (уроки + персонажі + маніфест + медіафайли):
1. **Точний шлях із ZIP (якщо є структура папок):**
   - `*/avatars/*`, `*/characters/*` → `category: 'avatar'`, `scope: 'subject'`
   - `*/shared/*`, `*/common/*`, `*/global/*` → `scope: 'shared'`
   - `*/audio/*` → `category: 'audio'`
   - `*/games/*` → `category: 'game_asset'`
   - `*/backgrounds/*`, `*/backdrops/*` → `category: 'background'`
   - `*/assets/*` → `category: 'illustration'`
2. **Зіставлення із вмістом уроків і персонажів у тій самій черзі (критично для плоских мобільних наборів!):**
   - Якщо `basename` або `stem` файла згадано у `characterData[].avatar` / `subject.yaml -> media.cast[].moods` / блоці `dialogue.avatar` → автоматично ставити `category: 'avatar'`.
   - Якщо `basename` згадано у `illustration.src` або `media.src` / `options[].media` уроку → `category: 'illustration'`.
   - Якщо в черзі **немає жодного уроку й жодного маніфесту предмета** (користувач імпортував лише пачку картинок або аватарів із телефона) → пропонувати за замовчуванням `scope: 'shared'` (або поточний обраний предмет у формі призначення).
3. **Неймінг-евристика для плоских файлів без посилань:**
   - `avatar_*`, `char_*`, `hero_*`, `*_idle.svg`, `*_happy.svg`, `*_think.svg`, `*_warn.svg` → `avatar`.
   - `bg_*`, `backdrop_*` → `background`.
4. **Канонічний шлях збереження у `db.assets`:**
   - Для предмета: `subjects/${safeSubjectKey}/${categoryPlural}/${cleanRelativeOrBasename}` (зберігаючи при цьому `basename` і `stem` для м'якого резолвінгу).
   - Для спільного пулу: `shared/${categoryPlural}/${basename}`.

### 3. Перевірка посилань у `ScenarioContractValidator`
У `src/core/ingestion/scenario-contract-validator.ts` додати **неблокуючі** попередження:
- `MISSING_MEDIA_ASSET` — якщо урок посилається на локальний файл (`avatar`, `illustration.src`, майбутні `media.items[].src`), якого немає ні в поточній черзі імпорту, ні в `db.assets`.
- `AMBIGUOUS_MEDIA_ASSET` — якщо в одній черзі або в межах одного предмета є два файли з однаковим `basename` у різних підпапках.
Перевірка не повинна блокувати імпорт (як це вже зроблено для `PENDING_EXTERNAL_GAME`), щоб користувач міг довантажити зображення пізніше з телефона.

### 4. Покращення `ImportQueuePanel.tsx` (компактний підкомпонент `MediaQueueItemCard.tsx`)
Згідно з правилом анти-моноліту (`AGENT.md`), винести картку медіаелемента в окремий компонент `src/features/importer/components/MediaQueueItemCard.tsx`:
- Показ мініатюри (створювати й обов'язково відкликати `URL.createObjectURL` у `useEffect` cleanup).
- Селектор **Призначення:** `Цей предмет` / `Спільний пул`.
- Селектор **Категорія:** `Аватар` / `Ілюстрація` / `Фон` / `Аудіо` / `Ресурс гри`.
- Позначка автовизначення (наприклад: `Прив’язано до діалогу` або `Санітизовано SVG`).
- Загальний підсумок зверху черги: кількість медіафайлів, готових до імпорту, та кількість відсутніх посилань (якщо є).

## Файли, які створюються або оновлюються
- `src/features/importer/mediaAutoRouter.ts` (новий)
- `src/features/importer/components/MediaQueueItemCard.tsx` (новий)
- `src/core/ingestion/archive-extractor.ts` (передача `assetCategory`, `assetScope`, `telemetryWarning`, без передчасного запису без `campaignId`)
- `src/features/importer/zipCurriculumScanner.ts` (те саме для плоского вибору файлів)
- `src/features/importer/zipCurriculumCommitter.ts` (фінальна маршрутизація та збереження в `db.assets`)
- `src/core/ingestion/scenario-contract-validator.ts` (`MISSING_MEDIA_ASSET`, `AMBIGUOUS_MEDIA_ASSET`)
- `src/features/importer/ImportQueuePanel.tsx` (композиція `MediaQueueItemCard` і лічильника медіа)

## Критерії завершення
- Імпорт одного плоского набору файлів із мобільного пристрою (`lesson.yaml` + `hero.svg` + `scheme.webp`) автоматично розпізнає `hero.svg` як аватар і `scheme.webp` як ілюстрацію та прив'язує обидва до щойно створеного/обраного предмета.
- Імпорт лише пачки аватарів без уроку кладе їх у спільний пул (або в явно обраний предмет) і показує прев'ю перед підтвердженням.
- Імпорт уроків без медіа не блокується — з'являється інформативне попередження `MISSING_MEDIA_ASSET`, а після подальшого дозавантаження файлів посилання починають працювати автоматично.
