import React, { useMemo, useState } from 'react';
import { DiaryMood, StoredDiaryEntry, StoredStudyScheduleBlock } from '../../../core/storage/db';
import { getTodayDateKey } from '../useDiaryStore';
import { useNotebookStore } from '../../notebook/useNotebookStore';

interface UseDiaryNotesStateParams {
  entries: StoredDiaryEntry[];
  scheduleBlocks: StoredStudyScheduleBlock[];
  addManualDiaryNote: (payload: {
    dateKey: string;
    summaryText: string;
    reflectionText: string;
    parentNote: string;
    mood: DiaryMood;
  }) => Promise<unknown>;
  notify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export function useDiaryNotesState({
  entries,
  scheduleBlocks,
  addManualDiaryNote,
  notify,
}: UseDiaryNotesStateParams) {
  const { notes, isLoaded: notesLoaded, loadNotes } = useNotebookStore();
  const [diaryDate, setDiaryDate] = useState<string>(() => getTodayDateKey());
  const [diaryMood, setDiaryMood] = useState<DiaryMood>('calm');
  const [diaryReflection, setDiaryReflection] = useState('');
  const [diaryParentNote, setDiaryParentNote] = useState('');

  const groupedDiaryByDate = useMemo(() => {
    const map = new Map<string, typeof entries>();
    entries.forEach((e) => {
      const list = map.get(e.dateKey) || [];
      list.push(e);
      map.set(e.dateKey, list);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries]);

  const totalDiaryStudyMin = useMemo(
    () => entries.reduce((sum, e) => sum + (e.durationMin || 0), 0),
    [entries]
  );

  const handleSaveManualDiary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diaryReflection.trim() && !diaryParentNote.trim()) return;
    await addManualDiaryNote({
      dateKey: diaryDate,
      summaryText: diaryReflection.trim() || diaryParentNote.trim(),
      reflectionText: diaryReflection.trim(),
      parentNote: diaryParentNote.trim(),
      mood: diaryMood,
    });
    setDiaryReflection('');
    setDiaryParentNote('');
    notify('📖 Запис додано у живий щоденник.', 'success');
  };

  const handleExportDiaryJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      entries,
      scheduleBlocks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nush_diary_${getTodayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return {
    notes,
    notesLoaded,
    loadNotes,
    diaryDate,
    setDiaryDate,
    diaryMood,
    setDiaryMood,
    diaryReflection,
    setDiaryReflection,
    diaryParentNote,
    setDiaryParentNote,
    groupedDiaryByDate,
    totalDiaryStudyMin,
    handleSaveManualDiary,
    handleExportDiaryJson,
  };
}
