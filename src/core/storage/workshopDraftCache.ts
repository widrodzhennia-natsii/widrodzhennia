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

const MAX_DRAFT_PASTE_CHARS = 350_000;
const MAX_DRAFT_QUEUE_JSON_CHARS = 1_500_000;
const MAX_UNPARSED_ITEM_TEXT_CHARS = 120_000;

function hasParsedQueuePayload(item: ExtractedLessonItem): boolean {
  return (
    (item.fileType === 'lesson' && Array.isArray(item.pipeline) && item.pipeline.length > 0) ||
    (item.fileType === 'blueprint' && Boolean(item.blueprintData)) ||
    (item.fileType === 'world_map' && Boolean(item.mapData)) ||
    (item.fileType === 'manifest' && Boolean(item.manifestData)) ||
    ((item.fileType === 'avatar' || item.fileType === 'voice_config') &&
      Boolean(item.characterData))
  );
}

export function sanitizeQueueForDraft(
  items: ExtractedLessonItem[],
  stripRedundantText = true
): ExtractedLessonItem[] {
  return items
    .filter((item) => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const { mediaBlob: _ignoredBlob, ...rest } = item;
      if (stripRedundantText && hasParsedQueuePayload(item)) {
        const {
          textContent: _ignoredText,
          convertedYaml: _ignoredYaml,
          ...withoutText
        } = rest;
        return withoutText as ExtractedLessonItem;
      }
      if (
        typeof rest.textContent === 'string' &&
        rest.textContent.length > MAX_UNPARSED_ITEM_TEXT_CHARS
      ) {
        const { textContent: _oversizedText, ...withoutOversized } = rest;
        return withoutOversized as ExtractedLessonItem;
      }
      if (
        typeof rest.convertedYaml === 'string' &&
        rest.convertedYaml.length > MAX_UNPARSED_ITEM_TEXT_CHARS
      ) {
        const { convertedYaml: _oversizedYaml, ...withoutOversizedYaml } = rest;
        return withoutOversizedYaml as ExtractedLessonItem;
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

function trySafeStringify(value: unknown): string | null {
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

const FULL_DRAFT_TRY_TEXT_BUDGET = 100_000;

export function saveImporterDraft(
  draft: Omit<ImporterDraft, 'version' | 'updatedAt'>
): { saved: boolean; trimmed?: boolean } {
  const storage = getStorage();
  if (!storage) return { saved: false };

  const safePaste =
    draft.rawPasteText.length > MAX_DRAFT_PASTE_CHARS ? '' : draft.rawPasteText;
  const pasteWasTrimmed = safePaste.length !== draft.rawPasteText.length;

  let estimatedRawTextChars = safePaste.length;
  for (const item of draft.fileQueue) {
    if (item && typeof item === 'object') {
      if (typeof item.textContent === 'string') estimatedRawTextChars += item.textContent.length;
      if (typeof item.convertedYaml === 'string') estimatedRawTextChars += item.convertedYaml.length;
    }
  }

  // Only attempt preserving raw textContent for small queues; large JSON/book queues
  // go straight to compact mode to avoid multi-megabyte stringify spikes and quota thrashing.
  if (!pasteWasTrimmed && estimatedRawTextChars <= FULL_DRAFT_TRY_TEXT_BUDGET) {
    const fullQueue = sanitizeQueueForDraft(draft.fileQueue, false);
    const fullPayload: ImporterDraft = {
      ...draft,
      version: 1,
      updatedAt: Date.now(),
      rawPasteText: safePaste,
      fileQueue: fullQueue,
    };
    const fullJson = trySafeStringify(fullPayload);
    if (fullJson && fullJson.length <= MAX_DRAFT_QUEUE_JSON_CHARS) {
      try {
        storage.setItem(IMPORTER_DRAFT_STORAGE_KEY, fullJson);
        return { saved: true, trimmed: false };
      } catch {
        // Fall through to compact save
      }
    }
  }

  const compactQueue = sanitizeQueueForDraft(draft.fileQueue, true);
  const queueWasTrimmed = compactQueue.some((item, idx) => {
    const orig = draft.fileQueue[idx];
    if (!orig) return false;
    return (
      (orig.textContent !== undefined && item.textContent === undefined) ||
      (orig.convertedYaml !== undefined && item.convertedYaml === undefined)
    );
  });
  const compactPayload: ImporterDraft = {
    ...draft,
    version: 1,
    updatedAt: Date.now(),
    rawPasteText: safePaste,
    fileQueue: compactQueue,
  };

  const compactJson = trySafeStringify(compactPayload);
  if (compactJson && compactJson.length <= MAX_DRAFT_QUEUE_JSON_CHARS) {
    try {
      storage.setItem(IMPORTER_DRAFT_STORAGE_KEY, compactJson);
      return { saved: true, trimmed: pasteWasTrimmed || queueWasTrimmed };
    } catch {
      // Fall through to minimal metadata-only draft
    }
  }

  // Last-resort: preserve form configuration without oversized queue or paste text
  const minimalPayload: ImporterDraft = {
    ...compactPayload,
    fileQueue: [],
    rawPasteText: safePaste.length <= 80_000 ? safePaste : '',
  };
  const minimalJson = trySafeStringify(minimalPayload);
  if (!minimalJson) return { saved: false, trimmed: true };
  try {
    storage.setItem(IMPORTER_DRAFT_STORAGE_KEY, minimalJson);
    return { saved: true, trimmed: true };
  } catch {
    return { saved: false, trimmed: true };
  }
}

export function loadImporterDraft(): ImporterDraft | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(IMPORTER_DRAFT_STORAGE_KEY);
    if (!raw || raw.length > MAX_DRAFT_QUEUE_JSON_CHARS * 1.5) return null;
    const parsed = JSON.parse(raw) as Partial<ImporterDraft>;
    if (!parsed || parsed.version !== 1) return null;

    const safeQueue = Array.isArray(parsed.fileQueue)
      ? parsed.fileQueue.filter(
          (item): item is ExtractedLessonItem =>
            Boolean(item && typeof item === 'object' && typeof item.fileName === 'string')
        )
      : [];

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
      fileQueue: safeQueue,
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
