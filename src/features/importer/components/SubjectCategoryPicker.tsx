import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  EDUCATION_DOMAINS,
  EDUCATION_DOMAIN_ORDER,
  EducationDomainId,
  findEducationSubject,
  getSubjectDisplayInfo,
  getSubjectsGroupedByDomain,
  isOfficialSubjectId,
} from '../../../core/curriculum/educationSubjectCatalog';

interface SubjectCategoryPickerProps {
  gradeNumber?: number;
  selectedSubjectCategory: string;
  subjectDomain?: EducationDomainId;
  onSelectCategory: (nextCategory: string, defaultBookTitle?: string, nextDomain?: EducationDomainId) => void;
  onChangeDomain: (nextDomain: EducationDomainId) => void;
}

export const SubjectCategoryPicker: React.FC<SubjectCategoryPickerProps> = ({
  gradeNumber,
  selectedSubjectCategory,
  subjectDomain,
  onSelectCategory,
  onChangeDomain,
}) => {
  const groupedDomains = useMemo(
    () => getSubjectsGroupedByDomain(gradeNumber),
    [gradeNumber]
  );

  const matchedOfficial = useMemo(
    () =>
      isOfficialSubjectId(selectedSubjectCategory)
        ? findEducationSubject(selectedSubjectCategory)
        : undefined,
    [selectedSubjectCategory]
  );

  const [explicitCustomMode, setExplicitCustomMode] = useState<boolean>(
    () => !isOfficialSubjectId(selectedSubjectCategory)
  );
  const lastTypedRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastTypedRef.current === selectedSubjectCategory) {
      return;
    }
    setExplicitCustomMode(!isOfficialSubjectId(selectedSubjectCategory));
  }, [selectedSubjectCategory]);

  const isCustomMode = explicitCustomMode || !matchedOfficial;
  const selectValue = isCustomMode ? 'custom' : matchedOfficial!.id;
  const effectiveDomain: EducationDomainId =
    subjectDomain || matchedOfficial?.domain || 'custom';

  return (
    <div className="space-y-2">
      <div>
        <label className="block font-bold text-[var(--color-text)] mb-1">
          Предмет:
        </label>
        <select
          value={selectValue}
          onChange={(e) => {
            const val = e.target.value;
            lastTypedRef.current = null;
            if (val === 'custom') {
              setExplicitCustomMode(true);
              const fallbackCustom =
                !isCustomMode ? '' : selectedSubjectCategory;
              onSelectCategory(
                fallbackCustom || 'custom',
                '',
                'custom'
              );
              return;
            }
            setExplicitCustomMode(false);
            const info = getSubjectDisplayInfo(val);
            onSelectCategory(val, info.defaultBookTitle, info.domain);
          }}
          className="input-field text-xs py-1.5 w-full"
        >
          {groupedDomains.map((grp) => (
            <optgroup key={grp.domain.id} label={grp.domain.label}>
              {grp.subjects.map((subj) => (
                <option key={subj.id} value={subj.id}>
                  {subj.icon} {subj.label}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label="Новий предмет">
            <option value="custom">✨ Власний предмет (без шаблону назви)...</option>
          </optgroup>
        </select>
      </div>

      {isCustomMode && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2 rounded-[var(--radius-sm)] bg-[var(--color-surface)] border border-[var(--color-border)]">
          <div>
            <label className="block font-bold text-[11px] text-[var(--color-text)] mb-1">
              Назва нового предмета:
            </label>
            <input
              type="text"
              value={selectedSubjectCategory === 'custom' ? '' : selectedSubjectCategory}
              onChange={(e) => {
                const raw = e.target.value;
                const nextVal = raw || 'custom';
                lastTypedRef.current = nextVal;
                setExplicitCustomMode(true);
                onSelectCategory(nextVal, undefined, effectiveDomain);
              }}
              placeholder="Напр.: Фінансова грамотність..."
              className="input-field text-xs py-1 w-full"
            />
          </div>
          <div>
            <label className="block font-bold text-[11px] text-[var(--color-text)] mb-1">
              Освітня галузь:
            </label>
            <select
              value={effectiveDomain}
              onChange={(e) => onChangeDomain(e.target.value as EducationDomainId)}
              className="input-field text-xs py-1 w-full"
            >
              {EDUCATION_DOMAIN_ORDER.map((domId) => (
                <option key={domId} value={domId}>
                  {EDUCATION_DOMAINS[domId].label}
                </option>
              ))}
              <option value="custom">{EDUCATION_DOMAINS.custom.label}</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
