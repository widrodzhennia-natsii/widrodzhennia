import React from 'react';
import { Button } from '../../../components/ui/Button';

interface StepDeferControlProps {
  isDeferred: boolean;
  isLast: boolean;
  onDefer: () => void;
  onSkipNext: () => void;
}

export const StepDeferControl: React.FC<StepDeferControlProps> = ({
  isDeferred,
  isLast,
  onDefer,
  onSkipNext,
}) => {
  if (isDeferred) {
    return (
      <div
        role="region"
        aria-label="Відкладений крок"
        className="mt-2 status-panel status-panel--warning flex flex-wrap items-center justify-between gap-2 text-xs comfort-no-print"
      >
        <span className="flex-prose-safe font-semibold">
          ⏳ Позначено як «відкладено» без штрафу. Розв’яжіть зараз для бонусу стійкості або перейдіть далі.
        </span>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <Button type="button" variant="outline" size="sm" onClick={onSkipNext}>
            {isLast ? 'До підсумку теми →' : 'Далі →'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2 px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs comfort-no-print">
      <span className="flex-prose-safe text-[var(--text-muted)] font-medium">
        Потрібна перерва на обдумування? Можна повернутися наприкінці теми без штрафу.
      </span>
      <Button type="button" variant="outline" size="sm" onClick={onDefer}>
        ⏳ Повернуся пізніше
      </Button>
    </div>
  );
};
