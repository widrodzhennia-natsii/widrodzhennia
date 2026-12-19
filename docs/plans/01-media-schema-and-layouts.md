# Етап 1: Єдина схема `media`, макети компонування та нормалізатор

## Мета
Додати необов’язкове уніфіковане поле `media` на рівень будь-якого навчального блока (`block_anchor_fact`, `block_dialogue`, `block_theory_rule`, `block_notebook_task`, `block_boss_challenge`, `block_recognition_quiz` тощо), яке підтримує і **одне зображення**, і **групу зображень із заданим макетом**, а також метадані для історичних джерел, підписів, фону й SVG-міток.

## Цільові файли
- `src/core/contracts/blocks.schema.ts` — додати Zod-схеми та поле `media` у `GraphMetaSchemaFields`.
- `src/core/contracts/campaign.contract.ts` — експортувати TypeScript-інтерфейси для UI та нормалізатора.
- `src/services/yaml/blockNormalizer.ts` — зберегти та нормалізувати `raw.media` (і аліаси `image`, `images`, `illustration`, `gallery`).
- `src/core/vars/mediaNormalizer.ts` *(новий файл)* — чистий допоміжний модуль нормалізації одиночного/групового запису до єдиної форми `MediaGroup`.
- `src/core/vars/__tests__/mediaNormalizer.test.ts` *(новий файл)* — юніт-тести.

## Специфікація структури даних

```ts
export type MediaLayout =
  | 'banner'       // Широка якірна сцена на старті арки (max-height обмежено)
  | 'inline'       // Одне центроване зображення з підписом
  | 'split'        // Зображення поруч із текстом (на телефоні — вертикально)
  | 'row'          // 2–4 елементи в ряд з однаковими картками й підписами
  | 'compare'      // Пара поруч («Було / Стало», «Джерело А / Б»)
  | 'carousel'     // Горизонтальна стрічка зі snap-прокруткою (4+ кадрів)
  | 'source_sheet' // Оформлення історичного документа / карти (рамка, фон)
  | 'icon_grid';   // Компактна рамка з 2–6 карток-піктограм або зображень (огляд чи вибір)

export type MediaKind =
  | 'image'           // Сюжетна ілюстрація, фото, артефакт
  | 'source_document' // Історичне джерело, мапа, рукопис (клік = зум)
  | 'scene_backdrop'  // Приглушений декоративний фон арки
  | 'svg_preset'      // Вбудована легка SVG-сцена
  | 'canvas_preset';  // Легка процедурна Canvas-заставка

export interface MediaHotspot {
  id: string;
  x: number;        // 0..100 (% ширини у viewBox 100×100)
  y: number;        // 0..100 (% висоти)
  label: string;    // Короткий номер або підпис («1», «Вал», «Міст»)
  tooltip: string;  // Пояснення при натисканні
}

export interface MediaItem {
  id?: string;
  src?: string;            // Локальний шлях "./assets/...", https:// або data:
  thumbSrc?: string;       // Легке прев’ю для рядів/карток
  kind?: MediaKind;        // За замовчуванням 'image'
  fit?: 'cover' | 'contain'; // cover — сцени; contain — карти/документи/портрети
  aspect?: string;         // Напр. "16/9", "4/3", "3/4" (резерв без стрибка layout)
  focalPoint?: 'center' | 'top' | 'bottom' | 'left' | 'right';
  alt: string;             // Обов’язковий опис доступності
  caption?: string;        // Підпис під кадром
  source?: string;         // Назва джерела / автора / архіву
  license?: string;        // Напр. "Public Domain", "CC BY-SA 4.0"
  visualHint?: string;     // Текстовий опис образу, якщо файлу ще немає
  presetId?: string;       // Для svg_preset / canvas_preset
  zoomable?: boolean;      // true за замовчуванням для source_document
  hotspots?: MediaHotspot[];
}

export interface MediaGroup {
  layout: MediaLayout;
  title?: string;          // Загальний заголовок серії або підпис групи
  caption?: string;        // Загальний підпис під усім рядом/порівнянням
  columns?: 2 | 3 | 4;     // Для layout: 'row' | 'icon_grid'
  selectable?: boolean;    // Чи можна обирати картки (режим завдання / квізу із зображеннями)
  selectionMode?: 'single' | 'multiple';
  items: MediaItem[];
}
```

## Підтримка квізів із зображеннями (`block_recognition_quiz`)
- У кожного варіанта `options[]` додати необов’язкове поле `media?: MediaItem` (або короткий аліас `image?: string`, який нормалізується у `{ src, alt }`).
- Це дозволяє створювати тести з 2, 3, 4+ рамками зображень/піктограм, де учень обирає правильну картинку (один чи кілька варіантів через `correctIndex` / `correctIndices`).
- Якщо у варіанті є `src`, рекомендовано **завжди вказувати точне ім’я файлу разом із розширенням** (наприклад `./assets/quiz/oak-leaf.webp`, а не `oak-leaf`), щоб уникнути збігів із файлами `oak-leaf.png` чи `oak-leaf.svg`.
- Обов’язковий `alt` і короткий текстовий підпис (за потреби) гарантують доступність у Ч/Б режимі та для читалок.

## Правила нормалізації (`normalizeBlockMedia`)
1. Якщо `raw.media` є об’єктом із `items[]` → повернути як `MediaGroup` з валідованим `layout`.
2. Якщо `raw.media` є одиночним об’єктом `{ src, ... }` → обгорнути у `{ layout: item.layout || (item.kind === 'source_document' ? 'source_sheet' : 'inline'), items: [item] }`.
3. Якщо `raw.media` є масивом `[item1, item2, ...]` → обгорнути у `{ layout: items.length === 2 ? 'compare' : 'row', items }`.
4. Якщо `fit` не задано: для `source_document` / `source_sheet` ставити `'contain'`, для `banner` / `scene_backdrop` — `'cover'`, для `image` — `'contain'` у `inline`/`split` та `'cover'` у `row`.
5. Якщо є лише `visualHint` без `src` і `presetId` — вважати це валідним слотом-заглушкою (не відхиляти імпорт).

## Критерії готовності етапу
- Усі наявні YAML-уроки у `content/grades` проходять схему без змін.
- Одиночний `media`, масив `media[]` і груповий `media: { layout, items }` коректно зберігаються після `mapObjectBlock` та `mapObjectBlocks`.
- `options[].media` у `block_recognition_quiz` та `selectable` / `icon_grid` у `MediaGroup` проходять нормалізацію без втрати полів.
- Старі поля (`blueprint`, `geometry`, `formulaText`, `codeSnippet`) не конфліктують із `media`.
