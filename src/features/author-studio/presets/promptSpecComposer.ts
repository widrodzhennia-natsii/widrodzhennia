import {
  CanonicalBlockSpec,
  ENGINE_PROMPT_SPECS,
  GRADE_BAND_OPTIONS,
  GradeBandId,
  PROMPT_SUBJECT_OPTIONS,
  PromptSubjectId,
  getAllowedBlocksForContext,
  getAllowedInlineTagsForContext,
  getAllowedWidgetsForContext,
} from './promptTagRegistry';
import { PROMPT_FEW_SHOT_EXAMPLES } from './promptFewShotExamples';

export type PromptOutputFormat = 'yaml' | 'shorthand';
export type DevelopmentalPromptMode = 'none' | 'developmental' | 'life_cartridge';

export interface PromptComposeOptions {
  gradeBand: GradeBandId;
  subject: PromptSubjectId;
  outputFormat: PromptOutputFormat;
  selectedEngineIds: string[];
  includeVarsAndProfiles: boolean;
  includeAntiGuessing: boolean;
  includePedagogicalBridge: boolean;
  developmentalMode: DevelopmentalPromptMode;
  includeFewShot: boolean;
  includeMicroAnchors?: boolean;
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
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    }),
  },
  {
    id: 'stem_with_simulator',
    label: '🧪 STEM-урок із 1 симулятором + vars',
    description: 'Точна схема 1 рушія, параметричні змінні та профілі складності.',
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
    description: 'Українська мова / література: морфеми, орфограми, Cloze і розбір речень.',
    apply: (base) => ({
      ...base,
      subject: 'ukrainian',
      outputFormat: 'yaml',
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
    label: '🔍 Критичне мислення та дилема',
    description: 'Детектор маніпуляцій, пошук помилок та розгалужене дерево рішень.',
    apply: (base) => ({
      ...base,
      gradeBand: base.gradeBand === '1-4' ? '5-6' : base.gradeBand,
      subject: base.subject === 'all' ? 'cybersecurity' : base.subject,
      outputFormat: 'yaml',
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
];

export function estimatePromptTokens(text: string): number {
  if (!text) return 0;
  // Balanced mixed Cyrillic/ASCII token heuristic (~3.7 chars per token)
  return Math.max(1, Math.ceil(text.length / 3.7));
}

function selectBlocksForLayer1(
  allowed: CanonicalBlockSpec[],
  selectedEngineCount: number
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
  const filtered = allowed.filter((b) => {
    if (b.type === 'block_interactive_sandbox') {
      return selectedEngineCount > 0;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    const ia = coreOrder.indexOf(a.type);
    const ib = coreOrder.indexOf(b.type);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

function composeDevelopmentalPrompt(
  mode: 'developmental' | 'life_cartridge',
  gradeBand: GradeBandId
): ComposedPromptResult {
  const isLife = mode === 'life_cartridge';
  const lines = [
    `# СПЕЦИФІКАЦІЯ ПОЗАПРОГРАМНОГО ПАКЕТА (${isLife ? 'ЖИТТЄВИЙ КАРТРИДЖ' : 'РОЗВИВАЛЬНИЙ КОНТУР'})`,
    `Вікова ланка: ${gradeBand} кл. · НЕ змішувати зі шкільними blocks[]!`,
    '',
    'Поверни валідний YAML без пояснень поза блоком:',
    '```yaml',
    `packId: "${isLife ? 'life-case-custom' : 'dev-pause-custom'}"`,
    `packTitle: "Назва пакета"`,
    `packType: "${mode}"`,
    isLife ? 'domain: "law" # law | valeology | ecology | diction | resilience' : 'category: "somatic-pauses" # somatic-pauses | voice-training | speech-development',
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

export function composeTieredPrompt(options: PromptComposeOptions): ComposedPromptResult {
  if (options.developmentalMode !== 'none') {
    return composeDevelopmentalPrompt(options.developmentalMode, options.gradeBand);
  }

  const gradeMeta =
    GRADE_BAND_OPTIONS.find((g) => g.id === options.gradeBand) || GRADE_BAND_OPTIONS[1];
  const subjectMeta =
    PROMPT_SUBJECT_OPTIONS.find((s) => s.id === options.subject) || PROMPT_SUBJECT_OPTIONS[0];
  const subjectKey = options.subject === 'all' ? 'math' : options.subject;

  const allowedBlocks = selectBlocksForLayer1(
    getAllowedBlocksForContext(options.gradeBand, options.subject),
    options.selectedEngineIds.length
  );
  const allowedWidgets = getAllowedWidgetsForContext(options.gradeBand, options.subject).slice(
    0,
    options.subject === 'all' ? 8 : 10
  );
  const allowedTags = getAllowedInlineTagsForContext(options.gradeBand, options.subject);

  const selectedEngines = options.selectedEngineIds
    .slice(0, 3)
    .map((id) => ENGINE_PROMPT_SPECS.find((e) => e.engineId === id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));

  const sections: string[] = [];

  // LAYER 1: Core Envelope (~300-350 tokens)
  const layer1Lines: string[] = [
    `# СПЕЦИФІКАЦІЯ УРОКУ (${gradeMeta.label} · ${subjectMeta.label})`,
    `Правила ланки (${gradeMeta.id}): ${gradeMeta.pedagogicalNotes}`,
    '',
    '## Шар 1. Обов’язкова структура та правила валідності (ContentValidator)',
    options.outputFormat === 'shorthand'
      ? 'Формат: текстові теги (`# Назва`, `> Факт`, `@Спікер: репліка`, `= Правило`, `? Питання` + `+`/`-`, `[Зошит: умова | відповідь: ...]`) АБО YAML нижче.'
      : 'Поверни ОДИН чистий YAML-документ (відступи 2 пробіли, рядки з ":" бери в "..."). Не використовуй HTML (<font>, style=) чи вигадані поля.',
    `Корінь уроку: id, title, subjectId: "${subjectKey}", gradeId: "${gradeMeta.defaultGradeId}", gradeBand: "${gradeMeta.id}", estimatedMinutes: 15, description, blocks[].`,
    options.includePedagogicalBridge
      ? 'Містки (Шар 4): додай у корінь уроку teacherHook (мотиваційне питання для класу) та familyMission (міні-дослідження вдома).'
      : '',
    'Допустимі типи blocks[] (використовуй ТОЧНО ці назви type):',
  ].filter(Boolean);

  for (const blk of allowedBlocks) {
    layer1Lines.push(`- ${blk.type}: ${blk.requiredFieldsSummary}`);
  }
  layer1Lines.push(
    '- Правило тестів: у block_recognition_quiz завжди давай options[].isCorrect: true/false або correctIndex + explanation (варіанти пиши стисло для охайної верстки у 2 колонки).',
    '- Ролі та формули: опційно вказуй blockRoleTag ("theory" | "practice_task" | "engine_module" | "sandbox_game") для розділення теорії, вправ, канвас-рушіїв та ігор; формули пиши у `$...$`, граф — nextBlockId.'
  );
  sections.push(layer1Lines.join('\n'));

  // LAYER 2: Subject + Grade Inline Tags & Widgets (~150-250 tokens)
  const layer2Lines: string[] = [
    '',
    `## Шар 2. Дозволені теги й віджети для ${gradeMeta.label} (${subjectMeta.label})`,
  ];
  if (allowedTags.length > 0) {
    layer2Lines.push('Інлайн-маркери [[...]]:');
    for (const tag of allowedTags.slice(0, 8)) {
      layer2Lines.push(`- ${tag.syntax} — ${tag.hint}`);
    }
  }
  if (allowedWidgets.length > 0) {
    layer2Lines.push(
      'SVG-віджети {{type:key=val;...}} (ЗАВЖДИ роздільник ";" та значення з пробілами в "..." ):'
    );
    for (const w of allowedWidgets) {
      layer2Lines.push(`- {{${w.id}:${w.signatureSummary}}}`);
    }
  }
  if (allowedTags.some((t) => t.id === 'morpheme_parts')) {
    layer2Lines.push(
      'УВАГА: у звичайному тексті пиши [[morpheme:...]], а в block_text_marking.sentence — ТІЛЬКИ [[morpheme_parts:...]].'
    );
  }
  sections.push(layer2Lines.join('\n'));

  // LAYER 3: Opt-in 1..3 Engines (~120 tokens/engine)
  if (selectedEngines.length > 0) {
    const layer3Lines: string[] = [
      '',
      '## Шар 3. Обрані інтерактивні рушії (block_interactive_sandbox)',
    ];
    for (const eng of selectedEngines) {
      layer3Lines.push(
        `- engineId: "${eng.engineId}" — ${eng.title}`,
        `  Схема engineConfig: ${eng.configSchemaSummary}`,
        `  Приклад: ${JSON.stringify({
          type: 'block_interactive_sandbox',
          engineId: eng.engineId,
          instruction: eng.presetInstruction,
          engineConfig: eng.presetConfig,
        })}`
      );
    }
    if (selectedEngines.some((e) => e.engineId === 'sandbox-game-bridge')) {
      layer3Lines.push(
        '- Для ігрового моста (sandbox_game) можна задавати sandboxPalette: "combine_theme" (щадна палітра) | "game_native".'
      );
    }
    sections.push(layer3Lines.join('\n'));
  }

  // LAYER 4: Opt-in Pedagogy & Generative Fields (~120-200 tokens)
  const layer4Lines: string[] = [];
  if (options.includeVarsAndProfiles) {
    layer4Lines.push(
      '- Параметрична генерація vars: оголошуй змінні послідовно зверху вниз (напр. w: "randInt(4, 9)", area: "w * 3"), підставляй як {{w}} або {{= w * 2 }} у текст і correctAnswer. За потреби додавай difficultyProfiles: { scaffold: {...}, core: {...}, extension: {...} }.'
    );
  }
  if (options.includeAntiGuessing) {
    layer4Lines.push(
      '- Діагностика й анти-вгадування: додавай conceptId (напр. "math.rect_area"), difficultyTier ("scaffold"|"core"|"extension"), theoryRefId: "id_теорії" та diagnosticTraps: [{ matchAnswer, misconceptionTag, diagnosticFeedback }]. Для задач можна додати distractorSpecs.'
    );
  }
  if (options.includeMicroAnchors) {
    layer4Lines.push(
      '- Подвійне призначення (1 картка = 1–2 тези): проєктуй microAnchors[] (id, title, sourceStepId, targetConceptId, associativeHook, explanation) і теги на блоках (microEligible, microSummary <=150 симв., associativeHook) — в уроці як вхід у підтему/карта, у стрічці як асоціативне повторення.'
    );
  }
  if (layer4Lines.length > 0) {
    sections.push(['', '## Шар 4. Адаптивність і генерація', ...layer4Lines].join('\n'));
  }

  if (options.includeFewShot) {
    const ex = PROMPT_FEW_SHOT_EXAMPLES[options.gradeBand];
    sections.push(['', `## Еталонний зразок YAML (${ex.label})`, '```yaml', ex.yaml, '```'].join('\n'));
  }

  const promptText = sections.join('\n');
  return {
    promptText,
    lineCount: promptText.split('\n').length,
    charCount: promptText.length,
    estimatedTokens: estimatePromptTokens(promptText),
    includedBlockTypes: allowedBlocks.map((b) => b.type),
    includedWidgetIds: allowedWidgets.map((w) => w.id),
    includedEngineIds: selectedEngines.map((e) => e.engineId),
  };
}
