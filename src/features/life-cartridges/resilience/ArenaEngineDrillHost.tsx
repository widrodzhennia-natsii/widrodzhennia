import React from 'react';
import { Button } from '../../../components/ui/Button';
import { CalmLoader } from '../../../components/ui/CalmLoader';
import { LazyModalErrorBoundary } from '../../../components/ui/LazyBoundary';
import { EngineRegistry } from '../../../engines/registry';

interface ArenaEngineDrillHostProps {
  engineId: string;
  engineConfig?: Record<string, unknown>;
  instruction?: string;
  onSolved: () => void;
  onWrongAttempt: (hint?: string) => void;
}

export const ArenaEngineDrillHost: React.FC<ArenaEngineDrillHostProps> = ({
  engineId,
  engineConfig,
  instruction,
  onSolved,
  onWrongAttempt,
}) => {
  const EngineComponent = EngineRegistry.getComponent(engineId);

  if (!EngineComponent) {
    return (
      <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2 text-xs">
        <p className="text-[var(--text-muted)]">
          Інтерактивний модуль «{engineId}» наразі недоступний у цьому середовищі.
        </p>
        <Button type="button" size="sm" variant="outline" onClick={onSolved}>
          ✓ Позначити раунд опрацьованим
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {instruction && (
        <p className="text-xs font-semibold text-[var(--text-muted)] leading-snug">
          {instruction}
        </p>
      )}
      <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-2.5 overflow-x-auto">
        <LazyModalErrorBoundary
          mode="inline"
          fallbackTitle="Не вдалося запустити тренажер у цьому раунді"
        >
          <React.Suspense fallback={<CalmLoader mode="inline" label="Завантаження тренажера…" />}>
            <EngineComponent
              config={engineConfig || {}}
              engineRole="practice_verify"
              paletteMode="combine_theme"
              onSubmitAnswer={() => onSolved()}
              onWrongAttempt={(details) => onWrongAttempt(details?.misconceptionHint)}
            />
          </React.Suspense>
        </LazyModalErrorBoundary>
      </div>
    </div>
  );
};
