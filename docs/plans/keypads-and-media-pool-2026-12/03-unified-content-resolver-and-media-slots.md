# Етап 3: Багаторівневий резолвер `ContentResolver` і підключення до рендерерів уроків

## Мета
Зробити так, щоб кожне зображення чи SVG, збережене в `db.assets` або вбудоване в `content/**/assets/`, надійно знаходилося та відображалося в усіх навчальних блоках (аватари, ілюстрації завдань, сюжетні медіаблоки, Canvas-ігри) незалежно від того, чи було воно імпортовано з ZIP або плоским набором на мобільному.

## Проблеми, які усуваються
1. `ContentResolver.resolveAssetUrl()` у `src/core/ingestion/content-resolver.ts` шукає лише точний ключ у `db.assets` — будь-яка різниця у префіксі (`./assets/a.svg` vs `a.svg` vs `subjects/math/avatars/a.svg`) призводить до втрати картинки.
2. `ContentResolver` підключений лише у `DialogueCard.tsx`. `TaskIllustrationCard.tsx` та `taskIllustrationSvg.ts` передають `illustration.src` напряму без звернення до `IndexedDB`.
3. `subjectMediaPackResolver.ts` (`parseSubjectMediaPack`, `resolveSubjectCharacterAsset`, `buildGameInitCharactersPayload`) не підключений до реального ланцюжка рендерингу `DialogueCard` і `ExternalCanvasGameHost`.
4. Немає єдиного компонента для відображення блоків ілюстрацій та повноекранного перегляду зі збільшенням (`Pan & Zoom`).

## Архітектурні зміни

### 1. Багаторівневий пошук у `ContentResolver` (`src/core/ingestion/content-resolver.ts`)
Розширити сигнатуру:
`resolveAssetUrl(path: string, context?: { campaignId?: string; subjectId?: string; category?: AssetCategory }): Promise<string>`
(зі збереженням 100% зворотної сумісності для викликів із одним аргументом).

Пріоритет пошуку:
1. Безпечні вбудовані `data:image/*` або `blob:` (проходять `isSafeOfflineAssetUrl`).
2. **Точний нормалізований шлях** у `db.assets`.
3. **У межах поточного предмета (`campaignId` або `subjectId`) за `basename`**, з пріоритетом очікуваної категорії (`avatar` для діалогу, `illustration` для завдання).
4. **Спільний пул (`scope === 'shared'`) за `basename`**.
5. **Глобальний однозначний збіг за `basename`** у `db.assets` (лише якщо знайдено рівно 1 запис; за неоднозначності не підставляти випадковий файл).
6. **Індекс вбудованих ресурсів** `bundledMediaIndex.ts` (`import.meta.glob('/content/**/assets/**/*', { query: '?url', import: 'default' })`, ліниве завантаження без роздування стартового бандлу).
7. **М'який fallback за `stem`** (лише якщо розширення не вказано в YAML і збіг однозначний).

Також додати:
- ключ кешу з урахуванням `campaignId` + `path`, плюс метод `invalidateAsset(path?)` (щоб після заміни або переприв'язки картинки у Медіапулі прев'ю оновлювалося миттєво).
- легкий React-хук `useResolvedAssetUrl(src, context)` у `src/hooks/useResolvedAssetUrl.ts` для безпечного асинхронного резолвінгу без race-condition і витоків пам'яті.

### 2. Підключення `ContentResolver` до всіх споживачів медіа
- **`TaskIllustrationCard.tsx`:** замінити прямий `illustration.src` на `useResolvedAssetUrl(illustration.src, { campaignId, subjectId, category: 'illustration' })`.
- **`DialogueCard.tsx`:** передавати контекст предмета/кампанії та `category: 'avatar'`; додатково перевіряти `SubjectMediaPack.cast` за `speaker`/`characterId` та емоцією (`idle` / `happy` / `think` / `warn`), якщо передано об'єкт чи ключ настрою.
- **`ExternalCanvasGameHost.tsx`:** під час формування `COMBINE_INIT` використовувати `buildGameInitCharactersPayload()` із вже зарезолвленими безпечними `data:`/`blob:` URL (для `sandbox="allow-scripts"` враховувати, що `blob:` із батьківського origin може блокуватися деякими WebView, тому для дрібних SVG-аватарів готувати `data:image/svg+xml` після санітизації).
- **Експорт книг (`exportEpubGenerator.ts` / `exportDataLoader.ts`):** для `img src` із локальними шляхами вміти підтягувати реальний `Blob` із `db.assets` через `ContentResolver`/Dexie, щоб імпортовані картинки потрапляли в автономний HTML/PDF/EPUB.

### 3. Перевикористовувані медіа-компоненти
- **`src/components/media/BlockMediaSlot.tsx`:** компактний адаптивний слот для одиночного зображення або групи (`inline`, `banner`, `row`, `compare`) із підписом, `alt`-текстом і коректним масштабуванням у портретному режимі й монохромних темах (`theme-mono-*`).
- **`src/components/media/MediaLightbox.tsx`:** портальний переглядач (`<Modal>`) із кнопками `+/−/100%`, клавіатурним `Esc` та сенсорним масштабуванням для карт, схем і історичних джерел.

## Файли, які створюються або оновлюються
- `src/core/ingestion/bundledMediaIndex.ts` (новий)
- `src/hooks/useResolvedAssetUrl.ts` (новий)
- `src/core/ingestion/content-resolver.ts` (багаторівневий пошук + інвалідація кешу)
- `src/features/story-player/components/TaskIllustrationCard.tsx`
- `src/features/story-player/DialogueCard.tsx`
- `src/engines/external-canvas/ExternalCanvasGameHost.tsx`
- `src/components/media/BlockMediaSlot.tsx` та `src/components/media/MediaLightbox.tsx` (нові)

## Критерії завершення
- Імпортовані через мобільний вибір файлів SVG-аватари й ілюстрації коректно показуються і в `DialogueCard`, і в `TaskIllustrationCard`, навіть коли в YAML вказано лише коротке ім'я `beaver.svg` або `./assets/beaver.svg`.
- Видалення чи переприв'язка файлу в медіапулі одразу інвалідує URL-кеш без перезавантаження сторінки.
- Жодні зовнішні URL (`http:`, `https:`, `//`, `javascript:`) не проходять через `ContentResolver`.
