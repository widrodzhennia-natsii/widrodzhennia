import { ContentLoaderService } from '../../../services/contentLoaderService';
import { CurriculumContextBridge } from '../../../services/pedagogy/curriculumContextBridge';

export interface LessonTrainerItem {
  id: string;
  conceptId: string;
  conceptLabel: string;
  subjectId: string;
  masteryPct: number;
  chapterTitle: string;
  navigatorBreakdown: string[];
  navigatorHint: string;
  pilotQuestion: string;
  kind: 'choices' | 'text';
  options?: string[];
  expectedAnswer: string;
}

export function buildLessonTrainerQueue(params: {
  conceptMastery: Record<
    string,
    { conceptId: string; conceptLabel: string; subjectId: string; masteryScore: number }
  >;
  currentQuestId?: string | null;
  selectedSubjectId?: string;
}): LessonTrainerItem[] {
  const { conceptMastery, currentQuestId, selectedSubjectId } = params;
  const grades = ContentLoaderService.getGrades();
  const weakList = Object.values(conceptMastery)
    .filter((c) => c.masteryScore < 0.8)
    .sort((a, b) => a.masteryScore - b.masteryScore);

  const items: LessonTrainerItem[] = [];
  const seenBlocks = new Set<string>();

  const extractFromChapter = (
    chapterId: string,
    chapterTitle: string,
    subjectId: string,
    conceptIdHint?: string,
    conceptLabelHint?: string,
    masteryPct = 40
  ) => {
    const blocks = (ContentLoaderService.getPipelineForChapter(chapterId, subjectId) || []) as unknown as Array<
      Record<string, unknown>
    >;
    const theoryRule = blocks.find(
      (b) => b.type === 'block_theory_rule' || b.type === 'theory'
    );
    const breakdown: string[] = Array.isArray(theoryRule?.stepByStepBreakdown)
      ? theoryRule.stepByStepBreakdown.map(String)
      : theoryRule?.ruleSummary
      ? [String(theoryRule.ruleSummary)]
      : [];

    for (const blk of blocks) {
      const bId = String(blk.id || '');
      if (seenBlocks.has(`${chapterId}::${bId}`)) continue;
      if (blk.type === 'quiz' || blk.type === 'block_recognition_quiz') {
        const rawOptions = Array.isArray(blk.options) ? blk.options : [];
        const opts: string[] = rawOptions.map((o: unknown) =>
          typeof o === 'string'
            ? o
            : o && typeof o === 'object'
            ? String((o as { text?: unknown }).text || '')
            : ''
        );
        let correctText = '';
        if (rawOptions.length > 0) {
          const found = rawOptions.find((o: unknown, idx: number) =>
            o && typeof o === 'object'
              ? (o as { isCorrect?: unknown }).isCorrect === true || blk.correctIndex === idx
              : blk.correctIndex === idx
          );
          correctText =
            typeof found === 'string'
              ? found
              : found && typeof found === 'object'
              ? String((found as { text?: unknown }).text || '')
              : '';
        }
        if (opts.length >= 2 && correctText) {
          seenBlocks.add(`${chapterId}::${bId}`);
          items.push({
            id: `${chapterId}::${bId}`,
            conceptId: (typeof blk.conceptId === 'string' && blk.conceptId) || conceptIdHint || chapterId,
            conceptLabel: conceptLabelHint || chapterTitle,
            subjectId,
            masteryPct,
            chapterTitle,
            navigatorBreakdown:
              Array.isArray(blk.stepByStepBreakdown) && blk.stepByStepBreakdown.length > 0
                ? blk.stepByStepBreakdown.map(String)
                : breakdown.length > 0
                ? breakdown
                : [String(blk.hint || blk.explanation || 'Перевірте головну умову завдання.')],
            navigatorHint: String(
              blk.hint ||
                blk.explanation ||
                theoryRule?.formulaText ||
                'Попросіть Пілота перечитати умову вголос.'
            ),
            pilotQuestion: String(blk.question || blk.prompt || 'Оберіть точну відповідь:'),
            kind: 'choices',
            options: opts,
            expectedAnswer: correctText,
          });
          if (items.length >= 6) return;
        }
      } else if (
        (blk.type === 'input' || blk.type === 'block_exact_numeric_input') &&
        blk.correctAnswer !== undefined
      ) {
        seenBlocks.add(`${chapterId}::${bId}`);
        items.push({
          id: `${chapterId}::${bId}`,
          conceptId: (typeof blk.conceptId === 'string' && blk.conceptId) || conceptIdHint || chapterId,
          conceptLabel: conceptLabelHint || chapterTitle,
          subjectId,
          masteryPct,
          chapterTitle,
          navigatorBreakdown:
            Array.isArray(blk.stepByStepBreakdown) && blk.stepByStepBreakdown.length > 0
              ? blk.stepByStepBreakdown.map(String)
              : breakdown.length > 0
              ? breakdown
              : [String(blk.hint || 'Виконайте обчислення крок за кроком.')],
          navigatorHint: String(
            blk.hint || theoryRule?.formulaText || 'Перевірте порядок дій та одиниці вимірювання.'
          ),
          pilotQuestion: String(blk.prompt || blk.question || 'Введіть точну відповідь:'),
          kind: 'text',
          expectedAnswer: String(blk.correctAnswer),
        });
        if (items.length >= 6) return;
      }
    }
  };

  for (const weak of weakList) {
    for (const g of grades) {
      for (const s of g.subjects) {
        if (
          weak.subjectId &&
          !s.id.includes(weak.subjectId) &&
          s.subjectCategory !== weak.subjectId
        ) {
          continue;
        }
        for (const ch of s.chapters) {
          if (items.length >= 6) break;
          extractFromChapter(
            ch.id,
            ch.title,
            s.id,
            weak.conceptId,
            weak.conceptLabel,
            Math.round(weak.masteryScore * 100)
          );
        }
      }
    }
  }

  if (items.length === 0 && currentQuestId) {
    const meta = CurriculumContextBridge.getChapterMeta(currentQuestId, selectedSubjectId);
    if (meta) {
      extractFromChapter(
        meta.id,
        meta.title,
        selectedSubjectId || 'grade_5_math',
        meta.id,
        meta.title,
        65
      );
    }
  }

  if (items.length === 0) {
    const g5 = grades.find((g) => g.id === 'grade_5') || grades[0];
    for (const s of (g5?.subjects || []).slice(0, 3)) {
      const ch = s.chapters[0];
      if (ch && items.length < 4) {
        extractFromChapter(ch.id, ch.title, s.id, ch.id, ch.title, 60);
      }
    }
  }

  return items;
}
