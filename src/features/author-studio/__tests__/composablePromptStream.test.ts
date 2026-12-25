import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  PROMPT_PRESETS,
  PromptComposeOptions,
  composeTieredPrompt,
} from '../presets/promptSpecComposer';
import {
  ENGINE_PROMPT_SPECS,
  INLINE_TEXT_TAG_SPECS,
  WIDGET_TAG_SPECS,
} from '../presets/promptTagRegistry';
import { PromptInlineAndWidgetPicker } from '../../importer/PromptInlineAndWidgetPicker';
import { TieredPromptBuilder } from '../../importer/TieredPromptBuilder';

const baseOptions: PromptComposeOptions = {
  promptScope: 'lesson',
  outputPipelineStage: 'standard',
  gradeBand: '5-6',
  subject: 'math',
  outputFormat: 'json',
  selectedEngineIds: [],
  engineSelectionMode: 'manual',
  includeVarsAndProfiles: false,
  includeAntiGuessing: false,
  includePedagogicalBridge: true,
  developmentalMode: 'none',
  includeFewShot: false,
};

describe('composable whole-book prompt stream', () => {
  it('full_book_stream composes all modules in one unified JSON prompt without duplicating compact 4-stage arc', () => {
    const preset = PROMPT_PRESETS.find((p) => p.id === 'full_book_stream');
    expect(preset).toBeDefined();
    expect(preset?.group).toBe('import_json');

    const options = preset!.apply({
      ...baseOptions,
      includeFourStageArc: true,
      bookTitle: 'Жива математика',
    });
    const result = composeTieredPrompt(options);
    const text = result.promptText;

    expect(text).toContain('=== MODULE: PSYCHOLOGY-APPROACH ===');
    expect(text).toContain('4-крокова драбина підказок');
    expect(text).toContain('при ступорі/втомі');
    expect(text).toContain('Психологічні ролі персонажів');

    expect(text).toContain('=== MODULE: OUTPUT-SEQUENCE ===');
    expect(text).toContain('=== MODULE: BIBLE ===');
    expect(text).toContain('=== MODULE: MASTER-KEYS ===');

    expect(text).toContain('=== MODULE: VISUAL-TAXONOMY ===');
    expect(text).toContain('{{tangle:...}}');
    expect(text).toContain('{{scope_expr:...}}');
    expect(text).toContain('{{hotspot_diagram:...}}');
    expect(text).toContain('blueprint');
    expect(text).toContain('Анти-спойлер');

    expect(text).toContain('=== MODULE: CAST ===');
    expect(text).toContain('=== MODULE: RELICS ===');
    expect(text).toContain('=== MODULE: MINIGAME-BIBLE ===');

    expect(text).toContain('=== MODULE: MINIGAME-INTEGRATION ===');
    expect(text).toContain('game-passport');
    expect(text).toContain('COMBINE_INIT');
    expect(text).toContain('postMessage');
    expect(text).toContain('content/grades/grade-XX/subjects/');

    expect(text).toContain('=== MODULE: ASSET-MANIFEST ===');
    expect(text).not.toContain('=== MODULE: 4-STAGE-ARC ===');
    expect(text).toContain('"course"');
  });

  it('supports selecting cross-subject inline tags and widgets from the full catalog', () => {
    expect(INLINE_TEXT_TAG_SPECS.some((t) => t.id === 'morpheme')).toBe(true);
    expect(WIDGET_TAG_SPECS.some((w) => w.id === 'atom_shell')).toBe(true);

    const mathWithCrossTags = composeTieredPrompt({
      ...baseOptions,
      subject: 'math',
      selectedInlineTagIds: ['morpheme'],
      selectedWidgetIds: ['atom_shell'],
    });
    expect(mathWithCrossTags.promptText).toContain('[[morpheme:');
    expect(mathWithCrossTags.includedWidgetIds).toContain('atom_shell');
    expect(mathWithCrossTags.promptText).toContain('{{atom_shell:');

    const ukrWithAtom = composeTieredPrompt({
      ...baseOptions,
      subject: 'ukrainian',
      selectedWidgetIds: ['atom_shell'],
    });
    expect(ukrWithAtom.includedWidgetIds).toEqual(['atom_shell']);
    expect(ukrWithAtom.promptText).toContain('{{atom_shell:');
  });

  it('allows more than 6 engines in book mode or when allowUnlimitedEngines is enabled', () => {
    const eightEngineIds = ENGINE_PROMPT_SPECS.slice(0, 8).map((e) => e.engineId);
    expect(eightEngineIds.length).toBe(8);

    const lessonCapped = composeTieredPrompt({
      ...baseOptions,
      promptScope: 'lesson',
      allowUnlimitedEngines: false,
      selectedEngineIds: eightEngineIds,
    });
    expect(lessonCapped.includedEngineIds).toHaveLength(6);

    const bookUnlimited = composeTieredPrompt({
      ...baseOptions,
      promptScope: 'book',
      selectedEngineIds: eightEngineIds,
    });
    expect(bookUnlimited.includedEngineIds).toHaveLength(8);

    const explicitUnlimited = composeTieredPrompt({
      ...baseOptions,
      promptScope: 'lesson',
      allowUnlimitedEngines: true,
      selectedEngineIds: eightEngineIds,
    });
    expect(explicitUnlimited.includedEngineIds).toHaveLength(8);
  });

  it('PromptInlineAndWidgetPicker renders both inline [[...]] and widget {{...}} pickers with full-base toggles', () => {
    const html = renderToStaticMarkup(
      React.createElement(PromptInlineAndWidgetPicker, {
        options: baseOptions,
        subjectDomain: 'math',
        onUpdateOptions: () => undefined,
      })
    );
    expect(html).toContain('[[...]]');
    expect(html).toContain('{{...}}');
    expect(html).toContain(`+ Показати всю базу (${INLINE_TEXT_TAG_SPECS.length})`);
    expect(html).toContain(`+ Показати всю базу (${WIDGET_TAG_SPECS.length})`);
  });

  it('TieredPromptBuilder shows auto-pulled counts and subject override toggle when hideDestinationMetaFields is true', () => {
    const html = renderToStaticMarkup(
      React.createElement(TieredPromptBuilder, {
        initialGradeId: 'grade-05',
        initialSubjectCategory: 'math',
        hideDestinationMetaFields: true,
      })
    );
    expect(html).toContain('Підтягнуто:');
    expect(html).toContain('руш.');
    expect(html).toContain('інл.');
    expect(html).toContain('сх.');
    expect(html).toContain('Змінити клас, предмет, профіль');
  });
});
