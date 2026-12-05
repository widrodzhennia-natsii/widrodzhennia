import { StoryBlock } from '../../core/contracts/campaign.contract';
import { db, StoredBookReaderMark, StoredStudentNote } from '../../core/storage/db';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { ExportBookInput, ExportLessonEntry } from './lessonBookExporter';
import { StepVisualSnapshot } from './exportSvgSnapshotters';

interface LoadStudentNotesParams {
  lessonIds: string[];
  subjectId?: string;
}

async function loadMarksAndNotesForLessons({
  lessonIds,
  subjectId,
}: LoadStudentNotesParams): Promise<{
  marksByLesson: Record<string, StoredBookReaderMark[]>;
  notesByLesson: Record<string, StoredStudentNote[]>;
}> {
  const marksByLesson: Record<string, StoredBookReaderMark[]> = {};
  const notesByLesson: Record<string, StoredStudentNote[]> = {};
  const lessonIdSet = new Set(lessonIds);

  try {
    const allMarks = await db.bookReaderMarks.toArray();
    allMarks.forEach((mark) => {
      if (lessonIdSet.has(mark.lessonId)) {
        if (!marksByLesson[mark.lessonId]) marksByLesson[mark.lessonId] = [];
        marksByLesson[mark.lessonId].push(mark);
      }
    });
  } catch {
    // Graceful fallback when IndexedDB is unavailable
  }

  try {
    const allNotes = await db.studentNotes.toArray();
    allNotes.forEach((note) => {
      const refLesson = note.contextRef?.lessonId || note.contextRef?.chapterId;
      if (refLesson && lessonIdSet.has(refLesson)) {
        if (!notesByLesson[refLesson]) notesByLesson[refLesson] = [];
        notesByLesson[refLesson].push(note);
      } else if (subjectId && note.contextRef?.subjectId === subjectId && lessonIds.length === 1) {
        const targetId = lessonIds[0];
        if (!notesByLesson[targetId]) notesByLesson[targetId] = [];
        notesByLesson[targetId].push(note);
      }
    });
  } catch {
    // Graceful fallback when IndexedDB is unavailable
  }

  return { marksByLesson, notesByLesson };
}

export interface BuildCurrentLessonExportParams {
  questId: string;
  questTitle?: string;
  description?: string;
  storyText?: string;
  steps: StoryBlock[];
  includeStudentNotes: boolean;
  stepSnapshots?: Record<number, StepVisualSnapshot[]>;
}

export async function buildCurrentLessonExportEntry({
  questId,
  questTitle,
  description,
  storyText,
  steps,
  includeStudentNotes,
  stepSnapshots,
}: BuildCurrentLessonExportParams): Promise<ExportLessonEntry> {
  if (!includeStudentNotes) {
    return {
      lessonId: questId,
      title: questTitle || 'Навчальний урок',
      description,
      storyText,
      steps,
      stepSnapshots,
    };
  }

  const { marksByLesson, notesByLesson } = await loadMarksAndNotesForLessons({
    lessonIds: [questId],
  });

  return {
    lessonId: questId,
    title: questTitle || 'Навчальний урок',
    description,
    storyText,
    steps,
    stepSnapshots,
    readerMarks: marksByLesson[questId] || [],
    studentNotes: notesByLesson[questId] || [],
  };
}

export interface BuildSubjectBookExportParams {
  gradeId?: string;
  subjectId: string;
  includeStudentNotes: boolean;
}

export async function buildSubjectBookExportInput({
  gradeId,
  subjectId,
  includeStudentNotes,
}: BuildSubjectBookExportParams): Promise<ExportBookInput> {
  if (gradeId) {
    await ContentLoaderService.loadGradeContent(gradeId);
  } else {
    await ContentLoaderService.loadAllGradesContent();
  }

  const subject = ContentLoaderService.getSubjectById(subjectId, gradeId);
  const chapters = ContentLoaderService.getChaptersForSubject(subjectId, gradeId);
  const grades = ContentLoaderService.getGrades();
  const resolvedGradeId = subject?.gradeId || gradeId;
  const gradeObj = resolvedGradeId ? grades.find((g) => g.id === resolvedGradeId) : undefined;
  const subjectCategoryName = ContentLoaderService.getSubjectCategoryName(
    subject?.subjectCategory || subject?.id || subjectId
  );

  const chapterIds = chapters.map((ch) => ch.id);
  const { marksByLesson, notesByLesson } = includeStudentNotes
    ? await loadMarksAndNotesForLessons({ lessonIds: chapterIds, subjectId })
    : { marksByLesson: {}, notesByLesson: {} };

  const lessons: ExportLessonEntry[] = chapters.map((ch) => {
    const pipeline = ContentLoaderService.getPipelineForChapter(ch.id, subjectId) || [];
    return {
      lessonId: ch.id,
      title: ch.title,
      description: ch.description,
      storyText: ch.lesson?.storyText,
      steps: pipeline,
      readerMarks: includeStudentNotes ? marksByLesson[ch.id] || [] : undefined,
      studentNotes: includeStudentNotes ? notesByLesson[ch.id] || [] : undefined,
    };
  });

  const bookTitle =
    subject?.name && subject.name.trim().toLowerCase() !== subjectCategoryName.trim().toLowerCase()
      ? `${subjectCategoryName}: ${subject.name}`
      : subject?.name || subjectCategoryName || 'Навчальна книга';

  return {
    bookTitle,
    gradeLabel: gradeObj?.name,
    authorLabel: subject?.authorLabel,
    description: subject?.description,
    lessons,
  };
}
