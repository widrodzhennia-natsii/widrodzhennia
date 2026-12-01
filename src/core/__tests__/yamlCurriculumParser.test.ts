import { describe, expect, it } from 'vitest';
import { ContentValidator } from '../ingestion/content-validator';
import { YamlBlueprintParser, YamlCurriculumParser } from '../../services/yamlCurriculumParser';
import {
  YamlDevelopmentalParser,
  createEmptyDevelopmentalBundle,
} from '../../services/yaml/yamlDevelopmentalParser';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { StoryBlock } from '../contracts/campaign.contract';

const gradeChapterFiles = import.meta.glob('/content/grades/**/chapters/*.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const developmentalFiles = import.meta.glob('/content/developmental/**/*.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const lifeCartridgeFiles = import.meta.glob('/content/life-cartridges/**/*.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('YamlCurriculumParser & bundle integrity', () => {
  it('detects YAML content & sorts chapters naturally', () => {
    expect(YamlCurriculumParser.looksLikeYaml('title: Урок 1\nblocks:\n  - type: dialogue')).toBe(true);
    expect(YamlCurriculumParser.looksLikeYaml('Звичайний текст без розмітки')).toBe(false);
    expect(['10-test.yaml', '2-test.yaml', '1-test.yaml'].sort(YamlCurriculumParser.naturalCompare)).toEqual([
      '1-test.yaml',
      '2-test.yaml',
      '10-test.yaml',
    ]);
  });

  it('parses and preserves lesson metadata (estimatedMinutes, teacherHook, familyMission) and nextBlockId', () => {
    const sample = `
id: sample_ch
title: Тестова глава
estimatedMinutes: 18
teacherHook: "Питання уроку"
familyMission: "Сімейний експеримент"
blocks:
  - id: b1
    type: dialogue
    speaker: Наставник
    text: Вітаю!
    nextBlockId: b2
    graphPosition:
      x: 100
      y: 200
  - id: b2
    type: quiz
    question: "2 + 3 = ?"
    options:
      - text: "4"
        isCorrect: false
      - text: "5"
        isCorrect: true
`;
    const parsed = YamlCurriculumParser.parseQuestYaml(sample, 'sample.yaml');
    expect(parsed.estimatedMinutes).toBe(18);
    expect(parsed.teacherHook).toBe('Питання уроку');
    expect(parsed.familyMission).toBe('Сімейний експеримент');
    expect(parsed.pipeline).toHaveLength(2);
    expect((parsed.pipeline[0] as any).nextBlockId).toBe('b2');
    expect((parsed.pipeline[0] as any).graphPosition).toEqual({ x: 100, y: 200 });

    const validation = ContentValidator.validateBlocks(parsed.pipeline);
    expect(validation.isValid).toBe(true);
  });

  it('validates EVERY bundled chapter YAML in content/grades with zero ContentValidator issues', () => {
    const entries = Object.entries(gradeChapterFiles);
    expect(entries.length).toBeGreaterThanOrEqual(11);

    for (const [filePath, rawYaml] of entries) {
      const parsed = YamlCurriculumParser.parseQuestYaml(rawYaml, filePath);
      expect(parsed.pipeline.length, `${filePath} should have >=1 block`).toBeGreaterThan(0);

      const validation = ContentValidator.validateBlocks(parsed.pipeline);
      expect(
        validation.issues,
        `${filePath} validation issues: ${JSON.stringify(validation.issues)}`
      ).toHaveLength(0);
    }
  });

  it('covers 30+ chapters and all 15 canonical block types in grade-05', () => {
    const grade5Chapters = Object.entries(gradeChapterFiles).filter(([filePath]) =>
      filePath.includes('/content/grades/grade-05/')
    );
    expect(grade5Chapters.length).toBeGreaterThanOrEqual(30);

    const observedTypes = new Set<string>();
    for (const [filePath, rawYaml] of grade5Chapters) {
      const parsed = YamlCurriculumParser.parseQuestYaml(rawYaml, filePath);
      parsed.pipeline.forEach((block) => observedTypes.add(block.type));
    }

    const allCanonicalTypes: Array<StoryBlock['type']> = [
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
    expect(allCanonicalTypes).toHaveLength(15);
    for (const canonicalType of allCanonicalTypes) {
      expect(
        observedTypes.has(canonicalType),
        `Missing canonical block type in grade-05: ${canonicalType}`
      ).toBe(true);
    }
  });

  it('lazy-loads per-grade chapters on demand via ContentLoaderService', async () => {
    await ContentLoaderService.loadGradeContent('grade_5');
    expect(ContentLoaderService.isGradeContentLoaded('grade_5')).toBe(true);
    const grade5Chapters = ContentLoaderService.getGrades().find((g) => g.id === 'grade_5')
      ?.subjects.flatMap((s) => s.chapters) || [];
    expect(grade5Chapters.length).toBeGreaterThanOrEqual(30);

    await ContentLoaderService.loadGradeContent('grade_8');
    expect(ContentLoaderService.isGradeContentLoaded('grade_8')).toBe(true);
    const grade8Chapters = ContentLoaderService.getGrades().find((g) => g.id === 'grade_8')
      ?.subjects.flatMap((s) => s.chapters) || [];
    expect(grade8Chapters.length).toBeGreaterThanOrEqual(2);
  });

  it('parses ALL developmental & life-cartridge YAML packs cleanly into isolated bundle', () => {
    const devEntries = Object.entries(developmentalFiles);
    const lifeEntries = Object.entries(lifeCartridgeFiles);
    expect(devEntries.length).toBeGreaterThanOrEqual(10);
    expect(lifeEntries.length).toBeGreaterThanOrEqual(5);

    const bundle = createEmptyDevelopmentalBundle();
    for (const [filePath, rawYaml] of devEntries) {
      const category = filePath.split('/').slice(-2, -1)[0] || 'somatic-pauses';
      YamlDevelopmentalParser.parseIntoBundle(rawYaml, filePath, 'developmental', category, bundle);
    }
    for (const [filePath, rawYaml] of lifeEntries) {
      const domain = filePath.split('/').slice(-2, -1)[0] || 'law';
      YamlDevelopmentalParser.parseIntoBundle(rawYaml, filePath, 'life_cartridge', domain, bundle);
    }

    expect(bundle.scenarios.length).toBeGreaterThan(0);
    expect(bundle.lifeCases.length).toBeGreaterThan(0);
    expect(bundle.tongueTwisters.length).toBeGreaterThan(0);
    expect(bundle.visualCaptchaPuzzles.length).toBeGreaterThan(0);
    expect(bundle.matchDecks.length).toBeGreaterThan(0);
    expect(bundle.coopMissions.length).toBeGreaterThan(0);
    expect(bundle.glossarySeeds.length).toBeGreaterThan(0);
    expect(bundle.bridgePresets.length).toBeGreaterThan(0);
  });

  it('parses custom subject manifest and blueprint YAML cleanly', () => {
    const subject = YamlCurriculumParser.parseSubjectManifest(
      'id: math_test\ntitle: Математика\nicon: "📐"\ndescription: Тестовий предмет\ncolorToken: "--accent"'
    );
    expect(subject.id).toBe('math_test');
    expect(subject.name).toBe('Математика');

    const bp = YamlBlueprintParser.parseBlueprintContent(
      'id: timber-gate\ntitle: "Брама"\ntotalSpanMeters: 5.4\ngeometry:\n  totalWidthCm: 480\nmaterials:\n  beamsRequired: 15\nhints:\n  - "Обчисліть ширину"\ndescription: "Технічне креслення"',
      '01-timber-gate.yaml'
    );
    expect(bp.id).toBe('timber-gate');
    expect(bp.title).toBe('Брама');
    expect(bp.totalSpanMeters).toBe(5.4);
    expect((bp.geometry as any).totalWidthCm).toBe(480);
    expect((bp.materials as any).beamsRequired).toBe(15);
  });
});
