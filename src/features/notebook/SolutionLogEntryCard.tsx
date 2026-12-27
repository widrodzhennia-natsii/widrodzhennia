import React, { useState } from 'react';
import type {
  SolutionLogEntry,
  SolutionLogViewMode,
} from '../../core/contracts/solutionLog.contract';
import { TaskIllustrationCard } from '../story-player/components/TaskIllustrationCard';
import { Button } from '../../components/ui/Button';
import { isSeriesRestartEntry } from './solutionLogGrouping';

interface SolutionLogEntryCardProps {
  entry: SolutionLogEntry;
  mode: SolutionLogViewMode;
  roundLabel?: string;
  onRetryEntry?: (entry: SolutionLogEntry) => void;
}

const SOURCE_LABELS: Record<SolutionLogEntry['sourceKind'], string> = {
  story_task: 'Задача уроку',
  mini_game_round: 'Раунд міні-гри',
  generated_variant: 'Нові числа',
  arena_round: 'Раунд Арени',
};

export const SolutionLogEntryCard: React.FC<SolutionLogEntryCardProps> = ({
  entry,
  mode,
  roundLabel,
  onRetryEntry,
}) => {
  const [showWrongDetails, setShowWrongDetails] = useState(false);
  const hasErrors = !entry.firstTry || entry.wrongAttempts.length > 0;
  const restartedSeries = isSeriesRestartEntry(entry);
  const locationLabel = entry.storyContext?.location || entry.questTitle || 'Навчальна тема';
  const roleLine =
    entry.storyContext?.roleLine ||
    (entry.storyContext?.characterName
      ? `Допомога для ${entry.storyContext.characterName}`
      : `Крок із теми «${entry.questTitle || 'Урок'}»`);

  const wrongAttemptsBlock =
    entry.wrongAttempts.length > 0 ? (
      <div className="pt-1 border-t border-[var(--border)] space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowWrongDetails((v) => !v)}
            className="text-[11px] font-bold text-[var(--hl-text)] cursor-pointer hover:underline"
          >
            {showWrongDetails
              ? '▴ Сховати попередні спроби'
              : `▾ Попередні спроби (${entry.wrongAttempts.length})`}
          </button>
          {restartedSeries && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-[10px] font-extrabold">
              ↺ Після повтору серії
            </span>
          )}
        </div>
        {showWrongDetails && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {entry.wrongAttempts.map((wa, i) => (
              <span
                key={`${entry.id}_w_${i}`}
                className="px-2 py-0.5 rounded bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-[11px] font-mono"
              >
                {wa}
              </span>
            ))}
          </div>
        )}
      </div>
    ) : restartedSeries ? (
      <div className="pt-1 border-t border-[var(--border)]">
        <span className="px-1.5 py-0.5 rounded bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-[10px] font-extrabold">
          ↺ Після повтору серії
        </span>
      </div>
    ) : null;

  if (mode === 'business') {
    return (
      <article
        data-log-mode="business"
        className={`p-3 rounded-[var(--radius-sm)] border ${
          hasErrors
            ? 'border-[var(--hl-border)] bg-[var(--surface)]'
            : 'border-[var(--border)] bg-[var(--surface)]'
        } space-y-2 min-w-0 max-w-full`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)] min-w-0">
            <span className="px-1.5 py-0.5 rounded bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--text)]">
              {roundLabel || SOURCE_LABELS[entry.sourceKind]}
            </span>
            <span className="truncate">{entry.questTitle}</span>
            <span>·</span>
            <span>{new Date(entry.timestamp).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-extrabold border ${
                entry.firstTry
                  ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                  : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
              }`}
            >
              {entry.firstTry ? '✓ З 1-ї спроби' : `↺ ${entry.attempts} спроб`}
            </span>
            {hasErrors && onRetryEntry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onRetryEntry(entry)}
              >
                ↺ Повторити
              </Button>
            )}
          </div>
        </div>

        <p className="text-xs sm:text-[13px] font-bold text-[var(--text)] leading-snug break-words">
          {entry.promptText}
        </p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs min-w-0">
          <span>
            <strong className="text-[var(--text-muted)]">Моя відповідь:</strong>{' '}
            <span className="font-extrabold text-[var(--text)]">{entry.userAnswer}</span>
          </span>
          <span>
            <strong className="text-[var(--text-muted)]">Правильна:</strong>{' '}
            <span className="font-extrabold text-[var(--ok-text)]">{entry.expectedAnswer}</span>
          </span>
          {entry.practicalOutcome && (
            <span className="text-[var(--accent)] font-bold">
              → {entry.practicalOutcome}
            </span>
          )}
        </div>

        {wrongAttemptsBlock}
      </article>
    );
  }

  if (mode === 'story') {
    return (
      <article
        data-log-mode="story"
        className="p-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2 min-w-0 max-w-full"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-[var(--primary-dark)] min-w-0">
            <span>🧭 {locationLabel}</span>
            {roundLabel && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--surface-alt)] border border-[var(--border)] text-[10px] font-extrabold text-[var(--text)]">
                {roundLabel}
              </span>
            )}
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--text-muted)] font-semibold">{roleLine}</span>
          </div>
          <span className="text-[11px] font-bold text-[var(--text-muted)]">
            {entry.firstTry ? 'З першої спроби' : `Уточнено за ${entry.attempts} спроб`}
          </span>
        </div>

        <p className="text-xs sm:text-[13px] font-semibold text-[var(--text)] leading-relaxed break-words">
          {entry.promptText}
        </p>

        <div className="p-2 rounded bg-[var(--surface-alt)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            Розв’язання: <strong className="text-[var(--text)]">{entry.userAnswer}</strong>{' '}
            {entry.practicalOutcome ? `(${entry.practicalOutcome})` : ''}
          </span>
          {hasErrors && onRetryEntry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRetryEntry(entry)}
            >
              ↺ Повторити
            </Button>
          )}
        </div>

        {wrongAttemptsBlock}
      </article>
    );
  }

  // mode === 'adventure'
  return (
    <article
      data-log-mode="adventure"
      className="p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5 min-w-0 max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-xs font-extrabold uppercase tracking-wide text-[var(--accent)]">
            ✨ Епізод: {locationLabel}
          </span>
          {roundLabel && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[10px] font-extrabold text-[var(--text)]">
              {roundLabel}
            </span>
          )}
        </div>
        <span className="text-[11px] font-bold text-[var(--text-muted)]">
          {entry.questTitle}
        </span>
      </div>

      <p className="text-xs font-semibold text-[var(--text-muted)] leading-relaxed">
        {roleLine}. Потрібно було впоратися із завданням:
      </p>

      <blockquote className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs sm:text-[13px] font-bold text-[var(--text)] leading-relaxed">
        {entry.promptText}
      </blockquote>

      {entry.storyContext?.illustration && (
        <TaskIllustrationCard illustration={entry.storyContext.illustration} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
        <span className="font-bold text-[var(--ok-text)]">
          ✅ Вдалося: {entry.userAnswer}
          {entry.practicalOutcome ? ` — ${entry.practicalOutcome}` : ''}
        </span>
        {hasErrors && onRetryEntry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRetryEntry(entry)}
          >
            ↺ Закріпити ще раз
          </Button>
        )}
      </div>

      {wrongAttemptsBlock}
    </article>
  );
};
