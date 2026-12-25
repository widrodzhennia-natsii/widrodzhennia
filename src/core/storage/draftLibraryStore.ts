import type { AuthorLessonDraft } from './workshopDraftCache';
import type { PromptComposeOptions } from '../../features/author-studio/presets/promptSpecHelpers';

export const AUTHOR_DRAFT_LIBRARY_KEY = 'nush_author_draft_library_v1';
export const PROMPT_DRAFT_LIBRARY_KEY = 'nush_prompt_draft_library_v1';

const MAX_AUTHOR_DRAFTS = 40;
const MAX_PROMPT_DRAFTS = 50;

export type DraftScopeKind = 'lesson' | 'book';

export interface AuthorSavedDraftEntry {
  id: string;
  title: string;
  kind: DraftScopeKind;
  note?: string;
  updatedAt: number;
  gradeId: string;
  subjectId: string;
  subjectLabel?: string;
  blocksCount: number;
  snapshot: Omit<AuthorLessonDraft, 'version' | 'updatedAt'>;
}

export interface PromptSavedDraftEntry {
  id: string;
  title: string;
  scope: DraftScopeKind;
  note?: string;
  updatedAt: number;
  gradeLabel: string;
  subjectLabel: string;
  activePresetId: string;
  editedPromptText: string | null;
  options: PromptComposeOptions;
}

const getStorage = (): Storage | null => {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
};

function makeDraftId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function formatDraftDateTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString('uk-UA', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function readList<T>(key: string): T[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeList<T>(key: string, items: T[]): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

/* ==================== Author Editor Draft Library ==================== */

export function listAuthorSavedDrafts(): AuthorSavedDraftEntry[] {
  return readList<AuthorSavedDraftEntry>(AUTHOR_DRAFT_LIBRARY_KEY)
    .filter((item) => item && typeof item.id === 'string' && item.snapshot && Array.isArray(item.snapshot.draftBlocks))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function upsertAuthorSavedDraft(params: {
  id?: string;
  title: string;
  kind?: DraftScopeKind;
  note?: string;
  subjectLabel?: string;
  snapshot: Omit<AuthorLessonDraft, 'version' | 'updatedAt'>;
}): { saved: boolean; entry: AuthorSavedDraftEntry } {
  const now = Date.now();
  const list = listAuthorSavedDrafts();
  const existingIdx = params.id ? list.findIndex((item) => item.id === params.id) : -1;

  const entry: AuthorSavedDraftEntry = {
    id: existingIdx >= 0 ? list[existingIdx].id : params.id || makeDraftId('ed'),
    title: params.title.trim() || params.snapshot.lessonTitle.trim() || 'Чернетка без назви',
    kind: params.kind || (existingIdx >= 0 ? list[existingIdx].kind : 'lesson'),
    note: params.note !== undefined ? params.note.trim() : existingIdx >= 0 ? list[existingIdx].note : undefined,
    updatedAt: now,
    gradeId: params.snapshot.gradeId,
    subjectId: params.snapshot.subjectId,
    subjectLabel: params.subjectLabel ?? (existingIdx >= 0 ? list[existingIdx].subjectLabel : undefined),
    blocksCount: Array.isArray(params.snapshot.draftBlocks) ? params.snapshot.draftBlocks.length : 0,
    snapshot: params.snapshot,
  };

  const next =
    existingIdx >= 0
      ? [entry, ...list.filter((_, idx) => idx !== existingIdx)]
      : [entry, ...list].slice(0, MAX_AUTHOR_DRAFTS);

  let ok = writeList(AUTHOR_DRAFT_LIBRARY_KEY, next);
  if (!ok) {
    // Fallback without raw yamlCodeText to fit tight localStorage quota
    const compact = next.map((item) => ({
      ...item,
      snapshot: { ...item.snapshot, yamlCodeText: '' },
    }));
    ok = writeList(AUTHOR_DRAFT_LIBRARY_KEY, compact);
  }
  return { saved: ok, entry };
}

export function renameAuthorSavedDraft(id: string, nextTitle: string, nextNote?: string): boolean {
  const trimmed = nextTitle.trim();
  if (!trimmed) return false;
  const list = listAuthorSavedDrafts();
  const next = list.map((item) =>
    item.id === id
      ? {
          ...item,
          title: trimmed,
          note: nextNote !== undefined ? nextNote.trim() : item.note,
          updatedAt: Date.now(),
        }
      : item
  );
  return writeList(AUTHOR_DRAFT_LIBRARY_KEY, next);
}

export function deleteAuthorSavedDraft(id: string): boolean {
  const next = listAuthorSavedDrafts().filter((item) => item.id !== id);
  return writeList(AUTHOR_DRAFT_LIBRARY_KEY, next);
}

/* ==================== Prompt Builder Draft Library ==================== */

export function listPromptSavedDrafts(): PromptSavedDraftEntry[] {
  return readList<PromptSavedDraftEntry>(PROMPT_DRAFT_LIBRARY_KEY)
    .filter((item) => item && typeof item.id === 'string' && item.options && typeof item.options === 'object')
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function upsertPromptSavedDraft(params: {
  id?: string;
  title: string;
  note?: string;
  gradeLabel: string;
  subjectLabel: string;
  activePresetId: string;
  editedPromptText: string | null;
  options: PromptComposeOptions;
}): { saved: boolean; entry: PromptSavedDraftEntry } {
  const now = Date.now();
  const list = listPromptSavedDrafts();
  const existingIdx = params.id ? list.findIndex((item) => item.id === params.id) : -1;
  const scope: DraftScopeKind = params.options.promptScope === 'book' ? 'book' : 'lesson';

  const entry: PromptSavedDraftEntry = {
    id: existingIdx >= 0 ? list[existingIdx].id : params.id || makeDraftId('pr'),
    title:
      params.title.trim() ||
      params.options.lessonTitle?.trim() ||
      params.options.bookTitle?.trim() ||
      `${scope === 'book' ? 'Книга' : 'Урок'} · ${params.subjectLabel}`,
    scope,
    note: params.note !== undefined ? params.note.trim() : existingIdx >= 0 ? list[existingIdx].note : undefined,
    updatedAt: now,
    gradeLabel: params.gradeLabel,
    subjectLabel: params.subjectLabel,
    activePresetId: params.activePresetId,
    editedPromptText: params.editedPromptText,
    options: JSON.parse(JSON.stringify(params.options)) as PromptComposeOptions,
  };

  const next =
    existingIdx >= 0
      ? [entry, ...list.filter((_, idx) => idx !== existingIdx)]
      : [entry, ...list].slice(0, MAX_PROMPT_DRAFTS);

  return { saved: writeList(PROMPT_DRAFT_LIBRARY_KEY, next), entry };
}

export function renamePromptSavedDraft(id: string, nextTitle: string): boolean {
  const trimmed = nextTitle.trim();
  if (!trimmed) return false;
  const list = listPromptSavedDrafts();
  const next = list.map((item) =>
    item.id === id ? { ...item, title: trimmed, updatedAt: Date.now() } : item
  );
  return writeList(PROMPT_DRAFT_LIBRARY_KEY, next);
}

export function deletePromptSavedDraft(id: string): boolean {
  const next = listPromptSavedDrafts().filter((item) => item.id !== id);
  return writeList(PROMPT_DRAFT_LIBRARY_KEY, next);
}
