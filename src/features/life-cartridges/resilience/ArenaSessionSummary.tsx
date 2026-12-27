import React from 'react';
import { Button } from '../../../components/ui/Button';
import { CARE_SLOT_META } from '../../care-rhythm/careRhythm.types';
import type { ArenaRoundCareSummary, ArenaRoundOutcome } from './resilienceArena.types';

interface ArenaSessionSummaryProps {
  outcomes: ArenaRoundOutcome[];
  carePauses: ArenaRoundCareSummary[];
  paletteModeLabel: string;
  onStartNextSeries: () => void;
  onSwitchToOverview: () => void;
  onOpenDiary?: () => void;
}

export const ArenaSessionSummary: React.FC<ArenaSessionSummaryProps> = ({
  outcomes,
  carePauses,
  paletteModeLabel,
  onStartNextSeries,
  onSwitchToOverview,
  onOpenDiary,
}) => {
  const total = outcomes.length;
  const cleanCount = outcomes.filter((o) => o.solvedCleanly).length;
  const trapAvoidedCount = outcomes.filter((o) => !o.hitTrap).length;
  const completedCare = carePauses.filter((c) => !c.isEarlyClose);

  return (
    <section
      aria-label="Підсумок серії Арени"
      className="p-4 rounded-[var(--radius-md)] border border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)] space-y-4"
    >
      <div className="space-y-1">
        <h3 className="text-base font-extrabold">🛡️ Серію Арени Стресостійкості завершено</h3>
        <p className="text-xs font-medium leading-relaxed">
          Тренування відбулося у режимі палітри: <strong>{paletteModeLabel}</strong>.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-2.5">
        <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">Чисто з першої спроби</div>
          <div className="text-lg font-mono font-black tabular-nums">
            {cleanCount}/{total}
          </div>
        </div>
        <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">Без потрапляння в пастку</div>
          <div className="text-lg font-mono font-black tabular-nums">
            {trapAvoidedCount}/{total}
          </div>
        </div>
        <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">Виконаних перемикань</div>
          <div className="text-lg font-mono font-black tabular-nums">{completedCare.length}</div>
        </div>
      </div>

      {completedCare.length > 0 && (
        <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] space-y-1.5">
          <div className="text-xs font-extrabold">Перемикання турботи між раундами:</div>
          <div className="flex flex-wrap gap-1.5">
            {completedCare.map((c, idx) => (
              <span
                key={`${c.scenarioId}_${idx}`}
                className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[11px] font-bold"
              >
                {CARE_SLOT_META[c.slotKind].icon} {c.title}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="button" size="sm" variant="primary" onClick={onStartNextSeries}>
          ↻ Нова серія
        </Button>
        {onOpenDiary && (
          <Button type="button" size="sm" variant="outline" onClick={onOpenDiary}>
            📓 Відкрити Щоденник
          </Button>
        )}
        <Button type="button" size="sm" variant="outline" onClick={onSwitchToOverview}>
          📋 Огляд усіх задач
        </Button>
      </div>
    </section>
  );
};
