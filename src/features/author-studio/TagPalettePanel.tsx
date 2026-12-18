import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { REGISTERED_WIDGET_TYPES } from '../../components/widgets/WidgetRegistry';
import {
  EducationDomainId,
  getSubjectDisplayInfo,
  resolveSubjectTagBuckets,
} from '../../core/curriculum/educationSubjectCatalog';
import {
  GRADE_BAND_OPTIONS,
  GradeBandId,
  INLINE_TEXT_TAG_SPECS,
  WIDGET_TAG_SPECS,
  gradeIdToBand,
  normalizePromptSubject,
} from './presets/promptTagRegistry';

interface TagPalettePanelProps {
  onInsertSnippet: (snippet: string) => void;
  activeGradeId?: string;
  activeSubjectCategory?: string;
  activeSubjectDomain?: EducationDomainId;
}

const WIDGET_META_BY_ID = new Map(WIDGET_TAG_SPECS.map((w) => [w.id, w]));

export const TagPalettePanel: React.FC<TagPalettePanelProps> = ({
  onInsertSnippet,
  activeGradeId,
  activeSubjectCategory,
  activeSubjectDomain,
}) => {
  const [group, setGroup] = useState<'semantic' | 'widgets'>('widgets');
  const [gradeFilter, setGradeFilter] = useState<'all' | GradeBandId>(() =>
    activeGradeId ? gradeIdToBand(activeGradeId) : 'all'
  );
  const [filterBySubject, setFilterBySubject] = useState<boolean>(true);

  useEffect(() => {
    if (activeGradeId) {
      setGradeFilter(gradeIdToBand(activeGradeId));
    }
  }, [activeGradeId]);

  const subjectDisplay = useMemo(
    () => getSubjectDisplayInfo(activeSubjectCategory, activeSubjectDomain),
    [activeSubjectCategory, activeSubjectDomain]
  );

  const normalizedSubject = useMemo(
    () => normalizePromptSubject(activeSubjectCategory),
    [activeSubjectCategory]
  );

  const subjectBuckets = useMemo(
    () =>
      resolveSubjectTagBuckets(
        normalizedSubject === 'all' && activeSubjectCategory
          ? activeSubjectCategory
          : normalizedSubject,
        activeSubjectDomain
      ),
    [normalizedSubject, activeSubjectCategory, activeSubjectDomain]
  );

  const hasSubjectContext =
    Boolean(activeSubjectCategory) && !subjectBuckets.includes('all');

  const getPriorityScore = (itemSubjects: 'all' | string[]): number => {
    if (!hasSubjectContext) return 0;
    if (itemSubjects === 'all') return 1;
    for (let i = 0; i < subjectBuckets.length; i += 1) {
      if (itemSubjects.includes(subjectBuckets[i])) return i;
    }
    return 99;
  };

  const visibleSemanticTags = useMemo(() => {
    const filtered = INLINE_TEXT_TAG_SPECS.filter((tag) => {
      const okGrade = gradeFilter === 'all' || tag.gradeBands.includes(gradeFilter);
      const okSubj =
        !filterBySubject ||
        !hasSubjectContext ||
        tag.subjects === 'all' ||
        tag.subjects.some((s) => subjectBuckets.includes(s as any));
      return okGrade && okSubj;
    });
    return [...filtered].sort(
      (a, b) => getPriorityScore(a.subjects) - getPriorityScore(b.subjects)
    );
  }, [gradeFilter, filterBySubject, hasSubjectContext, subjectBuckets]);

  const visibleWidgets = useMemo(() => {
    const filtered = REGISTERED_WIDGET_TYPES.filter((wType) => {
      const meta = WIDGET_META_BY_ID.get(wType);
      if (!meta) return true;
      const okGrade = gradeFilter === 'all' || meta.gradeBands.includes(gradeFilter);
      const okSubj =
        !filterBySubject ||
        !hasSubjectContext ||
        meta.subjects.some((s) => subjectBuckets.includes(s as any));
      return okGrade && okSubj;
    });
    return [...filtered].sort((a, b) => {
      const metaA = WIDGET_META_BY_ID.get(a);
      const metaB = WIDGET_META_BY_ID.get(b);
      const scoreA = metaA ? getPriorityScore(metaA.subjects) : 50;
      const scoreB = metaB ? getPriorityScore(metaB.subjects) : 50;
      return scoreA - scoreB;
    });
  }, [gradeFilter, filterBySubject, hasSubjectContext, subjectBuckets]);

  return (
    <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
        <span className="text-xs font-extrabold text-[var(--primary-dark)]">
          ✨ 1-клік палітра тегів та схем
        </span>
        <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
          <Button
            type="button"
            variant={group === 'widgets' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setGroup('widgets')}
          >
            📊 Наочні схеми ({visibleWidgets.length}/{REGISTERED_WIDGET_TYPES.length})
          </Button>
          <Button
            type="button"
            variant={group === 'semantic' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setGroup('semantic')}
          >
            ✍️ Розбір і теги ({visibleSemanticTags.length})
          </Button>
        </div>
      </div>

      {/* Age & Subject Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full text-[11px]">
        <span className="font-bold text-[var(--text-muted)] mr-1">Ланка:</span>
        <button
          type="button"
          onClick={() => setGradeFilter('all')}
          className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
            gradeFilter === 'all'
              ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
          }`}
        >
          Усі
        </button>
        {GRADE_BAND_OPTIONS.map((gb) => (
          <button
            key={gb.id}
            type="button"
            onClick={() => setGradeFilter(gb.id)}
            className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
              gradeFilter === gb.id
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
            }`}
          >
            {gb.id}
          </button>
        ))}

        {hasSubjectContext && (
          <label className="inline-flex items-center gap-1.5 ml-auto font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={filterBySubject}
              onChange={(e) => setFilterBySubject(e.target.checked)}
            />
            <span>Рекомендовані для «{subjectDisplay.label}»</span>
          </label>
        )}
      </div>

      {group === 'semantic' ? (
        <div className="flex flex-wrap gap-1.5">
          {visibleSemanticTags.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant="outline"
              size="sm"
              title={`${item.hint} (${item.gradeBands.join(', ')} кл.)`}
              onClick={() => onInsertSnippet(item.snippet)}
            >
              + {item.label}
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
          {visibleWidgets.map((wType) => {
            const meta = WIDGET_META_BY_ID.get(wType);
            const label = meta?.label || wType;
            const snippet = meta?.snippet || `{{${wType}:title="Приклад"}}`;
            return (
              <Button
                key={wType}
                type="button"
                variant="outline"
                size="sm"
                title={snippet}
                onClick={() => onInsertSnippet(snippet)}
              >
                + {label}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
};
