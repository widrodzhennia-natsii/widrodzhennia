import { describe, expect, it } from 'vitest';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { invalidateCustomStorageCache } from '../../services/content/customStorageRepository';
import { OfflineGlossaryService } from '../../services/offlineGlossaryService';

describe('Content loading & catalog caching performance', () => {
  it('memoizes getGrades(), getSubjectById(), getChaptersForSubject(), and getWorldMapSchemaForSubject()', async () => {
    await ContentLoaderService.loadGradeContent('grade_5');

    const gradesA = ContentLoaderService.getGrades();
    const gradesB = ContentLoaderService.getGrades();
    expect(gradesA).toBe(gradesB);

    const subjA = ContentLoaderService.getSubjectById('grade_5_math', 'grade_5');
    const subjB = ContentLoaderService.getSubjectById('math', 'grade_5');
    expect(subjA).toBeDefined();
    expect(subjA).toBe(subjB);

    const chaptersA = ContentLoaderService.getChaptersForSubject('grade_5_math', 'grade_5');
    const chaptersB = ContentLoaderService.getChaptersForSubject('grade_5_math', 'grade_5');
    expect(chaptersA).toBe(chaptersB);
    expect(chaptersA.length).toBeGreaterThanOrEqual(5);

    const mapA = ContentLoaderService.getWorldMapSchemaForSubject('grade_5_math', 'grade_5');
    const mapB = ContentLoaderService.getWorldMapSchemaForSubject('grade_5_math', 'grade_5');
    expect(mapA).toBe(mapB);
    expect(mapA.nodes.length).toBeGreaterThan(0);

    // Storage invalidation produces a fresh snapshot reference while preserving stability afterwards
    invalidateCustomStorageCache();
    const gradesC = ContentLoaderService.getGrades();
    const gradesD = ContentLoaderService.getGrades();
    expect(gradesC).not.toBe(gradesA);
    expect(gradesC).toBe(gradesD);
  });

  it('memoizes sanitizePipelineBlocks() for repeated reads of the same pipeline', async () => {
    await ContentLoaderService.loadGradeContent('grade_5');
    const chapters = ContentLoaderService.getChaptersForSubject('grade_5_math', 'grade_5');
    const pipeline = ContentLoaderService.getPipelineForChapter(chapters[0].id, 'grade_5_math');
    expect(pipeline && pipeline.length > 0).toBe(true);

    const resA = ContentLoaderService.sanitizePipelineBlocks(pipeline!, chapters[0].id);
    const resB = ContentLoaderService.sanitizePipelineBlocks(pipeline!, chapters[0].id);
    expect(resA).toBe(resB);
  });

  it('serves 500 repeated catalog & lookup reads in under 25ms', async () => {
    await ContentLoaderService.loadGradeContent('grade_5');

    const t0 = performance.now();
    for (let i = 0; i < 500; i++) {
      ContentLoaderService.getGrades();
      ContentLoaderService.getSubjectById('grade_5_math', 'grade_5');
      ContentLoaderService.getChaptersForSubject('grade_5_math', 'grade_5');
      ContentLoaderService.getWorldMapSchemaForSubject('grade_5_math', 'grade_5');
    }
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(25);
  });

  it('reuses cached glossary index across consecutive ensureIndexed() calls', async () => {
    OfflineGlossaryService.resetIndexCacheForTests();
    await ContentLoaderService.loadGradeContent('grade_5');
    const first = await OfflineGlossaryService.ensureIndexed();
    const second = await OfflineGlossaryService.ensureIndexed();
    expect(first.length).toBeGreaterThan(0);
    expect(second).toBe(first);
  });
});
