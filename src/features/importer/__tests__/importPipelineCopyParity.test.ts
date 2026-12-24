import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../components/ui/Modal', () => ({
  Modal: ({ isOpen, title, children }: any) =>
    isOpen ? React.createElement('div', { 'data-testid': 'modal', 'data-title': title }, title, children) : null,
}));
import { IMPORT_PIPELINE_COPY } from '../importPipelineCopy';
import { buildSubjectScaffoldZipBytes } from '../subjectScaffoldZip';
import { RawTextPasteTab } from '../RawTextPasteTab';
import { TieredPromptBuilder } from '../TieredPromptBuilder';
import { AuthorYamlEditorPane } from '../../author-studio/components/AuthorYamlEditorPane';
import { SmartPromptBuilderModal } from '../../author-studio/components/SmartPromptBuilderModal';
import { composeTieredPrompt } from '../../author-studio/presets/promptSpecComposer';
import { convertJsonToYaml, looksLikeJson } from '../../../services/yaml/yamlSyntaxSanitizer';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import { ContentValidator } from '../../../core/ingestion/content-validator';

describe('Stage 4: JSON-to-YAML import pipeline clarity & parity', () => {
  it('explains JSON-from-AI → YAML storage inside the subject scaffold ZIP README', () => {
    const zipBytes = buildSubjectScaffoldZipBytes({
      gradeId: 'grade_5',
      subjectId: 'history_ua',
      subjectTitle: 'Історія України',
      authorLabel: 'Шкільна майстерня',
    });
    const unpacked = unzipSync(zipBytes);
    const readmeKey = Object.keys(unpacked).find((k) => k.endsWith('/README.txt'));
    expect(readmeKey).toBeTruthy();

    const readme = strFromU8(unpacked[readmeKey!]);
    expect(readme).toContain('.yaml');
    expect(readme).toContain('JSON');
    expect(readme).toContain('автоматично конвертує JSON у YAML');
  });

  it('shows live JSON-detected badge in RawTextPasteTab and AuthorYamlEditorPane', () => {
    const jsonInput = JSON.stringify(
      {
        id: 'ua-lesson-1',
        title: 'Словосполучення: приклади',
        blocks: [],
      },
      null,
      2
    );

    const pasteHtml = renderToStaticMarkup(
      React.createElement(RawTextPasteTab, {
        rawText: jsonInput,
        onChangeRawText: () => {},
        onSuccess: () => {},
      })
    );
    expect(pasteHtml).toContain(IMPORT_PIPELINE_COPY.jsonDetectedBadge);
    expect(pasteHtml).toContain(IMPORT_PIPELINE_COPY.rawPasteHeader);

    const yamlEditorHtml = renderToStaticMarkup(
      React.createElement(AuthorYamlEditorPane, {
        yamlCodeText: jsonInput,
        yamlParseError: null,
        blocksCount: 0,
        isContractValid: true,
        onChangeYaml: () => {},
        onRefreshFromBuilder: () => {},
        onExportYaml: () => {},
        registerFocus: () => ({ onFocus: () => {} }),
      })
    );
    expect(yamlEditorHtml).toContain(IMPORT_PIPELINE_COPY.yamlEditorJsonDetectedHint);
    expect(yamlEditorHtml).toContain(IMPORT_PIPELINE_COPY.yamlEditorConvertButton);

    const plainYamlHtml = renderToStaticMarkup(
      React.createElement(AuthorYamlEditorPane, {
        yamlCodeText: 'id: sample\ntitle: Тема уроку\nblocks: []\n',
        yamlParseError: null,
        blocksCount: 0,
        isContractValid: true,
        onChangeYaml: () => {},
        onRefreshFromBuilder: () => {},
        onExportYaml: () => {},
        registerFocus: () => ({ onFocus: () => {} }),
      })
    );
    expect(plainYamlHtml).not.toContain(IMPORT_PIPELINE_COPY.yamlEditorConvertButton);
  });

  it('aligns SmartPromptBuilderModal to strict JSON output without duplicate destination meta fields', () => {
    const html = renderToStaticMarkup(
      React.createElement(SmartPromptBuilderModal, {
        isOpen: true,
        onClose: () => {},
        activeGrade: { id: 'grade_5', name: '5 клас', subjects: [] } as any,
        activeSubject: {
          id: 'math',
          name: 'Математика',
          subjectCategory: 'math',
          chapters: [],
        } as any,
        lessonTitle: 'Звичайні дроби',
        draftBlocks: [],
        onNotify: () => {},
      })
    );
    expect(html).toContain(IMPORT_PIPELINE_COPY.promptBuilderModalTitle);
    expect(html).toContain(IMPORT_PIPELINE_COPY.pipelineFlowLine);
    expect(html).toContain(IMPORT_PIPELINE_COPY.promptFormatLabels.json);
    expect(html).toContain('Контекст з кроку 1:');
  });

  it('marks planning prompts clearly as non-auto-import references', () => {
    const courseBlueprint = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'history',
      outputPipelineStage: 'course_blueprint',
      outputFormat: 'json',
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    });
    expect(courseBlueprint.promptText).toContain('не авто-імпорт уроку');

    const castPack = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'history',
      outputPipelineStage: 'cast_pack',
      outputFormat: 'json',
      selectedEngineIds: [],
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
    });
    expect(castPack.promptText).toContain('не авто-імпорт уроку');
    expect(castPack.promptText).not.toContain('JSON/YAML');

    const builderHtml = renderToStaticMarkup(
      React.createElement(TieredPromptBuilder, {
        initialGradeId: 'grade_5',
        initialSubjectCategory: 'math',
        initialOutputFormat: 'json',
        hideDestinationMetaFields: true,
      })
    );
    expect(builderHtml).toContain(IMPORT_PIPELINE_COPY.promptFormatLabels.json);
  });

  it('round-trips JSON → YAML → parsed lesson preserving Cyrillic, special chars, and inline tags', () => {
    const aiLessonJson = JSON.stringify({
      id: 'ua-syntax-roundtrip',
      title: 'Речення: «головні» та другорядні члени (5 клас)',
      description: 'Практикум із розміткою [[subj:підмет]] і формулами $a + b = c$.',
      blocks: [
        {
          id: 'blk-rule-1',
          type: 'block_theory_rule',
          title: 'Підмет і присудок: база',
          ruleSummary:
            '[[subj:Ясний місяць]] [[pred:освітлював]] берег — «тиша» [100%], тег {{highlight:увага}}.',
        },
        {
          id: 'blk-quiz-1',
          type: 'block_interactive_quiz',
          question: 'Оберіть правильне позначення підмета у виразі [[subj:Дніпро]]:',
          options: [
            { id: 'o1', text: '[[subj:...]]', isCorrect: true },
            { id: 'o2', text: '[[pred:...]]', isCorrect: false },
          ],
          explanation: 'Підмет позначається інлайн-тегом [[subj:...]].',
        },
      ],
    });

    expect(looksLikeJson(aiLessonJson)).toBe(true);
    const conv = convertJsonToYaml(aiLessonJson);
    expect(conv.error).toBeUndefined();
    expect(conv.yaml).toBeTruthy();
    expect(conv.yaml).toContain('[[subj:Ясний місяць]]');
    expect(conv.yaml).toContain('{{highlight:увага}}');
    expect(conv.yaml).toContain('$a + b = c$');

    const parsed = YamlCurriculumParser.parseQuestYaml(conv.yaml!, 'ua-syntax-roundtrip.yaml');
    expect(parsed.title).toBe('Речення: «головні» та другорядні члени (5 клас)');
    expect(parsed.description).toContain('[[subj:підмет]]');
    expect(parsed.pipeline).toHaveLength(2);
    expect((parsed.pipeline[0] as any).ruleSummary).toContain('«тиша» [100%]');
    expect((parsed.pipeline[0] as any).ruleSummary).toContain('{{highlight:увага}}');
    expect(ContentValidator.validateBlocks(parsed.pipeline).issues).toHaveLength(0);
  });
});
