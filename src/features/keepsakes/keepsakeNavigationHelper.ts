import type { GradeConfig } from '../../curriculum/types';
import type { QuestStep } from '../../core/contracts/campaign.contract';
import type { EarnedKeepsakeRecord } from '../../core/contracts/keepsake.contract';

export type KeepsakeNavigationTarget =
  | {
      kind: 'quest';
      gradeId: string;
      subjectId: string;
      chapterId: string;
      pipeline: QuestStep[];
    }
  | {
      kind: 'subject';
      gradeId: string;
      subjectId: string;
    }
  | { kind: 'none' };

/**
 * Знаходить справжню пару (клас, предмет, розділ) для пам’ятки,
 * щоб перехід завжди відкривав правильний клас і `subject_hub` або конкретний урок.
 */
export function resolveKeepsakeTarget(
  record: Partial<Pick<EarnedKeepsakeRecord, 'subjectId' | 'chapterId' | 'sourceQuestId'>>,
  grades: GradeConfig[],
  getPipelineForChapter: (chapterId: string, subjectId: string) => QuestStep[] | null | undefined
): KeepsakeNavigationTarget {
  let exactSubjectMatch: { gradeId: string; subjectId: string } | null = null;
  let categorySubjectMatch: { gradeId: string; subjectId: string } | null = null;

  for (const grade of grades) {
    for (const subj of grade.subjects) {
      const isExactSubj = Boolean(record.subjectId && subj.id === record.subjectId);
      const isCategorySubj = Boolean(
        record.subjectId && subj.subjectCategory === record.subjectId
      );
      const matchesSubj = !record.subjectId || isExactSubj || isCategorySubj;
      if (!matchesSubj) continue;

      if (isExactSubj && !exactSubjectMatch) {
        exactSubjectMatch = { gradeId: grade.id, subjectId: subj.id };
      } else if (isCategorySubj && !categorySubjectMatch) {
        categorySubjectMatch = { gradeId: grade.id, subjectId: subj.id };
      }

      const chapter = subj.chapters.find(
        (c) =>
          (record.chapterId && c.id === record.chapterId) ||
          (record.sourceQuestId && c.id === record.sourceQuestId)
      );
      if (chapter) {
        const pipeline = getPipelineForChapter(chapter.id, subj.id) || [];
        if (pipeline.length > 0) {
          return {
            kind: 'quest',
            gradeId: grade.id,
            subjectId: subj.id,
            chapterId: chapter.id,
            pipeline,
          };
        }
      }
    }
  }

  const fallbackSubject = exactSubjectMatch || categorySubjectMatch;
  if (fallbackSubject) {
    return {
      kind: 'subject',
      gradeId: fallbackSubject.gradeId,
      subjectId: fallbackSubject.subjectId,
    };
  }

  return { kind: 'none' };
}
