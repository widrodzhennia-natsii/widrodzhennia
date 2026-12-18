import React from 'react';
import { Button } from '../../../components/ui/Button';

interface DiagnosticTrapsEditorProps {
  traps?: Array<Record<string, any>>;
  onChange: (next: Array<Record<string, any>> | undefined) => void;
}

export const DiagnosticTrapsEditor: React.FC<DiagnosticTrapsEditorProps> = ({
  traps,
  onChange,
}) => {
  const list = Array.isArray(traps) ? traps : [];

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[var(--text-muted)]">
          Типові помилки учнів та автоматичні підказки на них
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange([
              ...list,
              {
                matchAnswer: '',
                misconceptionTag: 'common_error',
                diagnosticFeedback: 'Перевірте правило ще раз.',
              },
            ])
          }
        >
          + Додати типову помилку
        </Button>
      </div>

      {list.length > 0 && (
        <div className="space-y-2">
          {list.map((trap, trapIdx) => (
            <div
              key={trapIdx}
              className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                <input
                  type="text"
                  value={trap.matchAnswer ?? ''}
                  onChange={(e) => {
                    const next = [...list];
                    next[trapIdx] = { ...next[trapIdx], matchAnswer: e.target.value || undefined };
                    onChange(next);
                  }}
                  placeholder="Хибна відповідь учня (напр. 2/6)"
                  className="input-field py-1 text-xs"
                />
                <input
                  type="text"
                  value={trap.misconceptionTag || ''}
                  onChange={(e) => {
                    const next = [...list];
                    next[trapIdx] = { ...next[trapIdx], misconceptionTag: e.target.value };
                    onChange(next);
                  }}
                  placeholder="Позначка причини помилки"
                  className="input-field py-1 text-xs font-mono"
                />
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={0}
                    value={trap.optionIndex ?? ''}
                    onChange={(e) => {
                      const next = [...list];
                      const v = e.target.value;
                      next[trapIdx] = {
                        ...next[trapIdx],
                        optionIndex: v === '' ? undefined : Number(v),
                      };
                      onChange(next);
                    }}
                    placeholder="Номер варіанта"
                    className="input-field py-1 text-xs w-full"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const next = list.filter((_, idx) => idx !== trapIdx);
                      onChange(next.length > 0 ? next : undefined);
                    }}
                  >
                    ✕
                  </Button>
                </div>
              </div>
              <input
                type="text"
                value={trap.diagnosticFeedback || ''}
                onChange={(e) => {
                  const next = [...list];
                  next[trapIdx] = { ...next[trapIdx], diagnosticFeedback: e.target.value };
                  onChange(next);
                }}
                placeholder="Що пояснити учню, якщо він припустився цієї помилки"
                className="input-field py-1 text-xs w-full"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
