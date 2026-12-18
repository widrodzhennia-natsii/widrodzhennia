import React from 'react';

interface ValidationIssue {
  path: string;
  message: string;
  suggestion?: string;
}

interface AuthorContractStatusPanelProps {
  blocksCount: number;
  isValid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export const AuthorContractStatusPanel: React.FC<AuthorContractStatusPanelProps> = ({
  blocksCount,
  errors,
  warnings,
}) => (
  <div className="pt-2 border-t border-[var(--border)] space-y-1.5 text-xs">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-extrabold text-[var(--primary-dark)]">
        🛡️ Перевірка якості уроку та підказки:
      </span>
      <span className="font-mono text-[11px] text-[var(--text-muted)]">
        Критичні: {errors.length} · Поради: {warnings.length}
      </span>
    </div>

    {errors.length === 0 && warnings.length === 0 ? (
      <div className="status-panel status-panel--success text-xs">
        ✅ Усі {blocksCount} кроків готові до збереження та проходження без зауважень!
      </div>
    ) : (
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {errors.length === 0 && (
          <div className="status-panel status-panel--success text-xs">
            ✅ Структура уроку коректна (критичних помилок немає).
          </div>
        )}
        {errors.map((iss, i) => (
          <div key={`err-${i}`} className="status-panel status-panel--danger text-xs space-y-0.5">
            <strong>⛔ {iss.path}</strong>
            <div>{iss.message}</div>
            {iss.suggestion && (
              <div className="text-[11px] opacity-90">Виправлення: {iss.suggestion}</div>
            )}
          </div>
        ))}
        {warnings.map((iss, i) => (
          <div key={`warn-${i}`} className="status-panel status-panel--warning text-xs space-y-0.5">
            <strong>💡 {iss.path}</strong>
            <div>{iss.message}</div>
            {iss.suggestion && (
              <div className="text-[11px] opacity-85">Порада: {iss.suggestion}</div>
            )}
          </div>
        ))}
      </div>
    )}
  </div>
);
