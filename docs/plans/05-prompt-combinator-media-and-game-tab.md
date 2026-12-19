# Етап 5: Окрема закладка шаблонів (медіа + Canvas-ігри) у комбінаторі ШІ-промтів

## Мета
Додати в **комбінатор ШІ-промтів** окрему компактну закладку/секцію **«🎨 Медіа, джерела та Canvas-ігри»**, яку можна вмикати **перед будь-яким завданням на урок або книгу** (а не лише в окремому режимі `external_game`). Завдяки цьому ШІ одразу бачить точний контракт:
1. Які макети ілюстрацій та історичних джерел можна закладати в `media`.
2. Як вбудувати Canvas-гру в урок **або** видати окремий сумісний HTML-пакет.
3. Яку політику теми закладати (`combine_theme` із системними CSS-токенами, `game_native` із власною палітрою або `user_toggle`).

## Цільові файли
- `src/features/author-studio/presets/promptMediaAndGameTemplates.ts` *(новий файл)* — тексти шаблонів для медіа-слотів, Canvas-ігор, контракту тем і преамбули перед завданням.
- `src/features/author-studio/presets/promptSpecHelpers.ts` — розширити `PromptComposeOptions` новими необов’язковими полями.
- `src/features/author-studio/presets/promptSpecComposer.ts` — вставляти згенеровані секції перед/у Шар 2–3, коли відповідні прапорці увімкнені.
- `src/features/author-studio/presets/promptExternalGameSpec.ts` — синхронізувати паспорт гри та `postMessage`-контракт із `docs/plans/04-canvas-game-easy-import.md`.
- `src/features/importer/PromptCombinatorialPalette.tsx` — додати закладку/перемикач вкладок усередині палітри:
  - `Урок і методика` (наявні налаштування)
  - `🎨 Медіа та Canvas-ігри` *(нова закладка)*
- `src/features/importer/TieredPromptBuilder.tsx` — показати бейдж у рядку статистики (`+ медіа`, `+ Canvas-гра`, режим теми).
- `src/features/author-studio/__tests__/promptRegistryParity.test.ts` — додати перевірку, що нові поля потрапляють у фінальний текст промту і зберігають сумісність.

## Нові поля в `PromptComposeOptions`

```ts
export type PromptMediaLayoutHint =
  | 'banner'
  | 'inline'
  | 'split'
  | 'row'
  | 'compare'
  | 'carousel'
  | 'source_sheet'
  | 'icon_grid';

export type PromptGameThemePolicy =
  | 'user_toggle'   // За замовчуванням: перемикач у застосунку
  | 'combine_theme' // Лише системна тема (усі 12 тем + Ч/Б)
  | 'game_native';  // Власна ізольована тема гри

export interface PromptMediaAndGameOptions {
  includeMediaSlotsTemplate?: boolean;
  selectedMediaLayouts?: PromptMediaLayoutHint[];
  includeHotspotOverlays?: boolean;
  includeImageChoiceQuiz?: boolean; // Квіз/завдання з вибором 2–4+ карток-зображень (options[].media)
  includeCanvasGameContract?: boolean;
  canvasGameThemePolicy?: PromptGameThemePolicy;
  includeCanvasGameHtmlStub?: boolean; // Просити ШІ одразу дати паспорт + HTML5-файл гри
}
```

## Структура нової закладки у UI (`PromptCombinatorialPalette.tsx`)
1. **Перемикач «🖼️ Закладати слоти ілюстрацій та джерел (`media`)»**:
   - Чекбокси макетів: `banner` (сцена арки), `inline`, `split` (поруч із текстом), `row` (кілька в ряд), `compare` (пара порівняння), `carousel` (стрічка 4+), `source_sheet` (історичне джерело), `icon_grid` (рамка 2–4+ піктограм/зображень).
   - Прапорець `SVG-мітки поверх карт і зображень (hotspots[])`.
   - Прапорець `Квізи й завдання з вибором зображення (options[].media, точні назви файлів із розширенням)`.
2. **Перемикач «🎮 Врахувати імпортну Canvas-гру та контракт теми»**:
   - Радіо/селект **політики теми гри**:
     - `Перемикач користувача (рекомендовано: системна ↔ власна)`
     - `Застосовувати системні теми комбайна (combine_theme + isMono)`
     - `Використовувати власну палітру гри (game_native)`
   - Прапорець `Додати вимогу згенерувати окремий HTML5-файл гри з паспортом GAME_PASSPORT і postMessage-мостом`.
3. **Кнопка «📌 Вставити лише преамбулу перед моїм завданням»** — швидке копіювання компактної шапки контракту (медіа + гра + теми) без повного опису всіх типів блоків уроку, коли автор пише власне вільне ТЗ.

## Еталонний шаблон блоку для промту (укр.)

### Блок А — Медіа та історичні джерела (`media`)
```text
## Додатковий контракт: ілюстрації, ряди зображень і джерела (media)
- Не перевантажуй кожен блок картинками: став 1 якірну сцену на сюжетну арку + зображення лише для джерел, карт, схем, портретів та порівнянь.
- Додавай поле `media` у потрібні блоки (можна 1 об’єкт або групу `{ layout, columns?, title?, caption?, items[] }`):
  - Дозволені `layout`: banner | inline | split | row | compare | carousel | source_sheet | icon_grid.
  - Поля елемента: `src` ("./assets/images/name.webp" — завжди вказуй точне ім’я файлу РАЗОМ із розширенням, напр. `.webp`, `.png`, `.svg`, щоб уникнути збігів між файлами з однаковою назвою!), `thumbSrc?`, `kind` ("image" | "source_document" | "scene_backdrop" | "svg_preset" | "canvas_preset"), `fit` ("cover" для сцен, "contain" для карт/документів/портретів), `aspect` (напр. "16/9", "4/3"), `alt` (обов’язково), `caption`, `source`, `license`, `visualHint` (короткий опис образу для заглушки або художника), `zoomable: true` для карт і сканів.
  - Для завдань і квізів із вибором зображення (`block_recognition_quiz`) передавай `media` всередині кожного варіанта `options[]` (2–4+ карток-піктограм у рамці) і чітко перелічуй точні шляхи файлів `./assets/...` із розширенням, які автор має покласти в папку предмета.
  - Для растрових карт/історичних джерел можна додавати `hotspots: [{ id, x, y, label, tooltip }]` (`x, y` у відсотках 0–100) — система відмалює їх чітким SVG-шаром поверх зображення.
```

### Блок Б — Canvas-гра + системна/власна тема
```text
## Додатковий контракт: легкий імпорт Canvas-гри та перемикання тем
- У блоці `block_interactive_sandbox` (або `block_boss_challenge`) можна посилатися на окрему гру через `engineId` (kebab-case), `blockRoleTag: "sandbox_game"`, `sandboxPalette: "combine_theme" | "game_native"` та `themePolicy: "user_toggle" | "combine_theme" | "game_native"`.
- Якщо створюєш код самої гри, оформи її як ОДИН самодостатній HTML-файл (без CDN та без `localStorage`/`cookie`) із JSON-паспортом у `<script type="application/json" id="game-passport">` (`engineId`, `title`, `subject`, `gradeBands`, `sandboxPalette`, `themePolicy`, `supportsCompactCard`, `defaultConfig`).
- Усі кольори бери з єдиного об’єкта `PALETTE`:
  - У режимі `combine_theme` застосовуй токени хоста з повідомлення `COMBINE_INIT` / `COMBINE_THEME` (`bg`, `surface`, `surfaceAlt`, `border`, `text`, `textMuted`, `accent`, `ok`, `warn`, `err`, `isMono`); при `isMono: true` дублюй різницю формою або штриховкою.
  - У режимі `game_native` використовуй власну авторську палітру гри, не змішуючи її з глобальними токенами сторінки.
- Обмін із платформою — лише через `postMessage`: отримуй `COMBINE_INIT`, `COMBINE_THEME`, `COMBINE_RESET`; відправляй `GAME_READY`, `GAME_STATE`, `GAME_WRONG`, `GAME_SUBMIT`, `GAME_HINT_REQUEST`.
```

## Критерії готовності етапу
- У комбінаторі є зрозуміла закладка «🎨 Медіа та Canvas-ігри», яка не ламає наявні пресети уроків.
- Вмикання прапорців миттєво додає відповідні розділи у live-перегляд промту й перераховує лічильник токенів.
- Є швидка кнопка копіювання лише преамбули контракту (щоб вставити її *перед* власним текстом завдання).
- Усі тести паритету промтів (`promptRegistryParity.test.ts`) проходять без помилок.
