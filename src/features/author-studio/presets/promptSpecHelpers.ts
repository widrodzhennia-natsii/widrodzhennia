import {
  CanonicalBlockSpec,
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
  '# ПРО ПЛАТФОРМУ «ВІДРОДЖЕННЯ НАЦІЇ — НАВЧАЛЬНИЙ ПРОСТІР» (КОНЦЕПЦІЯ ТА ПІДХІД)',
  'Ти створюєш матеріали для української модульної освітньої платформи (1–12 класи), де навчання побудоване як осмислена дія й дослідження, а не пасивне зазубрювання:',
  '- Жива взаємодія замість «стін тексту»: теорія подається короткими концентрованими тезами (1–2 думки на картку/крок) і одразу підкріплюється діалогом, наочною SVG-схемою, реактивними змінними чи інтерактивним симулятором.',
  '- Підтримка мислення замість покарання за помилку: завдання діагностують типові хибні уявлення, дають м’які підказки, диференціюються за рівнями (scaffold → core → extension) і варіюють дані (vars), щоб учень опанував спосіб дії.',
  '- Нейрокомфорт і повна доступність: контент працює офлайн, поважає увагу дитини (соматичні паузи, жодного візуального шуму, сумісність із 12 темами — зокрема Ч/Б режимами зі штриховкою й подвійним кодуванням без опори лише на колір).',
  '- Зв’язок із життям і мотивація «за науку»: кожна тема має місток до класу й родини, формує критичне мислення та життєві навички, а поглиблені лабораторії й ігри відкриваються як винагорода за реальні знання.',
].join('\n');

export interface PromptComposeOptions {
  promptScope?: PromptScopeMode;
  gradeBand: GradeBandId;
  subject: PromptSubjectId;
  outputFormat: PromptOutputFormat;
  selectedEngineIds: string[];
  engineSelectionMode?: EngineSelectionMode;
  includeLowerGradeEngines?: boolean;
  includeAllInlinesWithHints?: boolean;
  includeComplexityVariation?: boolean;
  includePlatformConceptIntro?: boolean;
  includeVarsAndProfiles: boolean;
  includeAntiGuessing: boolean;
  includePedagogicalBridge: boolean;
  developmentalMode: DevelopmentalPromptMode;
  includeFewShot: boolean;
  includeMicroAnchors?: boolean;
  customSubjectLabel?: string;
  subjectDomain?: EducationDomainId;
  bookTitle?: string;
  authorLabel?: string;
  lessonTitle?: string;
  pedagogicalFocus?: PedagogicalFocusId;
  narrativeMode?: PromptNarrativeMode;
  externalGameTier?: ExternalGameTier;
  selectedBlockTypes?: string[];
  selectedWidgetIds?: string[];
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

export interface PromptPresetDefinition {
  id: string;
  label: string;
  description: string;
  apply: (base: PromptComposeOptions) => PromptComposeOptions;
}

export const PROMPT_PRESETS: PromptPresetDefinition[] = [
  {
    id: 'basic_no_engines',
    label: '📘 Базовий урок без рушіїв',
    description: 'Мінімум токенів: факт, теорія, тест, чернетка та пауза.',
    apply: (base) => ({
      ...base,
      selectedEngineIds: [],
      selectedBlockTypes: undefined,
      selectedWidgetIds: undefined,
      selectedEngineParamKeys: undefined,
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    }),
  },
  {
    id: 'stem_with_simulator',
    label: '🧪 STEM-урок із 1 симулятором + змінні',
    description: 'Точна схема 1 рушія, варіативні числа та профілі складності.',
    apply: (base) => ({
      ...base,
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
      selectedEngineParamKeys: undefined,
      includeVarsAndProfiles: true,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    }),
  },
  {
    id: 'language_ortho',
    label: '📖 Мовний практикум з орфограмами',
    description: 'Українська мова / література: морфеми, орфограми, пропуски і розбір речень.',
    apply: (base) => ({
      ...base,
      subject: 'ukrainian',
      outputFormat: 'json',
      selectedEngineIds: ['morpheme-syntax-builder'],
      selectedEngineParamKeys: undefined,
      includeVarsAndProfiles: false,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    }),
  },
  {
    id: 'critical_branching',
    label: '🔍 Критичне мислення та дилема',
    description: 'Детектор маніпуляцій, пошук помилок та розгалужене дерево рішень.',
    apply: (base) => ({
      ...base,
      gradeBand: base.gradeBand === '1-4' ? '5-6' : base.gradeBand,
      subject: base.subject === 'all' ? 'cybersecurity' : base.subject,
      outputFormat: 'json',
      selectedEngineIds: ['data-manipulator-xray'],
      selectedEngineParamKeys: undefined,
      includeVarsAndProfiles: false,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    }),
  },
  {
    id: 'developmental_pack',
    label: '🌿 Позапрограмний пакет (паузи / кейси)',
    description: 'Ізольований контур для /content/developmental/ або /content/life-cartridges/.',
    apply: (base) => ({
      ...base,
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
    label: '🎮 Стороння гра (HTML5 / порт)',
    description: 'Автономна canvas-гра для браузера, яка одразу готова до тем і перенесення в проєкт.',
    apply: (base) => ({
      ...base,
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      developmentalMode: 'external_game',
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
