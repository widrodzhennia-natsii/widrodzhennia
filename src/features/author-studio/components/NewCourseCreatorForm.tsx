import React, { useMemo, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import { AttributionFieldsEditor } from '../../curriculum/AttributionFieldsEditor';
import {
  AUTHOR_PUBLISHER_PRESETS,
  EDUCATION_DOMAINS,
  EDUCATION_DOMAIN_ORDER,
  EducationDomainId,
  findEducationSubject,
  getSubjectDisplayInfo,
  getSubjectsGroupedByDomain,
} from '../../../core/curriculum/educationSubjectCatalog';

export interface NewCourseDraft {
  category: string;
  customSubjectName: string;
  subjectDomain: EducationDomainId;
  bookTitle: string;
  authorLabel: string;
  attribution?: ContentAttribution;
  description: string;
  iconName: string;
}

export function createInitialCourseDraft(): NewCourseDraft {
  return {
    category: 'ukrainian',
    customSubjectName: '',
    subjectDomain: 'languages',
    bookTitle: '',
    authorLabel: '',
    description: '',
    iconName: '',
  };
}

interface NewCourseCreatorFormProps {
  gradeNumber?: number;
  draft: NewCourseDraft;
  onChangeDraft: (next: NewCourseDraft) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

export const NewCourseCreatorForm: React.FC<NewCourseCreatorFormProps> = ({
  gradeNumber,
  draft,
  onChangeDraft,
  onSubmit,
  onCancel,
}) => {
  const [titleManuallyEdited, setTitleManuallyEdited] = useState(false);

  const groupedDomains = useMemo(
    () => getSubjectsGroupedByDomain(gradeNumber),
    [gradeNumber]
  );

  const isCustomSubject = draft.category === 'custom';

  const handleSubjectSelect = (nextCat: string) => {
    if (nextCat === 'custom') {
      setTitleManuallyEdited(false);
      onChangeDraft({
        ...draft,
        category: 'custom',
        subjectDomain: 'custom',
        bookTitle: '',
        iconName: '',
      });
      return;
    }

    const found = findEducationSubject(nextCat);
    const info = getSubjectDisplayInfo(nextCat);
    const isStaleAutoTitle =
      !draft.bookTitle.trim() ||
      groupedDomains.some((g) => g.subjects.some((s) => s.defaultBookTitle === draft.bookTitle.trim()));
    onChangeDraft({
      ...draft,
      category: nextCat,
      subjectDomain: found?.domain || info.domain,
      bookTitle: !titleManuallyEdited || isStaleAutoTitle ? info.defaultBookTitle : draft.bookTitle,
      iconName: '',
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2.5 text-xs min-w-0 max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold text-[var(--primary-dark)]">
          📚 Створення нового курсу або підручника ({gradeNumber || 5} клас)
        </span>
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          ✕ Закрити
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        <div>
          <label className="block font-bold mb-1">1. Предмет:</label>
          <select
            value={draft.category}
            onChange={(e) => handleSubjectSelect(e.target.value)}
            className="input-field py-1.5 text-xs w-full"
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

        <div>
          <label className="block font-bold mb-1">2. Назва книги або курсу:</label>
          <input
            type="text"
            value={draft.bookTitle}
            onChange={(e) => {
              const val = e.target.value;
              setTitleManuallyEdited(val.trim().length > 0);
              onChangeDraft({ ...draft, bookTitle: val });
            }}
            placeholder={
              isCustomSubject
                ? 'Введіть назву вашої книги чи курсу...'
                : 'Напр.: Хімія 7 клас (О. Григорович)'
            }
            className="input-field py-1.5 text-xs w-full"
            required
          />
        </div>

        <div>
          <label className="block font-bold mb-1">3. Автор / джерело (необов’язково):</label>
          <input
            type="text"
            list="author-studio-publisher-presets"
            value={draft.authorLabel}
            onChange={(e) => onChangeDraft({ ...draft, authorLabel: e.target.value })}
            placeholder="Прізвище автора або власний курс..."
            className="input-field py-1.5 text-xs w-full"
          />
          <datalist id="author-studio-publisher-presets">
            {AUTHOR_PUBLISHER_PRESETS.map((preset) => (
              <option key={preset} value={preset} />
            ))}
          </datalist>
        </div>
      </div>

      {isCustomSubject && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
          <div>
            <label className="block font-bold mb-1">Назва нового предмета:</label>
            <input
              type="text"
              value={draft.customSubjectName}
              onChange={(e) => {
                onChangeDraft({
                  ...draft,
                  customSubjectName: e.target.value,
                });
              }}
              placeholder="Напр.: Фінансова грамотність, Робототехніка, Логіка..."
              className="input-field py-1.5 text-xs w-full"
              required
            />
          </div>
          <div>
            <label className="block font-bold mb-1">
              Освітня галузь (для підбору інтерактивних рушіїв і тегів):
            </label>
            <select
              value={draft.subjectDomain}
              onChange={(e) =>
                onChangeDraft({ ...draft, subjectDomain: e.target.value as EducationDomainId })
              }
              className="input-field py-1.5 text-xs w-full"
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

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[min(220px,100%)]">
          <label className="block font-bold text-[var(--text-muted)] mb-1">
            Короткий опис підручника або курсу (необов’язково):
          </label>
          <input
            type="text"
            value={draft.description}
            onChange={(e) => onChangeDraft({ ...draft, description: e.target.value })}
            placeholder="Опис програми, теми або видання..."
            className="input-field py-1.5 text-xs w-full"
          />
        </div>
        <Button type="submit" variant="primary" size="sm">
          ✅ Створити курс
        </Button>
      </div>

      <AttributionFieldsEditor
        scope="course"
        value={draft.attribution}
        onChange={(nextAttr) => onChangeDraft({ ...draft, attribution: nextAttr })}
      />
    </form>
  );
};
