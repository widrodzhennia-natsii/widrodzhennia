import {
  formatEngineParamsForPrompt,
  getEngineParameterSchema,
} from './engineParameterSchemas';
import {
  GRADE_BAND_OPTIONS,
  PROMPT_SUBJECT_OPTIONS,
  getRecommendedEnginesForContext,
} from './promptTagRegistry';
import type { ComposedPromptResult, PromptComposeOptions } from './promptSpecHelpers';
import { PLATFORM_CONCEPT_INTRO_BLOCK, estimatePromptTokens } from './promptSpecHelpers';
import { findEducationSubject } from '../../../core/curriculum/educationSubjectCatalog';

export const MASTER_KEYS_CONTRACT_BLOCK = [
  '=== MODULE: MASTER-KEYS ===',
  'Паспорт `masterKeys` — наскрізний міст між біблією, уроками й іграми (1 або кілька ШІ):',
  '- `subjectVector` (зв’язок із життям/PISA), `numericAndConceptBounds` (межі класу), `antiSpoilerRules`.',
  '- `toneAndInclusivity`: підтримка + гендерно-нейтральна мова (замість «дослідник/переможець/упорався» — «Дослідження», «Мої дослідження», «Точність», «Витримка», «Вдалося»).',
  '- `visualBudgetAndPalette`: `combine_theme` як база, спокійна `game_native` без неону.',
  '- `castAndRelicIds`: унікальний `id` для кожного персонажа (`rumb`, `kiki-monkey` — окремі файли!); один виклик `COMBINE_INIT.characters[id]`, fallback — кружечок із літерою.',
].join('\n');

export const FOUR_STAGE_LEARNING_ARC_BLOCK = [
  '=== MODULE: 4-STAGE-ARC ===',
  'Прихована 4-стадійна спіраль (ЗАБОРОНЕНО називати ці методичні/психологічні стадії учню!):',
  '1) Знайомство: жива ситуація й наочність без сухого терміна наперед; чітке перше запитання.',
  '2) Перша проба: проста дія з опорою, підказкою формату й м’яким розбором типової помилки.',
  '3) Закріплення: 2–3 різнорівневі задачі (`vars`/міні-гра), підказки, пауза фіксації результату.',
  '4) Застосування: сюжетний виклик без прямих підказок (точний ввід, пошук помилки, «на подумати»).',
].join('\n');

export const ANTI_SPOILER_RULE_BLOCK = [
  '=== MODULE: ANTI-SPOILER ===',
  '- Схеми й креслення показують ЛИШЕ відоме з умови (без шуканих розмірів, кутів, відповідей).',
  '- Невідоме відкривається лише після обчислення; крок N не розкриває відповідь/формулу кроку N+1.',
  '- Розібраний приклад у теорії має ІНШІ числа, ніж перевірочні задачі.',
].join('\n');

export const CAST_PROFILE_MODULE_BLOCK = [
  '=== MODULE: CAST ===',
  'Сформуй `subject.yaml -> cast[]`. Кожен персонаж має унікальний `id` і власні файли (людина ≠ тварина ≠ прилад):',
  '- `tier`: `main` (на весь предмет), `situational` (локація/практика), `episodic` (1 урок/задача).',
  '- Тон підтримки: наставник пояснює точніше, ровесник — простіше або просить переказати власними словами.',
  '- Поля: `id`, `name`, `tier`, `role`, `voiceStyle`, `visualBrief`, `moods:{idle,happy,think,warn}`.',
  '- Fallback: без аватара урок показує статичну іконку/кружечок із літерою.',
].join('\n');

export const RELICS_MODULE_BLOCK = [
  '=== MODULE: RELICS ===',
  'Опціональні пам’ятки `keepsakes[]` (не лише кубки/грамоти!): дощечка (історія), аркуш поезії/цитати (література), лінза/креслення (STEM).',
  '- Поля: `id`, `title`, `isKeyHallRelic` (`true` → Зала пам’яток), `visualPreset` (`tablet`|`scroll`|`poetry_sheet`|`medallion`|`compass`|`lens`|`leaf`|`blueprint`), `storyCaption`, `memoryRuleLine`, `excerptText?`.',
  '- Базовий артефакт + накладні гендерно-нейтральні штампики: *«Точність»*, *«Витримка»*, *«Дослідження»*, *«Власна думка»*, *«Повторення»* + гравіювання (дата/факт/коментар).',
].join('\n');

export const ANSWER_FORMAT_RULES_BLOCK = [
  '=== MODULE: ANSWER-FORMATS ===',
  '- Сумісність: лишай валідний `expectedAnswer` + опціональні `answerFormatHint`, `inputPlaceholder` (підпис усередині поля, зникає при вводі), `answerUnit` (`°`, `см`, `грн`, `%`).',
  '- Кілька значень: `answerFields[]` + `answerOrder: "unordered" | "ordered"`.',
  '- Рівні глибини: `depthMode` (`support` / `standard` / `challenge`); без оцінки — опц. `thinkPrompt` (думка в нотатки).',
].join('\n');

export const PLANNED_LIGHT_WIDGETS_BLOCK = [
  '=== MODULE: LIGHT-TEXT-DIAGRAMS ===',
  'Спершу наявні `{{...}}` SVG-віджети з Шару 2; за потреби познач перспективні легкі схеми: `table_calc`, `bar_chart`, `line_plot`, `force_diagram`, `experiment_card`, `concept_bridge`, `geo_step_reveal` (дано → відкрито після розв’язку).',
].join('\n');

export const ASSET_MANIFEST_MODULE_BLOCK = [
  '=== MODULE: ASSET-MANIFEST ===',
  'Додай реєстр асетів і пріоритетний чеклист «Що підготувати далі»:',
  '- Персонажі (`assets/characters/<char-id>-<mood>.svg`): окремо під `char-id`, пакетна сітка генерації **`2×2`** (tl=idle, tr=happy, bl=think, br=warn).',
  '- Пам’ятки (`assets/relics/<relic-id>.svg`): SVG або сітка **`2×2`** (індекси `1..4`).',
  '- Креслення (`assets/diagrams/<id>.svg`): лише якщо мало текстового віджета (з «Анти-спойлер»).',
  '- Історичні фото/мапи (`assets/media/<id>.webp`): помічай *«відкриті/вільні джерела або стилізована генерація»* + джерело.',
  '- Аудіо (`assets/audio/<id>.ogg`, опц.): спершу базові звуки/TTS.',
  '- Розрізняй сітку генерації (`2×2`) та адаптивний UI-грід: `1` в ряд (смартфон), `2×2` (планшет), `4` в ряд (ПК). Вкажи обов’язковість і fallback.',
].join('\n');

export const PIPELINE_SEQUENCE_GUIDE_BLOCK = [
  '=== MODULE: PIPELINE-GUIDE ===',
  '1) Курс: `[BIBLE]`+`[MASTER-KEYS]`+`[CAST]`+`[RELICS]`+`[MINIGAME-BIBLE]`+`[ASSET-MANIFEST]`.',
  '2) Урок: тема з біблії+`[4-STAGE-ARC]`+`[ANTI-SPOILER]`+`[INLINE-VISUALS]`+`[ANSWER-FORMATS]`.',
  '3) Міні-гра (мало токенів): `[GAME-BUILD-SPEC]`+`masterKeys`+картка (`README.md`+`tasks[]`), БЕЗ усього уроку.',
  '4) Графіка: позиції `2×2`, креслення й вільні джерела з `[ASSET-MANIFEST]`.',
].join('\n');

export function buildMinigameBibleModule(options: PromptComposeOptions): string {
  const resolvedDomain =
    options.subjectDomain || findEducationSubject(options.subject)?.domain;
  const recommended = getRecommendedEnginesForContext(
    options.gradeBand,
    options.subject,
    resolvedDomain,
    Boolean(options.includeLowerGradeEngines)
  ).slice(0, 3);

  const lines: string[] = [
    '=== MODULE: MINIGAME-BIBLE ===',
    'ВІДОКРЕМЛЕНА біблія міні-ігор (без тексту уроків):',
    '- Обери: **вбудований системний рушій** (`engineId` + `engineConfig`) або **окрема гра** `games/<id>/` (`index.html`+`README.md`, черга в `games/README.md`).',
    '- `README.md`: `engineId`, навичка, `COMBINE_INIT.config`, `roundsLog[]`, `reflectionSummary`, клавіатура (`int`|`decimal`|`signed`|`fraction`|`pair`), палітра, `characterId`.',
    '- `tasks[]` (діапазони, дистрактори, підказки), `Freeze & Confirm`, сітка `1`/`2×2`/`4`, `Підтвердити`/`Підказка`.',
  ];

  if (recommended.length > 0) {
    lines.push('Вбудовані рушії предмета:');
    for (const eng of recommended) {
      const schema = getEngineParameterSchema(eng.engineId);
      const paramKeys = schema?.params.slice(0, 2).map((p) => p.key) || [];
      const formatted =
        paramKeys.length > 0 ? formatEngineParamsForPrompt(eng.engineId, paramKeys, 2) : '';
      lines.push(`- "${eng.engineId}" (${eng.title})${formatted ? ` [${formatted}]` : ''}`);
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
  const sections: string[] = [
    ...(options.includePlatformConceptIntro !== false ? [PLATFORM_CONCEPT_INTRO_BLOCK, ''] : []),
    `# ФАЗА 1: БІБЛІЯ КУРСУ, MASTER-KEYS І ПЛАН (${gradeLabel} · ${subjectDisplay})`,
    ...(metaParts.length > 0 ? [metaParts.join(' · ')] : []),
    'БЕЗ повного YAML уроків — лише канон, ключі й реєстри для Фази 2.',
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

/**
 * Ultra-compact asset-only prompt for generating character packs, keepsakes,
 * and categorized 2x2 asset manifests for `subject.yaml`.
 */
export function composeCastAndRelicsPrompt(
  options: PromptComposeOptions
): ComposedPromptResult {
  const { gradeLabel, subjectDisplay, metaParts } = getContextHeader(options);
  const sections: string[] = [
    `# ПАКЕТ ПЕРСОНАЖІВ, ПАМ’ЯТОК І РЕЄСТРУ АСЕТІВ (${gradeLabel} · ${subjectDisplay})`,
    ...(metaParts.length > 0 ? [metaParts.join(' · ')] : []),
    'Сформуй компактний JSON/YAML під `subject.yaml` (`cast[]`, `keepsakes[]`) та готовий список завдань для пакетної генерації графіки `2×2`.',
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
