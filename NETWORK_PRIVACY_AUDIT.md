# Аудит мережевої активності, локальних ресурсів та захисту від зовнішніх посилань

**Проєкт:** «Відродження Нації — Навчальний простір» (`v0.1.16`)  
**Дата аудиту:** 2026-12-21  
**Мета перевірки:** виявити будь-які вбудовані запити до інтернету, зовнішні підвантаження шрифтів, приховані звернення до сервісів Google (зокрема Google Autofill) та оцінити ризик відкриття зовнішньої вебсторінки через випадковий лінк у навчальних матеріалах або імпортованих іграх.

---

## Загальний висновок

| Напрямок перевірки | Статус | Короткий підсумок |
| --- | --- | --- |
| **1. Фонова мережева активність застосунку** | 🟢 **Чисто** | Застосунок не робить жодних запитів у інтернет, не має телеметрії, трекерів або хмарної синхронізації. Єдиний `fetch()` завантажує локальні аудіофайли з `public/audio/*.ogg`. |
| **2. Локальність шрифтів** | 🟢 **Чисто** | Усі шрифти (`Noto Sans`, `Andika`, шрифти формул `KaTeX`) упаковано локально. Запитів до `fonts.googleapis.com` чи CDN немає. |
| **3. Сервіси Google та приховані запити** | 🟢 **Захищено** | Адрес `google.com` чи Firebase/Analytics у коді немає; до всіх полів паролів, PIN та вправ додано `autoComplete="new-password"` / `"off"`, у Tauri та `index.html` увімкнено суворий офлайн-CSP, видалено невикористані `@google/genai` і `tauri-plugin-shell`. |
| **4. Зовнішні лінки у навчальних матеріалах** | 🟢 **Захищено** | У текстах уроків, діалогах і KaTeX посилання не клікабельні (`trust: false`, HTML-теги вирізаються). Додатково `ContentResolver` і `DialogueCard` блокують `http:`, `https:`, `ws:`, `wss:`, `ftp:`, `file:`, `//`, `javascript:` та `data:text/html`, а імпортовані HTML5-ігри проходять санітизацію + отримують нульовий мережевий CSP і runtime-блокування всередині `iframe`. |

---

## 1. Перевірка запитів на завантаження даних із інтернету

### Що виявлено в коді
1. **Єдиний виклик `fetch()` у клієнтському коді:**
   - `src/features/audiobook/useAudiobookStore.ts:186` — `await fetch(work.localSampleUrl)`.
   - Усі значення `localSampleUrl` жорстко прописані в `src/features/audiobook/audiobookCatalog.ts` як локальні шляхи `/audio/*.ogg`, а відповідні файли фізично лежать у каталозі `public/audio/` (`shevchenko_dumka.ogg`, `ukrainka_khvylya.ogg`, `ukr_dictation_autumn.ogg`, `hist_kyiv_crafts.ogg`, `en_daily_travel.ogg`). Зовнішніх URL там немає.
2. **Інші транспортні API (`XMLHttpRequest`, `WebSocket`, `axios`, `EventSource`, `navigator.sendBeacon`):**
   - Не використовуються ніде в інтерфейсі та бізнес-логіці.
   - У пісочниці виконання коду (`src/engines/lite-sandbox/workerRunner.ts:22-25`) мережеві глобальні об’єкти навмисно занулені: `self.fetch = undefined`, `self.XMLHttpRequest = undefined`, `self.WebSocket = undefined`, `self.importScripts = undefined`.
3. **Вбудований контент (`content/`):**
   - Перевірка всіх YAML-уроків і HTML5-ігор у `content/` не виявила жодних `http://` або `https://` адрес (окрім стандартних XML namespace `http://www.w3.org/2000/svg` у вбудованих SVG-іконках).
4. **Залежності у `package.json`:**
   - 🟡 **Невикористана залежність:** у `package.json:35` вказано `"@google/genai": "^3.7.0"`, але в жодному файлі `src/` вона не імпортується й не викликається. Для повної чистоти збірки та проходження автоматичних сканерів залежностей її доцільно видалити.

---

## 2. Перевірка шрифтів (локальність vs зовнішні CDN)

1. **Повністю локальні шрифти (`@fontsource` та `katex`):**
   - `src/main.tsx:2-16` імпортує безпосередньо з локальних npm-пакетів:
     - `@fontsource/noto-sans` (`cyrillic`, `cyrillic-ext`, `latin` — 400, 600, 700);
     - `@fontsource/andika` (`cyrillic`, `cyrillic-ext`, `latin` — 400, 700) — для режиму легкого читання.
   - `src/components/ui/richtext/MathFormulaRenderer.tsx:13` підключає `katex/dist/katex.min.css` локально, а Vite пакує всі `woff`/`woff2` шрифти у бандл (та у PWA-кеш `vite.config.ts:60`).
   - У `index.html` та в усіх CSS-файлах (`src/styles/**`) **відсутні** `@import url("http...")`, `<link href="https://fonts.googleapis.com...">` або згадки сторонніх CDN (`fonts.gstatic.com`, `jsdelivr`, `unpkg`, `cdnjs`).
2. **Неіснуючі фолбек-назви у CSS (без мережевих запитів):**
   - У `src/styles/variables/tokens-base.css:8-9` (`'Plus Jakarta Sans'`, `'IBM Plex Mono'`) та `src/styles/comfort.css:7` (`'e-Ukraine'`) зазначені імена шрифтів без `@font-face` джерел. Оскільки URL завантаження не вказано, браузер не робить жодних запитів у мережу і переходить на локальні `Noto Sans` / `system-ui` / `monospace`.

---

## 3. Приховані запити, Google-адреси, Google Autofill та системні механізми

1. **Сторонні сервіси Google / аналітика / реклама:**
   - У `src/`, `index.html` та `src-tauri/` **відсутні** Google Analytics, Tag Manager, Firebase, Crashlytics, AdMob або будь-які URL `*.google.com` / `*.googleapis.com`.
2. **🟡 Ризик виклику Google Autofill / Google Password Manager на Android і в Chrome:**
   - У `src/components/profile/ProfileBackupAndDataTab.tsx:136-142` та `186-192` поля вводу пароля шифрування локальної копії мають `type="password"`, але **не мають** атрибута `autoComplete="new-password"` або `autoComplete="off"`.
   - У `src/components/auth/AdultGateModal.tsx:118-130` поле вводу PIN-коду дорослого (`type="password"`) також не має `autoComplete="off"`.
   - У `src/components/layout/ProfileModal.tsx:145-151` поле імені дослідника та текстові поля вправ (`src/features/story-player/blocks/ClozeFillBlock.tsx:273`) не мають `autoComplete="off"`.
   - **Наслідок:** сам код нічого не передає, але при фокусі на `type="password"` операційна система Android (через Android System WebView + Google Autofill Service) або браузер Chrome може ініціювати системний інтерфейс Google Autofill / запропонувати зберегти пароль у Google-акаунті.
3. **🟡 Вимкнений Content Security Policy у Tauri (`"csp": null`):**
   - У `src-tauri/tauri.conf.json:25-27` встановлено `"security": { "csp": null }`. Якщо у WebView будь-яким чином потрапить зовнішній URL (наприклад, через імпортований пакет), сам WebView на рівні політики безпеки не заблокує HTTP/HTTPS-з’єднання.
4. **🟡 Зареєстрований плагін `tauri-plugin-shell`:**
   - У `src-tauri/Cargo.toml:27`, `src-tauri/src/lib.rs:136` та `src-tauri/capabilities/default.json:15` увімкнено `tauri-plugin-shell` (`"shell:default"`). У коді `src/` він наразі не викликається, але його наявність залишає потенційну поверхню для відкриття зовнішніх URL у нативній збірці.
5. **Інші системні деталі:**
   - **TTS (`window.speechSynthesis`):** `src/core/audio/systemSpeechService.ts` використовує лише вбудований синтезатор мовлення ОС. Якщо на Android у користувача не завантажені офлайн-голоси, сама служба Google Speech Services може звертатися до мережі на рівні ОС (це поведінка ОС, не застосунку).
   - **Neutralino-шаблон:** у `neutralino-build/resources/js/main.js:24,31` залишились шаблонні виклики `Neutralino.os.open("https://neutralino.js.org/docs")` і `youtube.com` (працюють лише при використанні шаблонного Neutralino JS, не в основному `src/`).
   - **Службова папка `public/assets/aistudio/`:** містить 16 файлів артефактів попередніх сесій (перевірено — зовнішніх запитів і посилань вони не містять, але автоматично потрапляють у `dist/` при білді).

---

## 4. Чи може застосунок відкрити зовнішню вебсторінку з лінку в навчальних матеріалах?

### А. Звичайні тексти уроків, діалоги, тести, формули (ЗАХИЩЕНО)
- **Markdown-посилання `[текст](https://...)` і голі URL `https://...`:**
  - Сканер `src/components/ui/richtext/inlineTokenScanner.ts` **не перетворює** URL або `[...](...)` на тег `<a href>`. Будь-яка адреса виводиться як звичайний неклікабельний текст.
- **Сирі HTML-теги `<a href="...">`, `<script>`, `<iframe>` у текстах уроків:**
  - Функція `sanitizeProseSegment` (`src/components/ui/richtext/inlineTokenScanner.ts:97-107`) вирізає довільні HTML-теги регулярним виразом `<\/?[a-zA-Z]...>` до рендерингу, а `dangerouslySetInnerHTML` у React-інтерфейсі проєкту взагалі не використовується.
- **Формули KaTeX (`MathFormulaRenderer.tsx:56`):**
  - Встановлено параметр `trust: false`, що блокує LaTeX-команди переходу (`\href`, `\url`, `\htmlData`).
- **Навігація та відкриття вікон:**
  - Викликів `window.open(...)` у `src/` немає. Єдині `<a href>` у `src/` — якір `#main-content` у `AppShell.tsx:47` та тимчасове локальне `blob:`-завантаження експортованих файлів у `platformBridge.ts:37-43`.

### Б. Виявлені вразливі місця при завантаженні стороннього / згенерованого контенту

1. **🟡 Зовнішній `http://` / `https://` у полі `avatar` персонажа (`DialogueCard.tsx` + `ContentResolver`)**
   - **Де:** `src/features/story-player/DialogueCard.tsx:67-78, 217` та `src/core/ingestion/content-resolver.ts:13-15`.
   - **Механізм:** якщо у YAML-уроці в полі `avatar` вказати `https://example.com/img.png`, `ContentResolver.resolveAssetUrl()` повертає URL без змін, а компонент рендерить `<img src={resolvedAvatarUrl} />`.
   - **Ризик:** зовнішня вебсторінка не відкривається, але WebView автоматично зробить HTTPS-запит на сторонній сервер для завантаження картинки (витік факту запуску та IP користувача).

2. **🔴 Імпортовані HTML5/Canvas-ігри в `<iframe sandbox="allow-scripts">` (`ExternalCanvasGameHost.tsx` + `ArchiveExtractor.ts`)**
   - **Де:** `src/engines/external-canvas/ExternalCanvasGameHost.tsx:332-342`, `src/core/ingestion/archive-extractor.ts:353-375`, `src/core/ingestion/canvasGamePassportParser.ts`.
   - **Що вже заблоковано:**
     - `sandbox="allow-scripts"` **без** `allow-popups`, `allow-top-navigation` і `allow-same-origin` (плюс `referrerPolicy="no-referrer"`).
     - Якщо в грі є `<a href="https://..." target="_blank">`, `window.open(...)` або `top.location = ...`, браузер **заблокує** відкриття нової вкладки чи перенаправлення основного вікна застосунку, а код гри не має доступу до `localStorage`/`IndexedDB` платформи.
   - **Що НЕ заблоковано (ризик):**
     - Якщо імпортована (або згенерована ШІ) HTML5-гра містить посилання `<a href="https://...">` **без** `target="_blank"`, клік усередині гри **відкриє цю зовнішню вебсторінку безпосередньо всередині вікна `iframe`**.
     - Оскільки перед записом `srcDoc` немає HTML-санітизації/CSP і у Tauri `"csp": null`, код усередині `iframe` може робити мережеві запити (`fetch`, `<script src="https://...">`, `<link href="https://...">`, `<img src="https://...">`).

---

## 5. Впроваджені заходи захисту (Hardening — виконано)

1. **Увімкнено суворий офлайн-CSP (`index.html` та `src-tauri/tauri.conf.json`):**
   - Політика `default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self';` забороняє будь-які зовнішні домени та схеми (`http:`, `https:`, `ws:`, `wss:`, `ftp:`), зберігаючи роботу локальних Web Workers, PWA, PDF/SVG-експорту та ігрових `srcDoc`-пісочниць.
2. **Потрійний захист імпортованих HTML5/Canvas-ігор (`canvasGameSanitizer.ts`, `ArchiveExtractor.ts`, `ExternalCanvasGameHost.tsx`):**
   - Вирізання та нейтралізація зовнішніх `<script src>`, `<link href>`, `<iframe>`, `<object>`, `<embed>`, `<base>`, `<meta http-equiv="refresh">`, CSS `@import`/`url(...)`, `<form action>` і `<a href>` для `http:`, `https:`, `ws:`, `wss:`, `ftp:`, `file:`, `//`, `javascript:`, `vbscript:` та `data:text/html`.
   - Ін’єкція суворого CSP (`default-src 'none'; connect-src 'none'; frame-src 'none'; form-action 'none';`) та runtime-блокування `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`, `window.open` і перехоплення зовнішніх кліків.
3. **Фільтрація URL у `ContentResolver.resolveAssetUrl()` та `DialogueCard.tsx`:**
   - Дозволено лише локальні відносні шляхи, `blob:` та безпечні `data:image/*`; зовнішні схеми відхиляються.
4. **Вимкнено Google Autofill у формах:**
   - Додано `autoComplete="new-password"` / `"off"`, `spellCheck={false}` у `ProfileBackupAndDataTab.tsx`, `AdultGateModal.tsx`, `ProfileModal.tsx`, `ClozeFillBlock.tsx` та `MathExpressionInput.tsx`.
5. **Очищено зайві залежності та шаблонні залишки:**
   - Видалено `@google/genai` та `tauri-plugin-shell` / `shell:default`, прибрано шаблонний файл `neutralino-build/resources/js/main.js` і тимчасову папку `public/assets/aistudio/`.
