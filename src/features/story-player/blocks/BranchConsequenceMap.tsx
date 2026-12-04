import React from 'react';

export interface BranchAlternativeSnapshot {
  id: string;
  label: string;
  outcomeText: string;
  isOptimal?: boolean;
  effects?: Record<string, number>;
}

export interface BranchHistoryEntry {
  blockId: string;
  stepTitle: string;
  chosenId: string;
  chosenLabel: string;
  outcomeText: string;
  isOptimal?: boolean;
  effects: Record<string, number>;
  nextStepId?: string;
  alternatives: BranchAlternativeSnapshot[];
  timestamp: number;
}

export const METRIC_META: Record<string, { label: string; icon: string }> = {
  trust: { label: 'Довіра', icon: '🤝' },
  safety: { label: 'Безпека', icon: '🛡️' },
  budget: { label: 'Бюджет', icon: '💰' },
  time: { label: 'Час', icon: '⏱️' },
  hp: { label: 'Стан', icon: '❤️' },
  heritage: { label: 'Спадщина', icon: '🏛️' },
  ecology: { label: 'Екологія', icon: '🌿' },
  morale: { label: 'Моральний дух', icon: '🔥' },
  resources: { label: 'Ресурси', icon: '📦' },
  knowledge: { label: 'Знання', icon: '📘' },
  health: { label: 'Здоров’я', icon: '💚' },
  energy: { label: 'Енергія', icon: '⚡' },
  accuracy: { label: 'Точність', icon: '🎯' },
  culture: { label: 'Культура', icon: '🎭' },
  solidarity: { label: 'Згуртованість', icon: '🤲' },
};

export function resolveMetricLabel(
  key: string,
  customLabels?: Record<string, string>
): { label: string; icon: string } {
  const meta = METRIC_META[key];
  const fallback = /[а-яА-ЯіІїЇєЄґҐ]/.test(key) ? key : 'Показник';
  return {
    label: customLabels?.[key] || meta?.label || fallback,
    icon: meta?.icon || '📊',
  };
}

export function formatMetricEffects(effects?: Record<string, number>, customLabels?: Record<string, string>): string {
  if (!effects) return '';
  const parts = Object.entries(effects)
    .filter(([, val]) => Number(val) !== 0)
    .map(([k, val]) => {
      const resolved = resolveMetricLabel(k, customLabels);
      const sign = val > 0 ? `+${val}` : String(val);
      return `${resolved.icon} ${resolved.label}: ${sign}`;
    });
  return parts.join(' · ');
}

interface BranchConsequenceMapProps {
  history: BranchHistoryEntry[];
  finalMetrics?: Record<string, number>;
  metricLabels?: Record<string, string>;
  title?: string;
}

export const BranchConsequenceMap: React.FC<BranchConsequenceMapProps> = ({
  history,
  finalMetrics,
  metricLabels,
  title = 'Карта розвилки та наслідків рішень',
}) => {
  if (!history || history.length === 0) return null;

  return (
    <section
      className="p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-3 text-left"
      aria-label={title}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-extrabold text-[var(--primary-dark)]">
          🧭 {title}
        </h4>
        <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
          Етапів пройдено: {history.length}
        </span>
      </div>

      {finalMetrics && Object.keys(finalMetrics).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(finalMetrics).map(([k, val]) => {
            const resolved = resolveMetricLabel(k, metricLabels);
            return (
              <div
                key={k}
                className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs font-extrabold tabular-nums text-[var(--text)]"
              >
                {resolved.icon} {resolved.label}: {val}
              </div>
            );
          })}
        </div>
      )}

      <ol className="space-y-3 relative">
        {history.map((entry, idx) => {
          const effectStr = formatMetricEffects(entry.effects, metricLabels);
          return (
            <li
              key={`${entry.blockId}_${idx}`}
              className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--primary-dark)]">
                  Крок {idx + 1}: {entry.stepTitle}
                </span>
                {entry.isOptimal !== undefined && (
                  <span
                    className={`text-[11px] font-extrabold px-2 py-0.5 rounded-[var(--radius-sm)] border ${
                      entry.isOptimal
                        ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                        : 'bg-[var(--color-warning-bg)] border-[var(--color-warning-border)] text-[var(--color-warning-text)]'
                    }`}
                  >
                    {entry.isOptimal ? '✓ Зважений вибір' : '⚠ Ризикований шлях'}
                  </span>
                )}
              </div>

              <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-xs space-y-1">
                <div className="font-extrabold text-[var(--hl-text)]">
                  Обрано: «{entry.chosenLabel}»
                </div>
                <p className="text-[var(--text)] leading-relaxed">{entry.outcomeText}</p>
                {effectStr && (
                  <div className="text-[11px] font-mono font-bold text-[var(--primary-dark)] tabular-nums">
                    Зміна показників: {effectStr}
                  </div>
                )}
              </div>

              {entry.alternatives.length > 0 && (
                <details className="text-xs">
                  <summary className="cursor-pointer font-bold text-[var(--text-muted)] hover:text-[var(--primary-dark)]">
                    🔀 Порівняти альтернативну гілку ({entry.alternatives.length})
                  </summary>
                  <div className="mt-2 space-y-1.5 pl-2 border-l-2 border-[var(--border)]">
                    {entry.alternatives.map((alt) => {
                      const altEffects = formatMetricEffects(alt.effects, metricLabels);
                      return (
                        <div
                          key={alt.id}
                          className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-0.5"
                        >
                          <div className="font-bold text-[var(--text)]">
                            • «{alt.label}»{' '}
                            {alt.isOptimal ? (
                              <span className="text-[var(--ok-text)]">(безпечніший варіант)</span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)]">{alt.outcomeText}</p>
                          {altEffects && (
                            <div className="text-[10px] font-mono font-bold text-[var(--text-muted)] tabular-nums">
                              Наслідки: {altEffects}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};
