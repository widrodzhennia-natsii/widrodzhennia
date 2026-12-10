import { create } from 'zustand';
import {
  db,
  StoredStudentNote,
  StudentNoteContextRef,
  StudentNoteType,
} from '../../core/storage/db';
import { resolveDisplaySubjectTitle } from '../../core/pedagogy/microFeedDisplayLabels';

export const NOTE_TYPE_LABELS: Record<StudentNoteType, string> = {
  thought: 'Думка',
  rule: 'Правило своїми словами',
  question: 'Запитання',
  conclusion: 'Висновок',
  oral: 'Усна практика',
};

interface NotebookState {
  isOpen: boolean;
  activeTab: 'current' | 'archive' | 'voice';
  archiveViewMode: 'by_subject' | 'timeline';
  notes: StoredStudentNote[];
  isLoaded: boolean;

  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  openWithTab: (tab?: 'current' | 'archive' | 'voice') => void;
  setActiveTab: (tab: 'current' | 'archive' | 'voice') => void;
  setArchiveViewMode: (mode: 'by_subject' | 'timeline') => void;

  loadNotes: () => Promise<void>;
  addNote: (params: {
    text: string;
    noteType: StudentNoteType;
    contextRef: StudentNoteContextRef;
    oralPracticeDone?: boolean;
  }) => Promise<StoredStudentNote | null>;
  updateNote: (id: string, text: string, noteType?: StudentNoteType) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
}

export const useNotebookStore = create<NotebookState>((set, get) => ({
  isOpen: false,
  activeTab: 'current',
  archiveViewMode: 'by_subject',
  notes: [],
  isLoaded: false,

  setOpen: (isOpen) => {
    set({ isOpen });
    if (isOpen && !get().isLoaded) {
      get().loadNotes();
    }
  },

  toggleOpen: () => {
    const next = !get().isOpen;
    get().setOpen(next);
  },

  openWithTab: (tab = 'current') => {
    set({ isOpen: true, activeTab: tab });
    if (!get().isLoaded) {
      get().loadNotes();
    }
  },

  setActiveTab: (activeTab) => set({ activeTab }),
  setArchiveViewMode: (archiveViewMode) => set({ archiveViewMode }),

  loadNotes: async () => {
    try {
      const all = await db.studentNotes.toArray();
      all.sort((a, b) => b.updatedAt - a.updatedAt);
      set({ notes: all, isLoaded: true });
    } catch {
      set({ isLoaded: true });
    }
  },

  addNote: async ({ text, noteType, contextRef, oralPracticeDone }) => {
    const clean = text.trim();
    if (!clean) return null;
    const now = Date.now();
    const entry: StoredStudentNote = {
      id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
      text: clean,
      noteType,
      oralPracticeDone,
      contextRef,
      createdAt: now,
      updatedAt: now,
    };
    await db.studentNotes.put(entry);
    set((s) => ({ notes: [entry, ...s.notes], isLoaded: true }));
    return entry;
  },

  updateNote: async (id, text, noteType) => {
    const clean = text.trim();
    if (!clean) return;
    const existing = get().notes.find((n) => n.id === id);
    if (!existing) return;
    const updated: StoredStudentNote = {
      ...existing,
      text: clean,
      noteType: noteType ?? existing.noteType,
      updatedAt: Date.now(),
    };
    await db.studentNotes.put(updated);
    set((s) => ({
      notes: s.notes
        .map((n) => (n.id === id ? updated : n))
        .sort((a, b) => b.updatedAt - a.updatedAt),
    }));
  },

  deleteNote: async (id) => {
    await db.studentNotes.delete(id);
    set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));
  },
}));

export function exportStudentNotesMarkdown(notes: StoredStudentNote[]): string {
  const lines: string[] = [
    '# Записничок учня',
    `Збережено: ${new Date().toLocaleString('uk-UA')}`,
    '',
  ];
  if (notes.length === 0) {
    lines.push('_Записи відсутні._');
    return lines.join('\n');
  }
  notes.forEach((n) => {
    const ctxParts = [
      n.contextRef.subjectTitle || n.contextRef.subjectId
        ? resolveDisplaySubjectTitle(n.contextRef.subjectId, n.contextRef.subjectTitle)
        : undefined,
      n.contextRef.lessonTitle,
      typeof n.contextRef.stepIndex === 'number' ? `Крок ${n.contextRef.stepIndex + 1}` : undefined,
    ].filter(Boolean);
    const ctxLabel = ctxParts.length > 0 ? ctxParts.join(' · ') : 'Вільна нотатка';
    lines.push(`## ${NOTE_TYPE_LABELS[n.noteType]} · ${ctxLabel}`);
    lines.push(`_${new Date(n.createdAt).toLocaleString('uk-UA')}_`);
    lines.push('');
    lines.push(n.text);
    lines.push('');
  });
  return lines.join('\n');
}
