import React, { useMemo, useState } from 'react';
import { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import {
  ENGINE_PROMPT_SPECS,
  EnginePromptSpec,
  GradeBandId,
  PromptSubjectId,
  getRecommendedEnginesForContext,
} from '../author-studio/presets/promptTagRegistry';
import { getEngineParameterSchema } from '../author-studio/presets/engineParameterSchemas';

import {
  EngineSelectionMode,
} from '../author-studio/presets/promptSpecHelpers';

interface PromptEngineParamSelectorProps {
  gradeBand: GradeBandId;
  subject: PromptSubjectId;
  subjectDomain?: EducationDomainId;
  engineSelectionMode: EngineSelectionMode;
  includeLowerGradeEngines: boolean;
  selectedEngineIds: string[];
  selectedEngineParamKeys?: Record<string, string[]>;
  onChangeEngineSelectionMode: (mode: EngineSelectionMode) => void;
  onToggleLowerGradeEngines: (checked: boolean) => void;
  onToggleEngine: (engineId: string) => void;
  onClearEngines: () => void;
  onToggleParamKey: (engineId: string, paramKey: string) => void;
  onResetParamKeys: (engineId: string) => void;
  allowUnlimited?: boolean;
}

export const PromptEngineParamSelector: React.FC<PromptEngineParamSelectorProps> = ({
  gradeBand,
  subject,
  subjectDomain,
  engineSelectionMode,
  includeLowerGradeEngines,
  selectedEngineIds,
  selectedEngineParamKeys,
  onChangeEngineSelectionMode,
  onToggleLowerGradeEngines,
  onToggleEngine,
  onClearEngines,
  onToggleParamKey,
  onResetParamKeys,
  allowUnlimited = false,
}) => {
  const [showAllCatalog, setShowAllCatalog] = useState(false);

  const recommendedEngines: EnginePromptSpec[] = useMemo(
    () =>
      getRecommendedEnginesForContext(
        gradeBand,
        subject,
        subjectDomain,
        includeLowerGradeEngines
      ),
    [gradeBand, subject, subjectDomain, includeLowerGradeEngines]
  );

  const recommendedIdSet = useMemo(
    () => new Set(recommendedEngines.map((e) => e.engineId)),
    [recommendedEngines]
  );

  const visibleEngines = useMemo(
    () => (showAllCatalog ? ENGINE_PROMPT_SPECS : recommendedEngines),
    [showAllCatalog, recommendedEngines]
  );

  const isAllMode = engineSelectionMode === 'all_for_subject';
  const extraCount = selectedEngineIds.filter((id) => !recommendedIdSet.has(id)).length;

  return (
    <div className="space-y-2 pt-2 border-t border-[var(--border)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[var(--text-muted)]">
          Інтерактивні тренажери та симулятори{' '}
          <span className="font-normal">
            (обрано: {isAllMode ? recommendedEngines.length : selectedEngineIds.length}
            {!isAllMode && extraCount > 0 ? `, +${extraCount} поза предметом` : ''})
          </span>
          :
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeEngineSelectionMode('manual')}
            className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[10px] font-bold cursor-pointer transition-colors ${
              !isAllMode
                ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
            }`}
          >
            {allowUnlimited ? '🎯 Обрати вручну (без ліміту)' : '🎯 Обрати вручну (до 6)'}
          </button>
          <button
            type="button"
            onClick={() => onChangeEngineSelectionMode('all_for_subject')}
            className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[10px] font-bold cursor-pointer transition-colors ${
              isAllMode
                ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
            }`}
          >
            📚 Весь перелік за предметом ({recommendedEngines.length})
          </button>
          <button
            type="button"
            onClick={() => setShowAllCatalog((v) => !v)}
            className="text-[10px] font-bold text-[var(--primary-dark)] hover:underline cursor-pointer px-1"
          >
            {showAllCatalog ? 'Лише під предмет' : `+ Уся база (${ENGINE_PROMPT_SPECS.length})`}
          </button>
          {!isAllMode && selectedEngineIds.length > 0 && (
            <button
              type="button"
              onClick={onClearEngines}
              className="text-[11px] font-bold text-[var(--primary-dark)] hover:underline cursor-pointer ml-1"
            >
              Очистити ({selectedEngineIds.length})
            </button>
          )}
        </div>
      </div>

      {gradeBand !== '1-4' && (
        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text)] cursor-pointer">
          <input
            type="checkbox"
            checked={includeLowerGradeEngines}
            onChange={(e) => onToggleLowerGradeEngines(e.target.checked)}
          />
          <span>
            Показувати й тренажери молодших класів (за верхньою межею групи {gradeBand} кл.)
          </span>
        </label>
      )}

      {isAllMode ? (
        <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-[11px] space-y-1.5">
          <div className="font-bold text-[var(--primary-dark)]">
            У Шар 3 буде додано всі {recommendedEngines.length} рушії предмета. Натисніть на будь-який, щоб перейти до ручного підбору:
          </div>
          <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto pr-1">
            {visibleEngines.map((eng) => {
              const isInRecommended = recommendedIdSet.has(eng.engineId);
              return (
                <button
                  key={eng.engineId}
                  type="button"
                  onClick={() => {
                    onChangeEngineSelectionMode('manual');
                    onToggleEngine(eng.engineId);
                  }}
                  title={getEngineParameterSchema(eng.engineId)?.summaryHint || eng.configSchemaSummary}
                  className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[10px] font-bold cursor-pointer transition-colors ${
                    isInRecommended
                      ? 'border-[var(--primary)] bg-[var(--hl-bg)] text-[var(--hl-text)]'
                      : 'border-dashed border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)]'
                  }`}
                >
                  {isInRecommended ? '✓ ' : '+ '}
                  {eng.title}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto pr-1 min-w-0 max-w-full">
          {visibleEngines.map((eng) => {
            const active = selectedEngineIds.includes(eng.engineId);
            const isExtra = !recommendedIdSet.has(eng.engineId);
            return (
              <button
                key={eng.engineId}
                type="button"
                onClick={() => onToggleEngine(eng.engineId)}
                title={`${getEngineParameterSchema(eng.engineId)?.summaryHint || eng.title}${
                  isExtra ? ' (поза рекомендованим переліком предмета)' : ''
                }`}
                className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[10px] font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                    : isExtra
                    ? 'bg-[var(--surface)] border-dashed border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                }`}
              >
                {active ? '✓ ' : '+ '}
                {eng.title}
              </button>
            );
          })}
        </div>
      )}

      {!isAllMode && selectedEngineIds.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-extrabold text-[var(--primary-dark)]">
            🎛️ Що можна змінювати в обраних тренажерах для вашої задачі або пояснення:
          </div>

          {selectedEngineIds.map((engineId) => {
            const schema = getEngineParameterSchema(engineId);
            const engMeta = ENGINE_PROMPT_SPECS.find((e) => e.engineId === engineId);
            if (!schema) return null;

            const chosenKeys = selectedEngineParamKeys?.[engineId] || [];
            const modeParam = schema.params.find((p) => p.key === 'mode');

            return (
              <div
                key={engineId}
                className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-[11px] text-[var(--text)]">
                    {engMeta?.title || schema.engineId}
                  </span>
                  {chosenKeys.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => onResetParamKeys(engineId)}
                      className="text-[10px] font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
                    >
                      Усі типові параметри
                    </button>
                  ) : (
                    <span className="text-[10px] text-[var(--text-muted)]">
                      За замовчуванням ШІ отримає ключові налаштування
                    </span>
                  )}
                </div>

                {schema.summaryHint && (
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                    {schema.summaryHint}
                  </p>
                )}

                {modeParam?.options && modeParam.options.length > 0 && (
                  <div className="text-[10px] text-[var(--text-muted)]">
                    <span className="font-bold text-[var(--text)]">Доступні режими: </span>
                    {modeParam.options.map((m) => m.label).join(' · ')}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                  {schema.params.map((param) => {
                    const checked = chosenKeys.includes(param.key);
                    return (
                      <label
                        key={param.key}
                        className="flex items-start gap-1.5 text-[10px] cursor-pointer p-1 rounded hover:bg-[var(--surface)]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleParamKey(engineId, param.key)}
                          className="mt-0.5 shrink-0"
                        />
                        <span className="min-w-0 leading-tight">
                          <span className="font-bold text-[var(--text)]">{param.label}</span>
                          {param.unit ? ` (${param.unit})` : ''}
                          {param.hint ? (
                            <span className="block text-[var(--text-muted)]">{param.hint}</span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
