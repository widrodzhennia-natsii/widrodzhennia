# Етап 4: Легкий імпорт HTML5 / Canvas-ігор і вибір теми (системна / власна)

## Мета
Зробити і **вбудовані ресурсні ігри в папці предмета (`content/`)**, і **імпортовані авторські ігри (`.html` або `.zip`/`.edupack`)** єдиним самодостатнім форматом — усе лежить **в одній папці предмета** поруч із уроками, кресленнями та ілюстраціями, а НЕ розкидане по кодовій базі:

```text
content/grades/grade-05/subjects/<subject>/
  subject.yaml
  chapters/
  blueprints/
  assets/
  games/          ← автономні HTML5/Canvas-ігри цього предмета (*.html або <id>/index.html)
```

Із цим підходом **3-рівневий пошук `engineId`** у `InteractiveSandboxBlock` / `BossChallengeBlock` працює без змін в уроках:
1. **Системні ядрові рушії (`src/engines/` + `EngineRegistry`)** — нативний React/Canvas без `iframe` (довірений код самої платформи: `fraction-slicer`, `coordinate-plane` тощо).
2. **Імпортовані користувачем ігри (`db.canvasGames`)** — запускаються у безпечному `<ExternalCanvasGameHost />` (`iframe sandbox="allow-scripts"` + `postMessage`).
3. **Ресурсні ігри з папки предмета (`content/.../subjects/<subject>/games/`)** — підвантажуються як статика через `import.meta.glob` / локальний ресурс пакета та також запускаються в тому самому `<ExternalCanvasGameHost />` (ізоляція, живий перемикач тем `combine_theme ↔ game_native`, нульова залежність від коду ядра!).

**Плюс:** якщо ресурсна гра згодом виявиться базовою для всієї платформи, її логіку можна за бажанням перенести в `src/engines/` під тим самим `engineId` — уроки переписувати не доведеться.

## Цільові файли
- `src/core/contracts/canvasGame.contract.ts` *(новий файл)* — інтерфейси паспорта гри (`CanvasGamePassport`), повідомлень `postMessage`-моста і збереженого запису (`StoredCanvasGame`).
- `src/core/storage/db.ts` — додати Dexie-таблицю `canvasGames` (метадані, паспорт, `subjectId`/`campaignId`, шлях до HTML/бандла, `preferredPalette`, `createdAt`).
- `src/core/ingestion/canvasGamePassportParser.ts` *(новий файл)* — безпечний екстрактор паспорта з HTML-коментаря `/* GAME_PASSPORT ... */` / `<script type="application/json" id="game-passport">` або `game.json` / `game.yaml`.
- `src/core/ingestion/bundledCanvasGamesIndex.ts` *(новий файл)* — індекс вбудованих ресурсних ігор із `content/**/games/**/*.{html,json}` через Vite `import.meta.glob` (або статичний маніфест для офлайн/Tauri), щоб вони знаходились за `engineId` + `subjectId` без ручної реєстрації в `src/engines/registry.ts`.
- `src/core/ingestion/archive-extractor.ts` — додати `fileType: 'canvas_game'` у `ExtractedLessonItem`, розпізнавати `.html`-ігри та підпапки `games/` у ZIP.
- `src/features/importer/zipCurriculumScanner.ts` — розпізнавати окремо завантажений `.html`-файл із паспортом гри або `<canvas>`.
- `src/features/importer/zipCurriculumCommitter.ts` — зберігати HTML/JS/CSS-файли гри через `db.saveAssetBlob` (з `campaignId` предмета) і реєструвати паспорт у `db.canvasGames`.
- `src/engines/external-canvas/ExternalCanvasGameHost.tsx` *(новий файл)* — ізольований безпечний раннер (`iframe sandbox="allow-scripts"`, `srcdoc` або Blob URL).
- `src/engines/external-canvas/themeBridge.ts` *(новий файл)* — зчитує поточні CSS-токени застосунку (`--bg`, `--surface`, `--surface-alt`, `--border`, `--text`, `--text-muted`, `--accent`, `--ok-border`, `--warn-border`, `--err-text`, `isMono`) і передає їх у гру.
- `src/features/story-player/blocks/InteractiveSandboxBlock.tsx` і `BossChallengeBlock.tsx` — 3-рівневий пошук: `EngineRegistry` → `db.canvasGames` → `bundledCanvasGamesIndex`, із перемикачем теми `combine_theme ↔ game_native`.
- `src/features/importer/ImportQueuePanel.tsx` — окрема опція `🎮 Canvas-гра` у селекті типу елемента, бейдж паспорта та режим теми за замовчуванням.

## Контракт паспорта гри (`CanvasGamePassport`)

```json
{
  "engineId": "history-timeline-runner",
  "title": "Марафон хронології",
  "subject": "history",
  "gradeBands": ["5-6", "7-9"],
  "engineRole": "sandbox_game",
  "sandboxPalette": "combine_theme",
  "themePolicy": "user_toggle",
  "supportsCompactCard": true,
  "accessTier": "free_card",
  "unlockCostInvestment": 0,
  "entryFile": "index.html",
  "defaultConfig": { "levelId": "core", "tolerance": 10 }
}
```

### Політика теми (`themePolicy`)
- **`system_only`** — завжди застосовується системна тема комбайна (`combine_theme`), кнопка перемикання прихована.
- **`native_only`** — завжди власна авторська палітра гри (`game_native`).
- **`user_toggle`** *(рекомендовано за замовчуванням)* — стартує з `sandboxPalette`, але в шапці блока є кнопка перемикання `🎨 Палітра комбайна ↔ 🎮 Палітра гри` (вже є в `InteractiveSandboxBlock.tsx`).

## Контракт `postMessage` між застосунком і грою (усі дані валідуються)

**Хост → Гра:**
- `{ type: 'COMBINE_INIT', config, topicPayload, paletteMode, themeTokens, compact, isReadOnly }`
- `{ type: 'COMBINE_THEME', paletteMode, themeTokens }` — миттєва зміна кольорів без перезапуску гри (зручно при перемиканні теми застосунку або Ч/Б режиму!).
- `{ type: 'COMBINE_RESET', config }`

**Гра → Хост:**
- `{ type: 'GAME_READY', supportsThemeBridge: true, version: 1 }`
- `{ type: 'GAME_STATE', state }`
- `{ type: 'GAME_WRONG', signature, expected?, actual?, misconceptionHint? }`
- `{ type: 'GAME_SUBMIT', score?, completed: true, missedItems? }`
- `{ type: 'GAME_HINT_REQUEST' }`

## Безпека й стабільність
1. `iframe` запускається з **`sandbox="allow-scripts"`** (БЕЗ `allow-same-origin`, без доступу до `localStorage`, cookie, `IndexedDB` чи DOM батьківського вікна).
2. Хост перевіряє `event.source === iframeRef.current?.contentWindow` і whitelist дозволених `type`.
3. Для ізоляції ресурсів багатофайлового ZIP перед завантаженням відносні шляхи JS/CSS/зображень підміняються на Blob URL (або рекомендується однофайловий `.html` з інлайновим JS/CSS для миттєвого запуску).
4. При згортанні вкладки / розмонтуванні блока надсилається `COMBINE_RESET` / звільняються Blob URL.
5. Якщо у HTML немає паспорта — імпортер усе одно дозволяє додати файл як `canvas_game`, згенерувавши чернетковий `engineId` з назви файлу (автор може змінити його у черзі імпорту).

## Критерії готовності етапу
- Перетягування одного `.html` або game-`.zip` розпізнається як `canvas_game` з відображенням `engineId`, `title` та теми.
- Урок із `engineId` цієї гри знаходить її офлайн навіть після перезавантаження застосунку.
- Перемикання світлої/темної/Ч/Б теми застосунку або кнопки палітри оновлює кольори всередині гри в реальному часі без скидання рахунку.
- Гра успішно викликає `onWrongAttempt` та `onSubmitAnswer`, зараховуючи проходження уроку.
