# Етап 4 (P1): Єдиний облік, анти-фармінг, інтеграція зі Щоденником, Картою зростання, Журналом і бекапом `.edu-backup`

**Майстер-план:** [`CHECKLIST.md`](./CHECKLIST.md)

## Діагноз поточного коду
1. Зараз активності розірвані по ізольованих сховищах без взаємної синхронізації:
   - `ResilienceArenaTab.tsx` записує пройдені ID у `ARENA_PRACTICE_LOG` (`nush_resilience_arena_log_v1`) та додає `+6` до `traits.resilience` у `useProfileStore`, **але не пише нічого** ні в `useSolutionLogStore`, ні в `useMasteryStore`, ні в `useDiaryStore`, і в `LifeCartridgesModal.tsx` перевіряє лише `prev !== ch.correctIdx` у межах поточного рендеру модалки (при повторному відкритті модалки `answers` скидається в `{}`, що дозволяє нескінченно фармити `resilience` XP на одній і тій самій задачі!).
   - `SomaticPauseModal.tsx` / `QuestPipelineModals.tsx` нараховують `addResilienceXp` і `addTraitPoints('selfRegulation', ...)` без жодного анти-фармінг ліміту чи окремого журналу виконаних пауз (лише останні 8 ID у `RECENT_DEV_SCENARIOS`, який **не входить у бекап**).
   - `DiaryEntriesTab.tsx` рахує час уроків (`auto_lesson`), але **не показує** виконані перерви турботи (очі, тіло, мовлення, дихання) і тренування на Арені.
   - `multidimGrowthCalculator.ts` (`Карта зростання`) враховує `traits.resilience`, `deferredResolvedCount`, `lifeSkillEntries` із `SolutionLogEntry`, але зараз Арена й розминки не потрапляють до структурованого обліку так, щоб було видно реальний баланс «навантаження ↔ розвантаження» і «витримка на Арені».

## Що треба змінити в коді

### 1. Реєстр ключів сховища (`src/core/storage/storageRegistry.ts`) та схема БД (`src/core/storage/db.ts`)
- Додати в `STORAGE_KEYS` та `STORAGE_REGISTRY`:
  - `CARE_RHYTHM_PREFS` (`'nush_care_rhythm_prefs_v1'`, `category: 'preferences'`, `includeInBackup: true`) — обраний режим черги (`off | soft_cue | auto_queue`), інтервал у хвилинах, увімкнені категорії вправ (`eye_rest`, `somatic_body`, `voice_speech`, `breath_or_brain`).
  - `CARE_RHYTHM_STATE` (`'nush_care_rhythm_state_v1'`, `category: 'user-data'`, `includeInBackup: true`) — поточний `queueIndex`, історія виконаних/пропущених/відкладених пауз (обмежений кільцевий буфер на останні 120 записів з `dateKey`, `category`, `scenarioId`, `source`, `durationSec`, `status: 'completed' | 'skipped' | 'snoozed'`), денні підсумки фокусу та розминок по категоріях.
- Перевірити сумісність із тестом `src/core/storage/__tests__/storageRegistryAndBackupParity.test.ts`: усі `user-data` та `preferences` ключі автоматично підхоплюються `getBackupStorageKeys()` і експортуються/відновлюються у `.edu-backup` без втрат і з відкатом при помилці квоти.

### 2. Анти-фармінг для Арени та вправ турботи (`useProfileStore.ts`, `arenaPaletteResolver.ts`, `useCareRhythmStore.ts`)
- **В Арені (`ResilienceArenaTab.tsx` / `arenaPaletteResolver.ts`):**
  - Зарахування `+XP` / `+resilience` за `caseId` дозволяється:
    - повна нагорода — за перше проходження конкретного `caseId` (зберігається в `ARENA_PRACTICE_LOG`, а не в локальному `useState` модалки);
    - або обмежений бонус за повторне проходження тієї ж задачі в **новому візуальному режимі** (`difficulty_swapped` / `series_uniform`) не частіше 1 разу на добу на режим, або з новими параметрами серії.
  - Фіксувати статистику: кількість розпізнаних «пасток імпульсивності» (скільки разів учень не піддався на хибний швидкий варіант або виправився після паузи).
- **У вправах турботи (`useCareRhythmStore.ts`):**
  - Нараховувати бали `selfRegulation` / `resilienceXp` лише за умови реального виконання (тривалість у вікні ≥ 60% від сценарію або ≥ 10 с, не «закрити за 1 секунду») і з добовим м’яким стелею/кулдауном (напр. до 8 нагородних пауз за день, далі вправа виконується без фарму балів, але все одно записується в статистику здоров’я).

### 3. Інтеграція з Журналом розв’язань (`solutionLog.contract.ts`, `useSolutionLogStore.ts`)
- Розширити `SolutionLogSourceKind` значенням `'arena_round'` (зворотно сумісним у `SolutionLogModal` та експорті полотна).
- Кожен пройдений раунд Арени (особливо `numeric_input`, `multi_step` та `engine_drill`) записувати в `useSolutionLogStore` із:
  - `subjectId: 'life_resilience_arena'`, `questTitle: 'Арена Стресостійкості'`,
  - зафіксованими `wrongAttempts` (включно з тим, чи спрацювала пастка),
  - `practicalOutcome` (напр. режим палітри: *Інверсія кольорів*, чи була пройдена пауза перед/після раунду),
  - `roundsLog` (якщо задача містила кілька кроків або вбудований рушій).

### 4. Інтеграція зі Щоденником (`useDiaryStore.ts`, `DiaryEntriesTab.tsx`), Профілем (`ProfileModal.tsx`) та Картою зростання (`multidimGrowthCalculator.ts`)
- **Щоденник (`DiaryEntriesTab.tsx`):**
  - У блоці дня показувати компактну стрічку «Баланс фокусу й турботи» за конкретну дату (`dateKey`): загальний час фокусу (хв) + розбивка виконаних пауз за каналами (`👀 Очі: N`, `🧘 Тіло: N`, `🎙️ Мовлення: N`, `🌬️ Дихання: N`) та завершені серії Арени.
  - При завершенні повної серії Арени (напр. 3–4 раунди) додавати стислий автоматичний запис у `useDiaryStore` (`kind: 'auto_task'` — тип уже є в схемі `StoredDiaryEntry` у `src/core/storage/db.ts` рядок 142, але досі не використовувався!).
- **Карта зростання (`multidimGrowthCalculator.ts`):**
  - У вимірі `resilience_strategy` («Витримка й стратегія») для `byGrade` / загального зрізу враховувати також пройдені унікальні задачі Арени (`sourceKind === 'arena_round'`) і регулярні відновлення з `CareRhythm`.
  - У вимірі `life_literacy` («Життєва грамотність») коректно підхоплювати пройдені кейси й раунди Арени.
- **Профіль (`ProfileModal.tsx` — вкладка `Дані й Ритм`):**
  - Вивести короткий звіт ритму: середній інтервал перерв, співвідношення виконаних і пропущених розминок за тиждень, а також статистику Арени по режимах.

## Критерії приймання Етапу 4
1. Повторне відкриття й клікання тієї самої задачі Арени не дає нескінченного накручування `resilienceXp`.
2. У Щоденнику та «Карті зростання» видно реальний слід виконаних розминок за 4 типами та пройдених раундів Арени.
3. Повний експорт та відновлення `.edu-backup` (`fullBackupService.ts`) зберігає та відновлює `CARE_RHYTHM_PREFS`, `CARE_RHYTHM_STATE`, `ARENA_COLOR_SCHEME` і `ARENA_PRACTICE_LOG` з проходженням тесту `storageRegistryAndBackupParity.test.ts`.
