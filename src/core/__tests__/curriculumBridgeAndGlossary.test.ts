import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ContentLoaderService } from '../../services/contentLoaderService';
import {
  CurriculumContextBridge,
  extractBracketOrthoVariants,
  normalizeSubjectCategory,
} from '../../services/pedagogy/curriculumContextBridge';
import {
  OfflineGlossaryService,
  extractDynamicCurriculumTerms,
  normalizeGlossaryQuery,
} from '../../services/offlineGlossaryService';
import { getDiarySomaticOptions } from '../../features/diary/useDiaryStore';
import { buildContextualCaptchaPuzzle } from '../../features/captcha/VisualAssociativeCaptcha';

describe('Substep 3.1 – 3.5: CurriculumContextBridge, Glossary, Diary & Captcha', () => {
  beforeAll(async () => {
    await ContentLoaderService.loadGradeContent('grade_5');
  });

  beforeEach(() => {
    OfflineGlossaryService.resetIndexCacheForTests();
  });

  it('normalizes subject categories and bracket orthogram variants cleanly', () => {
    expect(normalizeSubjectCategory('grade_5_ukrainian')).toBe('ukrainian');
    expect(normalizeSubjectCategory('grade_10_math')).toBe('math');

    const ortho = extractBracketOrthoVariants('з[е/и]мовий');
    expect(ortho.display).toBe('з[е/и]мовий');
    expect(ortho.cleaned).toBe('земовий');
    expect(ortho.alternatives).toContain('земовий');
    expect(ortho.alternatives).toContain('зимовий');
    expect(ortho.alternatives).toContain('з[е/и]мовий');

    expect(normalizeGlossaryQuery('з[е/и]мовий')).toBe('земовий');
    expect(normalizeGlossaryQuery('[не]великий')).toBe('невеликий');
  });

  it('extracts lesson key pairs and misconception targets from bundled grade-5 lessons', () => {
    const grades = ContentLoaderService.getGrades();
    const grade5 = grades.find((g) => g.id === 'grade_5');
    expect(grade5).toBeDefined();

    const mathSubj = grade5!.subjects.find((s) => s.subjectCategory === 'math');
    expect(mathSubj).toBeDefined();
    expect(mathSubj!.chapters.length).toBeGreaterThan(0);

    const firstMathChapter = mathSubj!.chapters[0];
    const meta = CurriculumContextBridge.getChapterMeta(firstMathChapter.id, mathSubj!.id);
    expect(meta?.id).toBe(firstMathChapter.id);

    const pairs = CurriculumContextBridge.extractLessonKeyPairs(firstMathChapter.id, mathSubj!.id);
    expect(pairs.length).toBeGreaterThan(0);
    expect(pairs.every((p) => p.left.length > 0 && p.right.length > 0)).toBe(true);

    const targets = CurriculumContextBridge.extractLessonMisconceptionTargets(
      firstMathChapter.id,
      mathSubj!.id
    );
    expect(targets.length).toBeGreaterThan(0);

    const ukrSubj = grade5!.subjects.find((s) => s.subjectCategory === 'ukrainian');
    expect(ukrSubj).toBeDefined();
    const ukrPairs = CurriculumContextBridge.extractLessonKeyPairs(
      ukrSubj!.chapters[0].id,
      ukrSubj!.id
    );
    expect(ukrPairs.length).toBeGreaterThan(0);
  });

  it('picks next unfinished chapter and recommends life domains by subject', () => {
    const mathChapters = ContentLoaderService.getChaptersForSubject('grade_5_math', 'grade_5');
    expect(mathChapters.length).toBeGreaterThanOrEqual(2);

    const first = CurriculumContextBridge.getNextUnfinishedChapter('grade_5', 'grade_5_math', []);
    expect(first?.id).toBe(mathChapters[0].id);

    const second = CurriculumContextBridge.getNextUnfinishedChapter('grade_5', 'grade_5_math', [
      mathChapters[0].id,
    ]);
    expect(second?.id).toBe(mathChapters[1].id);

    const fallback = CurriculumContextBridge.getNextUnfinishedChapter(
      'grade_5',
      'grade_5_math',
      mathChapters.map((c) => c.id)
    );
    expect(fallback?.id).toBe(mathChapters[0].id);

    expect(CurriculumContextBridge.getRecommendedLifeDomainsForSubject('grade_5_science')[0]).toBe(
      'ecology'
    );
    expect(CurriculumContextBridge.getRecommendedLifeDomainsForSubject('grade_5_ukrainian')[0]).toBe(
      'diction'
    );
    expect(
      CurriculumContextBridge.getRecommendedLifeDomainsForSubject('grade_5_cybersecurity')[0]
    ).toBe('law');
  });

  it('indexes theory rules, anchor facts, morphemes, orthograms, and theses into OfflineGlossaryService', async () => {
    const dynamicTerms = extractDynamicCurriculumTerms();
    expect(dynamicTerms.length).toBeGreaterThan(5);

    const categories = new Set(dynamicTerms.map((t) => t.category));
    expect(categories.has('rule') || categories.has('formula')).toBe(true);

    const sampleTerm = dynamicTerms[0];
    const searchToken = sampleTerm.term.split(/\s+/)[0].replace(/[:«»()]/g, '');
    const results = await OfflineGlossaryService.searchTerms(searchToken);
    expect(results.length).toBeGreaterThan(0);

    const allIndexed = await OfflineGlossaryService.ensureIndexed();
    const hasUkrEntries = allIndexed.some((item) => item.subjectId === 'ukrainian');
    expect(hasUkrEntries).toBe(true);
  });

  it('loads real YAML somatic & voice scenarios for diary scheduling and builds 3-4 option contextual captcha', () => {
    const diaryOptions = getDiarySomaticOptions('grade_5');
    expect(diaryOptions.length).toBeGreaterThanOrEqual(4);
    expect(diaryOptions.some((o) => Boolean(o.scenarioId))).toBe(true);

    const mathChapters = ContentLoaderService.getChaptersForSubject('grade_5_math', 'grade_5');
    const puzzle = buildContextualCaptchaPuzzle({
      subjectId: 'grade_5_math',
      blockId: 'test_blk_1',
      questId: mathChapters[0].id,
    });
    expect(puzzle).not.toBeNull();
    expect(puzzle!.options.length).toBeGreaterThanOrEqual(3);
    expect(puzzle!.options.length).toBeLessThanOrEqual(4);
    expect(puzzle!.options.some((o) => o.id === puzzle!.correctOptionId)).toBe(true);
  });
});
