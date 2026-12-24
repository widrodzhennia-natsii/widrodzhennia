import React from 'react';
import { Button } from '../../../components/ui/Button';
import {
  SCHEDULE_INTENSITY_META,
  ScheduleIntensity,
  SchedulePattern,
  SubjectPlanInput,
} from '../useDiaryStore';
import { WEEK_RANGE_PRESETS } from './useDiaryModalState';

interface ScheduleAutoStudioProps {
  grades: Array<{ id: string; name: string }>;
  planGradeId: string;
  onChangeGradeId: (id: string) => void;
  intensity: ScheduleIntensity;
  onChangeIntensity: (i: ScheduleIntensity) => void;
  pattern: SchedulePattern;
  onChangePattern: (p: SchedulePattern) => void;
  weekRangeId: 'mon_fri' | 'mon_sat' | 'all';
  onChangeWeekRangeId: (id: 'mon_fri' | 'mon_sat' | 'all') => void;
  availableSubjects: Array<{ id: string; name: string; iconName?: string }>;
  excludedSubjectIds: Record<string, boolean>;
  activeSubjectPool: SubjectPlanInput[];
  selectedDayShort?: string;
  selectedDay: number;
  dayBlocksCount: number;
  includeFsrsReview: boolean;
  onToggleIncludeFsrs: (next: boolean) => void;
  dueFsrsCount: number;
  unresolvedMisconceptionsCount: number;
  onToggleSubjectPool: (subjectId: string) => void;
  onQuickAddSubject: (subjId: string, subjName: string) => void;
  onAutoCombineDay: () => void;
  onAutoCombineWeek: () => void;
  onClearDaySchedule: (day: number) => void;
}

export const ScheduleAutoStudio: React.FC<ScheduleAutoStudioProps> = ({
  grades,
  planGradeId,
  onChangeGradeId,
  intensity,
  onChangeIntensity,
  pattern,
  onChangePattern,
  weekRangeId,
  onChangeWeekRangeId,
  availableSubjects,
  excludedSubjectIds,
  activeSubjectPool,
  selectedDayShort,
  selectedDay,
  dayBlocksCount,
  includeFsrsReview,
  onToggleIncludeFsrs,
  dueFsrsCount,
  unresolvedMisconceptionsCount,
  onToggleSubjectPool,
  onQuickAddSubject,
  onAutoCombineDay,
  onAutoCombineWeek,
  onClearDaySchedule,
}) => {
  const selectedIntensityMeta = SCHEDULE_INTENSITY_META[intensity];

  return (
    <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-extrabold text-[var(--primary-dark)]">⚡ Швидке комбінування у 1 клік</div>
        <select
          value={planGradeId}
          onChange={(e) => onChangeGradeId(e.target.value)}
          className="input-field py-1 px-2 text-xs w-auto max-w-full"
          aria-label="Клас для розкладу"
        >
          {grades.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="space-y-1">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">
            Насиченість предметами та шкала часу:
          </div>
          <div className="flex flex-wrap gap-1">
            {(['light', 'balanced', 'intensive'] as ScheduleIntensity[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeIntensity(lvl)}
                className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                  intensity === lvl
                    ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                }`}
              >
                {SCHEDULE_INTENSITY_META[lvl].label}
              </button>
            ))}
          </div>
          <div className="text-[10px] text-[var(--text-muted)]">{selectedIntensityMeta.shortDesc}</div>
        </div>

        <div className="space-y-1">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">Ритм тижня (день до дня):</div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => onChangePattern('variable')}
              className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                pattern === 'variable'
                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
              }`}
            >
              🌊 Змінний по днях
            </button>
            <button
              type="button"
              onClick={() => onChangePattern('steady')}
              className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                pattern === 'steady'
                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
              }`}
            >
              📐 Сталий щодня
            </button>
          </div>
          <div className="text-[10px] text-[var(--text-muted)]">
            {pattern === 'variable'
              ? 'Вт/Чт глибші, Ср/Сб легші — предмети чергуються.'
              : 'Однакове навантаження щодня, предмети змінюються.'}
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[var(--text-muted)]">
            Предмети у пулі ({activeSubjectPool.length}/{availableSubjects.length}) — клік вмикає/вимикає, «+» додає одразу:
          </span>
          <select
            value={weekRangeId}
            onChange={(e) => onChangeWeekRangeId(e.target.value as 'mon_fri' | 'mon_sat' | 'all')}
            className="input-field py-0.5 px-2 text-[11px] w-auto"
            aria-label="Дні тижня для авторозкладу"
          >
            {WEEK_RANGE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {availableSubjects.map((s) => {
            const included = !excludedSubjectIds[s.id];
            return (
              <div
                key={s.id}
                className={`inline-flex items-center rounded-[var(--radius-sm)] border text-[11px] font-bold overflow-hidden ${
                  included
                    ? 'bg-[var(--surface)] border-[var(--accent)] text-[var(--text)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] opacity-60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleSubjectPool(s.id)}
                  className="px-2 py-1 cursor-pointer hover:bg-[var(--surface-hover)]"
                  title={included ? 'Виключити з автокомбінування' : 'Повернути в автокомбінування'}
                >
                  {included ? '✓ ' : ''}
                  {s.iconName} {s.name}
                </button>
                <button
                  type="button"
                  onClick={() => onQuickAddSubject(s.id, s.name)}
                  className="px-2 py-1 border-l border-[var(--border)] bg-[var(--surface-alt)] hover:bg-[var(--hl-bg)] cursor-pointer font-extrabold"
                  title={`Швидко додати 1 блок «${s.name}» на ${selectedDayShort}`}
                  aria-label={`Швидко додати ${s.name}`}
                >
                  +
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <label className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] cursor-pointer">
        <span className="inline-flex items-center gap-2 font-bold text-[var(--text)]">
          <input
            type="checkbox"
            checked={includeFsrsReview}
            onChange={(e) => onToggleIncludeFsrs(e.target.checked)}
            className="w-4 h-4 accent-[var(--accent)]"
          />
          <span>🧠 + Включати вікно повторення (FSRS) на початок дня</span>
        </span>
        <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
          {dueFsrsCount > 0 || unresolvedMisconceptionsCount > 0
            ? `До повторення: ${dueFsrsCount} карток · оман: ${unresolvedMisconceptionsCount}`
            : 'Черга FSRS порожня (автоматично активується після перших карток)'}
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={onAutoCombineDay}
          disabled={activeSubjectPool.length === 0}
        >
          ✨ Скомбінувати день ({selectedDayShort})
        </Button>
        <Button
          type="button"
          variant="accent"
          size="sm"
          onClick={onAutoCombineWeek}
          disabled={activeSubjectPool.length === 0}
        >
          🗓️ Скомбінувати тиждень
        </Button>
        {dayBlocksCount > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={() => onClearDaySchedule(selectedDay)}>
            🧹 Очистити {selectedDayShort}
          </Button>
        )}
      </div>
    </div>
  );
};
