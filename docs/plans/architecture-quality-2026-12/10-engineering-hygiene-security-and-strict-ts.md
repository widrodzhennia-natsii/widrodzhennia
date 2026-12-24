# Етап 10 (P3): Гігієна залежностей, PWA-кешування, безпека та поступовий TypeScript `strict`

## Обов’язкові умови для агента (інженерні правила)
- **Не роздувати конфігураційні й тестові файли:** складну логіку санітизації чи перевірок виносити в окремі невеликі утиліти (`src/utils/sanitizeExportHtml.ts`, `scripts/checks/*.ts`), а не інлайнити прямо в `vite.config.ts`, `index.html` чи `exportPdfGenerator.ts`.
- **Поетапний `strict` без «вибуху» дифу:** не вмикати глобальний `strict: true` одним гігантським комітом із сотнями примусових `as unknown as`. Рухатися крок за кроком: спочатку вичистити критичні зони, далі посилити правила.
- **Офлайн-принцип незмінний:** жодних обов’язкових інтернет-запитів, зовнішніх CDN або `target="_blank"` на сторонні ресурси. Усі скрипти безпеки, шрифти й ресурси — локальні.
- **Перевірка після змін:** `npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui`, `npm run build` (а після змін у `vite.config.ts` / PWA / `index.html` — додатково перевірити production-збірку у `dist/`).

## Що потрібно виправити
1. **Подвійні lock-файли й зайві пакети в `dependencies`**:
   - У корені одночасно існують **`bun.lock`** і **`package-lock.json`**, що створює ризик розбіжностей версій між середовищами.
   - У секції `dependencies` `package.json` опинилися build/CLI/server/type пакети: `vite`, `@vitejs/plugin-react`, `@tauri-apps/cli`, `@neutralinojs/neu`, `express`, `dotenv`, `@types/js-yaml`, `@types/katex`.
2. **Занадто агресивний PWA precache (`vite.config.ts`)**:
   - `workbox.globPatterns` зараз кешує заздалегідь усе підряд: `**/*.{js,css,html,ico,png,svg,woff,woff2,yaml,yml,json,ogg,mp3,wav,webp}` із `maximumFileSizeToCacheInBytes: 6 * 1024 * 1024`.
   - Із ростом аудіохрестоматії, YAML-пакетів і зображень це роздує перше встановлення та оновлення сервіс-воркера й сповільнить старт на смартфонах.
3. **Точки захисту в глибину (Defense-in-Depth Security)**:
   - `src/engines/lite-sandbox/workerRunner.ts`: обнуляє `fetch`, `XMLHttpRequest`, `WebSocket`, `importScripts` на `self`, але варто також нейтралізувати `caches`, `indexedDB`, `EventSource`, `BroadcastChannel` і відповідні властивості на `globalThis`.
   - `src/features/export/exportPdfGenerator.ts` (район рядка `145`): вставка `host.innerHTML = ...` без фінальної DOM-санітизації HTML/CSS.
   - `src/features/story-player/components/TaskIllustrationCard.tsx` (район рядка `277`): `dangerouslySetInnerHTML={{ __html: svgMarkup }}` (хоча генератор `taskIllustrationSvg.ts` уже екранує через `escapeXml`, потрібен додатковий захисний бар’єр проти потенційних небезпечних тегів/обробників).
   - `index.html`: політика CSP містить `script-src 'self' 'unsafe-inline'` через короткий вбудований скрипт початкової ініціалізації теми.
4. **Недостатня суворість TypeScript і `342` входження `any`**:
   - У `tsconfig.json` відсутні `strict`, `strictNullChecks`, `noUnusedLocals`, `noUnusedParameters`.
   - Попри відсутність `@ts-ignore` / `@ts-nocheck` (`0` збігів), у кодовій базі є **342** використання `any`. Найбільші осередки:
     - `QuestPipeline.tsx` (25) — суттєво скорочується ще на Етапі 9;
     - `blockTaskMapper.ts` (18), `blockCapabilities.ts` (17);
     - `yamlDevelopmentalParser.ts` (16), `questAndManifestParser.ts` (13), `yamlFieldExtractors.ts` (10), `blockNormalizer.ts` (9);
     - `bankExtraction.ts` (11), `lessonBookExporter.ts` (10), `attributionHelper.ts` (10);
     - `spreadsheetEvaluator.ts` (9), `chapterAndPipelineFormatter.ts` (8), `RawTextPasteTab.tsx` (8), `variabilityStrategy.ts` (8), `mathEquivalence.ts` (7).
5. **Дрібний мертвий код**:
   - `src/features/distribution/distribution.types.ts` має `0` зовнішніх посилань (перевірити й прибрати або підключити до відповідного модуля). *(Примітка: `LocalAudioPackExporter.tsx` використовується в `AudiobookLibraryModal.tsx`, НЕ видаляти.)*

## Як реалізувати
1. **Консолідувати пакетний менеджер і `package.json`**:
   - Зафіксувати один канонічний lock-файл (за узгодженням для локальної розробки, Android/CI і збірки — зазвичай `package-lock.json` для `npm`, видаливши зайвий `bun.lock`, або навпаки) і задокументувати вибір у `README.md` / `AGENT.md`.
   - Перенести `vite`, `@vitejs/plugin-react`, `@tauri-apps/cli`, `@neutralinojs/neu`, `express`, `dotenv`, `@types/js-yaml`, `@types/katex` у `devDependencies` (перевіривши скрипти збірки/десктоп-пакування).
2. **Оптимізувати Workbox-кешування у `vite.config.ts`**:
   - Розділити стратегію:
     - **precache** (критична оболонка): `**/*.{js,css,html,woff2,svg}` (плюс базові іконки PWA) із меншим лімітом розміру файлу;
     - **runtimeCaching (`CacheFirst` / `StaleWhileRevalidate`)**: локальні аудіофайли (`ogg`, `mp3`, `wav`), великі зображення (`webp`, `png`) і зростаючі каталоги навчальних пакетів (`yaml`, `yml`, `json`), щоб вони підкешовувались при використанні або офлайн-дозавантаженні без блокування первинного старту.
   - Узгодити UI-очікування при завантаженні такого кешованого медіа/YAML із `<CalmLoader />` (Етап 1 та 7).
3. **Посилити захист у глибину (Security Hardening)**:
   - **`workerRunner.ts`**: додатково заблокувати / перекрити небезпечні глобали (`caches`, `indexedDB`, `EventSource`, `BroadcastChannel`, а також дублюючі посилання через `globalThis`), зберігши працездатність навчальної JS-пісочниці; оновити unit-тести ізоляції.
   - **`src/utils/sanitizeExportHtml.ts`**: створити компактний санітизатор (або інтегрувати перевірений локальний пакет на кшталт `dompurify` без CDN) і викликати перед `host.innerHTML = ...` в `exportPdfGenerator.ts` та на межі вставки SVG у `TaskIllustrationCard.tsx` (відхиляти `<script>`, `<foreignObject>`, `on*`, `javascript:` URL).
   - **`index.html` (CSP)**: винести inline bootstrap-скрипт теми в маленький статичний файл `public/theme-bootstrap.js` і прибрати `'unsafe-inline'` із директиви `script-src` (перевірити, що при першому завантаженні немає спалаху неправильної теми).
4. **Поступове впровадження TypeScript `strict` і зниження `any`**:
   - Крок 1: увімкнути `noUnusedLocals` і `noUnusedParameters` у `tsconfig.json`, прибрати невикористані змінні/імпорти й перевірити `distribution.types.ts`.
   - Крок 2: створити окремий `tsconfig.strict.json` (або проектно звужену перевірку), у який спочатку включити: `src/core/contracts/`, `src/core/storage/`, `src/services/yaml/`, `src/features/importer/`.
   - Крок 3: замінити `any` на типізовані `unknown` + Zod/type guards у топ-файлах (`blockTaskMapper`, `blockCapabilities`, `yamlDevelopmentalParser`, `questAndManifestParser`, `yamlFieldExtractors`, `blockNormalizer`, `bankExtraction`, `spreadsheetEvaluator`, `chapterAndPipelineFormatter`, `variabilityStrategy`), прагнучи зменшити кількість `any` із **342** до `< 80` на першій хвилі та поступово рухатись до повного `strict: true`.
   - Додати в CI/локальний аудит лічильник `any`, який не дозволяє новим файлам погіршувати поточний рівень.

## Критерії приймання
- У репозиторії залишився один канонічний lock-файл; build/CLI/type пакети розташовані в `devDependencies`.
- Production-збірка PWA precache помітно легша, а аудіо/медіа/великі YAML-пакети надійно кешуються через runtime-стратегії й залишаються доступними офлайн.
- У `index.html` відсутній `'unsafe-inline'` у `script-src`; `workerRunner.ts` ізолює розширений список браузерних API; `exportPdfGenerator.ts` і `TaskIllustrationCard.tsx` мають захисну санітизацію.
- Увімкнено `noUnusedLocals` і `noUnusedParameters`; `tsconfig.strict.json` проходить без помилок для ключових доменних папок, а кількість `any` суттєво знижена (та заблоковано ріст у нових файлах).
- Повний набір перевірок (`npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui`, `npm run build`) зелений.
