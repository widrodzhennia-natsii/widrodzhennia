import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  NOTE_TYPE_LABELS,
  exportStudentNotesMarkdown,
  useNotebookStore,
} from './useNotebookStore';
import { StudentNoteType } from '../../core/storage/db';
import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../../core/state/useSessionStore';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { Button } from '../../components/ui/Button';
import { useSolutionLogStore } from '../../core/state/useSolutionLogStore';
import {
  resolveDisplayChapterTitle,
  resolveDisplaySubjectTitle,
} from '../../core/pedagogy/microFeedDisplayLabels';
import { hasActiveModal } from '../../core/utils/modalStackManager';

const NOTE_TYPES: StudentNoteType[] = ['thought', 'rule', 'question', 'conclusion'];

interface GlobalNotebookDrawerProps {
  forceOpen?: boolean;
  initialTab?: 'current' | 'archive' | 'voice';
}

export const GlobalNotebookDrawer: React.FC<GlobalNotebookDrawerProps> = ({
  forceOpen,
  initialTab,
}) => {
  const {
    isOpen: storeIsOpen,
    setOpen,
    activeTab: storeActiveTab,
    setActiveTab,
    archiveViewMode,
    setArchiveViewMode,
    notes,
    addNote,
    deleteNote,
  } = useNotebookStore();
  const isOpen = forceOpen ?? storeIsOpen;
  const activeTab = initialTab ?? storeActiveTab;

  const {
    activeView,
    selectedGradeId,
    selectedSubjectId,
    currentQuestId,
    currentStepIndex,
  } = useSessionStore(
    useShallow((s) => ({
      activeView: s.activeView,
      selectedGradeId: s.selectedGradeId,
      selectedSubjectId: s.selectedSubjectId,
      currentQuestId: s.currentQuestId,
      currentStepIndex: s.currentStepIndex,
    }))
  );

  const { notify } = useFeedbackStore();

  const [draftText, setDraftText] = useState('');
  const [noteType, setNoteType] = useState<StudentNoteType>('thought');
  const [showCompareEarlier, setShowCompareEarlier] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | StudentNoteType>('all');

  // Voice Notebook strictly private local object URL playback (never calls getUserMedia, never stores audio in DB)
  const [voiceFileName, setVoiceFileName] = useState<string>('');
  const [voiceObjectUrl, setVoiceObjectUrl] = useState<string | null>(null);
  const [oralMemoInput, setOralMemoInput] = useState('');
  const voiceFileRef = useRef<HTMLInputElement>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const clearVoiceUrlRef = useRef<() => void>(() => {});

  useEffect(() => {
    return () => {
      if (voiceObjectUrl) {
        URL.revokeObjectURL(voiceObjectUrl);
      }
    };
  }, [voiceObjectUrl]);

  clearVoiceUrlRef.current = () => {
    if (voiceObjectUrl) {
      URL.revokeObjectURL(voiceObjectUrl);
    }
    setVoiceObjectUrl(null);
    setVoiceFileName('');
  };

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined' || typeof window === 'undefined') return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const rafId = requestAnimationFrame(() => {
      drawerRef.current?.focus({ preventScroll: true });
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (e.defaultPrevented || hasActiveModal()) return;
      e.preventDefault();
      clearVoiceUrlRef.current();
      setOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [isOpen, setOpen]);

  const currentSubject = selectedSubjectId
    ? ContentLoaderService.getSubjectById(selectedSubjectId, selectedGradeId)
    : undefined;
  const chapters = selectedSubjectId
    ? ContentLoaderService.getChaptersForSubject(selectedSubjectId, selectedGradeId)
    : [];
  const currentChapter = currentQuestId
    ? chapters.find((ch) => ch.id === currentQuestId)
    : undefined;

  const isInLesson = activeView === 'game' && Boolean(currentQuestId);
  const currentContextRef = isInLesson
    ? {
        gradeId: selectedGradeId,
        subjectId: selectedSubjectId,
        subjectTitle: resolveDisplaySubjectTitle(selectedSubjectId, currentSubject?.name),
        chapterId: currentChapter?.id || currentQuestId || '',
        lessonId: currentQuestId || '',
        lessonTitle: resolveDisplayChapterTitle(
          currentChapter?.id || currentQuestId || undefined,
          currentChapter?.title,
          'Урок'
        ),
        stepIndex: currentStepIndex,
      }
    : {
        gradeId: selectedGradeId || undefined,
        subjectId: selectedSubjectId || undefined,
        subjectTitle: selectedSubjectId
          ? resolveDisplaySubjectTitle(selectedSubjectId, currentSubject?.name)
          : currentSubject?.name || undefined,
      };

  const currentLessonNotes = useMemo(() => {
    if (!currentQuestId) return [];
    return notes.filter((n) => n.contextRef.lessonId === currentQuestId);
  }, [notes, currentQuestId]);

  const earlierCrossLessonNotes = useMemo(() => {
    return notes
      .filter((n) => {
        if (currentQuestId && n.contextRef.lessonId === currentQuestId) return false;
        if (selectedSubjectId && n.contextRef.subjectId) {
          return n.contextRef.subjectId === selectedSubjectId;
        }
        return true;
      })
      .slice(0, 8);
  }, [notes, currentQuestId, selectedSubjectId]);

  const filteredArchive = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (typeFilter !== 'all' && n.noteType !== typeFilter) return false;
      if (!q) return true;
      return (
        n.text.toLowerCase().includes(q) ||
        (n.contextRef.lessonTitle || '').toLowerCase().includes(q) ||
        (n.contextRef.subjectTitle || '').toLowerCase().includes(q)
      );
    });
  }, [notes, searchQuery, typeFilter]);

  const groupedBySubject = useMemo(() => {
    const map = new Map<string, { subjectLabel: string; items: typeof filteredArchive }>();
    filteredArchive.forEach((n) => {
      const key =
        n.contextRef.subjectTitle || n.contextRef.subjectId
          ? resolveDisplaySubjectTitle(n.contextRef.subjectId, n.contextRef.subjectTitle)
          : 'Загальні нотатки';
      const existing = map.get(key) || { subjectLabel: key, items: [] };
      existing.items.push(n);
      map.set(key, existing);
    });
    return Array.from(map.values());
  }, [filteredArchive]);

  if (!isOpen) return null;

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim()) return;
    await addNote({
      text: draftText,
      noteType,
      contextRef: currentContextRef,
    });
    setDraftText('');
    notify('📓 Запис збережено з прив’язкою до контексту.', 'success');
  };

  const handleLogOralPractice = async () => {
    const summary =
      oralMemoInput.trim() ||
      'Виконано усне пояснення своїми словами за 3-кроковим методом Фейнмана (локально поза платформою).';
    await addNote({
      text: summary,
      noteType: 'oral',
      oralPracticeDone: true,
      contextRef: currentContextRef,
    });
    setOralMemoInput('');
    notify('🎙️ Відмітку про усну практику збережено у записничку.', 'success');
  };

  const handleSelectVoiceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (voiceObjectUrl) {
      URL.revokeObjectURL(voiceObjectUrl);
    }
    const url = URL.createObjectURL(file);
    setVoiceFileName(file.name);
    setVoiceObjectUrl(url);
    e.target.value = '';
  };

  const clearVoiceObjectUrl = () => {
    if (voiceObjectUrl) {
      URL.revokeObjectURL(voiceObjectUrl);
    }
    setVoiceObjectUrl(null);
    setVoiceFileName('');
  };

  const handleDownloadExport = (format: 'md' | 'json') => {
    const content =
      format === 'md' ? exportStudentNotesMarkdown(notes) : JSON.stringify(notes, null, 2);
    const blob = new Blob([content], {
      type: format === 'md' ? 'text/markdown;charset=utf-8' : 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nush_notebook_${new Date().toISOString().slice(0, 10)}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside
      ref={drawerRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-label="Глобальний записничок учня"
      className="fixed bottom-[calc(70px+env(safe-area-inset-bottom))] md:bottom-4 right-2 sm:right-4 z-[65] w-[min(430px,calc(100vw-16px))] max-h-[calc(100dvh-88px-env(safe-area-inset-bottom))] md:max-h-[min(620px,calc(100dvh-24px))] flex flex-col bg-[var(--surface)] border-2 border-[var(--border-hover)] rounded-[var(--radius-md)] shadow-lg overflow-hidden outline-none"
    >
      {/* Drawer Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-[var(--border)] bg-[var(--surface-alt)] shrink-0">
        <div className="min-w-0 flex-1">
          <h2 className="text-xs font-extrabold text-[var(--primary-dark)] truncate">
            📓 Глобальний записничок
          </h2>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            {isInLesson
              ? `${currentContextRef.subjectTitle} · ${currentContextRef.lessonTitle} (Крок ${
                  currentStepIndex + 1
                })`
              : 'Доступний на будь-якому екрані'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              clearVoiceObjectUrl();
              setOpen(false);
            }}
            aria-label="Згорнути записничок"
          >
            ✕
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap min-w-0 max-w-full gap-1 p-1.5 border-b border-[var(--border)] bg-[var(--color-bg)] text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveTab('current')}
          className={`flex-1 py-1.5 px-2 rounded cursor-pointer transition-colors ${
            activeTab === 'current'
              ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          📝 Урок ({currentLessonNotes.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('archive')}
          className={`flex-1 py-1.5 px-2 rounded cursor-pointer transition-colors ${
            activeTab === 'archive'
              ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          🗂️ Архів ({notes.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('voice')}
          className={`flex-1 py-1.5 px-2 rounded cursor-pointer transition-colors ${
            activeTab === 'voice'
              ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          🎙️ Голосовий
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="p-3 overflow-y-auto space-y-3 text-xs flex-1 min-h-0">
        {activeTab === 'current' && (
          <>
            <form onSubmit={handleSaveNote} className="space-y-2">
              <div className="flex flex-wrap gap-1">
                {NOTE_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setNoteType(t)}
                    className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                      noteType === t
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)]'
                    }`}
                  >
                    {NOTE_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder="Запишіть думку, формулу, пояснення своїми словами або запитання..."
                className="input-field w-full text-xs leading-relaxed"
              />

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowCompareEarlier((p) => !p)}
                  className="text-[11px] font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
                >
                  {showCompareEarlier ? '▾ Сховати попередні теми' : '🔗 Порівняти з попередніми уроками'}
                </button>
                <Button type="submit" variant="primary" size="sm" disabled={!draftText.trim()}>
                  💾 Зберегти запис
                </Button>
              </div>
            </form>

            {showCompareEarlier && (
              <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
                <div className="text-[11px] font-extrabold text-[var(--primary-dark)]">
                  🔗 Попередні записи (порівняння «До / Після»)
                </div>
                {earlierCrossLessonNotes.length > 0 ? (
                  <div className="space-y-1.5 max-h-[140px] overflow-y-auto">
                    {earlierCrossLessonNotes.map((en) => (
                      <div
                        key={en.id}
                        className="p-2 rounded border border-[var(--border)] bg-[var(--surface)] space-y-0.5"
                      >
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {en.contextRef.lessonTitle || 'Попередній запис'} ·{' '}
                          {NOTE_TYPE_LABELS[en.noteType]}
                        </div>
                        <div className="text-xs text-[var(--text)] break-words">{en.text}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Ще немає нотаток з попередніх уроків для порівняння.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[11px] font-extrabold text-[var(--text-muted)] uppercase">
                {isInLesson ? 'Нотатки цього уроку' : 'Останні нотатки'}
              </div>
              {(isInLesson ? currentLessonNotes : notes.slice(0, 5)).length > 0 ? (
                (isInLesson ? currentLessonNotes : notes.slice(0, 5)).map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                      <span>
                        {NOTE_TYPE_LABELS[item.noteType]} ·{' '}
                        {new Date(item.createdAt).toLocaleTimeString('uk-UA', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteNote(item.id)}
                        className="hover:text-[var(--text)] font-bold cursor-pointer"
                        aria-label="Видалити нотатку"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="text-xs text-[var(--text)] whitespace-pre-wrap break-words">
                      {item.text}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-[11px] text-[var(--text-muted)] py-2 text-center">
                  Поки немає записів для цього контексту.
                </p>
              )}
            </div>
          </>
        )}

        {activeTab === 'archive' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Пошук за текстом або темою..."
                className="input-field py-1 text-xs flex-1 min-w-[150px]"
              />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | StudentNoteType)}
                className="input-field py-1 text-xs"
                aria-label="Фільтр типу нотатки"
              >
                <option value="all">Усі типи</option>
                <option value="thought">Думки</option>
                <option value="rule">Правила</option>
                <option value="question">Запитання</option>
                <option value="conclusion">Висновки</option>
                <option value="oral">Усна практика</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setArchiveViewMode('by_subject')}
                  className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                    archiveViewMode === 'by_subject'
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  📚 За предметами
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveViewMode('timeline')}
                  className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                    archiveViewMode === 'timeline'
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  🕒 Суцільний список
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    useSolutionLogStore.getState().openSolutionLog({
                      questId: currentQuestId || undefined,
                      subjectId: selectedSubjectId || undefined,
                    })
                  }
                >
                  📜 Журнал розв’язаних вправ
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => handleDownloadExport('md')}>
                  .md
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => handleDownloadExport('json')}>
                  .json
                </Button>
              </div>
            </div>

            {filteredArchive.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)] py-4 text-center">
                Записів за вашим запитом не знайдено.
              </p>
            ) : archiveViewMode === 'by_subject' ? (
              <div className="space-y-2.5">
                {groupedBySubject.map((grp) => (
                  <div key={grp.subjectLabel} className="space-y-1.5">
                    <div className="text-[11px] font-extrabold text-[var(--primary-dark)] border-b border-[var(--border)] pb-0.5">
                      {grp.subjectLabel} ({grp.items.length})
                    </div>
                    {grp.items.map((n) => (
                      <div
                        key={n.id}
                        className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-0.5"
                      >
                        <div className="flex justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                          <span>
                            {n.contextRef.lessonTitle || 'Загальне'} · {NOTE_TYPE_LABELS[n.noteType]}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteNote(n.id)}
                            className="cursor-pointer font-bold"
                          >
                            ✕
                          </button>
                        </div>
                        <p className="text-xs text-[var(--text)] break-words whitespace-pre-wrap">{n.text}</p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredArchive.map((n) => (
                  <div
                    key={n.id}
                    className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-0.5"
                  >
                    <div className="flex justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                      <span>
                        {new Date(n.createdAt).toLocaleDateString('uk-UA')} ·{' '}
                        {n.contextRef.subjectTitle || n.contextRef.subjectId
                          ? resolveDisplaySubjectTitle(n.contextRef.subjectId, n.contextRef.subjectTitle)
                          : 'Загальне'}{' '}
                        · {NOTE_TYPE_LABELS[n.noteType]}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteNote(n.id)}
                        className="cursor-pointer font-bold"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="text-xs text-[var(--text)] break-words whitespace-pre-wrap">{n.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'voice' && (
          <div className="space-y-3">
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] space-y-1.5">
              <div className="font-extrabold">
                🎙️ Приватна усна практика (0 дозволів на мікрофон)
              </div>
              <p className="text-[11px] leading-relaxed">
                Застосунок не просить доступу до мікрофона і не зберігає ваші аудіофайли в базі. Проговоріть правило вголос за 3 кроками або запишіть на диктофон пристрою:
              </p>
              <ol className="text-[11px] space-y-0.5 list-decimal list-inside font-semibold">
                <li>Що це за правило або явище?</li>
                <li>Чому воно працює саме так?</li>
                <li>Наведи свій власний життєвий приклад.</li>
              </ol>
            </div>

            <div className="space-y-1.5">
              <textarea
                rows={2}
                value={oralMemoInput}
                onChange={(e) => setOralMemoInput(e.target.value)}
                placeholder="Теза після усного проговорення (необов’язково)..."
                className="input-field w-full text-xs"
              />
              <Button type="button" variant="primary" size="sm" className="w-full" onClick={handleLogOralPractice}>
                ✅ Відмітити виконання усної практики
              </Button>
            </div>

            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
              <div className="font-extrabold text-[var(--primary-dark)]">
                🎧 Прослухати локальний аудіозапис (одноразово в пам’яті)
              </div>
              <input
                ref={voiceFileRef}
                type="file"
                accept="audio/*"
                onChange={handleSelectVoiceFile}
                className="hidden"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => voiceFileRef.current?.click()}
                >
                  📂 Обрати аудіофайл із пристрою
                </Button>
                {voiceObjectUrl && (
                  <Button type="button" variant="outline" size="sm" onClick={clearVoiceObjectUrl}>
                    🗑️ Очистити з пам’яті
                  </Button>
                )}
              </div>
              {voiceObjectUrl && (
                <div className="space-y-1">
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    Файл: {voiceFileName}
                  </div>
                  <audio controls src={voiceObjectUrl} className="w-full h-9" />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
