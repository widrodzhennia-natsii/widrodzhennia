import React, { useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import type {
  SolutionLogEntry,
  SolutionLogViewMode,
} from '../../core/contracts/solutionLog.contract';
import { useSolutionLogStore } from '../../core/state/useSolutionLogStore';
import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../../core/state/useSessionStore';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { SolutionLogEntryCard } from './SolutionLogEntryCard';

const VIEW_MODES: Array<{ id: SolutionLogViewMode; label: string }> = [
  { id: 'business', label: 'Діловий (сухий)' },
  { id: 'story', label: 'Із сюжетом' },
  { id: 'adventure', label: 'Міні-пригода' },
];

interface SolutionLogBodyProps {
  entriesOverride?: SolutionLogEntry[];
  questIdOverride?: string;
}

export const SolutionLogBody: React.FC<SolutionLogBodyProps> = ({
  entriesOverride,
  questIdOverride,
}) => {
  const {
    closeSolutionLog,
    entries: storeEntries,
    launchQuestId,
    launchSubjectId,
    launchErrorsOnly,
  } = useSolutionLogStore();
  const entries = entriesOverride ?? storeEntries;

  const {
    activeView,
    currentQuestId,
    selectedSubjectId,
    selectedGradeId,
    goToStep,
    setSelectedSubjectId,
    setActiveView,
  } = useSessionStore(
    useShallow((s) => ({
      activeView: s.activeView,
      currentQuestId: s.currentQuestId,
      selectedSubjectId: s.selectedSubjectId,
      selectedGradeId: s.selectedGradeId,
      goToStep: s.goToStep,
      setSelectedSubjectId: s.setSelectedSubjectId,
      setActiveView: s.setActiveView,
    }))
  );

  const effectiveSubjectId = launchSubjectId || selectedSubjectId || '';
  const effectiveQuestId =
    questIdOverride ||
    launchQuestId ||
    (activeView === 'game' ? currentQuestId || undefined : undefined);

  const [viewMode, setViewMode] = useState<SolutionLogViewMode>('story');
  const [scope, setScope] = useState<'quest' | 'subject' | 'all'>(() =>
    effectiveQuestId ? 'quest' : effectiveSubjectId ? 'subject' : 'all'
  );
  const [errorsOnly, setErrorsOnly] = useState<boolean>(launchErrorsOnly);
  const [miniGamesOnly, setMiniGamesOnly] = useState<boolean>(false);

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (scope === 'quest' && effectiveQuestId && e.questId !== effectiveQuestId) return false;
      if (scope === 'subject' && effectiveSubjectId && e.subjectId !== effectiveSubjectId) return false;
      if (errorsOnly && e.firstTry && e.wrongAttempts.length === 0) return false;
      if (miniGamesOnly && e.sourceKind !== 'mini_game_round') return false;
      return true;
    });
  }, [entries, scope, effectiveQuestId, effectiveSubjectId, errorsOnly, miniGamesOnly]);

  const stats = useMemo(() => {
    const total = filteredEntries.length;
    const firstTry = filteredEntries.filter((e) => e.firstTry).length;
    const miniRounds = filteredEntries.filter((e) => e.sourceKind === 'mini_game_round').length;
    const generated = filteredEntries.filter((e) => e.sourceKind === 'generated_variant').length;
    return { total, firstTry, miniRounds, generated };
  }, [filteredEntries]);

  const handleRetryEntry = (entry: SolutionLogEntry) => {
    closeSolutionLog();
    if (activeView === 'game' && currentQuestId === entry.questId && typeof entry.stepIndex === 'number') {
      goToStep(entry.stepIndex);
      return;
    }
    if (entry.subjectId) {
      setSelectedSubjectId(entry.subjectId);
      const chapters = ContentLoaderService.getChaptersForSubject(
        entry.subjectId,
        entry.gradeId || selectedGradeId
      );
      const chIdx = chapters.findIndex((c) => c.id === entry.questId);
      if (chIdx >= 0) {
        const ch = chapters[chIdx];
        const pipeline = ContentLoaderService.getPipelineForChapter(ch.id, entry.subjectId);
        if (pipeline && pipeline.length > 0) {
          useSessionStore.getState().setQuest(ch.id, pipeline);
          if (typeof entry.stepIndex === 'number') {
            useSessionStore.getState().goToStep(entry.stepIndex);
          }
          setActiveView('game');
          return;
        }
      }
      setActiveView('subject_hub');
    }
  };

  const firstErrorEntry = filteredEntries.find(
    (e) => !e.firstTry || e.wrongAttempts.length > 0
  );

  return (
    <div className="max-w-[1040px] mx-auto w-full space-y-4 pb-6 min-w-0">
      {/* Reading Mode Switcher + Scope + Filters */}
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div
            className="flex flex-wrap items-center gap-1 p-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]"
            role="tablist"
            aria-label="Режим читання журналу"
          >
            {VIEW_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={viewMode === m.id}
                onClick={() => setViewMode(m.id)}
                className={`px-2.5 py-1 rounded text-xs font-extrabold cursor-pointer transition-colors ${
                  viewMode === m.id
                    ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {effectiveQuestId && (
              <Button
                type="button"
                variant={scope === 'quest' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setScope('quest')}
              >
                За темою
              </Button>
            )}
            {effectiveSubjectId && (
              <Button
                type="button"
                variant={scope === 'subject' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setScope('subject')}
              >
                Увесь предмет
              </Button>
            )}
            <Button
              type="button"
              variant={scope === 'all' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setScope('all')}
            >
              Усі записи
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)] min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={errorsOnly}
              onClick={() => setErrorsOnly((v) => !v)}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer ${
                errorsOnly
                  ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
              }`}
            >
              Лише помилки
            </button>
            <button
              type="button"
              aria-pressed={miniGamesOnly}
              onClick={() => setMiniGamesOnly((v) => !v)}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer ${
                miniGamesOnly
                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
              }`}
            >
              Тільки міні-ігри
            </button>
          </div>

          {firstErrorEntry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleRetryEntry(firstErrorEntry)}
            >
              ↺ Повторити помилкові
            </Button>
          )}
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold min-w-0">
        <span className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]">
          Записів: {stats.total}
        </span>
        <span className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)]">
          З першої спроби: {stats.firstTry}
        </span>
        <span className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]">
          Раундів міні-ігор: {stats.miniRounds}
        </span>
        <span className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]">
          Із новими числами: {stats.generated}
        </span>
      </div>

      {/* Entries List */}
      {filteredEntries.length === 0 ? (
        <div className="p-6 text-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] text-xs font-bold text-[var(--text-muted)]">
          Поки що немає записів за обраними фільтрами. Розв’яжіть задачу або раунд міні-гри в уроці — і вони з’являться тут.
        </div>
      ) : (
        <div className="space-y-2.5 min-w-0">
          {filteredEntries.map((entry) => (
            <SolutionLogEntryCard
              key={entry.id}
              entry={entry}
              mode={viewMode}
              onRetryEntry={handleRetryEntry}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const SolutionLogModal: React.FC = () => {
  const isOpen = useSolutionLogStore((s) => s.isOpen);
  const closeSolutionLog = useSolutionLogStore((s) => s.closeSolutionLog);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeSolutionLog}
      title="📜 Мій журнал вправ"
      fullScreen={true}
    >
      <SolutionLogBody />
    </Modal>
  );
};
