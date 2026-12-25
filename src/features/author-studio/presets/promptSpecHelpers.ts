import {
  CanonicalBlockSpec,
  CurriculumProfileId,
  GradeBandId,
  PromptSubjectId,
} from './promptTagRegistry';
import { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';

export type PromptOutputFormat = 'json' | 'yaml' | 'shorthand';
export type DevelopmentalPromptMode =
  | 'none'
  | 'developmental'
  | 'life_cartridge'
  | 'external_game';
export type PedagogicalFocusId =
  | 'balanced'
  | 'explain'
  | 'practice'
  | 'error_audit'
  | 'assessment'
  | 'quest';

export const PEDAGOGICAL_FOCUS_OPTIONS: Array<{
  id: PedagogicalFocusId;
  label: string;
  promptHint: string;
}> = [
  {
    id: 'balanced',
    label: 'Універсальний урок (пояснення + практика)',
    promptHint: 'Поєднай мотиваційний старт, наочне правило, 2–3 тренувальні задачі й короткий підсумок.',
  },
  {
    id: 'explain',
    label: 'Пояснення нової теми',
    promptHint: 'Зроби акцент на зрозумілій теорії, діалозі, наочних SVG-схемах та перевірці базового розуміння.',
  },
  {
    id: 'practice',
    label: 'Тренування задач і навичок',
    promptHint: 'Зосередься на серії різнотипних практичних вправ і симуляторів із покроковими підказками.',
  },
  {
    id: 'error_audit',
    label: 'Пошук і розбір типових помилок',
    promptHint: 'Обов’язково включи block_logic_review, пастки типових помилок (diagnosticTraps) та критичний аналіз.',
  },
  {
    id: 'assessment',
    label: 'Контрольна перевірка знань',
    promptHint: 'Побудуй урок як діагностику: точні питання без підказок у тексті умови та фінальний виклик.',
  },
  {
    id: 'quest',
    label: 'Ігровий сюжетний квест',
    promptHint: 'Пов’яжи кроки наскрізною історією через діалоги, розвилку рішень та інтерактивний тренажер.',
  },
];

export type EngineSelectionMode = 'manual' | 'all_for_subject';
export type PromptScopeMode = 'lesson' | 'book';
export type PromptNarrativeMode = 'practical' | 'combined' | 'story_bible';
export type ExternalGameTier = 'micro_arcade' | 'featured_boss';

export const NARRATIVE_MODE_OPTIONS: Array<{
  id: PromptNarrativeMode;
  label: string;
  promptHint: string;
}> = [
  {
    id: 'practical',
    label: 'Без сюжету (теорія + практика)',
    promptHint:
      'Чистий предметний виклад без персонажів/діалогів: факт, правило з SVG-схемою, різнорівневі задачі й тренажер.',
  },
  {
    id: 'combined',
    label: 'Комбінований (рамка + практика)',
    promptHint:
      'Коротка вступна репліка/кейс (1–2 речення), стисле правило та серія практичних вправ.',
  },
  {
    id: 'story_bible',
    label: 'Сюжетний квест + Біблія курсу',
    promptHint:
      'Канон BIBLE: 2–4 персонажі (id, роль, аватар), межі чисел класу, зв’язна арка без обрізаних глав.',
  },
];

export const PLATFORM_CONCEPT_INTRO_BLOCK = [
  '# ПРО ПЛАТФОРМУ «ВІДРОДЖЕННЯ НАЦІЇ — НАВЧАЛЬНИЙ ПРОСТІР»',
  'Модульна українська платформа (1–12 кл.): навчання як дія й дослідження, а не зазубрювання:',
  '- Жива історія замість «стіни номерів»: короткі тези (1–2 думки) + діалог, SVG-схема, `vars` чи доречний симулятор.',
  '- Підтримка й нейрокомфорт: діагностика помилок, м’які підказки, `support`/`standard`/`challenge`, гендерно-нейтральні відзнаки (без «дослідник/переможець»), офлайн, Ч/Б-режим.',
  '- Зміст важливіший за ефекти; розширені теги (аватари, `storyContext`, `thinkPrompt`, пам’ятки) суворо опціональні.',
  '- Зв’язок із життям і мотивація «за науку»: побутова/фінансова грамотність (PISA+), лабораторії за реальні знання.',
].join('\n');

export type PromptPipelineStage = 'standard' | 'course_blueprint' | 'cast_pack';

export type WellbeingPromptMode = 'in_scenario' | 'tagged_companion' | 'system_auto';

export interface PromptComposeOptions {
  promptScope?: PromptScopeMode;
  outputPipelineStage?: PromptPipelineStage;
  gradeBand: GradeBandId;
  exactGrade?: number;
  curriculumProfile?: CurriculumProfileId;
  curriculumProfiles?: CurriculumProfileId[];
  preferredAmbientPresetIds?: string[];
  subject: PromptSubjectId;
  outputFormat: PromptOutputFormat;
  selectedEngineIds: string[];
  engineSelectionMode?: EngineSelectionMode;
  includeLowerGradeEngines?: boolean;
  includeAllInlinesWithHints?: boolean;
  includeComplexityVariation?: boolean;
  includePlatformConceptIntro?: boolean;
  includeFourStageArc?: boolean;
  includeAntiSpoilerRule?: boolean;
  includeCastProfile?: boolean;
  includeRelicsModule?: boolean;
  includeAnswerFormatRules?: boolean;
  includeMinigameBible?: boolean;
  includeAssetManifest?: boolean;
  includePlannedWidgetsGuide?: boolean;
  includePipelineGuide?: boolean;
  includeDetailedPsychology?: boolean;
  includeVisualTaxonomyGuide?: boolean;
  includeOutputSequenceGuide?: boolean;
  includeCourseBlueprintSection?: boolean;
  includeMinigameIntegrationSpec?: boolean;
  includeVarsAndProfiles: boolean;
  includeAntiGuessing: boolean;
  includePedagogicalBridge: boolean;
  developmentalMode: DevelopmentalPromptMode;
  wellbeingMode?: WellbeingPromptMode;
  emitCompanionDevPack?: boolean;
  includeFewShot: boolean;
  includeMicroAnchors?: boolean;
  customSubjectLabel?: string;
  subjectDomain?: EducationDomainId;
  bookTitle?: string;
  authorLabel?: string;
  lessonTitle?: string;
  pedagogicalFocus?: PedagogicalFocusId;
  narrativeMode?: PromptNarrativeMode;
  includeStoryFrame?: boolean;
  includeDialogueBlocks?: boolean;
  includeCourseCanon?: boolean;
  purePracticeNoStory?: boolean;
  externalGameTier?: ExternalGameTier;
  selectedBlockTypes?: string[];
  selectedInlineTagIds?: string[];
  selectedWidgetIds?: string[];
  showAllBaseInlinesAndWidgets?: boolean;
  allowUnlimitedEngines?: boolean;
  selectedEngineParamKeys?: Record<string, string[]>;
}

export interface ComposedPromptResult {
  promptText: string;
  lineCount: number;
  charCount: number;
  estimatedTokens: number;
  includedBlockTypes: string[];
  includedWidgetIds: string[];
  includedEngineIds: string[];
}

export type PromptPresetGroup = 'import_json' | 'planning' | 'special_contour';

export interface PromptPresetDefinition {
  id: string;
  group: PromptPresetGroup;
  label: string;
  description: string;
  apply: (base: PromptComposeOptions) => PromptComposeOptions;
}

const CLEAN_OPTIONAL_MODULES: Partial<PromptComposeOptions> = {
  includePlatformConceptIntro: false,
  includeDetailedPsychology: false,
  includeOutputSequenceGuide: false,
  includeCourseBlueprintSection: false,
  includeVisualTaxonomyGuide: false,
  includeFourStageArc: false,
  includeAntiSpoilerRule: false,
  includeAnswerFormatRules: false,
  includeCastProfile: false,
  includeRelicsModule: false,
  includePlannedWidgetsGuide: false,
  includeMinigameBible: false,
  includeMinigameIntegrationSpec: false,
  includeAssetManifest: false,
  includePipelineGuide: false,
  includeComplexityVariation: false,
  includeMicroAnchors: false,
  allowUnlimitedEngines: false,
  emitCompanionDevPack: false,
  selectedBlockTypes: undefined,
  selectedWidgetIds: undefined,
  selectedInlineTagIds: undefined,
  selectedEngineParamKeys: undefined,
};

export function getRecommendedScopePatch(scope: PromptScopeMode): Partial<PromptComposeOptions> {
  if (scope === 'book') {
    return {
      promptScope: 'book',
      allowUnlimitedEngines: true,
      includeCourseCanon: true,
      includeOutputSequenceGuide: true,
      includeCourseBlueprintSection: true,
      includeCastProfile: true,
      includeRelicsModule: true,
      includeMinigameBible: true,
      includeAssetManifest: true,
      includePedagogicalBridge: true,
      includeAnswerFormatRules: true,
    };
  }
  return {
    promptScope: 'lesson',
    allowUnlimitedEngines: false,
    includeCourseCanon: false,
    includeOutputSequenceGuide: false,
    includeCourseBlueprintSection: false,
    includeCastProfile: false,
    includeRelicsModule: false,
    includeMinigameBible: false,
    includeMinigameIntegrationSpec: false,
    includeAssetManifest: false,
    includePipelineGuide: false,
  };
}

export const PROMPT_PRESETS: PromptPresetDefinition[] = [
  {
    id: 'basic_no_engines',
    group: 'import_json',
    label: '📘 Базовий урок без рушіїв',
    description: 'Мінімум токенів: факт, теорія, тест, чернетка та пауза.',
    apply: (base) => ({
      ...base,
      ...CLEAN_OPTIONAL_MODULES,
      promptScope: 'lesson',
      outputPipelineStage: 'standard',
      outputFormat: 'json',
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      includeAllInlinesWithHints: true,
      developmentalMode: 'none',
      wellbeingMode: 'system_auto',
      includeFewShot: false,
    }),
  },
  {
    id: 'stem_with_simulator',
    group: 'import_json',
    label: '🧪 STEM-урок із 1 симулятором + змінні',
    description: 'Точна схема 1 рушія, варіативні числа та профілі складності.',
    apply: (base) => ({
      ...base,
      ...CLEAN_OPTIONAL_MODULES,
      promptScope: 'lesson',
      outputPipelineStage: 'standard',
      subject: base.subject === 'all' ? 'math' : base.subject,
      outputFormat: 'json',
      selectedEngineIds:
        base.gradeBand === '1-4'
          ? ['multiplication-array-lab']
          : base.gradeBand === '7-9'
          ? ['coordinate-plane']
          : base.gradeBand === '10-12'
          ? ['matrix-determinant-lab']
          : ['fraction-slicer'],
      includeVarsAndProfiles: true,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    }),
  },
  {
    id: 'language_ortho',
    group: 'import_json',
    label: '📖 Мовний практикум з орфограмами',
    description: 'Українська мова / література: морфеми, орфограми, пропуски і розбір речень.',
    apply: (base) => ({
      ...base,
      ...CLEAN_OPTIONAL_MODULES,
      promptScope: 'lesson',
      outputPipelineStage: 'standard',
      subject: 'ukrainian',
      outputFormat: 'json',
      selectedEngineIds: ['morpheme-syntax-builder'],
      includeVarsAndProfiles: false,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    }),
  },
  {
    id: 'critical_branching',
    group: 'import_json',
    label: '🔍 Критичне мислення та дилема',
    description: 'Детектор маніпуляцій, пошук помилок та розгалужене дерево рішень.',
    apply: (base) => ({
      ...base,
      ...CLEAN_OPTIONAL_MODULES,
      promptScope: 'lesson',
      outputPipelineStage: 'standard',
      gradeBand: base.gradeBand === '1-4' ? '5-6' : base.gradeBand,
      subject: base.subject === 'all' ? 'cybersecurity' : base.subject,
      outputFormat: 'json',
      selectedEngineIds: ['data-manipulator-xray'],
      includeVarsAndProfiles: false,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    }),
  },
  {
    id: 'developmental_pack',
    group: 'special_contour',
    label: '🌿 Позапрограмний пакет (паузи / кейси)',
    description: 'Ізольований контур для /content/developmental/ або /content/life-cartridges/.',
    apply: (base) => ({
      ...base,
      outputPipelineStage: 'standard',
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      developmentalMode: 'developmental',
      includeFewShot: false,
    }),
  },
  {
    id: 'external_canvas_game',
    group: 'special_contour',
    label: '🎮 Стороння гра (HTML5 / порт)',
    description: 'Автономна canvas-гра для браузера, яка одразу готова до тем і перенесення в проєкт.',
    apply: (base) => ({
      ...base,
      outputPipelineStage: 'standard',
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      developmentalMode: 'external_game',
      includeFewShot: false,
    }),
  },
  {
    id: 'new_subject_blueprint',
    group: 'planning',
    label: '🗺️ Новий предмет: біблія + ігри + асети',
    description: 'Фаза 1 (планувальний JSON, не урок): біблія курсу, masterKeys, персонажі, пам’ятки, ігри й реєстр асетів.',
    apply: (base) => ({
      ...base,
      promptScope: 'book',
      outputPipelineStage: 'course_blueprint',
      outputFormat: 'json',
      developmentalMode: 'none',
      narrativeMode: 'story_bible',
      includeStoryFrame: true,
      includeDialogueBlocks: true,
      includeCourseCanon: true,
      purePracticeNoStory: false,
      selectedEngineIds: [],
      includePlatformConceptIntro: true,
      includeCastProfile: true,
      includeRelicsModule: true,
      includeAntiSpoilerRule: true,
      includeMinigameBible: true,
      includeAssetManifest: true,
      includePipelineGuide: true,
      includeFewShot: false,
    }),
  },
  {
    id: 'story_lesson_4stage',
    group: 'import_json',
    label: '✨ Сюжетний урок (4 кроки + анти-спойлер)',
    description: 'Урок із прихованою 4-стадійною подачею, правилом анти-спойлера та чіткими форматами відповідей.',
    apply: (base) => ({
      ...base,
      promptScope: 'lesson',
      outputPipelineStage: 'standard',
      outputFormat: 'json',
      developmentalMode: 'none',
      narrativeMode: 'combined',
      includeStoryFrame: true,
      includeDialogueBlocks: true,
      includeCourseCanon: false,
      purePracticeNoStory: false,
      includeFourStageArc: true,
      includeAntiSpoilerRule: true,
      includeAnswerFormatRules: true,
      includeAntiGuessing: true,
      includeVarsAndProfiles: true,
      includePedagogicalBridge: true,
      includeFewShot: false,
    }),
  },
  {
    id: 'cast_and_relics_pack',
    group: 'planning',
    label: '🎭 Персонажі, пам’ятки й сітка 2×2',
    description: 'Компактний пакет characters[]/keepsakes[] і чеклист пакетної графіки 2×2.',
    apply: (base) => ({
      ...base,
      outputPipelineStage: 'cast_pack',
      outputFormat: 'json',
      developmentalMode: 'none',
      selectedEngineIds: [],
      includeCastProfile: true,
      includeRelicsModule: true,
      includeAssetManifest: true,
      includeFewShot: false,
    }),
  },
  {
    id: 'full_book_stream',
    group: 'import_json',
    label: '📚 Повний потік книги (усе в 1 промт)',
    description:
      'Цілісний набірний промт: концепція, розгорнута психологія, послідовність видачі JSON, біблія, персонажі, ілюстрації/креслення, уроки, контракт міні-ігор і реєстр асетів.',
    apply: (base) => ({
      ...base,
      promptScope: 'book',
      outputPipelineStage: 'standard',
      outputFormat: 'json',
      developmentalMode: 'none',
      includeStoryFrame: true,
      includeDialogueBlocks: true,
      includeCourseCanon: true,
      purePracticeNoStory: false,
      allowUnlimitedEngines: true,
      includePlatformConceptIntro: true,
      includeDetailedPsychology: true,
      includeOutputSequenceGuide: true,
      includeCourseBlueprintSection: true,
      includeVisualTaxonomyGuide: true,
      includeAntiSpoilerRule: true,
      includeCastProfile: true,
      includeRelicsModule: true,
      includeAnswerFormatRules: true,
      includeVarsAndProfiles: true,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      includeMicroAnchors: true,
      includeComplexityVariation: true,
      includeAllInlinesWithHints: true,
      includeMinigameBible: true,
      includeMinigameIntegrationSpec: true,
      includeAssetManifest: true,
      includeFewShot: false,
    }),
  },
];

export function estimatePromptTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 3.7));
}

export function selectBlocksForLayer1(
  allowed: CanonicalBlockSpec[],
  selectedEngineCount: number,
  selectedBlockTypes?: string[]
): CanonicalBlockSpec[] {
  const coreOrder = [
    'block_anchor_fact',
    'block_dialogue',
    'block_theory_rule',
    'block_recognition_quiz',
    'block_notebook_task',
    'block_cloze_fill',
    'block_matching_pairs',
    'block_text_marking',
    'block_ordering_sequence',
    'block_logic_review',
    'block_bias_detector',
    'block_branching_decision',
    'block_somatic_pause',
    'block_boss_challenge',
  ];

  const hasCustomSelection = Boolean(selectedBlockTypes && selectedBlockTypes.length > 0);
  const customSet = new Set(selectedBlockTypes || []);

  const filtered = allowed.filter((b) => {
    if (b.type === 'block_interactive_sandbox') {
      return selectedEngineCount > 0;
    }
    if (hasCustomSelection) {
      return customSet.has(b.type);
    }
    return true;
  });

  const finalList =
    filtered.length > 0
      ? filtered
      : allowed.filter((b) => b.type !== 'block_interactive_sandbox' || selectedEngineCount > 0);

  return [...finalList].sort((a, b) => {
    const ia = coreOrder.indexOf(a.type);
    const ib = coreOrder.indexOf(b.type);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

export function composeDevelopmentalPrompt(
  mode: 'developmental' | 'life_cartridge',
  gradeBand: GradeBandId,
  lessonTitle?: string,
  includePlatformConceptIntro = false,
  outputFormat: PromptOutputFormat = 'json'
): ComposedPromptResult {
  const isLife = mode === 'life_cartridge';
  const useJson = outputFormat === 'json';
  const packId = isLife ? 'life-case-custom' : 'dev-pause-custom';
  const packTitle = lessonTitle?.trim() || 'Назва пакета';

  const jsonPayload = isLife
    ? {
        packId,
        packTitle,
        packType: mode,
        domain: 'law',
        cases: [
          {
            id: 'case-1',
            title: 'Назва життєвої ситуації',
            situation: 'Короткий опис реального виклику (2–3 речення).',
            question: 'Який крок є безпечним і законним?',
            options: [
              { text: 'Правильний алгоритм дій', isCorrect: true, feedback: 'Пояснення.' },
              { text: 'Ризикований варіант', isCorrect: false, feedback: 'Чому небезпечно.' },
            ],
          },
        ],
      }
    : {
        packId,
        packTitle,
        packType: mode,
        category: 'somatic-pauses',
        scenarios: [
          {
            id: 'pause-1',
            title: 'Коротка вправа відновлення',
            activityId: 'double_sigh',
            durationSec: 25,
            guideVoiceText: 'Спокійна інструкція на 1–2 речення.',
          },
        ],
        tongueTwisters: [
          {
            id: 'tt-1',
            text: 'Чистомовка або скоромовка для тренування дикції.',
            focusSound: 'р / ш',
          },
        ],
      };

  const lines = [
    ...(includePlatformConceptIntro ? [PLATFORM_CONCEPT_INTRO_BLOCK, ''] : []),
    `# СПЕЦИФІКАЦІЯ ПОЗАПРОГРАМНОГО ПАКЕТА (${isLife ? 'ЖИТТЄВИЙ КАРТРИДЖ' : 'РОЗВИВАЛЬНИЙ КОНТУР'})`,
    `Вікова ланка: ${gradeBand} кл.${lessonTitle?.trim() ? ` · Тема: ${lessonTitle.trim()}` : ''} · НЕ змішувати зі шкільними blocks[]!`,
    '',
    ...(useJson
      ? [
          'Поверни ОДИН чистий валідний JSON без пояснень поза блоком, без коментарів (`//`, `/* */`, `/ ... /`, `#`) і без хвостових ком (комбайн конвертує його у YAML):',
          isLife
            ? 'Допустимі domain: "law" | "valeology" | "ecology" | "diction" | "resilience".'
            : 'Допустимі category: "somatic-pauses" | "voice-training" | "speech-development"; activityId: "double_sigh" | "eye_eight" | "muscle_squeeze" | "vocal_humming" | "vowel_sound_flow".',
          '```json',
          JSON.stringify(jsonPayload, null, 2),
          '```',
        ]
      : [
          'Поверни валідний YAML без пояснень поза блоком і без коментарів (`//`, `/* */`, `/ ... /`, `#`):',
          isLife
            ? 'Допустимі domain: "law" | "valeology" | "ecology" | "diction" | "resilience".'
            : 'Допустимі category: "somatic-pauses" | "voice-training" | "speech-development"; activityId: "double_sigh" | "eye_eight" | "muscle_squeeze" | "vocal_humming" | "vowel_sound_flow".',
          '```yaml',
          `packId: "${packId}"`,
          `packTitle: "${packTitle}"`,
          `packType: "${mode}"`,
          isLife ? 'domain: "law"' : 'category: "somatic-pauses"',
          isLife
            ? `cases:
  - id: "case-1"
    title: "Назва життєвої ситуації"
    situation: "Короткий опис реального виклику (2–3 речення)."
    question: "Який крок є безпечним і законним?"
    options:
      - { text: "Правильний алгоритм дій", isCorrect: true, feedback: "Пояснення." }
      - { text: "Ризикований варіант", isCorrect: false, feedback: "Чому небезпечно." }`
            : `scenarios:
  - id: "pause-1"
    title: "Коротка вправа відновлення"
    activityId: "double_sigh"
    durationSec: 25
    guideVoiceText: "Спокійна інструкція на 1–2 речення."
tongueTwisters:
  - id: "tt-1"
    text: "Чистомовка або скоромовка для тренування дикції."
    focusSound: "р / ш"`,
          '```',
        ]),
  ];
  const promptText = lines.join('\n');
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
