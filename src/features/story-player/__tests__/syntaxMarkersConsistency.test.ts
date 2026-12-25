import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { INLINE_TEXT_TAG_SPECS } from '../../author-studio/presets/promptTagInline';
import { BRACKET_ROLE_LABELS } from '../../author-studio/richtext/inlineBlockDecomposer';
import { composeTieredPrompt } from '../../author-studio/presets/promptSpecComposer';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.resolve(ROOT, relPath), 'utf8');
}

describe('Ukrainian syntax & morpheme marker consistency', () => {
  it('comfort.css does not stack text-decoration underline onto .sem-* markers under data-dual-coding', () => {
    const comfortCss = readProjectFile('src/styles/comfort.css');
    const dualCodingBlockMatch = comfortCss.match(
      /body\[data-dual-coding='true'\][\s\S]{0,600}/
    );
    expect(dualCodingBlockMatch).not.toBeNull();
    const block = dualCodingBlockMatch![0];
    expect(block).toContain('text-decoration: none');
    expect(block).not.toMatch(/text-decoration:\s*underline/);
  });

  it('semantics-and-widgets.css and exportThemeStyles.ts use crisp 2-line gradient for pred and define stem/postfix morphemes', () => {
    const semCss = readProjectFile('src/styles/components/semantics-and-widgets.css');
    const exportTs = readProjectFile('src/features/export/exportThemeStyles.ts');

    // No blurry double borders on web or export styles (except forced-colors accessibility fallback)
    const semCssWithoutForced = semCss.replace(/@media\s*\(forced-colors:\s*active\)\s*\{[\s\S]*?\n\}/g, '');
    expect(semCssWithoutForced).not.toMatch(/4px\s+double/);
    expect(semCssWithoutForced).not.toMatch(/3px\s+double/);
    expect(exportTs).not.toMatch(/3px\s+double/);
    expect(exportTs).not.toMatch(/4px\s+double/);

    // Explicit separated 2-line gradient on both .sem-pred and .export-sem--pred
    expect(semCss).toMatch(/\.sem-pred\s*\{[\s\S]*?linear-gradient/);
    expect(exportTs).toMatch(/\.export-sem--pred\s*\{[\s\S]*?linear-gradient/);

    // All .sem-* classes clear text-decoration and define neutral preview chip
    expect(semCss).toContain('.syntax-preview-chip');
    expect(semCss).toContain('.morpheme-stem');
    expect(semCss).toContain('.morpheme-postfix');
  });

  it('uses canonical non-ambiguous Ukrainian grammar glyphs in prompt tags and decomposer', () => {
    const byId = new Map(INLINE_TEXT_TAG_SPECS.map((t) => [t.id, t]));

    expect(byId.get('subj')?.label).toBe('Підмет ───');
    expect(byId.get('subj')?.label).not.toContain('═');
    expect(byId.get('pred')?.label).toBe('Присудок ═══');
    expect(byId.get('pred')?.label).not.toContain('≡');
    expect(byId.get('attr')?.label).toBe('Означення 〰');
    expect(byId.get('obj')?.label).toBe('Додаток - - -');
    expect(byId.get('adv')?.label).toBe('Обставина ─·─·');

    expect(BRACKET_ROLE_LABELS.subj.icon).toBe('───');
    expect(BRACKET_ROLE_LABELS.pred.icon).toBe('═══');
    expect(BRACKET_ROLE_LABELS.attr.icon).toBe('〰');
    expect(BRACKET_ROLE_LABELS.obj.icon).toBe('- - -');
    expect(BRACKET_ROLE_LABELS.adv.icon).toBe('─·─·');
  });

  it('includes canonical syntax legend only in prompts where syntax tags apply', () => {
    const ukPrompt = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'ukrainian',
      lessonTitle: 'Головні члени речення',
      developmentalMode: 'none',
      outputFormat: 'json',
      selectedEngineIds: [],
      engineSelectionMode: 'manual',
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      includeFewShot: false,
    });
    expect(ukPrompt.promptText).toContain('[[subj]] = 1 лінія (───)');
    expect(ukPrompt.promptText).toContain('[[pred]] = 2 лінії (═══)');

    const mathPrompt = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'math',
      lessonTitle: 'Дроби',
      developmentalMode: 'none',
      outputFormat: 'json',
      selectedEngineIds: [],
      engineSelectionMode: 'manual',
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      includeFewShot: false,
    });
    expect(mathPrompt.promptText).not.toContain('Синтаксис (стандарт):');
  });

  it('renders neutral .syntax-preview-chip swatches across engine, exercise, editor, and guide legend', () => {
    const engine = readProjectFile('src/engines/morpheme-syntax/MorphemeSyntaxEngine.tsx');
    const block = readProjectFile('src/features/story-player/TextMarkingBlock.tsx');
    const editor = readProjectFile('src/features/author-studio/editors/TextMarkingEditorForm.tsx');
    const guide = readProjectFile('src/features/author-studio/AuthorGuidePanel.tsx');
    const richField = readProjectFile('src/features/author-studio/richtext/StructuredRichFieldEditor.tsx');

    expect(engine).toContain('syntax-preview-chip');
    expect(engine).toContain('1 суцільна лінія');
    expect(engine).toContain('2 паралельні лінії');

    expect(block).toContain('syntax-preview-chip');
    expect(block).toContain('morpheme-stem');
    expect(block).toContain('morpheme-postfix');

    expect(editor).toContain('syntax-preview-chip');
    expect(guide).toContain('syntax-preview-chip');
    expect(guide).toContain('1 лінія');
    expect(guide).toContain('2 лінії');
    expect(richField).toContain('─── Підмет');
    expect(richField).not.toContain('═ Підмет');
  });
});
