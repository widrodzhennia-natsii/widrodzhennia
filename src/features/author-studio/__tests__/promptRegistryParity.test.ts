import { describe, expect, it } from 'vitest';
import { EngineRegistry } from '../../../engines/registry';
import { REGISTERED_WIDGET_TYPES } from '../../../components/widgets/WidgetRegistry';
import { ContentValidator } from '../../../core/ingestion/content-validator';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import { GUIDE_WIDGET_EXAMPLES } from '../presets/authorGuideCatalog';
import { ENGINE_CONFIG_PRESETS } from '../presets/engineConfigPresets';
import { BLOCK_TYPE_TEMPLATES } from '../presets/blockTemplates';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TieredPromptBuilder } from '../../importer/TieredPromptBuilder';
import {
  ALIAS_PROMPT_ENGINE_IDS,
  CANONICAL_BLOCK_SPECS,
  ENGINE_PROMPT_SPECS,
  GRADE_BAND_OPTIONS,
  GradeBandId,
  WIDGET_TAG_SPECS,
  getRecommendedEnginesForContext,
  gradeIdToBand,
  normalizePromptSubject,
} from '../presets/promptTagRegistry';
import {
  PROMPT_PRESETS,
  composeTieredPrompt,
} from '../presets/promptSpecComposer';
import { PROMPT_FEW_SHOT_EXAMPLES } from '../presets/promptFewShotExamples';

describe('PromptTagRegistry & Author Catalog Parity (Stage 6)', () => {
  it('syncs every non-alias engine in EngineRegistry with ENGINE_CONFIG_PRESETS and ENGINE_PROMPT_SPECS', () => {
    const nonAliasEngines = EngineRegistry.getAllEngines().filter(
      (e) => !ALIAS_PROMPT_ENGINE_IDS.has(e.engineId)
    );
    expect(nonAliasEngines).toHaveLength(45);

    const promptIds = new Set(ENGINE_PROMPT_SPECS.map((e) => e.engineId));
    expect(promptIds.size).toBe(45);

    for (const eng of nonAliasEngines) {
      expect(
        promptIds.has(eng.engineId),
        `Missing engine in ENGINE_PROMPT_SPECS: ${eng.engineId}`
      ).toBe(true);
      expect(
        ENGINE_CONFIG_PRESETS[eng.engineId],
        `Missing engine in ENGINE_CONFIG_PRESETS: ${eng.engineId}`
      ).toBeDefined();
    }
  });

  it('syncs every widget in WIDGET_REGISTRY with WIDGET_TAG_SPECS and GUIDE_WIDGET_EXAMPLES', () => {
    expect(REGISTERED_WIDGET_TYPES.length).toBe(37);
    const specIds = new Set(WIDGET_TAG_SPECS.map((w) => w.id));
    const guideIds = new Set(GUIDE_WIDGET_EXAMPLES.map((w) => w.id));

    for (const wType of REGISTERED_WIDGET_TYPES) {
      expect(specIds.has(wType), `Missing widget in WIDGET_TAG_SPECS: ${wType}`).toBe(true);
      expect(guideIds.has(wType), `Missing widget in GUIDE_WIDGET_EXAMPLES: ${wType}`).toBe(true);
    }
    expect(specIds.size).toBe(REGISTERED_WIDGET_TYPES.length);
  });

  it('includes all 15 canonical block_* types in CANONICAL_BLOCK_SPECS and BLOCK_TYPE_TEMPLATES', () => {
    const types = new Set(CANONICAL_BLOCK_SPECS.map((b) => b.type));
    const templateTypes = new Set(BLOCK_TYPE_TEMPLATES.map((t) => t.type));
    expect(types.size).toBe(15);
    expect(templateTypes.size).toBe(15);
    const expected = [
      'block_anchor_fact',
      'block_dialogue',
      'block_theory_rule',
      'block_recognition_quiz',
      'block_notebook_task',
      'block_boss_challenge',
      'block_somatic_pause',
      'block_interactive_sandbox',
      'block_text_marking',
      'block_logic_review',
      'block_cloze_fill',
      'block_matching_pairs',
      'block_ordering_sequence',
      'block_bias_detector',
      'block_branching_decision',
    ];
    for (const t of expected) {
      expect(types.has(t as any), `Missing canonical block in CANONICAL_BLOCK_SPECS: ${t}`).toBe(true);
      expect(templateTypes.has(t), `Missing canonical block in BLOCK_TYPE_TEMPLATES: ${t}`).toBe(true);
    }
  });

  it('keeps composed prompts compact (<= 1500 tokens), age-scoped, and free of legacy aliases', () => {
    const bands: GradeBandId[] = GRADE_BAND_OPTIONS.map((g) => g.id);

    for (const band of bands) {
      const res = composeTieredPrompt({
        gradeBand: band,
        subject: band === '1-4' ? 'math' : band === '5-6' ? 'ukrainian' : 'math',
        outputFormat: 'yaml',
        selectedEngineIds: band === '1-4' ? ['column-arithmetic'] : ['fraction-slicer'],
        includeVarsAndProfiles: band !== '1-4',
        includeAntiGuessing: true,
        includePedagogicalBridge: true,
        developmentalMode: 'none',
        includeFewShot: false,
      });

      expect(res.estimatedTokens).toBeGreaterThanOrEqual(250);
      expect(res.estimatedTokens).toBeLessThanOrEqual(1500);
      // Never emit deprecated shorthand/legacy block types
      expect(res.promptText).not.toMatch(/-\s*type:\s*"?(?:dialogue|quiz|sandbox|somatic_break)"?/);

      if (band === '1-4') {
        expect(res.includedBlockTypes).not.toContain('block_bias_detector');
        expect(res.includedWidgetIds).not.toContain('pythagoras_squares');
        expect(res.includedWidgetIds).not.toContain('express_graph');
      }
    }

    const devPrompt = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'all',
      outputFormat: 'yaml',
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      developmentalMode: 'life_cartridge',
      includeFewShot: false,
    });
    expect(devPrompt.promptText).toContain('packType: "life_cartridge"');
    expect(devPrompt.estimatedTokens).toBeLessThan(500);
  });

  it('validates all 4 grade-band few-shot YAML examples cleanly with zero ContentValidator issues', () => {
    for (const band of ['1-4', '5-6', '7-9', '10-12'] as GradeBandId[]) {
      const ex = PROMPT_FEW_SHOT_EXAMPLES[band];
      const parsed = YamlCurriculumParser.parseQuestYaml(ex.yaml, `fewshot-${band}.yaml`);
      expect(parsed.pipeline.length).toBeGreaterThan(0);
      expect(parsed.estimatedMinutes).toBeGreaterThanOrEqual(10);

      const validation = ContentValidator.validateBlocks(parsed.pipeline);
      expect(
        validation.issues,
        `Few-shot ${band} issues: ${JSON.stringify(validation.issues)}`
      ).toHaveLength(0);
    }
  });

  it('normalizes grade IDs and subject categories across 1-12 grades', () => {
    expect(gradeIdToBand('grade_1')).toBe('1-4');
    expect(gradeIdToBand('grade-04')).toBe('1-4');
    expect(gradeIdToBand('grade_5')).toBe('5-6');
    expect(gradeIdToBand('6')).toBe('5-6');
    expect(gradeIdToBand('grade_7')).toBe('7-9');
    expect(gradeIdToBand('grade_9')).toBe('7-9');
    expect(gradeIdToBand('grade_10')).toBe('10-12');
    expect(gradeIdToBand('grade-12')).toBe('10-12');
    expect(gradeIdToBand(undefined)).toBe('5-6');

    expect(normalizePromptSubject('Математика')).toBe('math');
    expect(normalizePromptSubject('Українська мова')).toBe('ukrainian');
    expect(normalizePromptSubject('Кібербезпека')).toBe('cybersecurity');
    expect(normalizePromptSubject('unknown_subject')).toBe('all');
  });

  it('builds valid bounded prompts for all PROMPT_PRESETS', () => {
    expect(PROMPT_PRESETS.length).toBeGreaterThanOrEqual(5);
    const baseOptions = {
      gradeBand: '5-6' as GradeBandId,
      subject: 'math' as const,
      outputFormat: 'yaml' as const,
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none' as const,
      includeFewShot: false,
    };
    for (const preset of PROMPT_PRESETS) {
      const composed = composeTieredPrompt(preset.apply(baseOptions));
      expect(composed.estimatedTokens).toBeGreaterThan(150);
      expect(composed.estimatedTokens).toBeLessThanOrEqual(1600);
      expect(composed.lineCount).toBeGreaterThan(15);
    }
  });

  it('supports compact shorthand output format for RawTextPasteTab workflow', () => {
    const shorthand = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'math',
      outputFormat: 'shorthand',
      selectedEngineIds: ['fraction-slicer'],
      includeVarsAndProfiles: true,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    });
    expect(shorthand.promptText).toContain('Формат: текстові теги');
    expect(shorthand.promptText).toContain('@Спікер: репліка');
    expect(shorthand.promptText).toContain('fraction-slicer');
    expect(shorthand.estimatedTokens).toBeLessThanOrEqual(1400);
  });

  it('validates Grade 5 lesson with STEM vars, difficultyProfiles, and engine through DropZone parser flow', () => {
    const grade5SampleYaml = `
id: "math-g5-tier-test"
title: "Звичайні дроби: візуальний поділ"
estimatedMinutes: 12
teacherHook: "Запропонуйте учням поділити аркуш паперу навпіл і на чверті перед запуском квесту."
familyMission: "Попросіть дитину розділити піцу або яблуко на 4 рівні частини і назвати 3/4."
pipeline:
  - id: "intro_1"
    type: "block_dialogue"
    speaker: "Провідник"
    text: "Перевіримо, як [[term:чисельник]] і [[term:знаменник]] працюють у житті."
  - id: "theory_1"
    type: "block_theory_rule"
    title: "Частини цілого"
    ruleSummary: "Знаменник показує, на скільки частин поділили ціле: {{fraction_pie:num=3;den=4}}"
  - id: "sandbox_1"
    type: "block_interactive_sandbox"
    engineId: "fraction-slicer"
    instruction: "Відріжте 3/4 піци."
    engineConfig:
      targetNumerator: 3
      targetDenominator: 4
  - id: "task_1"
    type: "block_notebook_task"
    conceptId: "math.fractions.part"
    difficultyTier: "core"
    vars:
      whole: "pick(12, 16, 20)"
      ans: "whole / 4"
    difficultyProfiles:
      scaffold:
        vars:
          whole: "pick(8, 12)"
          ans: "whole / 4"
      extension:
        vars:
          whole: "pick(24, 36)"
          ans: "(whole / 4) * 3"
    notebookPrompt: "Скільки становить 1/4 від {{whole}}?"
    correctAnswer: "{{ans}}"
    hint: "Поділіть число на 4."
`;
    const parsed = YamlCurriculumParser.parseQuestYaml(grade5SampleYaml, 'grade5-tier-test.yaml');
    expect(parsed.pipeline).toHaveLength(4);
    expect(parsed.teacherHook).toBeTruthy();
    expect(parsed.familyMission).toBeTruthy();
    const validation = ContentValidator.validateBlocks(parsed.pipeline);
    expect(validation.issues).toHaveLength(0);
  });

  it('supports Stage 5 combinatorial context, custom subject/domain, textbook metadata, and engine parameters within token limit', () => {
    const res = composeTieredPrompt({
      gradeBand: '7-9',
      subject: 'custom',
      customSubjectLabel: 'Органічна хімія (поглиблено)',
      subjectDomain: 'science',
      bookTitle: 'Хімія 9 клас',
      authorLabel: 'П. П. Попель',
      lessonTitle: 'Розчини та масова частка',
      pedagogicalFocus: 'practice',
      outputFormat: 'yaml',
      selectedEngineIds: ['ballistic-trajectory'],
      selectedEngineParamKeys: {
        'ballistic-trajectory': ['windSpeedMs', 'gravity', 'airDragCoeff'],
      },
      selectedBlockTypes: ['block_theory_rule', 'block_notebook_task', 'block_recognition_quiz'],
      selectedWidgetIds: ['scale_gauge', 'formula'],
      includeVarsAndProfiles: true,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    });

    expect(res.promptText).toContain('Органічна хімія (поглиблено)');
    expect(res.promptText).toContain('Хімія 9 клас');
    expect(res.promptText).toContain('П. П. Попель');
    expect(res.promptText).toContain('Розчини та масова частка');
    expect(res.promptText).toContain('windSpeedMs');
    expect(res.promptText).toContain('airDragCoeff');
    expect(res.includedBlockTypes).toEqual([
      'block_theory_rule',
      'block_recognition_quiz',
      'block_notebook_task',
      'block_interactive_sandbox',
    ]);
    expect(res.includedWidgetIds).toEqual(['scale_gauge', 'formula']);
    expect(res.estimatedTokens).toBeLessThanOrEqual(1500);
  });

  it('supports cumulative grade-band engines, full subject engine list, full explained inlines, standalone complexity/variation, and visible preview', () => {
    const strict79 = getRecommendedEnginesForContext('7-9', 'math', undefined, false);
    const upTo79 = getRecommendedEnginesForContext('7-9', 'math', undefined, true);
    expect(upTo79.length).toBeGreaterThan(strict79.length);
    expect(upTo79.some((e) => e.engineId === 'column-arithmetic')).toBe(true);

    const allSubjectRes = composeTieredPrompt({
      gradeBand: '7-9',
      subject: 'math',
      outputFormat: 'yaml',
      selectedEngineIds: [],
      engineSelectionMode: 'all_for_subject',
      includeLowerGradeEngines: true,
      includeAllInlinesWithHints: true,
      includeComplexityVariation: true,
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    });

    expect(allSubjectRes.includedEngineIds).toEqual(upTo79.map((e) => e.engineId));
    expect(allSubjectRes.includedBlockTypes).toContain('block_interactive_sandbox');
    expect(allSubjectRes.promptText).toContain('Повний перелік рушіїв за предметом');
    expect(allSubjectRes.promptText).toContain('Прямокутник (S, P)');
    expect(allSubjectRes.promptText).toContain('Додатково: рівні складності та варіативність завдань');

    const builderHtml = renderToStaticMarkup(
      React.createElement(TieredPromptBuilder, {
        initialGradeId: 'grade_7',
        initialSubjectCategory: 'math',
        defaultExpanded: true,
      })
    );
    expect(builderHtml).toContain('Перегляд і редагування фінального промту перед копіюванням');
    expect(builderHtml).toContain('Весь перелік за предметом');
    expect(builderHtml).toContain('Показувати й тренажери молодших класів');
    expect(builderHtml).toContain('Усі інлайни й схеми списком із поясненнями');
    expect(builderHtml).toContain('Окремий блок: складність, рівні й варіації завдань');
    expect(builderHtml).toContain('Стороння гра (HTML5 / порт)');
  });

  it('generates standalone + portable external canvas game prompt with theme, safety, compact, and unlock metadata', () => {
    const extRes = composeTieredPrompt({
      gradeBand: '7-9',
      subject: 'biology',
      lessonTitle: 'Проростання насіння та чинники росту',
      outputFormat: 'yaml',
      selectedEngineIds: [],
      includeComplexityVariation: true,
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      developmentalMode: 'external_game',
      includeFewShot: false,
    });

    expect(extRes.promptText).toContain('Проростання насіння та чинники росту');
    expect(extRes.promptText).toContain('combine_theme');
    expect(extRes.promptText).toContain('game_native');
    expect(extRes.promptText).toContain('dt = Math.min(0.05');
    expect(extRes.promptText).toContain('unlockCostInvestment');
    expect(extRes.promptText).toContain('GAME_CONFIG.compact');
    expect(extRes.promptText).toContain('Складність і варіативність');
    expect(extRes.estimatedTokens).toBeLessThanOrEqual(1200);
  });
});

