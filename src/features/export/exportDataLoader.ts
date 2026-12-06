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

function normalizeGradeDisplay(gradeNumber?: number, gradeName?: string, gradeId?: string): string | undefined {
  if (typeof gradeNumber === 'number' && Number.isFinite(gradeNumber)) {
    return `${gradeNumber} клас`;
  }
  const fromId = String(gradeId || '').match(/(\d+)/);
  if (fromId) {
    return `${Number(fromId[1])} клас`;
  }
  const cleanName = String(gradeName || '').trim();
  if (!cleanName) return undefined;
  return cleanName.replace(/\bКлас\b/g, 'клас');
}

function cleanCourseSubtitle(
  rawSubjectName?: string,
  categoryName?: string
): string | undefined {
  const raw = String(rawSubjectName || '').trim();
  if (!raw) return undefined;
  // Remove redundant "(N клас)" or "N клас" markers since grade is appended systematically
  let cleaned = raw
    .replace(/\(\s*\d{1,2}\s*клас\s*\)/gi, '')
    .replace(/^\s*\d{1,2}\s*клас\s*[·:—–-]\s*/i, '')
    .replace(/\s*[·:—–-]\s*\d{1,2}\s*клас\s*$/i, '')
    .trim();

  if (!cleaned) return undefined;
  const cat = String(categoryName || '').trim();
  if (cat && cleaned.toLowerCase() === cat.toLowerCase()) {
    return undefined;
  }
  if (cat && cleaned.toLowerCase().startsWith(`${cat.toLowerCase()}:`)) {
    cleaned = cleaned.slice(cat.length + 1).trim();
  }
  if (!cleaned || (cat && cleaned.toLowerCase() === cat.toLowerCase())) {
    return undefined;
  }
  return cleaned;
}

function cleanAuthorTrait(rawAuthor?: string): string | undefined {
  const cleaned = String(rawAuthor || '')
    .replace(/\(\s*\d{1,2}\s*клас\s*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!cleaned || cleaned.toLowerCase() === 'програма курсу') return undefined;
  return cleaned;
}

function pluralizeTopics(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${count} тем`;
  if (mod10 === 1) return `${count} тема`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} теми`;
  return `${count} тем`;
}

export function slugifyExportFilePart(raw: string, maxLen = 72): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, maxLen) || 'material';
}

export function composeDescriptiveBookTitle(params: {
  subjectCategoryName: string;
  subjectName?: string;
  gradeLabel?: string;
  isCustom?: boolean;
}): {
  bookTitle: string;
  baseSubjectTitle: string;
  courseSubtitle?: string;
} {
  const category = String(params.subjectCategoryName || '').trim();
  const courseSubtitle = cleanCourseSubtitle(params.subjectName, category);

  let baseSubjectTitle = category || String(params.subjectName || '').trim() || 'Навчальна книга';
  if (courseSubtitle) {
    baseSubjectTitle =
      category && !courseSubtitle.toLowerCase().includes(category.toLowerCase())
        ? `${category} — ${courseSubtitle}`
        : courseSubtitle;
  }

  const parts = [
    baseSubjectTitle,
    params.gradeLabel,
    params.isCustom ? 'Авторський курс' : undefined,
  ].filter((x): x is string => Boolean(x && x.trim()));

  return {
    bookTitle: parts.join(' · '),
    baseSubjectTitle,
    courseSubtitle,
  };
}

export interface BuildCurrentLessonExportParams {
  questId: string;
  questTitle?: string;
  description?: string;
  storyText?: string;
  steps: StoryBlock[];
  includeStudentNotes: boolean;
  stepSnapshots?: Record<number, StepVisualSnapshot[]>;
  subjectId?: string;
  gradeId?: string;
  subjectTitle?: string;
}

export async function buildCurrentLessonExportEntry({
  questId,
  questTitle,
  description,
  storyText,
  steps,
  includeStudentNotes,
  stepSnapshots,
  subjectId,
  gradeId,
  subjectTitle,
}: BuildCurrentLessonExportParams): Promise<ExportLessonEntry> {
  const grades = ContentLoaderService.getGrades();
  const subject = subjectId ? ContentLoaderService.getSubjectById(subjectId, gradeId) : undefined;
  const resolvedGradeId = subject?.gradeId || gradeId;
  const gradeObj = resolvedGradeId ? grades.find((g) => g.id === resolvedGradeId) : undefined;
  const gradeLabel = normalizeGradeDisplay(gradeObj?.gradeNumber, gradeObj?.name, resolvedGradeId);

  const categoryName = subject
    ? ContentLoaderService.getSubjectCategoryName(subject.subjectCategory || subject.id)
    : subjectId
    ? ContentLoaderService.getSubjectCategoryName(subjectId)
    : undefined;
  const subjectLabel = subject
    ? composeDescriptiveBookTitle({
        subjectCategoryName: categoryName || subject.name,
        subjectName: subject.name,
        isCustom: subject.isCustom,
      }).baseSubjectTitle
    : subjectTitle || categoryName;

  if (!includeStudentNotes) {
    return {
      lessonId: questId,
      title: questTitle || 'Навчальний урок',
      description,
      storyText,
      steps,
      stepSnapshots,
      subjectLabel,
      gradeLabel,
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
    subjectLabel,
    gradeLabel,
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
  const gradeLabel = normalizeGradeDisplay(gradeObj?.gradeNumber, gradeObj?.name, resolvedGradeId);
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

  const { bookTitle, courseSubtitle } = composeDescriptiveBookTitle({
    subjectCategoryName,
    subjectName: subject?.name,
    gradeLabel,
    isCustom: subject?.isCustom,
  });

  const gradeBands = Array.from(
    new Set(chapters.map((ch) => ch.gradeBand?.trim()).filter((b): b is string => Boolean(b)))
  );
  const cleanedAuthor = cleanAuthorTrait(subject?.authorLabel);
  const courseTraits: string[] = [];
  if (subject?.isCustom) {
    courseTraits.push('Авторський курс');
  } else if (cleanedAuthor) {
    courseTraits.push(cleanedAuthor);
  }
  if (lessons.length > 0) {
    courseTraits.push(pluralizeTopics(lessons.length));
  }
  if (gradeBands.length > 0 && gradeBands.length <= 2) {
    courseTraits.push(...gradeBands);
  }

  const suggestedFilenameBase = `knyga_${slugifyExportFilePart(bookTitle)}`;

  return {
    bookTitle,
    gradeLabel,
    authorLabel: cleanedAuthor || subject?.authorLabel,
    subjectCategory: subjectCategoryName,
    courseSubtitle,
    courseTraits,
    suggestedFilenameBase,
    description: subject?.description,
    lessons,
  };
}
