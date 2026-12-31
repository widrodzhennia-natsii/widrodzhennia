# Етап 1: CSP та запуск HTML5/Canvas мініігор

## Мета
Усунути блокування запуску всіх HTML5/Canvas мініігор у браузері та Tauri WebView, зберігши сувору CSP-політику основного застосунку (`script-src 'self'` без `'unsafe-inline'`).

## Діагноз (першопричина)
- **Не пов'язано з новими блоками плеєра сценаріїв.**
- `/index.html:6` задає батьківський CSP із `script-src 'self'` (без `'unsafe-inline'`).
- `/src/engines/external-canvas/ExternalCanvasGameHost.tsx:687-688` монтує ігри через:
  `<iframe srcDoc={enhancedHtmlContent} sandbox="allow-scripts" />` (без `allow-same-origin`).
- За специфікацією W3C CSP Level 3 документи `iframe srcdoc` (а також `blob:`) **успадковують** CSP батьківського документа.
- Мета-тег `<meta http-equiv="Content-Security-Policy" ... script-src 'unsafe-inline'>`, який додає `/src/core/ingestion/canvasGameSanitizer.ts:15` (`GAME_SANDBOX_CSP_META`), може лише **звузити** політику, але не здатен знову дозволити `'unsafe-inline'`.
- Наслідок: усі інлайнові `<script>` усередині кожної HTML5/Canvas гри (код самої гри, `<script id="model">`, `GAME_READY`, `LEGACY_STAGE_FIT_SCRIPT`, `GAME_OFFLINE_RUNTIME_GUARD_SCRIPT`) блокуються браузером. HTML/CSS водночас відмальовуються, бо `style-src 'self' 'unsafe-inline'` дозволено.
- `/src-tauri/tauri.conf.json:26` усе ще містить `script-src 'self' 'unsafe-inline'`, але `<meta>` CSP з `index.html` перетинається з ним і блокує інлайнові скрипти як у вебверсії, так і в Tauri.

## Обов'язкові інваріанти (які тести не можна зламати)
1. **`/src/core/__tests__/stage10HygieneAndSecurity.test.ts:171-179`**:
   - `script-src` в `index.html` має містити `'self'`.
   - `script-src` в `index.html` **НЕ** має містити `unsafe-inline`.
   - `index.html` має завантажувати `./theme-bootstrap.js`.
2. **`/src/engines/external-canvas/__tests__/externalCanvasGameHost.test.ts:25-177`**:
   - `enhanceCanvasGameHtmlForViewport` вставляє `id="combine-viewport-fit"` та `id="combine-legacy-stage-fit"`, лишається строго ідемпотентним (`enhance(enhance(x)) === enhance(x)`), не містить `880px` або `calc((100dvh`.
   - SSR-розмітка `ExternalCanvasGameHost` містить `sandbox="allow-scripts"`, **не** містить `allow-same-origin` і `100vw`, містить `h-[320px]`, `combine-viewport-fit`, `combine-sandbox-csp`, `combine-offline-guard`.
   - `sanitizeOfflineHtmlGame` вирізає зовнішні URL/скрипти/лінки/iframe/base/refresh/`target="_blank"`, зберігає інлайнову JS-математику (`const ratio = 10 / 2;`), `data:image/...` та `xmlns` для SVG.

## Рекомендована архітектура виправлення

### Варіант A (рекомендований): `script-src 'self' blob:` + runtime-екстракція інлайнових JS-скриптів у `blob:` URL
1. **`/index.html:6`**:
   - Оновити директиву `script-src` із `'self'` на `'self' blob:` (залишаємо без `'unsafe-inline'`).
   - Синхронізувати `/src-tauri/tauri.conf.json:26`: замінити `'unsafe-inline'` на `blob:` (або перевірити сумісність із Tauri WebView перед фінальним комітом — див. чекліст сумісності нижче).
2. **`/src/core/ingestion/canvasGameSanitizer.ts`**:
   - Оновити `GAME_SANDBOX_CSP_META` (рядок 15), щоб `script-src` узгоджувався з `blob:` (напр., `script-src blob:` замість `'unsafe-inline'`).
   - **Зберегти** `sanitizeOfflineHtmlGame` та `enhanceCanvasGameHtmlForViewport` чистими та SSR-безпечними (не викликати `URL.createObjectURL` усередині них — це збереже ідемпотентність та всі SSR-тести).
3. **`/src/engines/external-canvas/ExternalCanvasGameHost.tsx`** (новий невеликий helper, напр. `externalizeInlineScriptsToBlobUrls`):
   - Запускати трансформацію лише в браузері (у клієнтському `useEffect` або `useMemo` з перевіркою `typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'`, із SSR-fallback до незміненого `enhancedHtmlContent`, щоб SSR-тест бачив усі маркери `combine-viewport-fit`, `combine-sandbox-csp`, `combine-offline-guard`).
   - Парсити `<script ...>...</script>` (переважно через `DOMParser` або обережний токен-парсер, **не** наївний regex по всьому HTML, бо у великих іграх на кшталт `sorting-mayhem-rumb/index.html` ~175 KB усередині JS можуть бути рядки `"</script>"` чи шаблони).
   - **Важливо — НЕ перетворювати невиконувані `<script>` на `blob:`:**
     - Пропускати теги з `type="application/json"`, `type="application/ld+json"`, `type="importmap"`, `type="text/template"`, або будь-яким іншим не-JS `type` (напр., паспорт `<script type="application/json" id="game-passport">`).
     - Обробляти скрипти без `type`, або з `type=""`, `text/javascript`, `application/javascript`, `module`.
     - Зберігати атрибути (`id`, `type`, `defer`, `async`, `nomodule`, `crossorigin` тощо), включно з `<script id="model">` у `fraction-brew` та `rumb-great-escape`.
     - Якщо інлайновий скрипт має `src`, залишати його як є (зовнішні вже вирізані санітайзером).
   - Для кожного виконуваного інлайнового скрипта створювати `new Blob([content], { type: jsMimeType })`, викликати `URL.createObjectURL(blob)`, замінювати вміст тега на `src="blob:..."` і порожнє тіло `<script ... src="blob:..."></script>`.
   - Зберігати масив створених `blob:` URL у `ref` / cleanup-функції `useEffect` і гарантовано викликати `URL.revokeObjectURL(url)` при зміні гри або анмаунті `ExternalCanvasGameHost`.
   - **Увага до таймінгу `revokeObjectURL`:** не відкликати старі URL раніше, ніж новий `srcDoc` повністю ініціалізувався / або відкликати лише при анмаунті й заміні `htmlContent`, щоб скрипти в поточному iframe встигли виконатися.
   - **Порядок виконання скриптів:** динамічно завантажені `<script src="blob:...">` без `async` виконуються в порядку вставки у документ. Проте для `defer` і `module` перевірити точне збереження порядку, особливо щодо `LEGACY_STAGE_FIT_SCRIPT`, `GAME_OFFLINE_RUNTIME_GUARD_SCRIPT` та `GAME_READY`.

### Чекліст перевірки альтернативи / сумісності CSP
- Перевірити в **реальному** Chromium, Firefox, Safari/WebKit (macOS/iOS) та Tauri WebView:
  1. Чи дозволяє `<iframe srcDoc="..." sandbox="allow-scripts">` виконувати `<script src="blob:...">`, створений у parent origin (`http://localhost:...` / `tauri://localhost` / `https://...`)?
  2. **Потенційний підводний камінь:** у деяких браузерах (особливо Safari / окремі версії WebKit) `iframe` з `sandbox="allow-scripts"` без `allow-same-origin` має непрозорий (`null`) origin і може **блокувати** `blob:` URL, створені parent-ом, через cross-origin або CSP `child-src`/`script-src`!
  3. **Резервний план (Варіант B), якщо `blob:` блокується в WebKit/Tauri або `sandbox="allow-scripts"`:**
     - **B1 (`data:` URLs?):** НЕ використовувати `data:` у `script-src` без крайньої потреби, оскільки `data:` послаблює CSP майже так само, як `'unsafe-inline'`.
     - **B2 (SHA-256 хеші):** у `script-src` можна генерувати SHA-256 хеш **тільки** для власних фіксованих скриптів (`LEGACY_STAGE_FIT_SCRIPT`, `GAME_OFFLINE_RUNTIME_GUARD_SCRIPT`), але це не покриє динамічні/імпортовані користувачем HTML-ігри (якщо хеш не обчислюється на рівні HTTP-заголовка сервера, що неможливо у статичному Tauri/SPA `<meta>` CSP).
     - **B3 (окремий sandboxed HTTP/custom-protocol origin у Tauri / Service Worker):** віддавати гру з окремого origin/route із власним HTTP-заголовком CSP, щоб `iframe` не успадковував `<meta>` CSP батьківської сторінки (у Tauri — окремий custom protocol handler; у вебі — `sandbox` без `allow-same-origin` на іншому origin або завантаження через окремий `index.html`/route без батьківського `<meta>` CSP).
  4. Тому **перший крок реалізації** — швидкий smoke-тест `blob:` у `srcdoc` + `sandbox="allow-scripts"` у цільових браузерах та Tauri; за потреби одразу активувати B3.

## Файли, які змінюються
- `/index.html` (рядок 6)
- `/src-tauri/tauri.conf.json` (рядок 26)
- `/src/core/ingestion/canvasGameSanitizer.ts` (рядок 15, `GAME_SANDBOX_CSP_META`)
- `/src/engines/external-canvas/ExternalCanvasGameHost.tsx` (клієнтська екстракція інлайнових скриптів у `blob:` URL + cleanup)
- Новий малий модуль, напр. `/src/engines/external-canvas/externalizeInlineScripts.ts` (чиста логіка з ін'єкцією `createObjectUrl`, щоб легко покрити юніт-тестами)

## Крайові випадки для перевірки
- `<script type="application/json" id="game-passport">` лишається інлайновим і читається парсером.
- `<script id="model">` у `content/grades/grade-05/subjects/math/games/fraction-brew/index.html` та `rumb-great-escape/index.html` коректно виконується до основного коду гри.
- Великий файл `sorting-mayhem-rumb/index.html` (~175 KB) із `try/catch` навколо `window.localStorage` (рядки 2896–2915) не ламається під час парсингу, надсилає `GAME_READY` і приймає `COMBINE_INIT` / `COMBINE_THEME`.
- Перемикання між двома іграми поспіль не спричиняє витоку пам'яті (`URL.revokeObjectURL`) і не відкликає активний скрипт завчасно.
- SSR-рендер (`renderToStaticMarkup`) не падає, коли `URL.createObjectURL` відсутній або не викликається під час SSR.

## Критерії приймання
- Усі 3 бандлені ігри (`fraction-brew`, `rumb-great-escape`, `sorting-mayhem-rumb`) та імпортована HTML5-гра запускаються без помилок CSP у консолі, шлють `GAME_READY` і реагують на `COMBINE_INIT` / `COMBINE_THEME`.
- `stage10HygieneAndSecurity.test.ts` (CSP-перевірка рядків 171–179) проходить: у `index.html` немає `'unsafe-inline'` у `script-src`.
- `externalCanvasGameHost.test.ts` повністю проходить (`sandbox="allow-scripts"`, без `allow-same-origin`, ідемпотентність).
- Додані юніт-тести на `externalizeInlineScripts` (JS vs JSON script, `id`/`type`, порядок, `src`-скрипти, відсутність витоків через `revokeObjectURL`, рядки `</script>` усередині JS-коду).
