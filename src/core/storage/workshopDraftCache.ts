import type { EducationDomainId } from '../curriculum/educationSubjectCatalog';
import type { ContentAttribution } from '../contracts/attribution.contract';
import type { MicroAnchorSpec } from '../contracts/microFeed.contract';
import type { ExtractedLessonItem } from '../ingestion/archive-extractor';

export const AUTHOR_DRAFT_STORAGE_KEY = 'nush_author_lesson_draft_v1';
export const IMPORTER_DRAFT_STORAGE_KEY = 'nush_importer_draft_v1';

export type AuthorEditorMode = 'form' | 'diagram' | 'graph' | 'yaml';
export type ImporterTabMode = 'upload' | 'paste';
export type ImporterMode = 'create_new_book' | 'append' | 'extend_lesson';

export interface AuthorLessonDraft {
  version: 1;
  updatedAt: number;
  gradeId: string;
  subjectId: string;
  chapterId: string;
  lessonId: string;
  lessonTitle: string;
  lessonDesc: string;
  lessonStage: string;
  lessonEstimatedMinutes?: number;
  lessonTeacherHook: string;
  lessonFamilyMission: string;
  lessonMicroAnchors: MicroAnchorSpec[];
  lessonAttribution?: ContentAttribution;
  draftBlocks: any[];
  selectedBlockIdx: number;
  editorMode: AuthorEditorMode;
  yamlCodeText: string;
}

export interface ImporterDraft {
  version: 1;
  updatedAt: number;
  activeTab: ImporterTabMode;
  selectedGrade: string;
  selectedSubjectCategory: string;
  subjectDomain?: EducationDomainId;
  bookTitle: string;
  authorLabel: string;
  attribution?: ContentAttribution;
  importMode: ImporterMode;
  targetSubjectId: string;
  targetChapterId: string;
  fileQueue: ExtractedLessonItem[];
  rawPasteText: string;
}

const getStorage = (): Storage | null => {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
};

export function formatDraftTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString('uk-UA', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function saveAuthorStudioDraft(
  draft: Omit<AuthorLessonDraft, 'version' | 'updatedAt'>
): boolean {
  const storage = getStorage();
  if (!storage) return false;

  const payload: AuthorLessonDraft = {
    ...draft,
    version: 1,
    updatedAt: Date.now(),
  };

  try {
    storage.setItem(AUTHOR_DRAFT_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    // Fallback without full raw YAML string if storage quota is tight
    try {
      const compactPayload: AuthorLessonDraft = {
        ...payload,
        yamlCodeText: '',
      };
      storage.setItem(AUTHOR_DRAFT_STORAGE_KEY, JSON.stringify(compactPayload));
      return true;
    } catch {
      return false;
    }
  }
}

export function loadAuthorStudioDraft(): AuthorLessonDraft | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(AUTHOR_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthorLessonDraft>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.draftBlocks)) {
      return null;
    }
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      gradeId: typeof parsed.gradeId === 'string' ? parsed.gradeId : 'grade_5',
      subjectId: typeof parsed.subjectId === 'string' ? parsed.subjectId : '',
      chapterId: typeof parsed.chapterId === 'string' ? parsed.chapterId : '',
      lessonId: typeof parsed.lessonId === 'string' ? parsed.lessonId : '',
      lessonTitle: typeof parsed.lessonTitle === 'string' ? parsed.lessonTitle : '',
      lessonDesc: typeof parsed.lessonDesc === 'string' ? parsed.lessonDesc : '',
      lessonStage: typeof parsed.lessonStage === 'string' ? parsed.lessonStage : '',
      lessonEstimatedMinutes:
        typeof parsed.lessonEstimatedMinutes === 'number'
          ? parsed.lessonEstimatedMinutes
          : undefined,
      lessonTeacherHook:
        typeof parsed.lessonTeacherHook === 'string' ? parsed.lessonTeacherHook : '',
      lessonFamilyMission:
        typeof parsed.lessonFamilyMission === 'string' ? parsed.lessonFamilyMission : '',
      lessonMicroAnchors: Array.isArray(parsed.lessonMicroAnchors)
        ? parsed.lessonMicroAnchors
        : [],
      draftBlocks: parsed.draftBlocks,
      selectedBlockIdx:
        typeof parsed.selectedBlockIdx === 'number' ? parsed.selectedBlockIdx : 0,
      editorMode:
        parsed.editorMode === 'form' ||
        parsed.editorMode === 'diagram' ||
        parsed.editorMode === 'graph' ||
        parsed.editorMode === 'yaml'
          ? parsed.editorMode
          : 'form',
      yamlCodeText: typeof parsed.yamlCodeText === 'string' ? parsed.yamlCodeText : '',
    };
  } catch {
    return null;
  }
}

export function clearAuthorStudioDraft(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(AUTHOR_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function sanitizeQueueForDraft(
  items: ExtractedLessonItem[],
  stripRedundantText = false
): ExtractedLessonItem[] {
  return items.map((item) => {
    const { mediaBlob: _ignoredBlob, ...rest } = item;
    if (stripRedundantText) {
      const hasParsedPayload =
        (item.fileType === 'lesson' && Array.isArray(item.pipeline) && item.pipeline.length > 0) ||
        (item.fileType === 'blueprint' && Boolean(item.blueprintData)) ||
        (item.fileType === 'world_map' && Boolean(item.mapData)) ||
        (item.fileType === 'manifest' && Boolean(item.manifestData)) ||
        ((item.fileType === 'avatar' || item.fileType === 'voice_config') &&
          Boolean(item.characterData));
      if (hasParsedPayload) {
        const { textContent: _ignoredText, convertedYaml: _ignoredYaml, ...withoutText } = rest;
        return withoutText as ExtractedLessonItem;
      }
    }
    return rest as ExtractedLessonItem;
  });
}

export function hasImporterWorkInProgress(
  draft: Pick<ImporterDraft, 'fileQueue' | 'rawPasteText'> | null
): boolean {
  if (!draft) return false;
  return draft.fileQueue.length > 0 || draft.rawPasteText.trim().length > 0;
}

export function saveImporterDraft(
  draft: Omit<ImporterDraft, 'version' | 'updatedAt'>
): { saved: boolean; trimmed?: boolean } {
  const storage = getStorage();
  if (!storage) return { saved: false };

  const basePayload: ImporterDraft = {
    ...draft,
    version: 1,
    updatedAt: Date.now(),
    fileQueue: sanitizeQueueForDraft(draft.fileQueue, false),
  };

  try {
    storage.setItem(IMPORTER_DRAFT_STORAGE_KEY, JSON.stringify(basePayload));
    return { saved: true, trimmed: false };
  } catch {
    // Retry without redundant raw textContent for already-parsed queue items
    try {
      const compactPayload: ImporterDraft = {
        ...basePayload,
        fileQueue: sanitizeQueueForDraft(draft.fileQueue, true),
      };
      storage.setItem(IMPORTER_DRAFT_STORAGE_KEY, JSON.stringify(compactPayload));
      return { saved: true, trimmed: true };
    } catch {
      // Last-resort: preserve form configuration and raw pasted text without oversized queue
      try {
        const minimalPayload: ImporterDraft = {
          ...basePayload,
          fileQueue: [],
        };
        storage.setItem(IMPORTER_DRAFT_STORAGE_KEY, JSON.stringify(minimalPayload));
        return { saved: true, trimmed: true };
      } catch {
        return { saved: false };
      }
    }
  }
}

export function loadImporterDraft(): ImporterDraft | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(IMPORTER_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ImporterDraft>;
    if (!parsed || parsed.version !== 1) return null;

    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      activeTab: parsed.activeTab === 'paste' ? 'paste' : 'upload',
      selectedGrade: typeof parsed.selectedGrade === 'string' ? parsed.selectedGrade : 'grade_5',
      selectedSubjectCategory:
        typeof parsed.selectedSubjectCategory === 'string'
          ? parsed.selectedSubjectCategory
          : 'math',
      subjectDomain:
        typeof parsed.subjectDomain === 'string'
          ? (parsed.subjectDomain as EducationDomainId)
          : undefined,
      bookTitle:
        typeof parsed.bookTitle === 'string' ? parsed.bookTitle : '',
      authorLabel:
        typeof parsed.authorLabel === 'string' ? parsed.authorLabel : '',
      importMode:
        parsed.importMode === 'append' || parsed.importMode === 'extend_lesson'
          ? parsed.importMode
          : 'create_new_book',
      targetSubjectId:
        typeof parsed.targetSubjectId === 'string' ? parsed.targetSubjectId : '',
      targetChapterId:
        typeof parsed.targetChapterId === 'string' ? parsed.targetChapterId : '',
      fileQueue: Array.isArray(parsed.fileQueue) ? parsed.fileQueue : [],
      rawPasteText: typeof parsed.rawPasteText === 'string' ? parsed.rawPasteText : '',
    };
  } catch {
    return null;
  }
}

export function clearImporterDraft(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(IMPORTER_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
