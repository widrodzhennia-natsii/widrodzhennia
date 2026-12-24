# Етап 7 (P2): Єдиний реєстр сховища (`localStorage` / IndexedDB), бекап і стани завантаження даних

## Обов’язкові умови для агента (інженерні правила)
- **Не роздувати файли кодом:** централізувати роботу зі сховищем у компактних, чітко розділених модулях у `src/core/storage/` (`storageRegistry.ts`, `safeLocalStorage.ts`, `hydrationState.ts` — кожен до `120–220` рядків). Не зливати всю логіку в `db.ts`.
- **Зворотна сумісність ключів (критично!):** **НЕ перейменовувати** наявні ключі `localStorage` та таблиці IndexedDB без безпечної міграції, щоб не втратити прогрес, налаштування, щоденник або власні уроки користувачів після оновлення.
- **Прозоре розділення типів даних:** у реєстрі чітко позначати, що є довготривалими даними учня/автора, що — чернеткою активного вікна (з Етапу 3), а що — тимчасовим кешем.
- **Зв’язок із JSON → YAML:** кастомні навчальні пакети у сховищі зберігаються в канонічному форматі **YAML** (навчальна база й ZIP-пакети — YAML), тоді як імпорт від ШІ спочатку приймає строгий **JSON** і конвертує його у YAML перед записом.
- **Перевірка після змін:** `npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui`.

## Що потрібно виправити
1. **Розкидані прямі звернення до `localStorage` (**65** викликів)**:
   - Прямі `localStorage.getItem/setItem/removeItem` розкидані по сторам і сервісам, зокрема:
     - `src/core/state/comfort/comfortStorage.ts`
     - `useAuthorGateStore.ts`, `useKeepsakeStore.ts`, `useLayoutPrefsStore.ts`, `useMicroFeedStore.ts`, `useProfileStore.ts`, `useSessionStore.ts`, `useSettingsStore.ts`, `useSolutionLogStore.ts`, `useThemeStore.ts`
     - `src/features/analytics/useLearningRhythmStore.ts`
     - `src/features/audiobook/useAudiobookStore.ts`
     - `src/features/diary/useGuidedScheduleStore.ts`
     - `src/features/economy/useEconomyAccountsStore.ts`
     - `src/features/music-studio/useMusicStudioStore.ts`
     - `src/features/pbl/usePblPortfolioStore.ts`
     - `src/features/simulator-lab/SimulatorLabView.tsx`
     - `src/services/content/customStorageRepository.ts`
     - `src/services/fullBackupService.ts`
     - `src/services/developmentalContentService.ts`
   - Поточна папка `src/core/storage/` містить лише `crash-guard.ts`, `db.ts`, `workshopDraftCache.ts` — єдиного джерела істини (`STORAGE_KEYS`) не існує.
   - Ризики: друкарські помилки в ключах, різна обробка пошкодженого JSON або помилки `QuotaExceededError`, непередбачувана поведінка у WebView / приватному режимі.
2. **Ризик розсинхронізації повного бекапу (`src/services/fullBackupService.ts`)**:
   - Без єдиного реєстру ключів нові стори (наприклад, музична майстерня, PBL-портфоліо, налаштування комфорту, розклад, чернетки вікон) легко забути додати в експорт/відновлення або випадково затягнути туди ефемерний кеш.
3. **Асинхронне читання IndexedDB / Dexie без узгодженого стану очікування**:
   - Коли `useMasteryStore`, власні курси (`customStorageRepository`) або медіа-паки повільно підтягуються зі сховища на бюджетних Android-пристроях, інтерфейс може на мить показати порожній список або «0% прогресу» замість плавного стану завантаження.

## Як реалізувати
1. **Створити `src/core/storage/storageRegistry.ts`**:
   - Оголосити типізований об’єкт `STORAGE_KEYS` із точними **наявними** рядковими ключами (0 втрат даних).
   - Для кожного ключа додати метадані:
     - `category`: `'user-data' | 'preferences' | 'window-draft' | 'ephemeral-cache'`;
     - `includeInBackup`: `boolean` (тільки довготривалі дані й свідомі налаштування — так; тимчасові кеші та паролі/сесійні замки — ні або явно за правилами безпеки);
     - `schemaVersion`: число версії для майбутніх безпечних міграцій;
     - `description`: коротке пояснення призначення.
2. **Створити `src/core/storage/safeLocalStorage.ts`**:
   - Реалізувати обгортки: `readJson<T>(key, fallback, validator?)`, `writeJson<T>(key, value)`, `removeStorageKey(key)`, `readRaw` / `writeRaw`.
   - Обробляти `SecurityError` (приватний режим / обмежений WebView), `SyntaxError` (пошкоджений JSON) та `QuotaExceededError` (повертати структурований результат `{ ok: false, reason: 'quota' | 'unavailable' | 'corrupt' }`, а не тихо крашити додаток).
   - Передбачити м’яке сповіщення користувача лише у критичних випадках (наприклад, коли пам’ять пристрою заповнена і не вдалося зберегти роботу або новий пакет).
   - Поступово перевести всі **65** прямих викликів `localStorage.` на `safeLocalStorage` + `STORAGE_KEYS` (включно з `SimulatorLabView.tsx`, який не повинен працювати зі сховищем напряму з UI-компонента — винести у невеликий helper/hook).
3. **Узгодити `src/services/fullBackupService.ts` із `storageRegistry.ts`**:
   - Експорт і імпорт повинні спиратися на ключі, позначені `includeInBackup: true` в `storageRegistry.ts`.
   - Додати версію формату бекапу та валідацію структури перед перезаписом даних (атомарний підхід: спочатку повна перевірка архіву/JSON, потім запис, а при помилці — відкат без частково пошкодженого профілю).
   - Покрити тестом паритету: *кожний* ключ із `includeInBackup: true` присутній у циклі експорт → імпорт і відновлюється ідентично; *жоден* `ephemeral-cache` туди не потрапляє.
4. **Додати єдиний стан гідрації IndexedDB (`src/core/storage/hydrationState.ts`)**:
   - Для асинхронних репозиторіїв (`useMasteryStore`, `customStorageRepository`, медіа-паки) додати чіткий стан `'idle' | 'loading' | 'ready' | 'error'`.
   - Підключити `<CalmLoader />` (з Етапу 1) там, де користувач відкриває екран до завершення першого читання зі сховища — із затримкою появи `150–250ms`, щоб на швидких пристроях нічого не миготіло, а на повільних був приємний спокійний індикатор замість порожнього екрана або стрибка «0% → 80%».
   - При помилці читання показувати дружелюбний fallback із кнопкою повторної спроби (`Спробувати ще раз`), без скидання сховища автоматично.
5. **Автоконтроль**:
   - Додати тест/перевірку, що нові файли поза `src/core/storage/` не звертаються до `localStorage.` напряму.

## Критерії приймання
- Усі 65 звернень до `localStorage` переведені на `STORAGE_KEYS` і `safeLocalStorage` (прямі виклики залишилися лише всередині `src/core/storage/safeLocalStorage.ts` та за потреби в низькорівневому `crash-guard.ts`).
- Наявні дані користувача після оновлення читаються без скидання й міграційних втрат.
- `fullBackupService.ts` проходить тест паритету з `storageRegistry.ts` (включаючи новітні стори: аудіохрестоматія, розклад, PBL, музика, економіка, комфорт).
- Повільне читання зі сховища IndexedDB коректно показує `<CalmLoader />` замість «порожньої полиці» або хибного нуля прогресу.
- Проходять `npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui`.
