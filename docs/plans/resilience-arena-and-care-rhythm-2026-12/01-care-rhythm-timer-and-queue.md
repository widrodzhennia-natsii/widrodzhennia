# Етап 1 (P0): Наскрізний таймер активного фокусу та циклічна черга розвантажень (очі → тіло → мовлення → дихання)

**Майстер-план:** [`CHECKLIST.md`](./CHECKLIST.md)

## Діагноз поточного коду
1. **Контент уже підготовлений**, але розрізнений у споживанні:
   - У `content/developmental/` уже є готові YAML-сценарії для всіх потрібних типів розминок:
     - `eye_rest` (`eye-eight-classic`, `eye-20-20-focus` у `somatic-pauses/eye-gymnastics-20-20.yaml`) — розфокусування 20–20–20 та плавна вісімка.
     - `somatic_pause` (`breathing-double-sigh.yaml` + `posture-and-hands.yaml`: стискання кулачків, розправлення плечей і шиї).
     - `voice_and_speech` (`articulation-gym.yaml`, `humming-resonance.yaml`, `vowel-waves-play.yaml`, `storytelling-mini.yaml`, `tongue-twisters-pack.yaml`) — розминка губ/язика, резонансне гудіння, голосні хвилі.
     - `brain_break` (`calm-pairs-decks.yaml` та когнітивні перемикання).
   - `DevelopmentalContentService.pickNextScenario(category, gradeNum)` уже вміє не повторювати останні 8 показаних сценаріїв (`RECENT_DEV_SCENARIOS`).
2. **Де зараз розрив у черзі та часі:**
   - Поза «Маршрутом дня» немає жодного лічильника безперервного екранного часу: звичайний урок (`QuestPipeline.tsx`), «Арена» (`ResilienceArenaTab.tsx`) та інші картриджі не знають, скільки хвилин поспіль працює учень.
   - У `QuestPipeline.tsx` (рядки 314–321) кнопка `showCareBreakOffer` з’являється лише при `totalSteps >= 6 && safeIndex >= 4`, ніколи не відкривається сама і чергує лише `safeIndex % 2 === 0 ? 'eye_rest' : 'voice_and_speech'`, повністю оминаючи тілесну розминку (`somatic_pause`).
   - У `GuidedScheduleHost.tsx` (рядки 492–495) `resolvedBreakScenario` чергує лише `eye_rest` і `somatic_pause`, ігноруючи `voice_and_speech`, хоча `useDiaryStore.ts` (`getDiarySomaticOptions`) підтягує всі 4 категорії.
   - У `GuidedBreakModal.tsx` сама інтерактивна вправа `SomaticPauseModal` схована за кнопкою («Коротка розминка (очі/дихання)»), а не запускається в потоці перерви.

## Архітектурне рішення
Створити **єдиний резолвер черги турботи та трекер активного екранного часу** (`CareRhythm`), що працює узгоджено у трьох місцях: фоново під час звичайних занять, між раундами на Арені та всередині перерв «Маршруту дня».

### 1. Контракт черги та слотів (`src/features/care-rhythm/careRhythm.types.ts`)
Визначити строгу **4-фазну ротацію** (а не випадковий вибір і не 2 категорії):
1. `eye_rest` — **Розфокусування очей** (погляд 20–20–20 / вісімка ∞).
2. `somatic_body` — **Тіло й рухливість** (плечі/шия, долоні, потягування; тег/підмножина `somatic_pause` без суто дихальних повторів, напр. фільтр за `tags` або ID `muscle-squeeze-classic` / `shoulder-posture-reset` + нові сценарії постави/спини).
3. `voice_speech` — **Мовленнєвий апарат і голос** (`voice_and_speech`: артикуляційна гімнастика, резонанс, голосні хвилі, скоромовки).
4. `breath_or_brain` — **Дихальне перезавантаження або спокійне когнітивне перемикання** (`somatic_pause` з диханням або `brain_break`).

Для точного розмежування суто дихальних пауз і тілесної розминки додати опційне поле `subkind?: 'breath' | 'body_mobility' | 'eye_focus' | 'articulation' | 'voice_resonance'` у `DevelopmentalScenarioSchema` (`src/core/contracts/developmental.schema.ts`), зі зворотною сумісністю (фолбек за тегами/activityId, якщо поле не вказане в YAML).

### 2. Резолвер черги (`src/features/care-rhythm/careQueueResolver.ts`)
- Функція `resolveNextCareExercise({ queueIndex, enabledSlots, gradeNum, preferredSlot?, recentScenarioIds })`:
  - Крокує по колу по активних слотах черги (`DEFAULT_CARE_QUEUE = ['eye_rest', 'somatic_body', 'voice_speech', 'breath_or_brain']`).
  - Гарантує, що два сусідніх покази **ніколи не належать до одного й того ж фізіологічного каналу** (навіть якщо учень запускав вправу вручну чи після неточності).
  - Використовує `DevelopmentalContentService` з урахуванням `gradeRange` і списку останніх сценаріїв.
  - Повертає `{ slotKind, scenario, nextQueueIndex, reasonLabel }`.

### 3. Фоновий таймер активного фокусу (`src/core/state/useCareRhythmStore.ts` + `src/features/care-rhythm/CareRhythmHeartbeat.tsx`)
- Підключити в `App.tsx` (поруч із `CrashGuard` і `FeedbackHost`).
- **Коли час іде (`isFocusCounting`):**
  - `document.visibilityState === 'visible'` І остання взаємодія користувача (`pointerdown` / `keydown` / `input` / `scroll`) була не давніше ніж 90 секунд (захист від «сну» вкладки, щоб не накопичувались фальшиві години).
  - Користувач перебуває у навчальному режимі (`activeView === 'game'`, `'simulator_lab'` або відкриті `isCartridgesOpen` / `isGlossaryOpen` / `isMicroFeedOpen`).
  - Наразі НЕ триває інша пауза (`!isSomaticModalActive`, `guidedPhase !== 'break'`).
- **Анти-переривання посеред дії (`canPresentCareBreakNow`):**
  - Таймер **ніколи не викидає модалку поверх активного введення**! Коли `activeFocusSeconds >= intervalMinutes * 60`, він ставить прапорець `isDue: true` (і зберігає рекомендований слот черги).
  - **Точки м’якого спрацьовування (безпечні межі):**
    1. Натискання «Далі» / перехід до наступного кроку в `QuestPipeline` (`nav` / `goToStep`).
    2. Завершення задачі або раунду в Арені (`ResilienceArenaTab`) чи міні-грі.
    3. Повернення з `HintGate` або закриття допоміжної панелі, якщо час уже вийшов.
    4. Клік учня по спокійному індикатору/банеру в шапці кроку чи кнопці «Пауза за часом».
- **Узгодження з `GuidedScheduleHost` (`useGuidedScheduleStore`):**
  - Якщо активний керований маршрут дня (`guidedPhase !== 'idle'`), `useCareRhythmStore` не дублює власне модальне вікно при закінченні слоту уроку — він передає поточний `queueIndex` у `GuidedBreakModal` (`resolvedBreakScenario`), щоб перерва маршруту дня також крутила повний цикл включно з тілом та мовленнєвим апаратом, і після завершення `GuidedBreakModal` скидає лічильник активного фокусу до `0`.

### 4. Розширення контенту тілесної рухливості (`content/developmental/somatic-pauses/`)
- Додати файл `content/developmental/somatic-pauses/body-mobility-desk.yaml` із 3 короткими вправами саме на рухливість поза стільцем / за партою:
  - розминка шиї та плечового поясу («Крила вітряка», `subkind: 'body_mobility'`);
  - легке потягування спини й кистей після письма («Хвиля хребта і струшування рук»);
  - міні-руханка стоячи біля столу («Баланс на одній нозі та крок на місці», `gradeRange: [1, 12]`).

## Критерії приймання Етапу 1
1. Черга `CareQueueResolver` послідовно змінює всі 4 канали (`очі → тіло → мовлення → дихання/мозок`) без повторення одного й того ж сценарію поспіль.
2. Таймер рахує лише активний фокусний час на відкритій вкладці й не скидається/не спамить під час активного введення тексту.
3. При запущеному «Маршруті дня» немає подвійних вікон перерви, а сам маршрут дня теж бере наступну вправу з єдиного циклу (зокрема тіло та мовлення).
