# Аудит жорстко прописаних уроків у `.tsx` та план YAML-контуру розвивальних сценаріїв

> **Статус:** `[x]` Реалізовано (кроки 1–5 виконано; `tsc --noEmit`, `vite build` та `audit:ui` пройдено)  
> **Мета документа:**  
> 1. Зафіксувати результати повного аудиту `src/**/*.tsx` (та пов’язаних модулів даних) щодо жорстко зашитого навчального, тестового й ігрового контенту.  
> 2. Спроєктувати ізольований від шкільних предметів контур **`/content/developmental/` + `/content/life-cartridges/`**, який підтягує соматичні паузи, вправи з розвитку мовлення (постановка голосу граючись, артикуляція, скоромовки) та життєві сценарії з YAML-файлів під час уроків.

---

## Частина 1. Глибокий аудит `.tsx` на наявність жорстко прописаних уроків

### 1.1. Що вже повністю відв’язано від `.tsx` (чистий YAML-контур)
Шкільна програма (`1–12 класи`) **не захардкоджена** в UI-компонентах:
- `ClassDoorsHall.tsx`, `SubjectHubView.tsx`, `WorldMapView.tsx`, `ClassicTopicListView.tsx`, `QuestPipeline.tsx` і `ScenarioBuilderService.ts` отримують класи, предмети, теми, блупрінти, персонажів та кроки уроку динамічно через `ContentLoaderService` із `/content/grades/**/*.yaml` та локального сховища користувача.
- У файлах `src/components/story/*` та `src/components/learning/{HistoryQuestion,MultipleChoiceTask,NotebookManualTask}.tsx` залишилися виключно універсальні інтерфейсні заглушки й структурні рамки.

---

### 1.2. Виявлені жорстко зашиті навчально-розвивальні та практичні дані у `.tsx`

Нижче зведено всі знахідки за категоріями критичності.

| Пріоритет | Файл | Константа / блок (рядки) | Що саме зашито в коді | Стан зовнішніх YAML |
| :--- | :--- | :--- | :--- | :--- |
| **`P0` (Критично)** | `src/features/life-cartridges/LifeCartridgesModal.tsx` | `LAW_CASES` (26–55)<br>`VALEOLOGY_CASES` (57–84)<br>`TONGUE_TWISTERS` (86–91)<br>`ARENA_CHALLENGES` (101–120)<br>Вкладка `ecology` (308–317)<br>Фази дихання `4–4–4` (179–183) | 2 кейси з права, 2 кейси з валеології, 4 скоромовки для тренажера дикції, 2 задачі Арени Стресостійкості, параметри еко-симуляції. | У `content/life-cartridges/*/` лежать лише `README.md` — YAML узагалі **не читається**. |
| **`P0` (Критично)** | `src/features/story-player/SomaticPauseModal.tsx` | `DEFAULT_VOWELS` (37)<br>`buildHarmonizedPlan` (129–288)<br>`getActivityDetails` (400–432) | Усі 5 типів пауз (`vowel_sound_flow`, `double_sigh`, `vocal_humming`, `muscle_squeeze`, `eye_eight`), заголовки, інструкції, базові голосні та фазові цикли вдих/видих. | Потребує ручного опису всередині шкільного уроку (`block_somatic_pause`), немає бібліотеки перерв із окремої теки. |
| **`P1` (Високо)** | `src/features/captcha/VisualAssociativeCaptcha.tsx` | `PUZZLE_BANK` (27–145) | 9 жорстких предметних візуальних міні-тестів для 15-сек когнітивної капчі (математика, мова, історія, фізика, інформатика, музика). | Не винесено в YAML. |
| **`P1` (Високо)** | `src/components/learning/CalmMiniGames.tsx`<br>`src/components/learning/CatchFormulaMiniGame.tsx` | `MATCH_DECKS` (20–33)<br>`PATTERN_TASKS` (158–180)<br>`SORT_DECKS` (279–300)<br>`DEFAULT_CALM_STEPS` (16–20) | Колоди «Сенсових пар», числові/геометричні патерни, сортувальник іменників/дієслів і тверджень, запасні кроки розв’язання. | Лише `CatchFormulaMiniGame` приймає `steps` зовні; інші колоди — зашиті в `.tsx`. |
| **`P1` (Високо)** | `src/features/rewards/RewardMiniGameModal.tsx` | `MOSAIC_TARGETS` (37–41)<br>`BASE_SYMBOLS` (148–153)<br>`BUDGET_ROUNDS` (240–256) | 3 раунди симетричної мозаїки, 4 пари карток пам’яті, 3 фінансові ситуації нагороди після квесту. | Не винесено в YAML. |
| **`P1` (Середньо)** | `src/features/bridges/RealWorldBridgeCard.tsx` | `getContextualBridges` (18–110) | Запитання до вчителя та сімейні офлайн-місії з чеклістом кроків для математики, мови, історії, інформатики. | Спрацьовує як фолбек, якщо в YAML не вказано `customTeacherHook` / `customFamilyMission`. |
| **`P2` (Середньо)** | `src/features/question-bank/QuestionBankView.tsx` | `PARAMETRIC_BANK_TEMPLATES` (63–148) | 4 параметричні шаблони прямих і обернених задач (`math`, `physics`) поверх динамічних блоків з YAML. | Частково доповнює уроки з YAML, але власні 4 шаблони зашиті в `.tsx`. |
| **`P2` (Побічні модулі `.ts`)** | `src/features/coop/coopMissions.ts`<br>`src/services/offlineGlossaryService.ts` | `FAMILY_COOP_MISSIONS` (7–247)<br>`BASE_GLOSSARY_SEEDS` (7–158) | 4 сімейні Co-op місії (`CoopTableView.tsx`) та 15 базових термінів/орфограм довідника (`OfflineGlossaryModal.tsx`). | Корисні як стартові дані, але для масштабування 1–12 класів потребують винесення в YAML. |
| **`P3` (Виправданий UI / Sandbox)** | `src/engines/*/*.tsx`<br>`src/features/author-studio/*`<br>`src/features/importer/DropZoneModal.tsx` | `DEFAULT_*` / `PRESET_*` у 8 рушіях<br>`ENGINE_CONFIG_PRESETS`<br>`fullAiSystemPromptSpec` | Демонстраційні пресети для «пісочниці» рушіїв (коли немає `engineConfig`), зразки у Студії автора та документація шаблону YAML. | Це **не уроки**, а безпечні початкові пресети компонентів та конструкторів. Залишити як fallback. |

---

### 1.3. Критичний технічний бар’єр у `ContentLoaderService`

У `src/services/contentLoaderService.ts` виявлено системне обмеження, яке зараз **блокує** просте додавання розвивальних YAML до `/content/`:

1. Метод `initCache()` (рядок 129) робить глобальне сканування `import.meta.glob<string>('/content/**/*.yaml', ...)`.
2. Метод `parseContentPath()` (рядки 76–104) **припускає, що будь-який YAML у `/content/` належить шкільному класу й предмету**: якщо у шляху немає `/grades/grade-XX/subjects/<id>/`, він підставляє `gradeId = 'grade_5'` та `subjectId = 'general'` і додає файл як звичайний шкільний урок!

**Висновок аудиту:** Перед тим як класти соматичні паузи, вправи з дикції чи життєві картриджі у YAML-папки поза `grades/`, необхідно розділити маршрутизацію у `ContentLoaderService` на два ізольовані контури:
- **Шкільний контур (`/content/grades/**`)** → `ClassDoorsHall` + `SubjectHubView`;
- **Позапредметний розвивальний контур (`/content/developmental/**` та `/content/life-cartridges/**`)** → не відображається в дверях класів і предметах, а постачає вправи безпосередньо у навчальний плеєр, паузи та картриджі навичок.

---

## Частина 2. План імплементації позапредметних навчально-розвивальних YAML-сценаріїв

### 2.1. Цільова файлова структура контенту (поза розділом «Предмети»)

```text
content/
  grades/                         # Шкільні предмети (1–12 класи) — без змін
  developmental/                  # НОВА ТЕКА: наскрізні розвивальні й оздоровчі сценарії
    manifest.yaml                 # Метадані категорій та правила підбору за віком (gradeRange)
    somatic-pauses/               # Фізіологічне розвантаження під час уроків
      breathing-double-sigh.yaml  # Подвійний фізіологічний видих (різні варіації ритму)
      eye-gymnastics-20-20.yaml   # Зорова розминка «Вісімка», фокус далеко-близько
      posture-and-hands.yaml      # Міорелаксація кулачків, розправлення плечей і шиї
    voice-and-speech/             # Постановка голосу граючись + розвиток мовлення
      vowel-waves-play.yaml       # Гра з голосними (опора дихання, гучність хвилею, інтонації)
      humming-resonance.yaml      # «Бджілка / резонатор»: м’яке гудіння м-м-м, н-н-н, р-р-р
      articulation-gym.yaml       # Ігрова гімнастика губ і язика («Годинник», «Конячка», «Парус»)
      tongue-twisters-pack.yaml   # Набори скоромовок і чистомовок із ритмом BPM та акцентами звуків
      storytelling-mini.yaml      # 20-сек імпровізація: «Опиши думку одним образом» / «Синквейн»
    brain-breaks/                 # Короткі когнітивні розминки та міні-ігри на перемикання уваги
      calm-pairs-decks.yaml       # Колоди для CalmMiniGames
      visual-captcha-bank.yaml    # Банк візуальних асоціацій (замість PUZZLE_BANK)
      reward-mini-games.yaml      # Раунди мозаїки, пар і бюджетних кейсів
  life-cartridges/                # Існуюча тека — наповнюється YAML замість моків у LifeCartridgesModal
    law/cases.yaml
    valeology/cases.yaml
    ecology/scenarios.yaml
    diction/drills.yaml
    resilience/challenges.yaml
```

---

### 2.2. Формат YAML-сценарію розвивальної вправи (розширена схема)

Щоб підтримати **соматичні паузи**, **ігрову постановку голосу**, **розвиток мовлення** і **скоромовки під метроном** в одному уніфікованому форматі, пропонується декларативна схема `DevelopmentalScenario`:

```yaml
id: "voice-bee-and-vowels-01"
category: "voice_and_speech"       # somatic_pause | voice_and_speech | eye_rest | brain_break | life_case
gradeRange: [1, 6]                 # Для автопідбору за класом учня (або [1, 12] для всіх)
tags: ["голос", "дихання", "дикція", "перемикання"]
title: "Бджілка та хвиля голосних"
subtitle: "Ігрова постановка опори голосу без напруги зв’язок"
durationSec: 30
visualMode: "breathing_circle"     # breathing_circle | eye_eight | metronome_beats | step_cards | rhythm_wave
guideVoiceText: "Сядьте рівно, уявіть теплу кульку на долоні й заспівайте звук разом зі світлом."

# Фази ритму (опційно перекривають жорстко зашиту математику в SomaticPauseModal)
breathPhases:
  - kind: "inhale"
    label: "Тихий вдих носом"
    hint: "Плечі не піднімаємо, живіт м’яко наповнюється"
    durationSec: 3.5
  - kind: "hold"
    label: "Пауза-посмішка"
    hint: "Легка усмішка відкриває резонатор"
    durationSec: 1.0
  - kind: "exhale"
    label: "Плавний звук"
    hint: "Тягнемо звук рівно, ніби пускаємо паперовий човник"
    durationSec: 5.5
  - kind: "rest"
    label: "Відпочинок"
    hint: "Розслабте щелепу та долоні"
    durationSec: 1.5

# Ігровий мовленнєвий трек (для постановки голосу граючись і дикції)
speechPlay:
  cues: ["М-м-м…", "Ма — Мо — Му", "А-а-а (тихо → яскраво → тихо)"]
  bpm: 72                          # Опційний візуальний метроном для чіткого ритму складів
  playPrompt: "Спробуйте вимовити кожен склад, ніби ви диригент у тихому залі."
  selfCheckPrompt: "Чи було горло розслабленим без крику?"

# Нагорода за турботу про себе (м’яка, без примусу)
reward:
  resilienceXp: 15
  trait: "selfRegulation"
  traitPoints: 10
```

---

### 2.3. Як розвивальні YAML підтягуються під час навчального процесу

1. **Пряме посилання чи тег у шкільному уроці (без дублювання тексту):**
   - Автор у шкільному YAML (`grades/grade-05/...`) може або прописати простий тег:
     ```yaml
     - id: "pause-01"
       type: "block_somatic_pause"
       scenarioCategory: "voice_and_speech" # або конкретний scenarioId: "voice-bee-and-vowels-01"
       durationSec: 25
     ```
   - Якщо автор вказав `scenarioId` — завантажується саме цей YAML; якщо вказав лише `scenarioCategory` або `activityId` — `DevelopmentalContentService` обирає **непройдену нещодавно вправу** з відповідного пулу `/content/developmental/`, підходящу під `gradeRange` поточного класу.
2. **М’які автоматичні перерви між блоками (режим турботи):**
   - Якщо в довгому уроці немає вбудованого `block_somatic_pause` або учень зробив кілька помилок поспіль / пройшов 5–6 насичених кроків поспіль, система може запропонувати кнопку: *«🌿 25-сек ігрова пауза для очей / голосу»* (або у `HintGate` як альтернативу платної підказки). Контент для такої паузи береться з `/content/developmental/`.
3. **Універсальний плеєр замість захардкоджених текстів:**
   - `SomaticPauseModal` починає приймати `scenario?: DevelopmentalScenario` з YAML: усі заголовки, фази (`breathPhases`), візуальні підказки (`eye_eight` / `breathing_circle` / `metronome_beats`), голосові ряди (`speechPlay.cues`) та ігрові промпти рендеряться з YAML, залишаючи мінімальний безпечний fallback лише на випадок пошкодженого пакета.
4. **Єдине вікно розвивальних практик (`LifeCartridgesModal`):**
   - Вкладки «Право», «Валеологія», «Дикція (скоромовки + постановка голосу)», «Екологія» та «Арена Стресостійкості» завантажують масиви кейсів і тренажерів із `/content/life-cartridges/**/*.yaml` та `/content/developmental/voice-and-speech/*.yaml` із підтримкою імпорту додаткових розвивальних збірок через існуючий імпортер (без створення фейкових «шкільних предметів»).

---

### 2.4. Покрокова дорожня карта реалізації (етапи без ламання існуючих уроків)

- [x] **Крок 1 (`P0` · Архітектурна ізоляція у `ContentLoaderService`):**
  - Ввести чіткий фільтр шляхів у `ContentLoaderService.initCache()`:
    - `/content/grades/...` → `bundledSubjects` / `bundledQuests`;
    - `/content/developmental/...` → окремий реєстр `DevelopmentalContentService`;
    - `/content/life-cartridges/...` → окремий реєстр життєвих картриджів.
  - Гарантувати, що `getGrades()` та `ClassDoorsHall` ніколи не показують розвивальні YAML як шкільні уроки.
- [x] **Крок 2 (`P0` · Парсер + Схема розвивальних YAML):**
  - Описати Zod-схеми в `src/core/contracts/developmental.schema.ts` для `somatic_pause`, `voice_and_speech`, `life_case`, `brain_break`.
  - Додати парсер у `YamlDevelopmentalParser` і ротатор вправ (`pickNextScenario(category, gradeNum, recentIds)`), який уникає повторів поспіль.
- [x] **Крок 3 (`P1` · Міграція `SomaticPauseModal` і `LifeCartridgesModal`):**
  - Створити стартові YAML-набори у `/content/developmental/somatic-pauses/`, `/content/developmental/voice-and-speech/` та `/content/life-cartridges/`.
  - Прибрати захардкоджені `LAW_CASES`, `VALEOLOGY_CASES`, `TONGUE_TWISTERS`, `ARENA_CHALLENGES` із `LifeCartridgesModal.tsx`, замінивши на динамічне читання через `DevelopmentalContentService` (з мінімальним аварійним фолбеком).
  - Розширити `SomaticPauseModal.tsx` візуальним режимом **`metronome_beats` + `speechPlay`** для вправ постановки голосу граючись і чистомовок.
- [x] **Крок 4 (`P1–P2` · Винесення решти зашитих банків із `.tsx`):**
  - Мігрувати `PUZZLE_BANK` (`VisualAssociativeCaptcha.tsx`), `MATCH_DECKS` / `PATTERN_TASKS` / `SORT_DECKS` (`CalmMiniGames.tsx`), `RewardMiniGameModal` раунди, `FAMILY_COOP_MISSIONS` та `BASE_GLOSSARY_SEEDS` у YAML-ресурси (`/content/developmental/brain-breaks/` та `/content/shared/`).
- [x] **Крок 5 (`P2` · Підтримка імпорту розвивальних збірок поза предметами):**
  - Додати в `DropZoneModal` та `YamlCurriculumParser` розпізнавання пакета типу `packType: "developmental"` (збереження у локальний пул розвивальних вправ в IndexedDB/localStorage поруч із вбудованими).
