import { create } from 'zustand';
import { db, StoredBookReaderMark } from '../../core/storage/db';

interface BookReaderState {
  marksByLesson: Record<string, StoredBookReaderMark[]>;
  loadedLessons: Record<string, boolean>;
  loadForLesson: (lessonId: string) => Promise<void>;
  toggleBookmark: (lessonId: string, stepId: string, stepIndex: number) => Promise<boolean>;
  addHighlight: (lessonId: string, stepId: string, stepIndex: number, text: string) => Promise<void>;
  saveMarginNote: (lessonId: string, stepId: string, stepIndex: number, noteText: string) => Promise<void>;
  removeMark: (lessonId: string, markId: string) => Promise<void>;
}

export const useBookReaderStore = create<BookReaderState>((set, get) => ({
  marksByLesson: {},
  loadedLessons: {},

  loadForLesson: async (lessonId: string) => {
    if (!lessonId) return;
    try {
      const items = await db.bookReaderMarks.where('lessonId').equals(lessonId).toArray();
      items.sort((a, b) => a.stepIndex - b.stepIndex || a.createdAt - b.createdAt);
      set((s) => ({
        marksByLesson: { ...s.marksByLesson, [lessonId]: items },
        loadedLessons: { ...s.loadedLessons, [lessonId]: true },
      }));
    } catch {
      // Ignore DB read issues
    }
  },

  toggleBookmark: async (lessonId, stepId, stepIndex) => {
    const cur = get().marksByLesson[lessonId] || [];
    const existing = cur.find((m) => m.kind === 'bookmark' && m.stepIndex === stepIndex);
    if (existing) {
      await db.bookReaderMarks.delete(existing.id);
      set((s) => ({
        marksByLesson: {
          ...s.marksByLesson,
          [lessonId]: (s.marksByLesson[lessonId] || []).filter((m) => m.id !== existing.id),
        },
      }));
      return false;
    }

    const now = Date.now();
    const record: StoredBookReaderMark = {
      id: `bm_${lessonId}_${stepIndex}_${now}`,
      lessonId,
      stepId,
      stepIndex,
      kind: 'bookmark',
      createdAt: now,
      updatedAt: now,
    };
    await db.bookReaderMarks.put(record);
    set((s) => ({
      marksByLesson: {
        ...s.marksByLesson,
        [lessonId]: [...(s.marksByLesson[lessonId] || []), record].sort(
          (a, b) => a.stepIndex - b.stepIndex
        ),
      },
    }));
    return true;
  },

  addHighlight: async (lessonId, stepId, stepIndex, text) => {
    const clean = text.trim();
    if (!clean) return;
    const now = Date.now();
    const record: StoredBookReaderMark = {
      id: `hl_${lessonId}_${stepIndex}_${now}`,
      lessonId,
      stepId,
      stepIndex,
      kind: 'highlight',
      highlightText: clean.slice(0, 320),
      createdAt: now,
      updatedAt: now,
    };
    await db.bookReaderMarks.put(record);
    set((s) => ({
      marksByLesson: {
        ...s.marksByLesson,
        [lessonId]: [...(s.marksByLesson[lessonId] || []), record],
      },
    }));
  },

  saveMarginNote: async (lessonId, stepId, stepIndex, noteText) => {
    const clean = noteText.trim();
    const cur = get().marksByLesson[lessonId] || [];
    const existing = cur.find((m) => m.kind === 'margin_note' && m.stepIndex === stepIndex);
    if (!clean) {
      if (existing) {
        await db.bookReaderMarks.delete(existing.id);
        set((s) => ({
          marksByLesson: {
            ...s.marksByLesson,
            [lessonId]: (s.marksByLesson[lessonId] || []).filter((m) => m.id !== existing.id),
          },
        }));
      }
      return;
    }

    const now = Date.now();
    const record: StoredBookReaderMark = existing
      ? { ...existing, noteText: clean, updatedAt: now }
      : {
          id: `mn_${lessonId}_${stepIndex}_${now}`,
          lessonId,
          stepId,
          stepIndex,
          kind: 'margin_note',
          noteText: clean,
          createdAt: now,
          updatedAt: now,
        };
    await db.bookReaderMarks.put(record);
    set((s) => {
      const list = s.marksByLesson[lessonId] || [];
      const nextList = existing
        ? list.map((m) => (m.id === record.id ? record : m))
        : [...list, record];
      return {
        marksByLesson: {
          ...s.marksByLesson,
          [lessonId]: nextList,
        },
      };
    });
  },

  removeMark: async (lessonId, markId) => {
    await db.bookReaderMarks.delete(markId);
    set((s) => ({
      marksByLesson: {
        ...s.marksByLesson,
        [lessonId]: (s.marksByLesson[lessonId] || []).filter((m) => m.id !== markId),
      },
    }));
  },
}));

export function exportBookMarksAsMarkdown(
  lessonTitle: string,
  marks: StoredBookReaderMark[]
): string {
  const lines: string[] = [
    `# Конспект сторінки книги: ${lessonTitle || 'Урок'}`,
    `Експортовано: ${new Date().toLocaleString('uk-UA')}`,
    '',
  ];
  const bookmarks = marks.filter((m) => m.kind === 'bookmark');
  const highlights = marks.filter((m) => m.kind === 'highlight');
  const marginNotes = marks.filter((m) => m.kind === 'margin_note');

  if (bookmarks.length > 0) {
    lines.push('## Закладки');
    bookmarks.forEach((b) => lines.push(`- Крок ${b.stepIndex + 1}`));
    lines.push('');
  }
  if (highlights.length > 0) {
    lines.push('## Виділені фрагменти');
    highlights.forEach((h) => lines.push(`- [Крок ${h.stepIndex + 1}] «${h.highlightText}»`));
    lines.push('');
  }
  if (marginNotes.length > 0) {
    lines.push('## Особисті нотатки на полях');
    marginNotes.forEach((n) => lines.push(`- [Крок ${n.stepIndex + 1}] ${n.noteText}`));
    lines.push('');
  }
  if (marks.length === 0) {
    lines.push('_Поки що немає закладок, маркерів чи нотаток на полях._');
  }
  return lines.join('\n');
}
