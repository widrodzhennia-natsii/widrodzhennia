import { describe, expect, it } from 'vitest';
import {
  PROMPT_PRESETS,
  PromptComposeOptions,
  composeTieredPrompt,
} from '../presets/promptSpecComposer';

const BASE_OPTIONS: PromptComposeOptions = {
  gradeBand: '5-6',
  subject: 'math',
  outputFormat: 'json',
  selectedEngineIds: [],
  includeVarsAndProfiles: false,
  includeAntiGuessing: false,
  includePedagogicalBridge: true,
  developmentalMode: 'none',
  includeFewShot: false,
};

describe('Modular Prompt Pipeline (learning-ux-2026-12 Stage 8)', () => {
  it('registers the three new workflow recipe presets', () => {
    const ids = PROMPT_PRESETS.map((p) => p.id);
    expect(ids).toContain('new_subject_blueprint');
    expect(ids).toContain('story_lesson_4stage');
    expect(ids).toContain('cast_and_relics_pack');
    expect(ids).toContain('external_canvas_game');
  });

  it('builds compact course_blueprint prompt with masterKeys, cast, relics, anti-spoiler, decoupled minigame bible, asset manifest, and pipeline guide', () => {
    const preset = PROMPT_PRESETS.find((p) => p.id === 'new_subject_blueprint')!;
    const res = composeTieredPrompt(
      preset.apply({
        ...BASE_OPTIONS,
        subject: 'history',
        bookTitle: 'Історія України: мандрівка крізь століття',
      })
    );

    expect(res.includedBlockTypes).toEqual([]);
    expect(res.includedWidgetIds).toEqual([]);
    expect(res.promptText).toContain('=== MODULE: BIBLE ===');
    expect(res.promptText).toContain('=== MODULE: MASTER-KEYS ===');
    expect(res.promptText).toContain('=== MODULE: CAST ===');
    expect(res.promptText).toContain('=== MODULE: RELICS ===');
    expect(res.promptText).toContain('=== MODULE: ANTI-SPOILER ===');
    expect(res.promptText).toContain('=== MODULE: MINIGAME-BIBLE ===');
    expect(res.promptText).toContain('=== MODULE: ASSET-MANIFEST ===');
    expect(res.promptText).toContain('=== MODULE: PIPELINE-GUIDE ===');
    expect(res.promptText).toContain('2×2');
    expect(res.promptText).toContain('1` в ряд (смартфон), `2×2` (планшет), `4` в ряд (ПК)');
    expect(res.promptText).toContain('COMBINE_INIT.characters[id]');
    expect(res.promptText).toContain('вбудований системний рушій');
    expect(res.promptText).toContain('відкриті/вільні джерела');
    expect(res.promptText).toContain('гендерно-нейтральн');
    expect(res.estimatedTokens).toBeLessThanOrEqual(1600);
  });

  it('builds focused cast_pack prompt without dumping YAML block schemas', () => {
    const preset = PROMPT_PRESETS.find((p) => p.id === 'cast_and_relics_pack')!;
    const res = composeTieredPrompt(
      preset.apply({
        ...BASE_OPTIONS,
        subject: 'ukrainian',
      })
    );

    expect(res.includedBlockTypes).toEqual([]);
    expect(res.promptText).toContain('=== MODULE: CAST ===');
    expect(res.promptText).toContain('=== MODULE: RELICS ===');
    expect(res.promptText).toContain('=== MODULE: ASSET-MANIFEST ===');
    expect(res.promptText).not.toContain('block_recognition_quiz');
    expect(res.promptText).not.toContain('=== MODULE: 4-STAGE-ARC ===');
    expect(res.promptText).toContain('Точність');
    expect(res.promptText).toContain('Витримка');
    expect(res.promptText).toContain('Дослідження');
    expect(res.promptText).toContain('Власна думка');
    expect(res.promptText).toContain('Повторення');
    expect(res.estimatedTokens).toBeLessThanOrEqual(1000);
  });

  it('builds story_lesson_4stage prompt with hidden 4-stage arc, anti-spoiler, and answer format rules', () => {
    const preset = PROMPT_PRESETS.find((p) => p.id === 'story_lesson_4stage')!;
    const res = composeTieredPrompt(
      preset.apply({
        ...BASE_OPTIONS,
        lessonTitle: 'Периметр і площа прямокутника',
      })
    );

    expect(res.promptText).toContain('=== MODULE: 4-STAGE-ARC ===');
    expect(res.promptText).toContain('ЗАБОРОНЕНО називати ці методичні/психологічні стадії учню');
    expect(res.promptText).toContain('=== MODULE: ANTI-SPOILER ===');
    expect(res.promptText).toContain('=== MODULE: ANSWER-FORMATS ===');
    expect(res.promptText).toContain('inputPlaceholder');
    expect(res.promptText).toContain('БЕЗ спойлера відповіді');
    expect(res.promptText).toContain('answerFields[]');
    expect(res.promptText).toContain('depthMode');
    expect(res.promptText).toContain('thinkPrompt');
  });

  it('supports optional planned light diagrams module without altering WIDGET_TAG_SPECS', () => {
    const res = composeTieredPrompt({
      ...BASE_OPTIONS,
      includePlannedWidgetsGuide: true,
    });
    expect(res.promptText).toContain('=== MODULE: LIGHT-TEXT-DIAGRAMS ===');
    expect(res.promptText).toContain('table_calc');
    expect(res.promptText).toContain('bar_chart');
    expect(res.promptText).toContain('force_diagram');
    expect(res.promptText).toContain('geo_step_reveal');
  });

  it('keeps external_game prompt token-efficient while embedding full GAME_WRONG, roundsLog, practicalTotals, sandboxPalette, tasks[], depthMode, and responsive grid', () => {
    const res = composeTieredPrompt({
      ...BASE_OPTIONS,
      developmentalMode: 'external_game',
      lessonTitle: 'Кут і напрям маяка',
    });

    expect(res.promptText).toContain('Freeze & Confirm');
    expect(res.promptText).toContain('GAME_REQUEST_INPUT');
    expect(res.promptText).toContain('COMBINE_INPUT_VALUE');
    expect(res.promptText).toContain('expected');
    expect(res.promptText).toContain('actual');
    expect(res.promptText).toContain('roundsLog');
    expect(res.promptText).toContain('promptText');
    expect(res.promptText).toContain('userAnswer');
    expect(res.promptText).toContain('expectedAnswer');
    expect(res.promptText).toContain('wrongAttempts');
    expect(res.promptText).toContain('firstTry');
    expect(res.promptText).toContain('practicalTotals');
    expect(res.promptText).toContain('sandboxPalette');
    expect(res.promptText).toContain('depthMode');
    expect(res.promptText).toContain('reflectionSummary');
    expect(res.promptText).toContain('tasks[]');
    expect(res.promptText).toContain('storyContext');
    expect(res.promptText).toContain('COMBINE_INIT.characters[id]');
    expect(res.promptText).toContain('`1` в ряд (вузький екран), `2×2` (планшет), `4` в ряд (широкий екран)');
    expect(res.promptText).toContain('гендерно-нейтральн');
    expect(res.promptText).not.toContain('block_theory_rule');
    expect(res.promptText).not.toContain('=== MODULE: RELICS ===');
    expect(res.estimatedTokens).toBeLessThanOrEqual(1200);
  });

  it('supports composable narrative checkboxes and prevents purePracticeNoStory vs quest contradiction', () => {
    const combined = composeTieredPrompt({
      ...BASE_OPTIONS,
      promptScope: 'book',
      includeStoryFrame: true,
      includeDialogueBlocks: true,
      includeCourseCanon: true,
      purePracticeNoStory: false,
    });
    expect(combined.promptText).toContain('вступна ситуація/репліка');
    expect(combined.promptText).toContain('діалоги персонажів (`block_dialogue`');
    expect(combined.promptText).toContain('Канон BIBLE для курсу');
    expect(combined.promptText).toContain('Скелет: {"course":');
    expect(combined.promptText).toContain('licenseId?(опц.)');
    expect(combined.promptText).toContain(
      'modalityBreakdown:{text?:{originKind,aiSharePercent,humanSharePercent}'
    );
    expect(combined.promptText).toContain('`correctAnswer`');
    expect(combined.promptText).toContain('`reflectionSummary.thinkPrompt`');

    const pureQuest = composeTieredPrompt({
      ...BASE_OPTIONS,
      pedagogicalFocus: 'quest',
      purePracticeNoStory: true,
      includeStoryFrame: true,
      includeDialogueBlocks: true,
    });
    expect(pureQuest.promptText).toContain('Без сюжету, персонажів і діалогів');
    expect(pureQuest.promptText).toContain('без діалогів (увімкнено чистий практикум)');
    expect(pureQuest.promptText).not.toContain('Пов’яжи кроки наскрізною історією через діалоги');
  });

  it('honors JSON format, selected engines, and optional modules in course_blueprint and cast_pack', () => {
    const blueprint = composeTieredPrompt({
      ...BASE_OPTIONS,
      outputPipelineStage: 'course_blueprint',
      outputFormat: 'json',
      selectedEngineIds: ['coordinate-plane'],
      includeFourStageArc: true,
      includeAnswerFormatRules: true,
      includePlannedWidgetsGuide: true,
      includeVarsAndProfiles: true,
      includeAntiGuessing: true,
      includeComplexityVariation: true,
      includeMicroAnchors: true,
      includePedagogicalBridge: true,
    });
    expect(blueprint.promptText).toContain('ОДИН чистий валідний JSON');
    expect(blueprint.promptText).toContain('coordinate-plane');
    expect(blueprint.promptText).toContain('=== MODULE: 4-STAGE-ARC ===');
    expect(blueprint.promptText).toContain('=== MODULE: ANSWER-FORMATS ===');
    expect(blueprint.promptText).toContain('=== MODULE: LIGHT-TEXT-DIAGRAMS ===');
    expect(blueprint.promptText).toContain('DAG `vars`');
    expect(blueprint.promptText).toContain('Анти-вгадування');
    expect(blueprint.promptText).toContain('Рівні складності');
    expect(blueprint.promptText).toContain('microAnchors[]');
    expect(blueprint.promptText).toContain('teacherHook');
    expect(blueprint.promptText).toContain('characters[]');
    expect(blueprint.promptText).toContain('`correctAnswer`');
    expect(blueprint.promptText).toContain('reflectionSummary.thinkPrompt');
    expect(blueprint.promptText).toContain('`licenseId?` (опц.)');

    const castPackJson = composeTieredPrompt({
      ...BASE_OPTIONS,
      outputPipelineStage: 'cast_pack',
      outputFormat: 'json',
    });
    expect(castPackJson.promptText).toContain('ОДИН чистий валідний JSON');
    expect(castPackJson.promptText).toContain('"characters":[...]');
    expect(castPackJson.promptText).not.toContain('JSON/YAML');
    expect(castPackJson.promptText).toContain('characters[]');
    expect(castPackJson.estimatedTokens).toBeLessThanOrEqual(1000);
  });

  it('assigns every preset to an explicit group for UI separation', () => {
    const validGroups = new Set(['import_json', 'planning', 'special_contour']);
    for (const preset of PROMPT_PRESETS) {
      expect(validGroups.has(preset.group)).toBe(true);
    }
    expect(PROMPT_PRESETS.some((p) => p.group === 'import_json')).toBe(true);
    expect(PROMPT_PRESETS.some((p) => p.group === 'planning')).toBe(true);
    expect(PROMPT_PRESETS.some((p) => p.group === 'special_contour')).toBe(true);
  });
});
