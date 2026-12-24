import { beforeEach, describe, expect, it } from 'vitest';
import {
  EarnedKeepsakeRecord,
  KEEPSAKE_VISUAL_PRESETS,
  KeepsakeDefinition,
} from '../contracts/keepsake.contract';
import {
  buildKeepsakeSvgString,
  computeKeepsakeVisualSeed,
  sanitizeKeepsakeSvgAsset,
} from '../keepsakes/keepsakeSvgBuilder';
import { evaluateKeepsakesOnQuestEvent } from '../keepsakes/systemKeepsakeEvaluator';
import { useKeepsakeStore } from '../state/useKeepsakeStore';
import {
  parseSubjectManifest,
  parseQuestYaml,
} from '../../services/yaml/questAndManifestParser';
import {
  buildSolutionNotebookChapterFragments,
  buildSolutionNotebookExportMarkdown,
} from '../../features/export/solutionNotebookExporter';
import { BW_PRINT_PALETTE } from '../../features/export/exportThemeStyles';

function makeRecord(overrides: Partial<EarnedKeepsakeRecord> = {}): EarnedKeepsakeRecord {
  return {
    relicId: 'relic_beacon_angle',
    title: 'Табличка маяка',
    origin: 'story',
    subjectId: 'math',
    subjectTitle: 'Математика',
    chapterId: 'ch_angles',
    chapterTitle: 'Кути маяка',
    isKeyHallRelic: true,
    earnedAt: 1700000000000,
    visualSeed: computeKeepsakeVisualSeed('SEED-ALFA', 'relic_beacon_angle', 'e0_c3'),
    visualPreset: 'tablet',
    storyCaption: 'Побудовано промінь маяка під точним кутом.',
    memoryRuleLine: 'Розгорнутий кут завжди дорівнює 180°.',
    excerptText: 'точний кут 60°',
    personalFact: 'точний кут 60°',
    stamps: [
      {
        kind: 'first_try',
        label: 'Точність · із першої спроби',
        earnedAt: 1700000000000,
        angleDeg: -5,
      },
    ],
    ...overrides,
  };
}

describe('Stage 9 (P3): Keepsakes Hall, Subject Shelf & Procedural/Overlay Relics', () => {
  beforeEach(() => {
    useKeepsakeStore.getState().clearAll();
  });

  it('produces distinct deterministic SVG silhouettes across visualPresets and across profileSeeds (including monochrome hatching)', () => {
    const tabletSvg = buildKeepsakeSvgString(makeRecord({ visualPreset: 'tablet' }));
    const scrollSvg = buildKeepsakeSvgString(makeRecord({ visualPreset: 'scroll' }));
    const poetrySvg = buildKeepsakeSvgString(makeRecord({ visualPreset: 'poetry_sheet' }));
    const medallionSvg = buildKeepsakeSvgString(makeRecord({ visualPreset: 'medallion' }));
    const certSvg = buildKeepsakeSvgString(makeRecord({ visualPreset: 'certificate' }));

    expect(new Set([tabletSvg, scrollSvg, poetrySvg, medallionSvg, certSvg]).size).toBe(5);
    expect(tabletSvg).toContain('data-preset="tablet"');
    expect(scrollSvg).toContain('data-preset="scroll"');
    expect(poetrySvg).toContain('data-preset="poetry_sheet"');
    expect(medallionSvg).toContain('data-preset="medallion"');
    expect(certSvg).toContain('data-preset="certificate"');

    // All 12 presets build cleanly
    for (const preset of KEEPSAKE_VISUAL_PRESETS) {
      const svg = buildKeepsakeSvgString(makeRecord({ visualPreset: preset }));
      expect(svg).toContain('<svg');
      expect(svg).toContain(`data-preset="${preset}"`);
    }

    // Two student profileSeeds produce shared preset but distinct personal seed traits
    const seedA = computeKeepsakeVisualSeed('STUDENT-01', 'relic_beacon_angle', 'e0');
    const seedB = computeKeepsakeVisualSeed('STUDENT-02', 'relic_beacon_angle', 'e0');
    expect(seedA).not.toBe(seedB);

    const svgStudentA = buildKeepsakeSvgString(makeRecord({ visualSeed: seedA }));
    const svgStudentB = buildKeepsakeSvgString(makeRecord({ visualSeed: seedB }));
    expect(svgStudentA).not.toBe(svgStudentB);

    // Monochrome mode includes hatch pattern and BW strokes
    const monoSvg = buildKeepsakeSvgString(makeRecord({ visualPreset: 'blueprint' }), {
      isMono: true,
    });
    expect(monoSvg).toContain('<pattern id="ks-hatch-');
    expect(monoSvg).toContain('#0f172a');
  });

  it('renders identical personal overlay layer (stamps + engraving) atop both procedural mode and sanitized author svgAsset', () => {
    const recordBase = makeRecord({
      visualPreset: 'compass',
      personalFact: 'зекономлено 140 грн',
      stamps: [
        {
          kind: 'effort_step_by_step',
          label: 'Прагнення · крок за кроком',
          earnedAt: 1700000000000,
          angleDeg: 6,
        },
      ],
    });
    const proceduralSvg = buildKeepsakeSvgString(recordBase);
    expect(proceduralSvg).toContain('data-keepsake-layer="procedural-preset"');
    expect(proceduralSvg).toContain('data-keepsake-layer="personal-overlay"');
    expect(proceduralSvg).toContain('зекономлено 140 грн');
    expect(proceduralSvg).toContain('rotate(6)');

    const rawAuthorSvg =
      '<svg viewBox="0 0 100 100"><script>alert(1)</script><circle cx="50" cy="50" r="35" onclick="evil()"/></svg>';
    const sanitized = sanitizeKeepsakeSvgAsset(rawAuthorSvg);
    expect(sanitized.kind).toBe('inline_svg');
    if (sanitized.kind === 'inline_svg') {
      expect(decodeURIComponent(sanitized.dataUri)).not.toContain('<script');
      expect(decodeURIComponent(sanitized.dataUri)).not.toContain('onclick');
    }

    const withAssetSvg = buildKeepsakeSvgString({
      ...recordBase,
      svgAsset: rawAuthorSvg,
    });
    expect(withAssetSvg).toContain('data-keepsake-layer="author-asset"');
    expect(withAssetSvg).toContain('data-keepsake-layer="personal-overlay"');
    expect(withAssetSvg).toContain('зекономлено 140 грн');
    expect(withAssetSvg).toContain('rotate(6)');
  });

  it('awards positive, gender-neutral system keepsakes on high errors/attempts, deferred returns, and extra explorations', () => {
    const evalRes = evaluateKeepsakesOnQuestEvent({
      questId: 'q_fractions',
      questTitle: 'Дроби у дорозі',
      subjectId: 'grade_5_math',
      subjectTitle: 'Математика',
      profileSeed: 'SEED-42',
      lessonSteps: [
        { id: 's1', type: 'block_notebook_task', title: 'Задача 1', notebookPrompt: '...' },
        { id: 's2', type: 'block_boss_challenge', title: 'Виклик' },
      ] as any,
      authoredKeepsakes: [
        {
          id: 'relic_fraction_compass',
          title: 'Компас частин',
          origin: 'story',
          isKeyHallRelic: true,
          visualPreset: 'compass',
          storyCaption: 'Розділено припаси точно порівну.',
          memoryRuleLine: 'Знаменник показує, на скільки рівних частин поділено ціле.',
        },
      ],
      byBlock: {
        s1: { totalErrors: 4 },
        s2: { totalErrors: 2 },
      },
      deferredBlockIds: ['s2'],
      completedBlockIds: ['s1', 's2'],
      unlockedHintIds: ['s1'],
      notesCount: 2,
      extraVariantsCount: 3,
      now: 1700000000000,
    });

    const ids = evalRes.recordsToAward.map((r) => r.relicId);
    expect(ids).toContain('relic_fraction_compass');
    expect(ids.some((id) => id.includes('sys_effort_step_by_step'))).toBe(true);
    expect(ids.some((id) => id.includes('sys_after_pause'))).toBe(true);
    expect(ids.some((id) => id.includes('sys_exploration'))).toBe(true);
    expect(ids.some((id) => id.includes('sys_own_thought'))).toBe(true);

    const effortRelic = evalRes.recordsToAward.find((r) =>
      r.relicId.includes('sys_effort_step_by_step')
    )!;
    expect(effortRelic.stamps.some((s) => s.kind === 'effort_step_by_step')).toBe(true);

    // Strictly gender-neutral Ukrainian wording (no masculine defaults)
    const serialized = JSON.stringify(evalRes).toLowerCase();
    expect(serialized).not.toMatch(/дослідник|переможець|упорався|розібрався|наполегливий/);
  });

  it('persists userNote with own_thought stamp, separates subject shelf vs Key Hall relics, parses YAML keepsakes, and handles empty subjects gracefully', () => {
    const store = useKeepsakeStore.getState();
    const keyRelic = makeRecord({
      relicId: 'relic_key_1',
      subjectId: 'grade_5_history',
      subjectTitle: 'Історія',
      isKeyHallRelic: true,
    });
    const shelfOnlyRelic = makeRecord({
      relicId: 'relic_shelf_1',
      title: 'Дрібна знахідка',
      subjectId: 'grade_5_history',
      subjectTitle: 'Історія',
      isKeyHallRelic: false,
      visualPreset: 'archive_card',
    });
    const otherSubjectRelic = makeRecord({
      relicId: 'relic_math_1',
      title: 'Креслення мосту',
      subjectId: 'grade_5_math',
      subjectTitle: 'Математика',
      isKeyHallRelic: true,
      visualPreset: 'blueprint',
    });

    store.awardOrUpdateKeepsakes([keyRelic, shelfOnlyRelic, otherSubjectRelic]);
    store.updateUserNote('relic_shelf_1', 'Цікава знахідка про літопис!');

    const updatedShelf = useKeepsakeStore.getState().getBySubject('grade_5_history');
    expect(updatedShelf).toHaveLength(2);
    const annotated = updatedShelf.find((r) => r.relicId === 'relic_shelf_1')!;
    expect(annotated.userNote).toBe('Цікава знахідка про літопис!');
    expect(annotated.stamps.some((s) => s.kind === 'own_thought')).toBe(true);

    const hallRelics = useKeepsakeStore.getState().getKeyHallRelics();
    expect(hallRelics.map((r) => r.relicId)).toEqual(
      expect.arrayContaining(['relic_key_1', 'relic_math_1'])
    );
    expect(hallRelics.some((r) => r.relicId === 'relic_shelf_1')).toBe(false);

    // Subject with zero authored or earned keepsakes behaves cleanly
    expect(useKeepsakeStore.getState().getBySubject('grade_5_physics')).toEqual([]);
    const emptyEval = evaluateKeepsakesOnQuestEvent({
      questId: 'q_plain',
      questTitle: 'Звичайний урок',
      subjectId: 'grade_5_physics',
      profileSeed: 'SEED-1',
      lessonSteps: [],
      byBlock: {},
      deferredBlockIds: [],
      completedBlockIds: [],
      unlockedHintIds: [],
      notesCount: 0,
      extraVariantsCount: 0,
    });
    expect(emptyEval.recordsToAward).toEqual([]);

    // Manifest & Quest YAML parser keepsakes[] support
    const manifest = parseSubjectManifest(
      `
id: literature
name: Українська література
keepsakes:
  - id: poem_leaf_1
    title: Рядок про весну
    isKeyHallRelic: true
    visualPreset: poetry_sheet
    storyCaption: Збережено улюблену строфу.
    memoryRuleLine: Порівняння будується через слова «як», «мов», «наче».
`,
      'literature'
    );
    expect(manifest.keepsakes).toHaveLength(1);
    expect(manifest.keepsakes![0].visualPreset).toBe('poetry_sheet');

    const quest = parseQuestYaml(`
id: q_lit_1
title: Метафора
keepsakes:
  - id: poem_leaf_2
    title: Запис у гербарій
    visualPreset: leaf
    storyCaption: Знайдено образ природи.
    memoryRuleLine: Метафора переносить ознаки одного предмета на інший.
blocks:
  - type: block_anchor_fact
    headline: Поезія
    contentSummary: Приклад художнього образу.
`);
    expect(quest.keepsakes).toHaveLength(1);
    expect((quest.keepsakes![0] as KeepsakeDefinition).visualPreset).toBe('leaf');

    // Adventure Book export embeds keepsake SVG and userNote cleanly
    const exportFrags = buildSolutionNotebookChapterFragments(
      {
        style: 'adventure',
        entries: [
          {
            id: 'e1',
            timestamp: 1700000000000,
            gradeId: 'grade_5',
            subjectId: 'grade_5_history',
            questId: 'ch_angles',
            questTitle: 'Кути маяка',
            stepId: 's1',
            stepIndex: 0,
            variantKey: 'v0',
            sourceKind: 'story_task',
            promptText: 'Знайдіть кут',
            userAnswer: '60°',
            wrongAttempts: [],
            expectedAnswer: '60°',
            attempts: 1,
            firstTry: true,
            hintLevelUsed: 0,
          },
        ],
        keepsakes: [annotated],
      },
      {
        includeStudentNotes: true,
        includeAnswerKeys: true,
        includeWidgetStoryboards: true,
        colorTheme: 'bw',
        paletteOverride: BW_PRINT_PALETTE,
      }
    );
    expect(exportFrags.chapters.some((c) => c.bodyHtml.includes('Дрібна знахідка'))).toBe(true);
    expect(exportFrags.chapters.some((c) => c.bodyHtml.includes('Цікава знахідка про літопис!'))).toBe(true);

    const exportMd = buildSolutionNotebookExportMarkdown({
      style: 'adventure',
      entries: [],
      keepsakes: [annotated],
    });
    expect(exportMd).toContain('Дрібна знахідка');
    expect(exportMd).toContain('Цікава знахідка про літопис!');
  });
});
