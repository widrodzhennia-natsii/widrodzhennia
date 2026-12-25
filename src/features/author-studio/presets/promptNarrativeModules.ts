import {
  formatEngineParamsForPrompt,
  getEngineParameterSchema,
} from './engineParameterSchemas';
import {
  ENGINE_PROMPT_SPECS,
  GRADE_BAND_OPTIONS,
  PROMPT_SUBJECT_OPTIONS,
  getRecommendedEnginesForContext,
} from './promptTagRegistry';
import type { ComposedPromptResult, PromptComposeOptions } from './promptSpecHelpers';
import { PLATFORM_CONCEPT_INTRO_BLOCK, estimatePromptTokens } from './promptSpecHelpers';
import { findEducationSubject } from '../../../core/curriculum/educationSubjectCatalog';

export const MASTER_KEYS_CONTRACT_BLOCK = [
  '=== MODULE: MASTER-KEYS ===',
  'Паспорт `masterKeys` (план для уроків/ігор, не авто-імпорт):',
  '- `subjectVector` (зв’язок із життям/PISA), `numericAndConceptBounds` (межі класу), `antiSpoilerRules`.',
  '- `toneAndInclusivity`: підтримка + гендерно-нейтральна мова (замість «дослідник/переможець/упорався» — «Дослідження», «Мої дослідження», «Точність», «Витримка», «Вдалося»).',
  '- `visualBudgetAndPalette`: `combine_theme` як база, спокійна `game_native` без неону.',
  '- `castAndRelicIds`: унікальні `id` (`rumb`, `kiki-monkey`); один виклик `COMBINE_INIT.characters[id]`, fallback — літера.',
  '- `attribution`: `originKind`, `aiModel`, `aiSharePercent`/`humanSharePercent`, `humanRoles` ("authoring"|"editing"|"review"|"mentoring"|"normalization"), `modalityBreakdown:{text?:{originKind,aiSharePercent,humanSharePercent},minigames?,tasks?,media?,audio?}`, `reviewStatus:"unverified"`, `licenseId?` (опц.).',
].join('\n');

export const FOUR_STAGE_LEARNING_ARC_BLOCK = [
  '=== MODULE: 4-STAGE-ARC ===',
  'Прихована 4-стадійна спіраль (ЗАБОРОНЕНО називати ці методичні/психологічні стадії учню!):',
  '1) Знайомство: ситуація й наочність без сухого терміна; перше питання.',
  '2) Перша проба: проста дія з опорою, підказкою формату й розбором помилки.',
  '3) Закріплення: 2–3 різнорівневі задачі (`vars`/гра), підказки, пауза фіксації.',
  '4) Застосування: сюжетний виклик (точний ввід, пошук помилки, «на подумати»).',
].join('\n');

export const ANTI_SPOILER_RULE_BLOCK = [
  '=== MODULE: ANTI-SPOILER ===',
  '- Схеми й `inputPlaceholder` показують ЛИШЕ відоме/нейтральне (БЕЗ відповідей!); невідоме відкривається після розв’язку; приклад у теорії — з ІНШИМИ числами.',
].join('\n');

export const CAST_PROFILE_MODULE_BLOCK = [
  '=== MODULE: CAST ===',
  'Сформуй `characters[]` (імпортер читає `characters`/`avatars`, не `cast[]`). Унікальний `id` + власні файли:',
  '- `tier`: `main` (на весь предмет), `situational` (локація/практика), `episodic` (1 урок/задача).',
  '- Тон підтримки: наставник пояснює точніше, ровесник — простіше або просить переказати власними словами.',
  '- Поля: `id`, `name`, `tier`, `role`, `voiceStyle`, `visualBrief`, `moods:{idle,happy,think,warn}`.',
  '- Fallback: без аватара урок показує статичну іконку/кружечок із літерою.',
].join('\n');

export const RELICS_MODULE_BLOCK = [
  '=== MODULE: RELICS ===',
  'Опціональні пам’ятки `keepsakes[]` (не лише грамоти; без файлу працює автономний процедурний SVG):',
  '- Поля: `id`, `title`, `isKeyHallRelic` (`true` → Зала пам’яток), `visualPreset` (`tablet`|`scroll`|`poetry_sheet`|`medallion`|`compass`|`lens`|`leaf`|`blueprint`|`seal_stamp`|`archive_card`|`key_token`|`certificate`), `storyCaption`, `memoryRuleLine`, `excerptText?`.',
  '- Основа (процедурна/авторська) + накладні гендерно-нейтральні штампики: *«Точність»*, *«Витримка»*, *«Дослідження»*, *«Власна думка»*, *«Повторення»* + гравіювання.',
].join('\n');

export const ANSWER_FORMAT_RULES_BLOCK = [
  '=== MODULE: ANSWER-FORMATS ===',
  '- Задачі (`block_notebook_task`/`block_boss_challenge`): обов’язк.`correctAnswer` (для `vars` — `"{{ans}}"`; `expectedAnswer` — лише `microAnchors[].miniCheck`/`reflectionSummary.bonusQuestion`) + опц.`answerFormatHint`, `inputPlaceholder`(БЕЗ спойлера відповіді!), `answerUnit`(`°`,`см`,`грн`,`%`), `unitPolicy`(`template_outside`|`optional_strip`|`required_inline`).',
  '- `answerMode`: `value`|`multi_field` (`answerFields[]` `{id,expected,label?,unit?,kind?}`, `answerOrder`: `"unordered"|"ordered"`)|`expression`|`equation` (`expressionCheck`).',
  '- `depthMode`(`support`|`standard`|`challenge`); не-оцінюваний `reflectionSummary.thinkPrompt:{question}`.',
].join('\n');

export const PLANNED_LIGHT_WIDGETS_BLOCK = [
  '=== MODULE: LIGHT-TEXT-DIAGRAMS ===',
  'Спершу наявні `{{...}}` SVG-віджети з Шару 2; за потреби познач перспективні легкі схеми: `table_calc`, `bar_chart`, `line_plot`, `force_diagram`, `experiment_card`, `concept_bridge`, `geo_step_reveal` (дано → відкрито після розв’язку).',
].join('\n');

export const ASSET_MANIFEST_MODULE_BLOCK = [
  '=== MODULE: ASSET-MANIFEST ===',
  'Реєстр асетів і чеклист «Що підготувати далі»:',
  '- Персонажі (`assets/characters/<char-id>-<mood>.svg`): окремо під `char-id`, сітка **`2×2`** (tl=idle, tr=happy, bl=think, br=warn).',
  '- Пам’ятки (`assets/relics/<relic-id>.svg`): SVG або сітка **`2×2`** (`1..4`).',
  '- Креслення (`assets/diagrams/<id>.svg`): якщо мало віджета (з «Анти-спойлер»).',
  '- Фото/мапи (`assets/media/<id>.webp`): *«відкриті/вільні джерела або стилізована генерація»* + джерело.',
  '- Аудіо (`assets/audio/<id>.ogg`, опц.): базові звуки/TTS.',
  '- UI-грід (окремо від `2×2`): `1` в ряд (смартфон), `2×2` (планшет), `4` в ряд (ПК) + обов’язковість і fallback.',
].join('\n');

export const PIPELINE_SEQUENCE_GUIDE_BLOCK = [
  '=== MODULE: PIPELINE-GUIDE ===',
  '1) Курс: `[BIBLE]`+`[MASTER-KEYS]`+`[CAST]`+`[RELICS]`+`[MINIGAME-BIBLE]`+`[ASSET-MANIFEST]`.',
  '2) Урок: тема+`[4-STAGE-ARC]`+`[ANTI-SPOILER]`+`[INLINE-VISUALS]`+`[ANSWER-FORMATS]`.',
  '3) Міні-гра: `[GAME-BUILD-SPEC]`+`masterKeys`+(`README.md`+`tasks[]`), без уроку.',
  '4) Графіка: `2×2`, креслення й вільні джерела з `[ASSET-MANIFEST]`.',
].join('\n');

export function buildMinigameBibleModule(options: PromptComposeOptions): string {
  const resolvedDomain =
    options.subjectDomain || findEducationSubject(options.subject)?.domain;
  const contextEngines = getRecommendedEnginesForContext(
    options.gradeBand,
    options.subject,
    resolvedDomain,
    Boolean(options.includeLowerGradeEngines)
  );
  const selectedIds = options.selectedEngineIds || [];
  const chosenEngines =
    options.engineSelectionMode === 'all_for_subject'
      ? contextEngines
      : selectedIds.length > 0
      ? selectedIds
          .map(
            (id) =>
              contextEngines.find((e) => e.engineId === id) ||
              ENGINE_PROMPT_SPECS.find((e) => e.engineId === id)
          )
          .filter((e): e is NonNullable<typeof e> => Boolean(e))
      : contextEngines.slice(0, 3);
  const fallbackIds =
    options.engineSelectionMode !== 'all_for_subject' &&
    selectedIds.length > 0 &&
    chosenEngines.length < selectedIds.length
      ? selectedIds.filter((id) => !chosenEngines.some((e) => e.engineId === id))
      : [];

  const lines: string[] = [
    '=== MODULE: MINIGAME-BIBLE ===',
    'ВІДОКРЕМЛЕНА біблія міні-ігор (без тексту уроків):',
    '- Обери: **вбудований системний рушій** (`engineId` + `engineConfig`) або **окрема гра** `games/<id>/` (`index.html`+`README.md`, черга в `games/README.md`).',
    '- `README.md`: `engineId`, навичка, `COMBINE_INIT.config`, `roundsLog[]`, `reflectionSummary`, клавіатура (`int`|`decimal`|`signed`|`fraction`|`pair`), палітра, `characterId`.',
    '- `tasks[]` (діапазони, дистрактори, підказки), `Freeze & Confirm`, сітка `1`/`2×2`/`4`, `Підтвердити`/`Підказка`.',
  ];

  if (chosenEngines.length > 0 || fallbackIds.length > 0) {
    lines.push(
      selectedIds.length > 0 && options.engineSelectionMode !== 'all_for_subject'
        ? 'Обрані вбудовані рушії:'
        : 'Вбудовані рушії предмета:'
    );
    for (const eng of chosenEngines) {
      const schema = getEngineParameterSchema(eng.engineId);
      const userParamKeys = options.selectedEngineParamKeys?.[eng.engineId];
      const paramKeys =
        userParamKeys && userParamKeys.length > 0
          ? userParamKeys
          : schema?.params.slice(0, 2).map((p) => p.key) || [];
      const formatted =
        paramKeys.length > 0 ? formatEngineParamsForPrompt(eng.engineId, paramKeys, 4) : '';
      lines.push(`- "${eng.engineId}" (${eng.title})${formatted ? ` [${formatted}]` : ''}`);
    }
    for (const id of fallbackIds) {
      lines.push(`- "${id}"`);
    }
  }

  return lines.join('\n');
}

function getContextHeader(options: PromptComposeOptions): {
  gradeLabel: string;
  subjectDisplay: string;
  metaParts: string[];
} {
  const gradeMeta =
    GRADE_BAND_OPTIONS.find((g) => g.id === options.gradeBand) || GRADE_BAND_OPTIONS[1];
  const subjectMeta =
    PROMPT_SUBJECT_OPTIONS.find((s) => s.id === options.subject) || PROMPT_SUBJECT_OPTIONS[0];
  const customSubjectName = options.customSubjectLabel?.trim();
  const isCustomSubject = options.subject === 'custom' || Boolean(customSubjectName);
  const subjectDisplay =
    isCustomSubject && customSubjectName ? `✨ ${customSubjectName}` : subjectMeta.label;
  const metaParts = [
    options.bookTitle?.trim() ? `Курс/книга: «${options.bookTitle.trim()}»` : '',
    options.authorLabel?.trim() ? `Автор: ${options.authorLabel.trim()}` : '',
    options.lessonTitle?.trim() ? `Теми/обсяг: «${options.lessonTitle.trim()}»` : '',
  ].filter(Boolean);
  return { gradeLabel: gradeMeta.label, subjectDisplay, metaParts };
}

/**
 * Compact Stage 1 pipeline prompt: generates Course Bible + masterKeys + cast + relics +
 * decoupled mini-game bible + categorized asset manifest (without dumping all YAML block schemas).
 */
export function composeCourseBlueprintPrompt(
  options: PromptComposeOptions
): ComposedPromptResult {
  const { gradeLabel, subjectDisplay, metaParts } = getContextHeader(options);
  const formatLine =
    options.outputFormat === 'json'
      ? 'Формат: ОДИН чистий валідний JSON (`{"courseCanon","masterKeys","characters","keepsakes","minigameBible","assetManifest"}`) — план для Фази 2 (не авто-імпорт уроку).'
      : 'БЕЗ повного YAML уроків — план і реєстри для Фази 2 (не авто-імпорт).';

  const sections: string[] = [
    ...(options.includePlatformConceptIntro !== false ? [PLATFORM_CONCEPT_INTRO_BLOCK, ''] : []),
    `# ФАЗА 1: БІБЛІЯ КУРСУ, MASTER-KEYS І ПЛАН (${gradeLabel} · ${subjectDisplay})`,
    ...(metaParts.length > 0 ? [metaParts.join(' · ')] : []),
    formatLine,
    '',
    '=== MODULE: BIBLE ===',
    '- Світ, арка, карта тем (навичка, життєвий місток, рушій/гра, 4 кроки без жаргону), межі чисел.',
    '',
    MASTER_KEYS_CONTRACT_BLOCK,
  ];

  if (options.includeCastProfile !== false) {
    sections.push('', CAST_PROFILE_MODULE_BLOCK);
  }
  if (options.includeRelicsModule !== false) {
    sections.push('', RELICS_MODULE_BLOCK);
  }
  if (options.includeAntiSpoilerRule !== false) {
    sections.push('', ANTI_SPOILER_RULE_BLOCK);
  }
  if (options.includeMinigameBible !== false) {
    sections.push('', buildMinigameBibleModule(options));
  }
  if (options.includeAssetManifest !== false) {
    sections.push('', ASSET_MANIFEST_MODULE_BLOCK);
  }
  if (options.includePipelineGuide !== false) {
    sections.push('', PIPELINE_SEQUENCE_GUIDE_BLOCK);
  }
  if (options.includeFourStageArc) {
    sections.push('', FOUR_STAGE_LEARNING_ARC_BLOCK);
  }
  if (options.includeAnswerFormatRules) {
    sections.push('', ANSWER_FORMAT_RULES_BLOCK);
  }
  if (options.includePlannedWidgetsGuide) {
    sections.push('', PLANNED_LIGHT_WIDGETS_BLOCK);
  }
  if (options.includeVarsAndProfiles) {
    sections.push(
      '',
      '- Врахуй для уроків Фази 2: DAG `vars` (`randInt(a,b)`, `pick(a,b)` без `[]` чи `{pick:[]}`, без `Math.floor`, + `correctAnswer:"{{ans}}"`), `difficultyProfiles` та `invariants`.'
    );
  }
  if (options.includeAntiGuessing) {
    sections.push(
      '',
      '- Анти-вгадування для Фази 2: 3–4 опції або точне поле вводу, `conceptId`, `diagnosticTraps`, `distractorSpecs`.'
    );
  }
  if (options.includeComplexityVariation) {
    sections.push(
      '',
      '- Рівні складності: `scaffold` → `core` → `extension`, варіація чисел і контекстів.'
    );
  }
  if (options.includeMicroAnchors) {
    sections.push(
      '',
      '- Мікро-картки повторення: `microAnchors[]` (1 картка = 1–2 тези, `associativeHook`).'
    );
  }
  if (options.includePedagogicalBridge === true) {
    sections.push(
      '',
      '- Педагогічний місток: заклади у карті кожної теми `teacherHook` і `familyMission`.'
    );
  }

  const promptText = sections.join('\n');
  return {
    promptText,
    lineCount: promptText.split('\n').length,
    charCount: promptText.length,
    estimatedTokens: estimatePromptTokens(promptText),
    includedBlockTypes: [],
    includedWidgetIds: [],
    includedEngineIds:
      options.engineSelectionMode === 'all_for_subject'
        ? getRecommendedEnginesForContext(
            options.gradeBand,
            options.subject,
            options.subjectDomain || findEducationSubject(options.subject)?.domain,
            Boolean(options.includeLowerGradeEngines)
          ).map((e) => e.engineId)
        : options.selectedEngineIds || [],
  };
}

/**
 * Ultra-compact asset-only prompt for generating character packs, keepsakes,
 * and categorized 2x2 asset manifests.
 */
export function composeCastAndRelicsPrompt(
  options: PromptComposeOptions
): ComposedPromptResult {
  const { gradeLabel, subjectDisplay, metaParts } = getContextHeader(options);
  const formatLine =
    options.outputFormat === 'json'
      ? 'Сформуй ОДИН чистий валідний JSON (`{"characters":[...],"keepsakes":[...],"assetManifest":[...]}` без прози, коментарів і хвостових ком) — довідка для наступного етапу (не авто-імпорт уроку) + чеклист генерації `2×2`.'
      : options.outputFormat === 'yaml'
      ? 'Сформуй компактний YAML (`characters:`, `keepsakes:`, `assetManifest:`) — план для наступного етапу (не авто-імпорт уроку) та чеклист генерації `2×2`.'
      : 'Сформуй компактний JSON (`characters[]`, `keepsakes[]`, план — не авто-імпорт уроку) та список завдань для графіки `2×2`.';

  const sections: string[] = [
    `# ПАКЕТ ПЕРСОНАЖІВ, ПАМ’ЯТОК І РЕЄСТРУ АСЕТІВ (${gradeLabel} · ${subjectDisplay})`,
    ...(metaParts.length > 0 ? [metaParts.join(' · ')] : []),
    formatLine,
    '',
    CAST_PROFILE_MODULE_BLOCK,
    '',
    RELICS_MODULE_BLOCK,
    '',
    ASSET_MANIFEST_MODULE_BLOCK,
  ];

  const promptText = sections.join('\n');
  return {
    promptText,
    lineCount: promptText.split('\n').length,
    charCount: promptText.length,
    estimatedTokens: estimatePromptTokens(promptText),
    includedBlockTypes: [],
    includedWidgetIds: [],
    includedEngineIds: [],
  };
}
