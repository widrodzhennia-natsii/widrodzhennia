import React from 'react';
import { Button } from '../../../components/ui/Button';
import {
  WEEKDAY_OPTIONS,
  formatMinutesUk,
  getTodayWeekdayId,
} from '../useDiaryStore';
import { ScheduleSlotCard } from '../ScheduleSlotCard';
import type { GuidedBreakMode } from '../useGuidedScheduleStore';
import type { SomaticActivityId } from '../../story-player/SomaticPauseModal';
import { ScheduleAutoStudio } from './ScheduleAutoStudio';
import { GuidedSoundSettingsPanel } from './GuidedSoundSettingsPanel';
import { CareRhythmSettingsSection } from '../../../components/comfort/CareRhythmSettingsSection';
import { BREAK_OPTIONS, DURATION_OPTIONS, useDiaryModalState } from './useDiaryModalState';

interface ScheduleTabProps {
  state: ReturnType<typeof useDiaryModalState>;
  onClose: () => void;
  onTriggerBreak: (br: { activityId: SomaticActivityId; scenarioId?: string }) => void;
}

export const ScheduleTab: React.FC<ScheduleTabProps> = ({ state, onClose, onTriggerBreak }) => (
  <div className="space-y-3.5">
    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-xs space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-extrabold">
          ⏱️ {state.selectedDayMeta?.label}: {state.dayTotals.blockCount} зан. · Разом{' '}
          <span className="underline decoration-dotted">{formatMinutesUk(state.dayTotals.totalMin)}</span>
        </div>
        <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] text-[11px] font-bold">
          {state.pacingStatusLabel}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold tabular-nums">
        <span>Заняття: {formatMinutesUk(state.dayTotals.studyMin)}</span>
        <span>Перерви: {formatMinutesUk(state.dayTotals.breakMin)}</span>
        {state.dayTotals.completedCount > 0 && (
          <span>
            Опрацьовано: {state.dayTotals.completedCount}/{state.dayTotals.blockCount} (
            {formatMinutesUk(state.dayTotals.completedTotalMin)})
          </span>
        )}
      </div>
      <div className="pt-1 border-t border-[var(--hl-border)]/40 text-[11px] font-semibold tabular-nums opacity-95">
        🗓️ Увесь тиждень: {state.weekTotals.blockCount} зан. · Уроки{' '}
        {formatMinutesUk(state.weekTotals.studyMin)} + перерви {formatMinutesUk(state.weekTotals.breakMin)} ={' '}
        <strong>{formatMinutesUk(state.weekTotals.totalMin)}</strong>
      </div>
    </div>

    <div className="flex flex-wrap gap-1.5">
      {WEEKDAY_OPTIONS.map((d) => {
        const stats = state.dayTotalsById[d.id];
        const isToday = d.id === getTodayWeekdayId();
        return (
          <button
            key={d.id}
            type="button"
            onClick={() => state.setSelectedDay(d.id)}
            className={`px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer tabular-nums ${
              state.selectedDay === d.id
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
            }`}
          >
            {d.short}
            {isToday ? '·с' : ''}
            {stats && stats.blockCount > 0
              ? ` (${stats.blockCount} · ${formatMinutesUk(stats.totalMin)})`
              : ''}
          </button>
        );
      })}
    </div>

    <ScheduleAutoStudio
      grades={state.grades}
      planGradeId={state.planGradeId}
      onChangeGradeId={state.setPlanGradeId}
      intensity={state.intensity}
      onChangeIntensity={state.setIntensity}
      pattern={state.pattern}
      onChangePattern={state.setPattern}
      weekRangeId={state.weekRangeId}
      onChangeWeekRangeId={state.setWeekRangeId}
      availableSubjects={state.availableSubjects}
      excludedSubjectIds={state.excludedSubjectIds}
      activeSubjectPool={state.activeSubjectPool}
      selectedDayShort={state.selectedDayMeta?.short}
      selectedDay={state.selectedDay}
      dayBlocksCount={state.dayBlocks.length}
      includeFsrsReview={state.includeFsrsReview}
      onToggleIncludeFsrs={state.setIncludeFsrsReview}
      dueFsrsCount={state.dueFsrsCount}
      unresolvedMisconceptionsCount={state.unresolvedMisconceptions.length}
      onToggleSubjectPool={state.handleToggleSubjectPool}
      onQuickAddSubject={state.handleQuickAddSubject}
      onAutoCombineDay={state.handleAutoCombineDay}
      onAutoCombineWeek={state.handleAutoCombineWeek}
      onClearDaySchedule={state.clearDaySchedule}
    />

    {(state.dayBlocks.length > 0 || state.guidedPhase !== 'idle') && (
      <div className="p-3 rounded-[var(--radius-sm)] border-2 border-[var(--accent)]/60 bg-[var(--surface)] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="font-extrabold text-[var(--primary-dark)]">
              🧭 Керований Провідник дня за розкладом
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Ручний запуск: послідовні уроки з м’яким таймером, паузами й переходом по мапі.
            </div>
          </div>
          {state.guidedPhase !== 'idle' ? (
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={() => {
                state.setGuidedPaused(false);
                onClose();
              }}
            >
              ▶ Продовжити маршрут дня
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={state.dayBlocks.length === 0}
              onClick={() => {
                const started = state.startGuidedDay({
                  dayOfWeek: state.selectedDay,
                  blocks: state.dayBlocks,
                  options: state.guidedOptions,
                });
                if (started) {
                  onClose();
                  state.notify('🧭 Маршрут дня активовано.', 'success');
                }
              }}
            >
              ▶ Запустити день за розкладом
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-[var(--border)] text-[11px]">
          <label className="flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer">
            <input
              type="checkbox"
              checked={state.guidedOptions.enableWarmup}
              onChange={(e) => state.updateGuidedOptions({ enableWarmup: e.target.checked })}
              className="w-3.5 h-3.5 accent-[var(--accent)]"
            />
            <span>Перед-урокний розігрів (2–3 тези)</span>
          </label>

          <label className="flex items-center gap-1.5 font-bold text-[var(--text)]">
            <span className="shrink-0 text-[var(--text-muted)]">Перерва:</span>
            <select
              value={state.guidedOptions.breakMode}
              onChange={(e) => state.updateGuidedOptions({ breakMode: e.target.value as GuidedBreakMode })}
              className="input-field py-0.5 px-1.5 text-[11px] flex-1"
              aria-label="Тип паузи між уроками"
            >
              <option value="auto">Авто (соматика + гра)</option>
              <option value="somatic">Тілесна розминка</option>
              <option value="minigame">Спокійна міні-гра</option>
              <option value="none">Без перерв</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer">
            <input
              type="checkbox"
              checked={state.guidedOptions.enableMapHop}
              onChange={(e) => state.updateGuidedOptions({ enableMapHop: e.target.checked })}
              className="w-3.5 h-3.5 accent-[var(--accent)]"
            />
            <span>Перехід через мапу дня</span>
          </label>
        </div>

        <GuidedSoundSettingsPanel
          options={state.guidedOptions}
          onUpdate={state.updateGuidedOptions}
          notify={state.notify}
        />
      </div>
    )}

    <div className="space-y-2">
      {state.dayBlocks.length > 0 ? (
        state.dayBlocks.map((blk, idx) => (
          <ScheduleSlotCard
            key={blk.id}
            index={idx}
            block={blk}
            onStartPrimary={state.handleLaunchScheduledBlock}
            onTriggerBreak={(block) =>
              onTriggerBreak({
                activityId: block.somaticActivity || 'eye_eight',
                scenarioId: block.somaticScenarioId,
              })
            }
            onToggleStatus={(block) =>
              state.updateScheduleStatus(block.id, block.status === 'completed' ? 'planned' : 'completed')
            }
            onMoveToDay={state.moveScheduleToDay}
            onDelete={state.deleteScheduleBlock}
          />
        ))
      ) : (
        <div className="p-4 text-center text-xs text-[var(--text-muted)] rounded-[var(--radius-sm)] border border-dashed border-[var(--border)]">
          На {state.selectedDayMeta?.label.toLowerCase()} поки немає слотів. Натисніть «✨ Скомбінувати день» або «+» біля предмета вище.
        </div>
      )}
    </div>

    <details className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs">
      <summary className="px-3.5 py-2.5 font-extrabold text-[var(--primary-dark)] cursor-pointer select-none">
        ➕ Точно налаштувати окремий урок ({state.selectedDayMeta?.label})
      </summary>
      <form onSubmit={state.handleAddPlanBlock} className="px-3.5 pb-3.5 pt-1 space-y-2.5 border-t border-[var(--border)]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={state.resolvedPlanSubjectId}
            onChange={(e) => {
              state.setPlanSubjectId(e.target.value);
              state.setPlanChapterIndex(0);
            }}
            className="input-field py-1.5 text-xs"
            aria-label="Предмет"
          >
            {state.availableSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.iconName} {s.name}
              </option>
            ))}
          </select>

          <select
            value={state.planChapterIndex}
            onChange={(e) => state.setPlanChapterIndex(Number(e.target.value))}
            className="input-field py-1.5 text-xs"
            aria-label="Урок"
          >
            {state.availableChapters.length > 0 ? (
              state.availableChapters.map((ch, idx) => (
                <option key={ch.id} value={idx}>
                  {idx + 1}. {ch.title}
                </option>
              ))
            ) : (
              <option value={0}>Загальне заняття з предмета</option>
            )}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[var(--text-muted)] block">Час заняття</span>
            <select
              value={state.planDuration}
              onChange={(e) => state.setPlanDuration(Number(e.target.value))}
              className="input-field py-1.5 text-xs w-full"
            >
              {DURATION_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m} хвилин
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[var(--text-muted)] block">Перерва після</span>
            <select
              value={state.planBreak}
              onChange={(e) => state.setPlanBreak(Number(e.target.value))}
              className="input-field py-1.5 text-xs w-full"
            >
              {BREAK_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m} хвилин
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[var(--text-muted)] block">Соматична пауза / голос (YAML)</span>
            <select
              value={state.planSomaticKey}
              onChange={(e) => state.setPlanSomaticKey(e.target.value)}
              className="input-field py-1.5 text-xs w-full"
            >
              {state.somaticOptions.map((opt) => {
                const key = opt.scenarioId || opt.activityId;
                return (
                  <option key={key} value={key}>
                    {opt.label}
                  </option>
                );
              })}
            </select>
          </label>
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="outline" size="sm" disabled={state.availableSubjects.length === 0}>
            📅 Додати вручну
          </Button>
        </div>
      </form>
    </details>

    <CareRhythmSettingsSection compact={true} />
  </div>
);
