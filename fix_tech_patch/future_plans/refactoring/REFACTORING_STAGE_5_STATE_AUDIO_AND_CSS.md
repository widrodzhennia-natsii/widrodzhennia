# Етап 5 рефакторингу: Стан комфорту, аудіо-синтезатор і CSS-архітектура

> **Належить до:** [`REFACTORING_MASTER_PLAN.md`](./REFACTORING_MASTER_PLAN.md)  
> **Загальний обсяг до розбиття:** `4 444` рядки (`useComfortStore.ts` — 747, `musical-synth.ts` — 695, `var-engine.ts` — 518, `components.css` — 1 324, `variables.css` — 1 160)

---

## 1. Діагноз проблем та приховані ризики

1. **`src/core/state/useComfortStore.ts` (747 рядків):**
   - Поєднує типи та обмеження (`ALLOWED_SCALES`, `ALLOWED_CVD_MODES`, `ALLOWED_DUAL_MODES`, `ALLOWED_TINTS`), безпечну десеріалізацію/міграцію з `localStorage` (`nush_comfort_v1`, ~85 рядків), DOM-синхронізацію атрибутів `<html>` (`applyComfortToDom`), міст до аудіо (`applyGlobalAudioMute`), обчислення `resolveEffectiveDualCoding` і власне Zustand actions.

2. **`src/core/audio/musical-synth.ts` (695 рядків):**
   - Клас `MusicalSynthEngine` одночасно відповідає за:
     - ініціалізацію Web Audio `masterGain` + `softClipCurve` (`ensureMasterBus`, `finalizeCleanBuffer`, ~130 рядків);
     - процедурне «випікання» `AudioBuffer` для 7 тембрів нот (`getOrBakeNoteBuffer`, ~155 рядків), перкусії (`getOrBakePercussionBuffer`, ~72 рядки) та звукових підказок (`getOrBakeCueBuffer`, ~30 рядків);
     - керування 24-голосовим пулом із плавним затуханням (`enqueueBuffer`, `pruneEndedVoices`, `smoothDampVoice`, ~95 рядків).

3. **`src/styles/variables.css` (1 160 рядків) + `src/styles/components.css` (1 324 рядки):**
   - `variables.css` містить 12 повних тематичних блоків `[data-theme="..."]` (`cream`, `sage`, `nordic`, `lavender`, `focus`, `cozy`, `mono-light`, `mono-dark`, `comfort-light`, `comfort-dark`, `contrast-light`, `contrast-dark`) та ортогональні правила `[data-cvd=...]` і `[data-high-contrast="true"]` у одному файлі.
   - `components.css` поєднує базові кнопки/картки, модалки, поповери, стилі плеєра квесту, Студії автора, карт світу й редактора в одному полотні.
   - **Критичний ризик (виявлений під час аудиту):** скрипт **`scripts/audit-ui-bounds.mjs`** (рядки `23–78`) **жорстко парсить саме цілі файли `src/styles/components.css` та `src/styles/variables.css`** регулярними виразами, перевіряючи `.btn`, `.card`, `.modal-overlay`, `.modal-content`, `.viewport-popover`, заборону `filter` на `html`/`body`, а також наявність `[data-theme="contrast-light"]`, `[data-cvd]` тощо! Якщо просто перенести селектори в `@import "./themes/..."`, `npm run audit:ui` впаде, доки сам скрипт не буде оновлено для обходу підключених CSS-модулів.

---

## 2. Цільова структура модулів

### 2.1. Декомпозиція стору комфорту `src/core/state/comfort/`
- `src/core/state/comfort/comfortTypes.ts` (~95 рядків): реекспорт типів, константи `ALLOWED_*`, `DEFAULT_COMFORT_STATE`.
- `src/core/state/comfort/comfortStorage.ts` (~120 рядків): `loadComfortState`, `persistComfortState`, `clampOpacity`, валідація слотів пресетів.
- `src/core/state/comfort/comfortDomBridge.ts` (~90 рядків): `applyComfortToDom`, `applyGlobalAudioMute`, `resolveEffectiveDualCoding`, системні media-запити.
- `src/core/state/useComfortStore.ts` (~260 рядків): компактний Zustand-стор із діями оновлення і збереженням усіх наявних експортів.

### 2.2. Декомпозиція синтезатора `src/core/audio/synth/`
- `src/core/audio/synth/synthBufferFactory.ts` (~280 рядків): чисті функції генерації `AudioBuffer` для 7 тембрів (`bakeNoteBuffer`), ударних (`bakePercussionBuffer`), к’ю-ефектів (`bakeCueBuffer`) та `buildSoftClipCurve`.
- `src/core/audio/synth/synthVoiceQueue.ts` (~160 рядків): 24-голосовий пул `MAX_VOICES`, `pruneEndedVoices`, `smoothDampVoice`, облік груп (`audition`, `sequence`, `percussion`, `cue`).
- `src/core/audio/musical-synth.ts` (~220 рядків): клас `MusicalSynthEngine` і сінглтон `musicalSynth` (повна сумісність API).

### 2.3. Модуляризація CSS + синхронізація `audit-ui-bounds.mjs`
- **Для `src/styles/variables/`:**
  - `tokens-base.css` (~180 рядків): `:root` геометрія, радіуси, тіні, z-index і базова типографіка.
  - `themes-standard.css` (~320 рядків): `cream`, `sage`, `nordic`, `lavender`, `focus`, `cozy`.
  - `themes-accessibility.css` (~420 рядків): `mono-light`, `mono-dark`, `comfort-light`, `comfort-dark`, `contrast-light`, `contrast-dark` + `[data-cvd]` + `[data-high-contrast]`.
  - `variables.css` (~20 рядків): `@import` трьох шарів (або збереження `:root` / ключових селекторів).
- **Для `src/styles/components/`:**
  - `primitives.css` (~280 рядків): `.btn`, `.card`, `.badge`, `.modal-overlay`, `.modal-content`, `.viewport-popover`.
  - `navigation-and-hubs.css` (~320 рядків): `Header`, двері класів, мапа світу, перелік тем.
  - `story-player.css` (~380 рядків): картки блоків, чат, `BottomDock`, мікро-якір, лінзи.
  - `studio-and-modals.css` (~300 рядків): Студія автора, Імпортер, Налаштування.
  - `components.css` (~25 рядків): точка входу з `@import`.
- **Обов’язкове оновлення `scripts/audit-ui-bounds.mjs`:**
  - Замінити читання плоских файлів на рекурсивне розгортання `@import`-ів (`readCssWithImports(entryPath)`) або перевірку агрегованого тексту `src/styles/**/*.css`, щоб усі правила `.btn`, `.card`, `.modal-*`, `.viewport-popover`, `contrast-*` і `data-cvd` перевірялися так само суворо.

---

## 3. Конкретний чекліст робіт

- [x] Рознести `useComfortStore.ts` на `comfortTypes.ts` (101), `comfortStorage.ts` (175), `comfortDomBridge.ts` (56) і тонкий Zustand-стор (`useComfortStore.ts` — 368 рядків).
- [x] Виокремити з `musical-synth.ts` (695 → 277 рядків) модулі `synthBufferFactory.ts` (306) та `synthVoiceQueue.ts` (130), зберігши 24-голосу чергу та кеш на 96 буферів.
- [x] Винесено генератор та безпечний обчислювач математичних виразів із `src/core/vars/var-engine.ts` (519 → 221 рядок) у `varExpressionEvaluator.ts` (307 рядків).
- [x] Оновлено `scripts/audit-ui-bounds.mjs` (`readCssWithImports`) для рекурсивної підтримки CSS-імпортів (`@import`) перед розбиттям таблиць стилів.
- [x] Розділено `variables.css` (1 169 → 9 рядків + `tokens-base.css`, `themes-light.css`, `themes-dark.css`, `themes-specialty.css`, `themes-contrast-cvd.css`); розділено `components.css` (1 370 → 9 рядків + `primitives.css`, `navigation-and-hubs.css`, `semantics-and-widgets.css`, `story-player.css`, `settings-and-controls.css`).
- [x] Пройдено фінальні ворота всього рефакторингу: `tsc --noEmit`, `vite build` та `npm run audit:ui` (0 помилок, 0 попереджень).
