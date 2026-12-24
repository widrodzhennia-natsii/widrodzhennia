import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { StoredBookReaderMark, StoredStudentNote } from '../../../core/storage/db';
import {
  ExportColorTheme,
  ExportTextAiriness,
  ExportThemePalette,
  ExportTypographyOptions,
  resolveExportThemePalette,
} from '../exportThemeStyles';
import type { StepVisualSnapshot } from '../snapshotters';

export interface ExportLessonEntry {
  lessonId: string;
  title: string;
  description?: string;
  storyText?: string;
  subjectLabel?: string;
  gradeLabel?: string;
  steps: StoryBlock[];
  readerMarks?: StoredBookReaderMark[];
  studentNotes?: StoredStudentNote[];
  stepSnapshots?: Record<number, StepVisualSnapshot[]>;
}

export interface ExportBookInput {
  bookTitle: string;
  gradeLabel?: string;
  authorLabel?: string;
  subjectCategory?: string;
  courseSubtitle?: string;
  courseTraits?: string[];
  suggestedFilenameBase?: string;
  description?: string;
  lessons: ExportLessonEntry[];
}

export interface LessonBookExportOptions {
  includeStudentNotes: boolean;
  includeAnswerKeys: boolean;
  includeWidgetStoryboards?: boolean;
  colorTheme?: ExportColorTheme;
  paletteOverride?: Partial<ExportThemePalette>;
  preserveFontSettings?: boolean;
  fontScale?: number;
  easyReadingFont?: boolean;
  textAiriness?: ExportTextAiriness;
}

export interface ExportAnswerKeyEntry {
  stepNumber: number;
  questionLabel: string;
  answerText: string;
  explanation?: string;
}

export interface ExportRenderedChapterFragment {
  id: string;
  title: string;
  bodyHtml: string;
  answers: ExportAnswerKeyEntry[];
}

export function extractExportTypographyOptions(
  options?: Partial<LessonBookExportOptions>
): ExportTypographyOptions {
  return {
    preserveFontSettings: options?.preserveFontSettings,
    fontScale: options?.fontScale,
    easyReadingFont: options?.easyReadingFont,
    textAiriness: options?.textAiriness,
  };
}

export function resolvePaletteFromExportOptions(
  options?: Partial<LessonBookExportOptions>
): ExportThemePalette {
  return resolveExportThemePalette(
    options?.colorTheme ?? 'bw',
    options?.paletteOverride,
    extractExportTypographyOptions(options)
  );
}
