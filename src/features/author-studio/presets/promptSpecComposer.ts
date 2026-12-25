import { findEducationSubject } from '../../../core/curriculum/educationSubjectCatalog';
import {
  formatEngineParamsForPrompt,
  getEngineParameterSchema,
} from './engineParameterSchemas';
import {
  CURRICULUM_PROFILE_OPTIONS,
  ENGINE_PROMPT_SPECS,
  GRADE_BAND_OPTIONS,
  INLINE_TEXT_TAG_SPECS,
  PROMPT_SUBJECT_OPTIONS,
  WIDGET_TAG_SPECS,
  getAllowedBlocksForContext,
  getAllowedInlineTagsForContext,
  getAllowedWidgetsForContext,
  getRecommendedEnginesForContext,
  gradeNumberToId,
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
  MASTER_KEYS_CONTRACT_BLOCK,
  PIPELINE_SEQUENCE_GUIDE_BLOCK,
  PLANNED_LIGHT_WIDGETS_BLOCK,
  RELICS_MODULE_BLOCK,
  buildMinigameBibleModule,
  composeCastAndRelicsPrompt,
  composeCourseBlueprintPrompt,
} from './promptNarrativeModules';
import {
  COURSE_OUTPUT_SEQUENCE_BLOCK,
  DETAILED_PSYCHOLOGY_SPIRAL_BLOCK,
  MINIGAME_INTEGRATION_CONTRACT_BLOCK,
  VISUAL_ILLUSTRATION_TAXONOMY_BLOCK,
} from './promptFlowModules';
import { safeLoadYaml } from '../../../services/yaml/yamlSyntaxSanitizer';

export * from './promptSpecHelpers';
export * from './promptNarrativeModules';
export * from './promptFlowModules';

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

  const resolvedGradeId = options.exactGrade
    ? gradeNumberToId(options.exactGrade)
    : gradeMeta.defaultGradeId;
  const gradeLabelDisplay = options.exactGrade
    ? `${options.exactGrade} клас`
    : gradeMeta.label;
  const profileMeta = options.curriculumProfile
    ? CURRICULUM_PROFILE_OPTIONS.find((p) => p.id === options.curriculumProfile)
    : undefined;

  const isBookScopeEarly = options.promptScope === 'book';
  const allowUnlimited = Boolean(options.allowUnlimitedEngines || isBookScopeEarly);
  const manualEngineIds = allowUnlimited
    ? options.selectedEngineIds
    : options.selectedEngineIds.slice(0, 6);

  const selectedEngines = isAllSubjectEngines
    ? contextEngines
    : manualEngineIds
        .map((id) => ENGINE_PROMPT_SPECS.find((e) => e.engineId === id))
        .filter((e): e is NonNullable<typeof e> => Boolean(e));

  const wellbeingMode = options.wellbeingMode || 'in_scenario';
  const rawAllowedBlocks = selectBlocksForLayer1(
    getAllowedBlocksForContext(options.gradeBand, options.subject, resolvedDomain),
    selectedEngines.length,
    options.selectedBlockTypes
  );
  const allowedBlocks =
    wellbeingMode === 'system_auto'
      ? rawAllowedBlocks.filter((b) => b.type !== 'block_somatic_pause')
      : rawAllowedBlocks;

  const contextWidgets = getAllowedWidgetsForContext(
    options.gradeBand,
    options.subject,
    resolvedDomain
  );
  const allowedWidgets =
    options.selectedWidgetIds && options.selectedWidgetIds.length > 0
      ? [
          ...contextWidgets.filter((w) => options.selectedWidgetIds!.includes(w.id)),
          ...WIDGET_TAG_SPECS.filter(
            (w) =>
              options.selectedWidgetIds!.includes(w.id) &&
              !contextWidgets.some((cw) => cw.id === w.id)
          ),
        ]
      : options.includeAllInlinesWithHints
      ? contextWidgets
      : contextWidgets.slice(0, options.subject === 'all' ? 8 : 10);

  const widgetListTruncated =
    !(options.selectedWidgetIds && options.selectedWidgetIds.length > 0) &&
    !options.includeAllInlinesWithHints &&
    contextWidgets.length > allowedWidgets.length;

  const allowedTags = getAllowedInlineTagsForContext(
    options.gradeBand,
    options.subject,
    resolvedDomain
  );
  const visibleTags =
    options.selectedInlineTagIds && options.selectedInlineTagIds.length > 0
      ? [
          ...allowedTags.filter((t) => options.selectedInlineTagIds!.includes(t.id)),
          ...INLINE_TEXT_TAG_SPECS.filter(
            (t) =>
              options.selectedInlineTagIds!.includes(t.id) &&
              !allowedTags.some((at) => at.id === t.id)
          ),
        ]
      : options.includeAllInlinesWithHints
      ? allowedTags
      : allowedTags.slice(0, 8);
  const tagsListTruncated =
    !(options.selectedInlineTagIds && options.selectedInlineTagIds.length > 0) &&
    !options.includeAllInlinesWithHints &&
    allowedTags.length > visibleTags.length;

  const focusMeta = options.pedagogicalFocus
    ? PEDAGOGICAL_FOCUS_OPTIONS.find((f) => f.id === options.pedagogicalFocus)
    : undefined;
  const hasExplicitNarrativeFlags =
    options.includeStoryFrame !== undefined ||
    options.includeDialogueBlocks !== undefined ||
    options.includeCourseCanon !== undefined ||
    options.purePracticeNoStory !== undefined;
  const purePractice = hasExplicitNarrativeFlags
    ? Boolean(options.purePracticeNoStory)
    : options.narrativeMode === 'practical';
  const storyFrame = purePractice
    ? false
    : hasExplicitNarrativeFlags
    ? Boolean(options.includeStoryFrame)
    : options.narrativeMode === 'combined' || options.narrativeMode === 'story_bible';
  const dialogueBlocks = purePractice
    ? false
    : hasExplicitNarrativeFlags
    ? Boolean(options.includeDialogueBlocks)
    : options.narrativeMode === 'story_bible';
  const courseCanon = purePractice
    ? false
    : hasExplicitNarrativeFlags
    ? Boolean(options.includeCourseCanon)
    : options.narrativeMode === 'story_bible';
  const narrativeMeta =
    !hasExplicitNarrativeFlags && options.narrativeMode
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
  if (options.includeDetailedPsychology) {
    sections.push(DETAILED_PSYCHOLOGY_SPIRAL_BLOCK, '');
  }
  if (options.includeOutputSequenceGuide) {
    sections.push(COURSE_OUTPUT_SEQUENCE_BLOCK, '');
  }
  if (options.includeCourseBlueprintSection) {
    sections.push(
      '=== MODULE: BIBLE ===',
      '- Світ, наскрізна сюжетна арка, карта тем (навичка, життєвий місток, рушій/гра, прихована спіраль без жаргону), межі чисел і понять класу.',
      '',
      MASTER_KEYS_CONTRACT_BLOCK,
      ''
    );
  }

  const scopeHeadline = isBookScope
    ? `# СПЕЦИФІКАЦІЯ ЦІЛОГО ПІДРУЧНИКА / КУРСУ (${gradeLabelDisplay} · ${subjectDisplay})`
    : `# СПЕЦИФІКАЦІЯ УРОКУ (${gradeLabelDisplay} · ${subjectDisplay})`;

  const formatInstruction = isBookScope
    ? options.outputFormat === 'json'
      ? 'Поверни ОДИН чистий валідний JSON (`{"course":{...},"chapters":[...]}` без прози/коментарів/ком/<font>/style=).'
      : options.outputFormat === 'shorthand'
      ? 'Формат (уся книга): `=== Урок 1: Назва ===` (`> Факт`, `@Спікер: репліка`, `= Правило`, `? Питання`, `[Зошит: ... | відповідь: ...]`) або строгий JSON (автоконвертація в YAML).'
      : 'Поверни ОДИН YAML (`course:` + `chapters: [...]`), 2 пробіли, ":" у "...", без <font>/style=/коментарів.'
    : options.outputFormat === 'json'
    ? 'Поверни ОДИН чистий валідний JSON (без прози/коментарів/хвостових ком/<font>/style=).'
    : options.outputFormat === 'shorthand'
    ? 'Формат: текстові теги (`# Назва`, `> Факт`, `@Спікер: репліка`, `= Правило`, `? Питання` + `+`/`-`, `[Зошит: умова | відповідь: ...]`) або строгий JSON (автоконвертація в YAML).'
    : 'Поверни ОДИН чистий YAML (2 пробіли, ":" у "...", без <font>/style=/коментарів/вигаданих полів).';

  const rootStructureLine = isBookScope
    ? options.outputFormat === 'json'
      ? `Скелет: {"course":{"id":"...","title":"${options.bookTitle?.trim() || '...'}","subjectId":"${resolvedSubjectId}","gradeId":"${resolvedGradeId}","description":"...","authorLabel":"..."},"chapters":[{"id":"...","title":"...","estimatedMinutes":15,"description":"...","blocks":[...]}]}`
      : `Корінь: course:{id,title${options.bookTitle?.trim() ? `:"${options.bookTitle.trim()}"` : ''},subjectId: "${resolvedSubjectId}",gradeId:"${resolvedGradeId}",description,authorLabel}, chapters:[{id,title,estimatedMinutes:15,description,blocks[]}].`
    : options.outputFormat === 'json'
    ? `Скелет: {"id":"...","title":"${options.lessonTitle?.trim() || '...'}","subjectId":"${resolvedSubjectId}","gradeId":"${resolvedGradeId}","gradeBand":"${gradeMeta.id}","estimatedMinutes":15,"description":"...","blocks":[...]}`
    : `Корінь: id,title${options.lessonTitle?.trim() ? `:"${options.lessonTitle.trim()}"` : ''},subjectId: "${resolvedSubjectId}",gradeId:"${resolvedGradeId}",gradeBand:"${gradeMeta.id}",estimatedMinutes:15,description,blocks[].`;

  const composableNarrativeParts: string[] = [];
  if (purePractice) {
    composableNarrativeParts.push(
      'Без сюжету, персонажів і діалогів — чистий практикум: факт, правило, задачі й тренажер.'
    );
  } else {
    if (storyFrame) {
      composableNarrativeParts.push('вступна ситуація/репліка й зв’язок із життям (1–2 реч.)');
    }
    if (dialogueBlocks) {
      composableNarrativeParts.push('діалоги персонажів (`block_dialogue`, ≤2/урок)');
    }
    if (courseCanon) {
      composableNarrativeParts.push(
        isBookScope
          ? 'Канон BIBLE для курсу (course.canon, план; ≤2 персонажі/глава)'
          : 'канон світу й межі чисел класу (план)'
      );
    }
  }

  const effectiveFocusLine =
    focusMeta && focusMeta.id !== 'balanced'
      ? purePractice && focusMeta.id === 'quest'
        ? `Фокус (${focusMeta.label}): без діалогів (увімкнено чистий практикум) — кроки-виклики й тренажер.`
        : `Фокус (${focusMeta.label}): ${focusMeta.promptHint}`
      : '';

  const narrativeLine = narrativeMeta
    ? `Концепція (${narrativeMeta.label}): ${narrativeMeta.promptHint}`
    : composableNarrativeParts.length > 0
    ? `Сюжетна концепція: ${composableNarrativeParts.join('; ')}.`
    : '';

  const layer1Lines: string[] = [
    scopeHeadline,
    contextMetadataParts.length > 0 ? contextMetadataParts.join(' · ') : '',
    profileMeta && profileMeta.id !== 'standard'
      ? `Профіль навчання (${profileMeta.label}): ${profileMeta.promptHint}`
      : '',
    effectiveFocusLine,
    narrativeLine,
    !hasExplicitNarrativeFlags && narrativeMeta?.id === 'story_bible' && isBookScope
      ? 'Канон BIBLE для курсу: course.canon (план); ≤2 персонажі/глава.'
      : '',
    `Клас (${gradeLabelDisplay}, ${gradeMeta.id}): ${gradeMeta.pedagogicalNotes}`,
    '',
    '## Шар 1. Структура',
    formatInstruction,
    rootStructureLine,
    `- attribution(${isBookScope ? 'course/ch' : 'корінь'}): originKind,aiModel,aiSharePercent/humanSharePercent,humanRoles(authoring|editing|review|mentoring|normalization),modalityBreakdown:{text?:{originKind,aiSharePercent,humanSharePercent},minigames?,tasks?,media?,audio?},reviewStatus:"unverified",licenseId?(опц.).`,
    isBookScope ? 'ch:id,title,description,5–8 blocks.' : '',
    options.includePedagogicalBridge
      ? `${isBookScope ? 'ch' : 'Корінь'}:teacherHook,familyMission.`
      : '',
    'blocks[] (+id,type):',
  ].filter(Boolean);

  for (const blk of allowedBlocks) {
    layer1Lines.push(`- ${blk.type}: ${blk.requiredFieldsSummary.replace(/^id,\s*type,\s*/, '')}`);
  }
  layer1Lines.push(
    '- Тести: 3–4 опції+explanation; задачі: conceptId,hint/diagnosticTraps; теорія>250: microSummary≤150/microEligible:false.',
    options.includeAnswerFormatRules
      ? '- Відповіді: формат у notebookPrompt (обовʼязк.`correctAnswer`,альт.`|`; ділення з остачею=2 кр.; ANSWER-FORMATS).'
      : '- Відповіді: у notebookPrompt вказуй формат (обовʼязк.`correctAnswer`,альт.`|`; ділення з остачею=2 кр.); `answerFields[]`({id,expected}),`answerOrder`,`answerFormatHint`,`inputPlaceholder`(без відповіді!),`answerUnit`,`storyContext`,`depthMode`,`reflectionSummary.thinkPrompt`.',
    '- formulaText — ЛИШЕ формула; [[thesis]]/[[law_warn]] — ЛИШЕ з нового рядка; blockRoleTag("theory"|"practice_task"|"engine_module"|"sandbox_game"),$...,nextBlockId; без `//`/`/* */`/`#`.'
  );
  if (wellbeingMode === 'system_auto') {
    layer1Lines.push('- Паузи: НЕ додавай (авто).');
  } else if (wellbeingMode === 'tagged_companion') {
    layer1Lines.push(
      '- Паузи: лише тег `block_somatic_pause` (`scenarioCategory`,`activityId`,`durationSec`).'
    );
  }
  sections.push(layer1Lines.join('\n'));

  const layer2Lines: string[] = [
    '',
    options.includeAllInlinesWithHints
      ? `## Шар 2. Інлайни/схеми (${gradeMeta.label} · ${subjectDisplay})`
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
    layer2Lines.push('SVG {{type:k=v;...}} (";","..."):');
    for (const w of allowedWidgets) {
      layer2Lines.push(
        options.includeAllInlinesWithHints
          ? `- ${w.label}: {{${w.id}:${w.signatureSummary}}} — ${w.notes}`
          : `- {{${w.id}:${w.signatureSummary}}}`
      );
    }
    layer2Lines.push(
      'Квоти наочності:',
      '- Теорія/ch: ≥1 {{віджет}}/blueprint; ≥50% задач — {{віджет}}/blueprint{title,geometry} (calculationSteps[] у корені).'
    );
    if (allowedTags.some((t) => t.id === 'tangle')) {
      layer2Lines.push(
        '- Живі числа: {{tangle:var="a";...}} + {{scope_expr}} + {{rect_geo:varW=a;varH=b}}(varNum/varDen/varDeg).'
      );
    }
    if (allowedWidgets.some((w) => w.id === 'grid')) {
      layer2Lines.push(
        '- {{grid:...}}: points="1:2|3:1" (не 1,2).'
      );
    }
  }
  if (allowedTags.some((t) => t.id === 'morpheme_parts')) {
    layer2Lines.push(
      'УВАГА: у тексті — [[morpheme:...]], у block_text_marking.sentence — ТІЛЬКИ [[morpheme_parts:...]].'
    );
  }
  if (allowedTags.some((t) => t.id === 'subj' || t.id === 'pred')) {
    layer2Lines.push(
      'Синтаксис (стандарт): [[subj]] = 1 лінія (───), [[pred]] = 2 лінії (═══), [[attr]] = 〰, [[obj]] = - - -, [[adv]] = ─·─·.'
    );
  }
  if (tagsListTruncated || widgetListTruncated) {
    layer2Lines.push(
      `(${visibleTags.length}/${allowedTags.length} інл., ${allowedWidgets.length}/${contextWidgets.length} сх.)`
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
        '- sandbox_game: sandboxPalette ("combine_theme"|"game_native"), storyContext, tasks[].'
      );
    }
    sections.push(layer3Lines.join('\n'));
  }

  const layer4Lines: string[] = [];
  if (options.includeVarsAndProfiles) {
    layer4Lines.push(
      '- DAG vars: randInt|pick(a,b)(без`[]`,чи`{pick:[]}`)|[min,max,step] → round,floor,ceil,abs,min,max,sqrt,pow,gcd (ЗАБОРОНЕНО `Math.floor`/abs) → correctAnswer:"{{ans}}"; where/invariants(≠0); мікс→difficultyProfiles/autoScale:false; 0,5=0.5.'
    );
  }
  if (options.includeAntiGuessing) {
    layer4Lines.push(
      '- Анти-вгадування: 3–4 опції або ввід, conceptId, difficultyTier, theoryRefId, diagnosticTraps, distractorSpecs.'
    );
  }
  if (options.includeMicroAnchors) {
    layer4Lines.push(
      '- 1 картка = 1–2 тези: microAnchors[](id,title,sourceStepId,targetConceptId,associativeHook,explanation), microEligible, microSummary≤150, associativeHook.'
    );
  }
  if (layer4Lines.length > 0) {
    sections.push(['', '## Шар 4. Адаптивність', ...layer4Lines].join('\n'));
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

  if (options.includeFourStageArc && !options.includeDetailedPsychology) {
    sections.push('', FOUR_STAGE_LEARNING_ARC_BLOCK);
  }
  if (options.includeVisualTaxonomyGuide) {
    sections.push('', VISUAL_ILLUSTRATION_TAXONOMY_BLOCK);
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
  if (options.includeMinigameIntegrationSpec) {
    sections.push('', MINIGAME_INTEGRATION_CONTRACT_BLOCK);
  }
  if (options.includeAssetManifest) {
    sections.push('', ASSET_MANIFEST_MODULE_BLOCK);
  }
  if (options.includePipelineGuide) {
    sections.push('', PIPELINE_SEQUENCE_GUIDE_BLOCK);
  }
  if (wellbeingMode === 'tagged_companion' && options.emitCompanionDevPack) {
    sections.push(
      '',
      '=== MODULE: COMPANION-WELLBEING-PACK (окремий файл поряд із предметом) ===',
      'Додатково сформуй окремий JSON-пакет вправ (НЕ змішуй у blocks[] уроків): `{"packId":"...","subjectId":"' +
        resolvedSubjectId +
        '","gradeBand":"' +
        gradeMeta.id +
        '","scenarios":[{"id":"activityId","category":"somatic_pause|eye_rest|voice_and_speech","title":"...","durationSec":60,"steps":["..."],"voiceTip":"..."}]}`.'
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
