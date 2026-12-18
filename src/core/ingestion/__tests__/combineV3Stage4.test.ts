import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  extractMicroFramesFromChapter,
  isBlockOverloadedForAutoMicro,
} from '../../pedagogy/microFeedExtractor';
import {
  ScenarioContractValidator,
  buildCombineSmokeLesson,
} from '../scenario-contract-validator';
import { serializeLessonToYaml } from '../../export/course-exporter';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import { composeTieredPrompt } from '../../../features/author-studio/presets/promptSpecComposer';
import { AuthorTopBar } from '../../../features/author-studio/components/AuthorTopBar';
import { AuthorGateDrawer } from '../../../features/author-studio/components/AuthorGateDrawer';
import { BlockPropertyEditorSwitch } from '../../../features/author-studio/editors/BlockPropertyEditorSwitch';
import { ImportQueuePanel } from '../../../features/importer/ImportQueuePanel';
import { ExtractedLessonItem } from '../archive-extractor';
import type { Chapter } from '../../../curriculum/types';

describe('Combine Engine v3 — Stage 4 (Lesson Workshop, 1-2 Thesis Budget & ScenarioContractValidator)', () => {
  it('4.1 uses "Майстерня уроків" across UI components instead of "Студія автора"', () => {
    const topBarHtml = renderToStaticMarkup(
      React.createElement(AuthorTopBar, {
        studioTab: 'editor',
        lessonId: 'l1',
        lessonTitle: 'Урок 1',
        lessonDesc: 'Опис',
        lessonStage: '',
        draftBlocks: [],
        activeGrade: undefined,
        activeSubject: undefined,
        onExitStudio: () => {},
        onSetStudioTab: () => {},
        onOpenImportModal: () => {},
        onToggleGateSettings: () => {},
        onLockSession: () => {},
        onNotify: () => {},
      })
    );
    expect(topBarHtml).toContain('Майстерня уроків');
    expect(topBarHtml).not.toContain('Студія автора');

    const gateDrawerHtml = renderToStaticMarkup(
      React.createElement(AuthorGateDrawer, {
        gateMode: 'math',
        draftPin: '1234',
        onDraftPinChange: () => {},
        onSetGateConfig: () => {},
        onResetStudentProgress: () => {},
        onClose: () => {},
        onNotify: () => {},
      })
    );
    expect(gateDrawerHtml).toContain('Майстерні уроків');
    expect(gateDrawerHtml).not.toContain('Студії автора');
  });

  it('4.2 enforces 1-2 thesis density budget & anti-overload protection in microFeedExtractor', () => {
    const overloadedBlock: any = {
      id: 'heavy_theory',
      type: 'block_theory_rule',
      title: 'Великий комбінований конспект',
      ruleSummary:
        'Кольори спектра формують веселку після дощу. {{fraction_pie:num=1;den=4}} Окремо горизонт визначає видиму межу неба та землі. {{fraction_pie:num=2;den=5}} Додатково температура повітря змінюється з висотою кожні сто метрів. Цей абзац навмисно перевищує двісті пʼятдесят символів для тесту.',
      formulaText: '$T = T_0 - 0.6 \\cdot h$',
      stepByStepBreakdown: ['Крок 1', 'Крок 2', 'Крок 3', 'Крок 4'],
    };
    expect(isBlockOverloadedForAutoMicro(overloadedBlock)).toBe(true);

    const tinyLeadMultiWidgetBlock: any = {
      id: 'tiny_multi',
      type: 'block_anchor_fact',
      headline: 'Дві схеми без короткої тези',
      contentSummary: 'Схема: {{fraction_pie:num=1;den=2}} та {{fraction_pie:num=1;den=3}}',
    };
    expect(isBlockOverloadedForAutoMicro(tinyLeadMultiWidgetBlock)).toBe(true);

    const curatedPriorityBlock: any = {
      id: 'curated_rule',
      type: 'block_theory_rule',
      microEligible: true,
      title: 'Правило горизонту',
      ruleSummary:
        'Повний текст правила з додатковими деталями для уроку, що не мають потрапляти цілком до картки.',
      microSummary: 'Горизонт — уявна лінія, де небо сходиться із землею.',
      associativeHook: 'Стань у чистому полі й подивись удалину!',
      stepByStepBreakdown: ['Визнач сторони світу', 'Знайди лінію горизонту'],
    };
    expect(isBlockOverloadedForAutoMicro(curatedPriorityBlock)).toBe(false);

    const frames = extractMicroFramesFromChapter({
      chapter: {
        id: 'ch_density',
        title: 'Світ довкола',
        description: 'Тест щільності',
        lesson: { storyText: '' } as Chapter['lesson'],
      },
      pipeline: [overloadedBlock, tinyLeadMultiWidgetBlock, curatedPriorityBlock],
      gradeId: 'grade-05',
      gradeLabel: '5 клас',
      subjectId: 'science',
      subjectTitle: 'Пізнаємо природу',
      subjectCategory: 'science',
      chapterIndex: 0,
    });

    const heavyCard = frames.find((f) => f.id.includes('step_0'));
    expect(heavyCard).toBeDefined();
    expect(heavyCard?.bodyText).toBe('Кольори спектра формують веселку після дощу.');
    expect(heavyCard?.stepHighlights).toBeUndefined();
    expect(heavyCard?.inlineWidgetMarkup).toBeUndefined();

    const tinyCard = frames.find((f) => f.id.includes('step_1'));
    expect(tinyCard).toBeUndefined();

    const curatedCard = frames.find((f) => f.id.includes('step_2'));
    expect(curatedCard?.bodyText).toBe('Горизонт — уявна лінія, де небо сходиться із землею.');
    expect(curatedCard?.associativeHook).toContain('чистому полі');
  });

  it('4.3 preserves per-block tags through YAML round-trip, renders Workshop tag controls, and updates prompt generator', () => {
    const smoke = buildCombineSmokeLesson();
    const yamlText = serializeLessonToYaml({
      id: smoke.id,
      title: smoke.title,
      subjectId: smoke.subjectId,
      gradeId: smoke.gradeId,
      estimatedMinutes: smoke.estimatedMinutes,
      teacherHook: smoke.teacherHook,
      familyMission: smoke.familyMission,
      blocks: smoke.blocks,
    });

    const parsed = YamlCurriculumParser.parseQuestYaml(yamlText, 'smoke.yaml');
    expect(parsed.pipeline).toHaveLength(smoke.blocks.length);

    const anchor = parsed.pipeline[0] as any;
    expect(anchor.blockRoleTag).toBe('theory');
    expect(anchor.microEligible).toBe(true);
    expect(anchor.microSummary).toBe('Площа прямокутника S = a · b — кількість одиничних плиток у сітці.');
    expect(anchor.associativeHook).toContain('підлогу');

    const task = parsed.pipeline[2] as any;
    expect(task.blockRoleTag).toBe('practice_task');
    expect(task.theoryRefId).toBe('smoke_theory_rect');

    const sandboxGame = parsed.pipeline[5] as any;
    expect(sandboxGame.blockRoleTag).toBe('sandbox_game');
    expect(sandboxGame.sandboxPalette).toBe('combine_theme');

    const editorHtml = renderToStaticMarkup(
      React.createElement(BlockPropertyEditorSwitch, {
        block: sandboxGame,
        selectedBlockIdx: 5,
        totalBlocks: parsed.pipeline.length,
        resolvedPreviewVars: {},
        draftBlocks: parsed.pipeline,
        gradeId: 'grade-05',
        subjectCategory: 'math',
        onUpdateBlock: () => {},
        onMoveBlockUp: () => {},
        onDeleteBlock: () => {},
        onRegenerateVars: () => {},
        registerFocus: () => ({ onFocus: () => {} }),
        onNotify: () => {},
      })
    );
    expect(editorHtml).toContain('Методичні та розширені налаштування');
    expect(editorHtml).toContain('Коротка теза для картки повторення');
    expect(editorHtml).toContain('Образ або асоціація для пам’яті');
    expect(editorHtml).toContain('Посилання на правило');
    expect(editorHtml).toContain('Кольорова схема міні-гри');
    expect(editorHtml).toContain('fraction-slicer');

    const promptRes = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'math',
      outputFormat: 'yaml',
      selectedEngineIds: ['sandbox-game-bridge'],
      includeVarsAndProfiles: true,
      includeAntiGuessing: true,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
      includeMicroAnchors: true,
    });
    expect(promptRes.promptText).toContain('blockRoleTag');
    expect(promptRes.promptText).toContain('sandboxPalette');
    expect(promptRes.promptText).toContain('1 картка = 1–2 тези');
    expect(promptRes.estimatedTokens).toBeLessThanOrEqual(1500);
  });

  it('4.4 validates smoke polygon with zero errors/warnings and enforces two-level ScenarioContractValidator rules', () => {
    const smoke = buildCombineSmokeLesson();
    const smokeCheck = ScenarioContractValidator.validateLessonContract({
      blocks: smoke.blocks,
      title: smoke.title,
      subjectId: smoke.subjectId,
      gradeId: smoke.gradeId,
    });
    expect(smokeCheck.isValid).toBe(true);
    expect(smokeCheck.errors).toHaveLength(0);
    expect(smokeCheck.warnings).toHaveLength(0);

    const brokenResult = ScenarioContractValidator.validateLessonContract({
      title: 'Пошкоджений урок',
      blocks: [
        {
          id: 'b_eng_unknown',
          type: 'block_interactive_sandbox',
          engineId: 'non-existent-engine-xyz',
          instruction: 'Тест невідомого рушія.',
          config: {},
        },
        {
          id: 'b_eng_missing_cfg',
          type: 'block_interactive_sandbox',
          engineId: 'fraction-slicer',
          instruction: 'Тест без обовʼязкових полів.',
          config: {},
        },
        {
          id: 'b_broken_ref',
          type: 'block_notebook_task',
          title: 'Задача з битим посиланням',
          notebookPrompt: 'Обчисліть 2 + 2',
          correctAnswer: '',
          theoryRefId: 'missing_theory_id',
        },
        {
          id: 'b_bad_quiz',
          type: 'block_recognition_quiz',
          question: 'Питання без варіантів',
          options: ['Лише один варіант'],
          correctIndex: 4,
        },
      ],
    });
    expect(brokenResult.isValid).toBe(false);
    const errorCodes = new Set(brokenResult.errors.map((e) => e.code));
    expect(errorCodes.has('UNKNOWN_ENGINE_ID')).toBe(true);
    expect(errorCodes.has('MISSING_ENGINE_CONFIG_KEYS')).toBe(true);
    expect(errorCodes.has('BROKEN_THEORY_REF')).toBe(true);
    expect(errorCodes.has('MISSING_TASK_ANSWER')).toBe(true);
    expect(errorCodes.has('INVALID_QUIZ_CRITERIA')).toBe(true);

    // Warning-only lesson: missing conceptId, overloaded theory, no differentiation, no hints/traps -> still isValid: true!
    const warningOnlyResult = ScenarioContractValidator.validateLessonContract({
      title: 'Урок з порадами якості',
      blocks: [
        {
          id: 't1',
          type: 'block_theory_rule',
          title: 'Довге правило',
          ruleSummary: 'А'.repeat(270),
        },
        {
          id: 'q1',
          type: 'block_recognition_quiz',
          question: 'Скільки буде 2 + 3?',
          options: [
            { text: '4', isCorrect: false },
            { text: '5', isCorrect: true },
          ],
        },
      ],
    });
    expect(warningOnlyResult.isValid).toBe(true);
    expect(warningOnlyResult.errors).toHaveLength(0);
    const warningCodes = new Set(warningOnlyResult.warnings.map((w) => w.code));
    expect(warningCodes.has('MISSING_CONCEPT_ID')).toBe(true);
    expect(warningCodes.has('OVERLOADED_THEORY_BLOCK')).toBe(true);
    expect(warningCodes.has('NO_DIFFERENTIATION')).toBe(true);
    expect(warningCodes.has('MISSING_HINT_OR_TRAP')).toBe(true);

    // Verify ImportQueuePanel blocks broken contract but allows warning-only lesson
    const warnQueueItem: ExtractedLessonItem = {
      fileName: 'warn-lesson.yaml',
      id: 'warn_lesson',
      title: 'Урок із порадами',
      fileType: 'lesson',
      pipeline: [
        {
          id: 'q1',
          type: 'block_recognition_quiz',
          question: 'Скільки буде 2 + 3?',
          options: [
            { text: '4', isCorrect: false },
            { text: '5', isCorrect: true },
          ],
        } as any,
      ],
    };
    const warnPanelHtml = renderToStaticMarkup(
      React.createElement(ImportQueuePanel, {
        fileQueue: [warnQueueItem],
        currentGradeName: '5 клас',
        onDeduplicate: () => {},
        onUpdateFileType: () => {},
        onMoveUp: () => {},
        onMoveDown: () => {},
        onRemoveItem: () => {},
        onUpdateItemId: () => {},
        onExecuteImport: () => {},
      })
    );
    expect(warnPanelHtml).toContain('Контракт валідний');
    expect(warnPanelHtml).toContain('Порад якості');
    expect(warnPanelHtml).toContain('Імпортувати 1 елемент');
  });
});
