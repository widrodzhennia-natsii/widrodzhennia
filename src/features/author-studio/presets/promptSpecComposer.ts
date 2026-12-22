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
import {
  ANTI_SPOILER_RULE_BLOCK,
  ANSWER_FORMAT_RULES_BLOCK,
  ASSET_MANIFEST_MODULE_BLOCK,
  CAST_PROFILE_MODULE_BLOCK,
  FOUR_STAGE_LEARNING_ARC_BLOCK,
  PIPELINE_SEQUENCE_GUIDE_BLOCK,
  PLANNED_LIGHT_WIDGETS_BLOCK,
  RELICS_MODULE_BLOCK,
  buildMinigameBibleModule,
  composeCastAndRelicsPrompt,
  composeCourseBlueprintPrompt,
} from './promptNarrativeModules';
import { safeLoadYaml } from '../../../services/yaml/yamlSyntaxSanitizer';

export * from './promptSpecHelpers';
export * from './promptNarrativeModules';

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
  if (options.outputPipelineStage === 'course_blueprint') {
    return composeCourseBlueprintPrompt(options);
  }
  if (options.outputPipelineStage === 'cast_pack') {
    return composeCastAndRelicsPrompt(options);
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
      ? 'Поверни ОДИН чистий валідний JSON (`{"course":{...},"chapters":[...]}` без прози, коментарів, хвостових ком і <font>/style=).'
      : options.outputFormat === 'shorthand'
      ? 'Формат (уся книга): `=== Урок 1: Назва ===` (`> Факт`, `@Спікер: репліка`, `= Правило`, `? Питання`, `[Зошит: ... | відповідь: ...]`) або JSON/YAML.'
      : 'Поверни ОДИН YAML (`course:` + `chapters: [...]`), відступи 2 пробіли, ":" у "...", без <font>/style=/коментарів.'
    : options.outputFormat === 'json'
    ? 'Поверни ОДИН чистий валідний JSON-об’єкт (без прози, коментарів, хвостових ком і <font>/style=).'
    : options.outputFormat === 'shorthand'
    ? 'Формат: текстові теги (`# Назва`, `> Факт`, `@Спікер: репліка`, `= Правило`, `? Питання` + `+`/`-`, `[Зошит: умова | відповідь: ...]`) або JSON/YAML.'
    : 'Поверни ОДИН чистий YAML (2 пробіли, ":" у "...", без <font>/style=/коментарів/вигаданих полів).';

  const rootStructureLine = isBookScope
    ? `Корінь: course: {id,title${options.bookTitle?.trim() ? `:"${options.bookTitle.trim()}"` : ''},subjectId:"${resolvedSubjectId}",gradeId:"${gradeMeta.defaultGradeId}",description,authorLabel}, chapters:[{id,title,estimatedMinutes:15,description,blocks[]}].`
    : `Корінь: id, title${options.lessonTitle?.trim() ? `: "${options.lessonTitle.trim()}"` : ''}, subjectId: "${resolvedSubjectId}", gradeId: "${gradeMeta.defaultGradeId}", gradeBand: "${gradeMeta.id}", estimatedMinutes: 15, description, blocks[].`;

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
      ? 'Канон BIBLE для курсу: course.canon (characters[],numericBounds,arc); ≤2 персонажі в главі, без обрізань.'
      : '',
    `Ланка (${gradeMeta.id}): ${gradeMeta.pedagogicalNotes}`,
    '',
    '## Шар 1. Структура і валідність',
    formatInstruction,
    rootStructureLine,
    isBookScope
      ? 'Кожен chapter: id/title/description і 5–8 повних блоків (теорія, 2+ вправи, підсумок) без обрізань.'
      : '',
    options.includePedagogicalBridge
      ? `Додай у ${isBookScope ? 'кожен chapter' : 'корінь'} teacherHook і familyMission.`
      : '',
    'blocks[] (+id, type):',
  ].filter(Boolean);

  for (const blk of allowedBlocks) {
    layer1Lines.push(`- ${blk.type}: ${blk.requiredFieldsSummary.replace(/^id,\s*type,\s*/, '')}`);
  }
  layer1Lines.push(
    '- Тести: 3–4 опції + explanation; задачам: conceptId, hint/diagnosticTraps; теорія >250: microSummary≤150 або microEligible:false.',
    '- Відповіді: у notebookPrompt вказуй формат (число/дріб/формула/calculationSteps[]); ділення з остачею — 2 кроки; альт. `|`.',
    '- formulaText — ЛИШЕ формула (S=a·b, без $\\text{...}$); [[thesis]]/[[law_warn]] — ЛИШЕ з нового рядка.',
    '- blockRoleTag ("theory"|"practice_task"|"engine_module"|"sandbox_game"), $...$, nextBlockId; без `//`/`/* */`/`#`.'
  );
  sections.push(layer1Lines.join('\n'));

  const layer2Lines: string[] = [
    '',
    options.includeAllInlinesWithHints
      ? `## Шар 2. Усі не-рушійні інлайни та наочні схеми з поясненнями (${gradeMeta.label} · ${subjectDisplay})`
      : `## Шар 2. Теги й віджети (${gradeMeta.label} · ${subjectDisplay})`,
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
      'SVG-віджети {{type:k=v;...}} (роздільник ";", пробіли у "..." ):'
    );
    for (const w of allowedWidgets) {
      layer2Lines.push(
        options.includeAllInlinesWithHints
          ? `- ${w.label}: {{${w.id}:${w.signatureSummary}}} — ${w.notes}`
          : `- {{${w.id}:${w.signatureSummary}}}`
      );
    }
    layer2Lines.push(
      'Квоти наочності:',
      '- Теорія/факт і chapter: ≥1 {{віджет}}/blueprint; ≥50% задач (дроби, кути, площі, шкали, рівняння, координати) — із {{віджетом}}/blueprint {title,geometry,calculationSteps}.'
    );
    if (allowedTags.some((t) => t.id === 'tangle')) {
      layer2Lines.push(
        '- Живі числа: {{tangle:var="a";...}} + {{scope_expr}} + {{rect_geo:varW=a;varH=b}} (varNum/varDen/varDeg).'
      );
    }
    if (allowedWidgets.some((w) => w.id === 'grid')) {
      layer2Lines.push(
        '- {{grid:...}}: points ЛИШЕ через двокрапку `points="1:2|3:1"` (через кому `1,2` не малює).'
      );
    }
  }
  if (allowedTags.some((t) => t.id === 'morpheme_parts')) {
    layer2Lines.push(
      'УВАГА: у тексті — [[morpheme:...]], у block_text_marking.sentence — ТІЛЬКИ [[morpheme_parts:...]].'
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
          `- engineId: "${eng.engineId}" (${eng.title}) · ${eng.configSchemaSummary}`
        );
        if (modesLine) layer3Lines.push(modesLine);
        if (paramLine) layer3Lines.push(`  Параметри: ${paramLine}`);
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
        '- Для sandbox_game: sandboxPalette: "combine_theme" | "game_native".'
      );
    }
    sections.push(layer3Lines.join('\n'));
  }

  const layer4Lines: string[] = [];
  if (options.includeVarsAndProfiles) {
    layer4Lines.push(
      '- DAG vars: randInt/pick/[min,max,step] → ЛИШЕ round,floor,ceil,abs,min,max,sqrt,pow,gcd (ЗАБОРОНЕНО `Math.floor`/`Math.abs`) → {{ans}} у correctAnswer (без статики). Задавай `generatorSpecs.where` (`num<den`, `a>b`, `a%b==0`, `num%den!=0`) і `invariants` (без ділення на 0/від’ємних). Мікс randInt+pick → `difficultyProfiles` або `autoScale:false`; 0,5=0.5.'
    );
  }
  if (options.includeAntiGuessing) {
    layer4Lines.push(
      '- Анти-вгадування: 3–4 дистрактори або числове поле (не 2 кнопки), conceptId, difficultyTier, theoryRefId, diagnosticTraps, distractorSpecs.'
    );
  }
  if (options.includeMicroAnchors) {
    layer4Lines.push(
      '- Подвійне призначення (1 картка = 1–2 тези): microAnchors[] (id,title,sourceStepId,targetConceptId,associativeHook,explanation) і microEligible, microSummary≤150, associativeHook.'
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

  if (options.includeFourStageArc) {
    sections.push('', FOUR_STAGE_LEARNING_ARC_BLOCK);
  }
  if (options.includeAntiSpoilerRule) {
    sections.push('', ANTI_SPOILER_RULE_BLOCK);
  }
  if (options.includeCastProfile) {
    sections.push('', CAST_PROFILE_MODULE_BLOCK);
  }
  if (options.includeRelicsModule) {
    sections.push('', RELICS_MODULE_BLOCK);
  }
  if (options.includeAnswerFormatRules) {
    sections.push('', ANSWER_FORMAT_RULES_BLOCK);
  }
  if (options.includePlannedWidgetsGuide) {
    sections.push('', PLANNED_LIGHT_WIDGETS_BLOCK);
  }
  if (options.includeMinigameBible) {
    sections.push('', buildMinigameBibleModule(options));
  }
  if (options.includeAssetManifest) {
    sections.push('', ASSET_MANIFEST_MODULE_BLOCK);
  }
  if (options.includePipelineGuide) {
    sections.push('', PIPELINE_SEQUENCE_GUIDE_BLOCK);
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
