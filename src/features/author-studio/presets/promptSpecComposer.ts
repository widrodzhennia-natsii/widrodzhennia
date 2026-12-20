import { findEducationSubject } from '../../../core/curriculum/educationSubjectCatalog';
import {
  formatEngineParamsForPrompt,
  getEngineParameterSchema,
} from './engineParameterSchemas';
import {
  ENGINE_PROMPT_SPECS,
  GRADE_BAND_OPTIONS,
  PROMPT_SUBJECT_OPTIONS,
  getAllowedBlocksForContext,
  getAllowedInlineTagsForContext,
  getAllowedWidgetsForContext,
  getRecommendedEnginesForContext,
} from './promptTagRegistry';
import { PROMPT_FEW_SHOT_EXAMPLES } from './promptFewShotExamples';
import {
  ComposedPromptResult,
  NARRATIVE_MODE_OPTIONS,
  PEDAGOGICAL_FOCUS_OPTIONS,
  PLATFORM_CONCEPT_INTRO_BLOCK,
  PromptComposeOptions,
  composeDevelopmentalPrompt,
  estimatePromptTokens,
  selectBlocksForLayer1,
} from './promptSpecHelpers';
import { composeExternalGamePrompt } from './promptExternalGameSpec';
import { safeLoadYaml } from '../../../services/yaml/yamlSyntaxSanitizer';

export * from './promptSpecHelpers';

export function composeTieredPrompt(options: PromptComposeOptions): ComposedPromptResult {
  if (options.developmentalMode === 'external_game') {
    return composeExternalGamePrompt(options);
  }
  if (options.developmentalMode !== 'none') {
    return composeDevelopmentalPrompt(
      options.developmentalMode,
      options.gradeBand,
      options.lessonTitle,
      Boolean(options.includePlatformConceptIntro),
      options.outputFormat
    );
  }

  const gradeMeta =
    GRADE_BAND_OPTIONS.find((g) => g.id === options.gradeBand) || GRADE_BAND_OPTIONS[1];
  const subjectMeta =
    PROMPT_SUBJECT_OPTIONS.find((s) => s.id === options.subject) || PROMPT_SUBJECT_OPTIONS[0];

  const customSubjectName = options.customSubjectLabel?.trim();
  const isCustomSubject = options.subject === 'custom' || Boolean(customSubjectName);
  const subjectDisplay =
    isCustomSubject && customSubjectName ? `✨ ${customSubjectName}` : subjectMeta.label;
  const resolvedSubjectId =
    isCustomSubject && customSubjectName
      ? customSubjectName
      : options.subject === 'all'
      ? 'math'
      : options.subject;

  const resolvedDomain =
    options.subjectDomain || findEducationSubject(options.subject)?.domain;

  const isAllSubjectEngines = options.engineSelectionMode === 'all_for_subject';
  const contextEngines = isAllSubjectEngines
    ? getRecommendedEnginesForContext(
        options.gradeBand,
        options.subject,
        resolvedDomain,
        Boolean(options.includeLowerGradeEngines)
      )
    : [];

  const selectedEngines = isAllSubjectEngines
    ? contextEngines
    : options.selectedEngineIds
        .slice(0, 3)
        .map((id) => ENGINE_PROMPT_SPECS.find((e) => e.engineId === id))
        .filter((e): e is NonNullable<typeof e> => Boolean(e));

  const allowedBlocks = selectBlocksForLayer1(
    getAllowedBlocksForContext(options.gradeBand, options.subject, resolvedDomain),
    selectedEngines.length,
    options.selectedBlockTypes
  );

  const contextWidgets = getAllowedWidgetsForContext(
    options.gradeBand,
    options.subject,
    resolvedDomain
  );
  const allowedWidgets =
    options.selectedWidgetIds && options.selectedWidgetIds.length > 0
      ? contextWidgets.filter((w) => options.selectedWidgetIds!.includes(w.id))
      : options.includeAllInlinesWithHints
      ? contextWidgets
      : contextWidgets.slice(0, options.subject === 'all' ? 8 : 10);

  const allowedTags = getAllowedInlineTagsForContext(
    options.gradeBand,
    options.subject,
    resolvedDomain
  );
  const visibleTags = options.includeAllInlinesWithHints ? allowedTags : allowedTags.slice(0, 8);

  const focusMeta = options.pedagogicalFocus
    ? PEDAGOGICAL_FOCUS_OPTIONS.find((f) => f.id === options.pedagogicalFocus)
    : undefined;
  const narrativeMeta = options.narrativeMode
    ? NARRATIVE_MODE_OPTIONS.find((n) => n.id === options.narrativeMode)
    : undefined;

  const isBookScope = options.promptScope === 'book';
  const contextMetadataParts = [
    options.bookTitle?.trim() ? `Підручник/курс: «${options.bookTitle.trim()}»` : '',
    options.authorLabel?.trim() ? `Автор/видавництво: ${options.authorLabel.trim()}` : '',
    options.lessonTitle?.trim()
      ? `${isBookScope ? 'Теми / обсяг курсу' : 'Тема уроку'}: «${options.lessonTitle.trim()}»`
      : '',
  ].filter(Boolean);

  const sections: string[] = [];
  if (options.includePlatformConceptIntro) {
    sections.push(PLATFORM_CONCEPT_INTRO_BLOCK, '');
  }

  const scopeHeadline = isBookScope
    ? `# СПЕЦИФІКАЦІЯ ЦІЛОГО ПІДРУЧНИКА / КУРСУ (${gradeMeta.label} · ${subjectDisplay})`
    : `# СПЕЦИФІКАЦІЯ УРОКУ (${gradeMeta.label} · ${subjectDisplay})`;

  const formatInstruction = isBookScope
    ? options.outputFormat === 'json'
      ? 'Поверни ОДИН чистий валідний JSON (`{"course":{...},"chapters":[...]}` без прози, коментарів `// ... / /* ... */ / - ... / #`, хвостових ком і HTML <font>/style=). Автоконвертація у YAML.'
      : options.outputFormat === 'shorthand'
      ? 'Формат (уся книга): `=== Урок 1: Назва ===` (`> Факт`, `@Спікер: репліка`, `= Правило`, `? Питання`, `[Зошит: ... | відповідь: ...]`) АБО JSON/YAML. Без `// ... / /* ... */ / - ... /`.'
      : 'Поверни ОДИН YAML (`course:` + `chapters: [...]`) або `subject.yaml` + `01-*.yaml`. Відступи 2 пробіли, рядки з ":" у "...", без HTML (<font>, style=) і коментарів `// ... / /* ... */ / - ... / #`.'
    : options.outputFormat === 'json'
    ? 'Поверни ОДИН чистий валідний JSON-об’єкт (без прози, коментарів `// ... / /* ... */ / - ... / #`, хвостових ком і HTML <font>/style=). Автоконвертація у YAML.'
    : options.outputFormat === 'shorthand'
    ? 'Формат: текстові теги (`# Назва`, `> Факт`, `@Спікер: репліка`, `= Правило`, `? Питання` + `+`/`-`, `[Зошит: умова | відповідь: ...]`) АБО JSON/YAML. Без `// ... / /* ... */ / - ... /`.'
    : 'Поверни ОДИН чистий YAML (відступи 2 пробіли, рядки з ":" у "..."). Без HTML (<font>, style=), вигаданих полів і коментарів `// ... / /* ... */ / - ... / #`.';

  const rootStructureLine = isBookScope
    ? `Корінь книги: course: { id, title${options.bookTitle?.trim() ? `: "${options.bookTitle.trim()}"` : ''}, subjectId: "${resolvedSubjectId}", gradeId: "${gradeMeta.defaultGradeId}", description, authorLabel }, chapters: [{ id, title, estimatedMinutes: 15, description, blocks[] }].`
    : `Корінь уроку: id, title${options.lessonTitle?.trim() ? `: "${options.lessonTitle.trim()}"` : ''}, subjectId: "${resolvedSubjectId}", gradeId: "${gradeMeta.defaultGradeId}", gradeBand: "${gradeMeta.id}", estimatedMinutes: 15, description, blocks[].`;

  const layer1Lines: string[] = [
    scopeHeadline,
    contextMetadataParts.length > 0 ? contextMetadataParts.join(' · ') : '',
    focusMeta && focusMeta.id !== 'balanced'
      ? `Фокус (${focusMeta.label}): ${focusMeta.promptHint}`
      : '',
    narrativeMeta
      ? `Концепція (${narrativeMeta.label}): ${narrativeMeta.promptHint}`
      : '',
    narrativeMeta?.id === 'story_bible' && isBookScope
      ? 'Канон BIBLE для курсу: задай course.canon (characters[], numericBounds, arc); у кожному розділі ≤2 персонажі й повний цикл без обрізаних глав.'
      : '',
    `Ланка (${gradeMeta.id}): ${gradeMeta.pedagogicalNotes}`,
    '',
    '## Шар 1. Структура та валідність (ContentValidator)',
    formatInstruction,
    rootStructureLine,
    isBookScope
      ? 'Курс: у кожному розділі власні id/title/description і 5–8 повних блоків (теорія + 2+ вправи + підсумок) без обрізаних глав.'
      : '',
    options.includePedagogicalBridge
      ? `Містки: додай у ${isBookScope ? 'кожен chapter' : 'корінь'} teacherHook (для класу) і familyMission (для дому).`
      : '',
    'Допустимі blocks[] (точні type):',
  ].filter(Boolean);

  for (const blk of allowedBlocks) {
    layer1Lines.push(`- ${blk.type}: ${blk.requiredFieldsSummary}`);
  }
  layer1Lines.push(
    '- Тести: 3–4 правдоподібні варіанти (не 2) через options[].isCorrect/correctIndex + explanation; завданням став `conceptId` і `hint`/`diagnosticTraps`, довгій теорії (>250) — `microSummary` (≤150) або `microEligible: false`.',
    '- Ролі й граф: blockRoleTag ("theory"|"practice_task"|"engine_module"|"sandbox_game"), формули `$...$`, nextBlockId; без коментарів `//`, `/* */`, `#`.'
  );
  sections.push(layer1Lines.join('\n'));

  const layer2Lines: string[] = [
    '',
    options.includeAllInlinesWithHints
      ? `## Шар 2. Усі не-рушійні інлайни та наочні схеми з поясненнями (${gradeMeta.label} · ${subjectDisplay})`
      : `## Шар 2. Дозволені теги й віджети (${gradeMeta.label} · ${subjectDisplay})`,
  ];
  if (visibleTags.length > 0) {
    layer2Lines.push('Інлайн-маркери [[...]]:');
    for (const tag of visibleTags) {
      layer2Lines.push(
        options.includeAllInlinesWithHints
          ? `- ${tag.label}: ${tag.syntax} — ${tag.hint}`
          : `- ${tag.syntax} — ${tag.hint}`
      );
    }
  }
  if (allowedWidgets.length > 0) {
    layer2Lines.push(
      'SVG-віджети {{type:key=val;...}} (ЗАВЖДИ роздільник ";" та значення з пробілами в "..." ):'
    );
    for (const w of allowedWidgets) {
      layer2Lines.push(
        options.includeAllInlinesWithHints
          ? `- ${w.label}: {{${w.id}:${w.signatureSummary}}} — ${w.notes}`
          : `- {{${w.id}:${w.signatureSummary}}}`
      );
    }
  }
  if (allowedTags.some((t) => t.id === 'morpheme_parts')) {
    layer2Lines.push(
      'УВАГА: у звичайному тексті пиши [[morpheme:...]], а в block_text_marking.sentence — ТІЛЬКИ [[morpheme_parts:...]].'
    );
  }
  sections.push(layer2Lines.join('\n'));

  if (selectedEngines.length > 0) {
    const layer3Title = isAllSubjectEngines
      ? `## Шар 3. Повний перелік рушіїв за предметом (${selectedEngines.length} шт.${options.includeLowerGradeEngines ? ', включно з молодшими класами до верхньої межі' : ''})`
      : '## Шар 3. Обрані рушії (block_interactive_sandbox)';
    const layer3Lines: string[] = ['', layer3Title];
    if (isAllSubjectEngines) {
      layer3Lines.push(
        'Обери 1–2 найбільш доречні рушії для цієї теми уроку та оформи їх як block_interactive_sandbox:'
      );
    }
    for (const eng of selectedEngines) {
      const schema = getEngineParameterSchema(eng.engineId);
      const selectedKeys = options.selectedEngineParamKeys?.[eng.engineId];
      const paramLine =
        selectedKeys && selectedKeys.length > 0
          ? formatEngineParamsForPrompt(eng.engineId, selectedKeys, 5)
          : schema?.params
              .slice(0, 2)
              .map((p) => `${p.key} (${p.label})`)
              .join(', ') || '';
      const modeParam = schema?.params.find((p) => p.key === 'mode');
      const modesLine =
        modeParam?.options && modeParam.options.length > 0
          ? `  Режими: ${modeParam.options.map((m) => m.value).join('|')}`
          : '';

      if (isAllSubjectEngines) {
        const compactExtra = [
          modesLine ? modesLine.trim() : '',
          paramLine ? `Ключові параметри: ${paramLine}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        layer3Lines.push(
          `- engineId: "${eng.engineId}" — ${eng.title}. Схема: ${eng.configSchemaSummary}${
            compactExtra ? ` (${compactExtra})` : ''
          }`
        );
      } else {
        layer3Lines.push(
          `- engineId: "${eng.engineId}" — ${eng.title}`,
          `  Схема: ${eng.configSchemaSummary}`
        );
        if (modesLine) layer3Lines.push(modesLine);
        if (paramLine) {
          layer3Lines.push(`  Параметри: ${paramLine}`);
        }
        layer3Lines.push(
          `  Приклад: ${JSON.stringify({
            type: 'block_interactive_sandbox',
            engineId: eng.engineId,
            instruction: eng.presetInstruction,
            engineConfig: eng.presetConfig,
          })}`
        );
      }
    }
    if (selectedEngines.some((e) => e.engineId === 'sandbox-game-bridge')) {
      layer3Lines.push(
        '- Для ігрового моста (sandbox_game) можна задавати sandboxPalette: "combine_theme" (щадна палітра) | "game_native".'
      );
    }
    sections.push(layer3Lines.join('\n'));
  }

  const layer4Lines: string[] = [];
  if (options.includeVarsAndProfiles) {
    layer4Lines.push(
      '- DAG у vars (зверху вниз): вхід (`randInt`/`pick`/`[min,max,step]`, опц. `where`) → обчислення ЛИШЕ через `round, floor, ceil, abs, min, max, sqrt, pow` (ЗАБОРОНЕНО `Math.floor`/`Math.abs`) → підсумок `{{ans}}` у `correctAnswer`; додавай `difficultyProfiles` (`scaffold`/`core`/`extension`). Кома `0,5` і крапка `0.5` приймаються однаково.'
    );
  }
  if (options.includeAntiGuessing) {
    layer4Lines.push(
      '- Анти-вгадування: не зводь задачі до 2 очевидних кнопок (давай 3–4 дистрактори з типових помилок або числове введення), додавай `conceptId`, `difficultyTier`, `theoryRefId`, `diagnosticTraps`, `distractorSpecs`.'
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

  if (options.includeComplexityVariation) {
    sections.push(
      [
        '',
        '## Додатково: рівні складності та варіативність завдань (де доречно)',
        '- Побудуй поступове зростання складності там, де дозволяє тема: 1) вхід із підказкою або наочним зразком (`difficultyTier: "scaffold"`), 2) стандартна задача (`"core"`), 3) комбінований або дослідницький виклик (`"extension"`).',
        '- Там, де можлива числова чи структурна варіація (задачі, вправи, налаштування рушіїв), додавай `vars` (`randInt`, `pick`), `difficultyProfiles` та реалістичні допуски (`tolerance`), щоб при повторному запуску змінювались вихідні умови без втрати суті.',
        '- Для гуманітарних та природничих тем варіюй контекст ситуацій, ролі об’єктів або рівень самостійності формулювань (а не механічно ускладнюй термінологію).',
      ].join('\n')
    );
  }

  if (options.includeFewShot) {
    const ex = PROMPT_FEW_SHOT_EXAMPLES[options.gradeBand];
    if (options.outputFormat === 'json') {
      const parsedEx = safeLoadYaml(ex.yaml);
      if (parsedEx) {
        sections.push(
          ['', `## Еталонний зразок JSON (${ex.label})`, '```json', JSON.stringify(parsedEx, null, 2), '```'].join('\n')
        );
      } else {
        sections.push(['', `## Еталонний зразок структури (${ex.label})`, '```yaml', ex.yaml, '```'].join('\n'));
      }
    } else {
      sections.push(['', `## Еталонний зразок YAML (${ex.label})`, '```yaml', ex.yaml, '```'].join('\n'));
    }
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
