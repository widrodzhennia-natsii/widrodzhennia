import {
  CanonicalBlockSpec,
  GradeBandId,
  PromptSubjectId,
} from './promptTagRegistry';
import { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';

export type PromptOutputFormat = 'yaml' | 'shorthand';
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

export interface PromptComposeOptions {
  gradeBand: GradeBandId;
  subject: PromptSubjectId;
  outputFormat: PromptOutputFormat;
  selectedEngineIds: string[];
  engineSelectionMode?: EngineSelectionMode;
  includeLowerGradeEngines?: boolean;
  includeAllInlinesWithHints?: boolean;
  includeComplexityVariation?: boolean;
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
      outputFormat: 'yaml',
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
      outputFormat: 'yaml',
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
      outputFormat: 'yaml',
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
  lessonTitle?: string
): ComposedPromptResult {
  const isLife = mode === 'life_cartridge';
  const lines = [
    `# СПЕЦИФІКАЦІЯ ПОЗАПРОГРАМНОГО ПАКЕТА (${isLife ? 'ЖИТТЄВИЙ КАРТРИДЖ' : 'РОЗВИВАЛЬНИЙ КОНТУР'})`,
    `Вікова ланка: ${gradeBand} кл.${lessonTitle?.trim() ? ` · Тема: ${lessonTitle.trim()}` : ''} · НЕ змішувати зі шкільними blocks[]!`,
    '',
    'Поверни валідний YAML без пояснень поза блоком:',
    '```yaml',
    `packId: "${isLife ? 'life-case-custom' : 'dev-pause-custom'}"`,
    `packTitle: "${lessonTitle?.trim() || 'Назва пакета'}"`,
    `packType: "${mode}"`,
    isLife
      ? 'domain: "law" # law | valeology | ecology | diction | resilience'
      : 'category: "somatic-pauses" # somatic-pauses | voice-training | speech-development',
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
    activityId: "double_sigh" # double_sigh | eye_eight | muscle_squeeze | vocal_humming | vowel_sound_flow
    durationSec: 25
    guideVoiceText: "Спокійна інструкція на 1–2 речення."
tongueTwisters:
  - id: "tt-1"
    text: "Чистомовка або скоромовка для тренування дикції."
    focusSound: "р / ш"`,
    '```',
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
