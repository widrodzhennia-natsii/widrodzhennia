import React, { useMemo, useState } from 'react';
import { EngineRegistry } from '../../../engines/registry';
import {
  EducationDomainId,
  getSubjectDisplayInfo,
} from '../../../core/curriculum/educationSubjectCatalog';

interface RecommendedEnginesBarProps {
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
  gradeNum: number;
  blockType: string;
  currentEngineId?: string;
  onSelectEngineId: (engineId: string, engineTitle: string) => void;
  onCopyEngineId: (engineId: string, engineTitle: string) => void;
}

export const RecommendedEnginesBar: React.FC<RecommendedEnginesBarProps> = ({
  subjectCategory,
  subjectDomain,
  gradeNum,
  blockType,
  currentEngineId,
  onSelectEngineId,
  onCopyEngineId,
}) => {
  const [showAll, setShowAll] = useState(false);

  const subjectInfo = useMemo(
    () => getSubjectDisplayInfo(subjectCategory, subjectDomain),
    [subjectCategory, subjectDomain]
  );

  const { engines, matchScope } = useMemo(
    () =>
      subjectCategory
        ? EngineRegistry.getRecommendedEnginesWithFallbacks(
            subjectCategory,
            gradeNum,
            subjectDomain
          )
        : { engines: [], matchScope: 'grade_only' as const },
    [subjectCategory, gradeNum, subjectDomain]
  );

  if (engines.length === 0) return null;

  const isSandboxBlock =
    blockType === 'block_interactive_sandbox' || blockType === 'sandbox';
  const visibleEngines = showAll ? engines : engines.slice(0, 6);

  const scopeHint =
    matchScope === 'exact'
      ? `для ${gradeNum} кл. · ${subjectInfo.label}`
      : matchScope === 'domain_fallback'
      ? `за галуззю для ${gradeNum} кл. · ${subjectInfo.label}`
      : `підходить для ${gradeNum} кл.`;

  return (
    <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-1.5 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-[var(--text-muted)]">
          🧩 Рекомендовані тренажери ({scopeHint}):
        </span>
        {engines.length > 6 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-[11px] font-bold text-[var(--primary-dark)] underline cursor-pointer"
          >
            {showAll ? 'Згорнути' : `Показати всі (${engines.length})`}
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {visibleEngines.map((eng) => {
          const isActive = currentEngineId === eng.engineId;
          return (
            <button
              key={eng.engineId}
              type="button"
              title={`${eng.title} (${eng.engineId})`}
              onClick={() => {
                if (isSandboxBlock) {
                  onSelectEngineId(eng.engineId, eng.title);
                } else {
                  onCopyEngineId(eng.engineId, eng.title);
                }
              }}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-semibold cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                  : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
              }`}
            >
              {eng.title}
            </button>
          );
        })}
      </div>
    </div>
  );
};
