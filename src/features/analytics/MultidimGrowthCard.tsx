import React, { useEffect, useMemo, useState } from 'react';
import {
  GrowthScopeId,
  calculateMultidimGrowth,
} from '../../core/pedagogy/multidimGrowthCalculator';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useMasteryStore } from '../../core/state/useMasteryStore';
import { useSolutionLogStore } from '../../core/state/useSolutionLogStore';
import { useNotebookStore } from '../../features/notebook/useNotebookStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { summarizeCareStats, useCareRhythmStore } from '../../core/state/useCareRhythmStore';
import { DEPTH_MODE_OPTIONS } from '../../core/pedagogy/depthModeHelper';
import { ContentLoaderService } from '../../services/contentLoaderService';

interface MultidimGrowthCardProps {
  subjectId?: string;
  subjectCategory?: string;
  subjectTitle?: string;
  gradeId?: string;
  questId?: string;
  questTitle?: string;
  gradeLabel?: string;
  subjectQuestIds?: string[];
  subjectConceptIds?: string[];
  defaultScope?: GrowthScopeId;
  compact?: boolean;
}

const SCOPE_TABS: Array<{ id: GrowthScopeId; label: string }> = [
  { id: 'byTopic', label: 'За темою' },
  { id: 'bySubject', label: 'За предметом' },
  { id: 'byGrade', label: 'Загальний зріз класу' },
];

export const MultidimGrowthCard: React.FC<MultidimGrowthCardProps> = ({
  subjectId,
  subjectCategory,
  subjectTitle,
  gradeId,
  questId,
  questTitle,
  gradeLabel,
  subjectQuestIds,
  subjectConceptIds,
  defaultScope = 'bySubject',
  compact = false,
}) => {
  const profile = useProfileStore((s) => s.profile);
  const conceptMastery = useMasteryStore((s) => s.conceptMastery);
  const hydrateMastery = useMasteryStore((s) => s.hydrateMastery);
  const solutionEntries = useSolutionLogStore((s) => s.entries);
  const notes = useNotebookStore((s) => s.notes);
  const notesLoaded = useNotebookStore((s) => s.isLoaded);
  const loadNotes = useNotebookStore((s) => s.loadNotes);
  const depthMode = useComfortStore((s) => s.depthMode);
  const setDepthMode = useComfortStore((s) => s.setDepthMode);
  const careDailyStats = useCareRhythmStore((s) => s.dailyStats);

  const [activeScope, setActiveScope] = useState<GrowthScopeId>(defaultScope);

  useEffect(() => {
    void hydrateMastery();
    if (!notesLoaded) {
      void loadNotes();
    }
  }, [hydrateMastery, notesLoaded, loadNotes]);

  const resolvedMeta = useMemo(() => {
    if (!subjectId) {
      return {
        category: subjectCategory,
        title: subjectTitle,
        questIds: subjectQuestIds,
      };
    }
    const subj = ContentLoaderService.getSubjectById(subjectId, gradeId);
    const chapters =
      subjectQuestIds !== undefined
        ? null
        : ContentLoaderService.getChaptersForSubject(subjectId, gradeId);
    return {
      category: subjectCategory || subj?.subjectCategory,
      title: subjectTitle || subj?.name,
      questIds:
        subjectQuestIds !== undefined
          ? subjectQuestIds
          : chapters && chapters.length > 0
          ? chapters.map((c) => c.id)
          : undefined,
    };
  }, [subjectId, subjectCategory, subjectTitle, gradeId, subjectQuestIds]);

  const careSummary = useMemo(() => {
    const agg = summarizeCareStats(careDailyStats, 30);
    return {
      completedPausesCount: agg.completedCount,
      arenaSeriesCompleted: agg.arenaSeriesCompleted,
    };
  }, [careDailyStats]);

  const growthReport = useMemo(
    () =>
      calculateMultidimGrowth({
        profile,
        conceptMastery,
        solutionEntries,
        notes,
        subjectId,
        subjectCategory: resolvedMeta.category,
        subjectTitle: resolvedMeta.title,
        gradeId,
        questId,
        questTitle,
        gradeLabel,
        subjectQuestIds: resolvedMeta.questIds,
        subjectConceptIds,
        careSummary,
      }),
    [
      profile,
      conceptMastery,
      solutionEntries,
      notes,
      subjectId,
      resolvedMeta.category,
      resolvedMeta.title,
      resolvedMeta.questIds,
      gradeId,
      questId,
      questTitle,
      gradeLabel,
      subjectConceptIds,
      careSummary,
    ]
  );

  const currentScopeReport = growthReport[activeScope];

  return (
    <section
      aria-label="Карта зростання і корисного залишку"
      className="p-3 sm:p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] shadow-xs space-y-3 min-w-0 max-w-full"
    >
      {/* Header + Fixed Scope Tabs (separated from dynamic subtitle so buttons never shift) */}
      <div className="space-y-1.5 min-w-0 max-w-full">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <h3 className="text-xs sm:text-sm font-extrabold text-[var(--primary-dark)] flex items-center gap-1.5 min-w-0">
            <span aria-hidden="true">🌱</span>
            <span>Карта зростання («Корисний залишок»)</span>
          </h3>

          <div
            role="tablist"
            aria-label="Масштаб звіту зростання"
            className="density-seg-group flex-wrap min-w-0 max-w-full"
          >
            {SCOPE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeScope === tab.id}
                onClick={() => setActiveScope(tab.id)}
                className={`density-seg-btn whitespace-nowrap ${
                  activeScope === tab.id ? 'density-seg-btn--active' : ''
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] leading-snug min-w-0">
          <span className="font-semibold text-[var(--text)]">{currentScopeReport.title}</span>
          <span aria-hidden="true"> · </span>
          <span>{currentScopeReport.summaryLine}</span>
        </p>
      </div>

      {/* Depth Mode Quick Bar inside Subject/Topic Growth Hub */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] min-w-0 max-w-full">
          <div className="text-[11px] font-bold text-[var(--text)]">
            🎚️ Темп і глибина навчання:
          </div>
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full" role="group" aria-label="Рівень глибини навчання">
            {DEPTH_MODE_OPTIONS.map((opt) => (
              <button
                key={opt.mode}
                type="button"
                onClick={() => setDepthMode(opt.mode)}
                aria-pressed={depthMode === opt.mode}
                title={opt.description}
                className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer transition-colors ${
                  depthMode === opt.mode
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]'
                }`}
              >
                <span aria-hidden="true">{opt.icon}</span> {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Key Numeric Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 min-w-0 max-w-full">
        <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
          <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Виконано вправ
          </div>
          <div className="text-sm sm:text-base font-extrabold text-[var(--text)] tabular-nums">
            {currentScopeReport.solvedCount}
          </div>
        </div>
        <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
          <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
            З першої спроби
          </div>
          <div className="text-sm sm:text-base font-extrabold text-[var(--ok-text)] tabular-nums">
            {currentScopeReport.firstTryCount}
          </div>
        </div>
        <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
          <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Життєві кейси
          </div>
          <div className="text-sm sm:text-base font-extrabold text-[var(--text)] tabular-nums">
            {currentScopeReport.lifeSkillCount}
          </div>
        </div>
        <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
          <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Власні нотатки
          </div>
          <div className="text-sm sm:text-base font-extrabold text-[var(--text)] tabular-nums">
            {currentScopeReport.notesCount}
          </div>
        </div>
      </div>

      {/* 5 Multidimensional Growth Bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 min-w-0 max-w-full">
        {currentScopeReport.dimensions.map((dim) => (
          <div
            key={dim.id}
            className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1.5 min-w-0"
            title={dim.subtitle}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold text-[var(--text)]">
              <span className="truncate">
                <span aria-hidden="true">{dim.icon}</span> {dim.title}
              </span>
              <span className="tabular-nums text-[var(--primary-dark)]">{dim.scorePct}%</span>
            </div>
            <div
              className="w-full h-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] overflow-hidden"
              role="progressbar"
              aria-valuenow={dim.scorePct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={dim.title}
            >
              <div
                className="h-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${dim.scorePct}%` }}
              />
            </div>
            <div className="text-[10px] font-semibold text-[var(--text-muted)] tabular-nums">
              {dim.countLabel}
            </div>
          </div>
        ))}
      </div>

      {/* Calm Supportive Summary: Strengths & What to Review */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs min-w-0 max-w-full">
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)] space-y-1">
          <div className="text-[11px] font-extrabold uppercase tracking-wide">
            ✓ Що вдається добре
          </div>
          <ul className="space-y-0.5 text-[11px] font-semibold leading-snug">
            {currentScopeReport.strengths.map((item, idx) => (
              <li key={idx}>• {item}</li>
            ))}
          </ul>
        </div>
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] space-y-1">
          <div className="text-[11px] font-extrabold uppercase tracking-wide">
            ↻ Що варто спокійно повторити
          </div>
          <ul className="space-y-0.5 text-[11px] font-semibold leading-snug">
            {currentScopeReport.reviewFocus.map((item, idx) => (
              <li key={idx}>• {item}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};
