import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';

export interface DeferredStepSummaryItem {
  stepIndex: number;
  blockId: string;
  title: string;
}

interface DeferredStepsSummaryCardProps {
  deferredItems: DeferredStepSummaryItem[];
  onJumpToStep: (stepIndex: number) => void;
}

export const DeferredStepsSummaryCard: React.FC<DeferredStepsSummaryCardProps> = ({
  deferredItems,
  onJumpToStep,
}) => {
  const [leftForLater, setLeftForLater] = useState(false);

  if (deferredItems.length === 0) return null;

  if (leftForLater) {
    return (
      <div className="status-panel status-panel--warning text-left text-xs">
        <span>
          ⏳ Відкладених кроків: {deferredItems.length}. Збережено в профілі — можна повернутися до них у будь-який час.
        </span>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Відкладені кроки теми"
      className="p-4 rounded-[var(--radius-md)] border border-[var(--warn-border)] bg-[var(--warn-bg)] text-[var(--warn-text)] space-y-3 text-left"
    >
      <div className="space-y-1">
        <div className="text-sm font-extrabold">
          ⏳ Відкладено кроків: {deferredItems.length} — повернутися зараз чи залишити на потім?
        </div>
        <p className="text-xs opacity-90 leading-relaxed">
          Повернення до відкладеної задачі свіжою головою принесе бонус стійкості.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
        {deferredItems.map((item) => (
          <Button
            key={item.blockId}
            type="button"
            variant="primary"
            size="sm"
            onClick={() => onJumpToStep(item.stepIndex)}
          >
            ↩️ Крок {item.stepIndex + 1}: {item.title}
          </Button>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setLeftForLater(true)}
        >
          Залишити на потім
        </Button>
      </div>
    </div>
  );
};
