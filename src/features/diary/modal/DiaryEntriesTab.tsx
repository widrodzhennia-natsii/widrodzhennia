import React from 'react';
import { Button } from '../../../components/ui/Button';
import { DIARY_MOOD_LABELS, formatMinutesUk } from '../useDiaryStore';
import { DiaryMood } from '../../../core/storage/db';
import { CareDailyStats, useCareRhythmStore } from '../../../core/state/useCareRhythmStore';
import { useDiaryModalState } from './useDiaryModalState';

interface DiaryEntriesTabProps {
  state: ReturnType<typeof useDiaryModalState>;
  dailyCareStatsOverride?: Record<string, CareDailyStats>;
}

export const DiaryEntriesTab: React.FC<DiaryEntriesTabProps> = ({
  state,
  dailyCareStatsOverride,
}) => {
  const storeDailyStatsMap = useCareRhythmStore((s) => s.dailyStats);
  const dailyStatsMap = dailyCareStatsOverride ?? storeDailyStatsMap;

  return (
  <div className="space-y-3.5">
    <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-xs flex flex-wrap items-center justify-between gap-2 tabular-nums">
      <span className="font-extrabold">📖 Записів у щоденнику: {state.entries.length}</span>
      <span className="font-bold">⏱️ Зафіксовано занять: {formatMinutesUk(state.totalDiaryStudyMin)}</span>
    </div>

    <form
      onSubmit={state.handleSaveManualDiary}
      className="p-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold text-[var(--primary-dark)]">
          ✍️ Власна замітка дитини або батьків
        </span>
        <input
          type="date"
          value={state.diaryDate}
          onChange={(e) => state.setDiaryDate(e.target.value)}
          className="input-field py-1 text-xs w-auto"
          aria-label="Дата запису"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(DIARY_MOOD_LABELS) as DiaryMood[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => state.setDiaryMood(m)}
            className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
              state.diaryMood === m
                ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            {DIARY_MOOD_LABELS[m]}
          </button>
        ))}
      </div>

      <textarea
        rows={2}
        value={state.diaryReflection}
        onChange={(e) => state.setDiaryReflection(e.target.value)}
        placeholder="Як минув день або урок? Що зацікавило, до чого хочеться повернутись..."
        className="input-field w-full text-xs"
      />

      <input
        type="text"
        value={state.diaryParentNote}
        onChange={(e) => state.setDiaryParentNote(e.target.value)}
        placeholder="Коментар батьків або орієнтир на завтра (необов’язково)"
        className="input-field w-full text-xs"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={state.handleExportDiaryJson}>
          💾 Експорт щоденника (JSON)
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={!state.diaryReflection.trim() && !state.diaryParentNote.trim()}
        >
          📖 Зберегти у щоденник
        </Button>
      </div>
    </form>

    <div className="space-y-3">
      {state.groupedDiaryByDate.length > 0 ? (
        state.groupedDiaryByDate.map(([dateKey, dayEntries]) => {
          const dayLoggedMin = dayEntries.reduce((sum, item) => sum + (item.durationMin || 0), 0);
          const lessonsDoneCount = dayEntries.filter((e) => e.kind === 'auto_lesson').length;
          const lastMood = dayEntries.find((e) => e.mood)?.mood;
          const careDay = dailyStatsMap[dateKey] ?? null;
          const careTotalCount = careDay
            ? careDay.completedBySlot.eye_rest +
              careDay.completedBySlot.somatic_body +
              careDay.completedBySlot.voice_speech +
              careDay.completedBySlot.breath_or_brain
            : 0;
          const hasCareStrip = Boolean(
            careDay &&
              (careDay.focusSeconds >= 60 ||
                careTotalCount > 0 ||
                careDay.arenaSeriesCompleted > 0)
          );
          return (
            <div
              key={dateKey}
              className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--primary-dark)] tabular-nums">
                <div className="flex flex-wrap items-center gap-2">
                  <span>📆 {dateKey}</span>
                  {lessonsDoneCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok-text)]">
                      ✓ Уроків: {lessonsDoneCount}
                    </span>
                  )}
                  {lastMood && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--text)]">
                      {DIARY_MOOD_LABELS[lastMood]}
                    </span>
                  )}
                </div>
                {dayLoggedMin > 0 && <span>⏱️ {formatMinutesUk(dayLoggedMin)}</span>}
              </div>

              {hasCareStrip && careDay && (
                <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--text)] tabular-nums">
                  <span className="font-extrabold text-[var(--primary-dark)]">
                    Баланс фокусу й турботи:
                  </span>
                  {careDay.focusSeconds >= 60 && (
                    <span>🎯 {Math.round(careDay.focusSeconds / 60)} хв</span>
                  )}
                  <span>👀 Очі: {careDay.completedBySlot.eye_rest}</span>
                  <span>🧘 Тіло: {careDay.completedBySlot.somatic_body}</span>
                  <span>🎙️ Мовлення: {careDay.completedBySlot.voice_speech}</span>
                  <span>🌬️ Дихання: {careDay.completedBySlot.breath_or_brain}</span>
                  {careDay.arenaSeriesCompleted > 0 && (
                    <span className="font-bold text-[var(--ok-text)]">
                      🛡️ Серій Арени: {careDay.arenaSeriesCompleted}
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                {dayEntries.map((item) => {
                  const relatedNotesCount = item.lessonId
                    ? state.notes.filter((n) => n.contextRef.lessonId === item.lessonId).length
                    : 0;
                  const hasExtraDetails = Boolean(
                    item.parentNote ||
                      (item.reflectionText && item.reflectionText !== item.summaryText) ||
                      relatedNotesCount > 0
                  );
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                        <span className="truncate font-semibold">
                          {item.kind === 'auto_lesson'
                            ? '✓ Автозвіт уроку'
                            : item.kind === 'auto_task'
                            ? '🛡️ Підсумок тренування'
                            : '✍️ Нотатка'}
                          {item.subjectTitle ? ` · ${item.subjectTitle}` : ''}
                          {item.durationMin ? ` · ${item.durationMin} хв` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => state.deleteDiaryEntry(item.id)}
                          className="cursor-pointer font-bold hover:text-[var(--err-text)] shrink-0"
                          aria-label="Видалити запис зі щоденника"
                        >
                          ✕
                        </button>
                      </div>
                      <p className="text-[var(--text)] font-semibold break-words leading-snug">
                        {item.summaryText}
                      </p>
                      {hasExtraDetails && (
                        <details className="text-[11px] text-[var(--text-muted)] pt-0.5">
                          <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
                            Деталі нотатки{relatedNotesCount > 0 ? ` (${relatedNotesCount})` : ''}
                          </summary>
                          <div className="pt-1 space-y-1">
                            {item.reflectionText && item.reflectionText !== item.summaryText && (
                              <p className="break-words">{item.reflectionText}</p>
                            )}
                            {item.parentNote && (
                              <p className="break-words">👪 Нотатка батьків: {item.parentNote}</p>
                            )}
                            {relatedNotesCount > 0 && (
                              <p>📓 Прикріплених нотаток конспекту: {relatedNotesCount}</p>
                            )}
                          </div>
                        </details>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      ) : (
        <div className="p-4 text-center text-xs text-[var(--text-muted)]">
          📖 Щоденник поки що порожній. Завершіть урок або додайте власний запис вище.
        </div>
      )}
    </div>
  </div>
  );
};
