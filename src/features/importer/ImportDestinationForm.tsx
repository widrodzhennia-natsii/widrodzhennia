import React, { useState } from 'react';
import { Chapter, GradeConfig, SubjectConfig } from '../../curriculum/types';
import type { ContentAttribution } from '../../core/contracts/attribution.contract';
import { AttributionFieldsEditor } from '../curriculum/AttributionFieldsEditor';
import {
  AUTHOR_PUBLISHER_PRESETS,
  EDUCATION_SUBJECT_CATALOG,
  EducationDomainId,
} from '../../core/curriculum/educationSubjectCatalog';
import { SubjectCategoryPicker } from './components/SubjectCategoryPicker';

interface ImportDestinationFormProps {
  availableGrades: GradeConfig[];
  currentGrade: GradeConfig;
  availableChapters: Chapter[];
  selectedGrade: string;
  selectedSubjectCategory: string;
  subjectDomain?: EducationDomainId;
  bookTitle: string;
  authorLabel: string;
  attribution?: ContentAttribution;
  importMode: 'create_new_book' | 'append' | 'extend_lesson';
  targetSubjectId: string;
  targetChapterId: string;
  onChangeGrade: (gradeId: string) => void;
  onChangeSubjectCategory: (cat: string) => void;
  onChangeSubjectDomain: (domain: EducationDomainId) => void;
  onChangeBookTitle: (title: string) => void;
  onChangeAuthorLabel: (label: string) => void;
  onChangeAttribution: (attr: ContentAttribution | undefined) => void;
  onChangeImportMode: (mode: 'create_new_book' | 'append' | 'extend_lesson') => void;
  onChangeTargetSubjectId: (subjectId: string, firstChapterId: string) => void;
  onChangeTargetChapterId: (chapterId: string) => void;
}

const CATALOG_DEFAULT_TITLES = new Set(
  EDUCATION_SUBJECT_CATALOG.map((s) => s.defaultBookTitle.trim()).filter(Boolean)
);

export const ImportDestinationForm: React.FC<ImportDestinationFormProps> = ({
  availableGrades,
  currentGrade,
  availableChapters,
  selectedGrade,
  selectedSubjectCategory,
  subjectDomain,
  bookTitle,
  authorLabel,
  attribution,
  importMode,
  targetSubjectId,
  targetChapterId,
  onChangeGrade,
  onChangeSubjectCategory,
  onChangeSubjectDomain,
  onChangeBookTitle,
  onChangeAuthorLabel,
  onChangeAttribution,
  onChangeImportMode,
  onChangeTargetSubjectId,
  onChangeTargetChapterId,
}) => {
  const [titleManuallyEdited, setTitleManuallyEdited] = useState(false);

  return (
    <div className="p-3 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-[var(--radius-sm)] space-y-2.5">
      <span className="font-extrabold text-[var(--color-primary-dark)] block">
        ⚙️ 1. Куди додати матеріали:
      </span>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block font-bold text-[var(--color-text)] mb-1">Клас (1–12):</label>
          <select
            value={selectedGrade}
            onChange={(e) => onChangeGrade(e.target.value)}
            className="input-field text-xs py-1.5 w-full"
          >
            {availableGrades.map((gr) => (
              <option key={gr.id} value={gr.id}>
                🚪 {gr.name}
              </option>
            ))}
          </select>
        </div>

        <SubjectCategoryPicker
          gradeNumber={currentGrade.gradeNumber}
          selectedSubjectCategory={selectedSubjectCategory}
          subjectDomain={subjectDomain}
          onSelectCategory={(nextCat, defaultBookTitle, nextDomain) => {
            const isSwitchingToCustom = defaultBookTitle === '';
            onChangeSubjectCategory(nextCat);
            if (nextDomain) {
              onChangeSubjectDomain(nextDomain);
            }
            if (isSwitchingToCustom) {
              setTitleManuallyEdited(false);
              onChangeBookTitle('');
            } else if (defaultBookTitle !== undefined) {
              const trimmed = bookTitle.trim();
              const isGenericOrStale =
                !trimmed ||
                trimmed === 'Авторський навчальний курс' ||
                CATALOG_DEFAULT_TITLES.has(trimmed) ||
                !titleManuallyEdited;
              if (isGenericOrStale) {
                setTitleManuallyEdited(false);
                onChangeBookTitle(defaultBookTitle);
              }
            }
          }}
          onChangeDomain={onChangeSubjectDomain}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block font-bold text-[var(--color-text)] mb-1">
            Назва книги або курсу (необов’язково):
          </label>
          <input
            type="text"
            value={bookTitle}
            onChange={(e) => {
              const val = e.target.value;
              const trimmed = val.trim();
              setTitleManuallyEdited(
                trimmed.length > 0 && !CATALOG_DEFAULT_TITLES.has(trimmed)
              );
              onChangeBookTitle(val);
            }}
            placeholder={
              !selectedSubjectCategory || selectedSubjectCategory === 'custom'
                ? 'Введіть назву вашої книги чи курсу...'
                : 'Напр.: Хімія 7 клас (О. Григорович)...'
            }
            className="input-field text-xs py-1.5 w-full"
          />
        </div>

        <div>
          <label className="block font-bold text-[var(--color-text)] mb-1">
            Автор / видавництво / джерело:
          </label>
          <input
            type="text"
            list="importer-author-presets"
            value={authorLabel}
            onChange={(e) => onChangeAuthorLabel(e.target.value)}
            placeholder="Введіть автора, підручник або оберіть варіант..."
            className="input-field text-xs py-1.5 w-full"
          />
          <datalist id="importer-author-presets">
            {AUTHOR_PUBLISHER_PRESETS.map((preset) => (
              <option key={preset} value={preset} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="pt-1 space-y-2">
        <label className="block font-bold text-[var(--color-text)]">Спосіб інтеграції:</label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onChangeImportMode('create_new_book')}
            className={`px-3.5 py-2 rounded border-2 font-extrabold text-[11px] uppercase tracking-wide transition-all cursor-pointer ${
              importMode === 'create_new_book'
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)] shadow-sm'
                : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-muted)]'
            }`}
          >
            📚 Новий предмет / книга
          </button>

          <button
            type="button"
            onClick={() => onChangeImportMode('append')}
            className={`px-3.5 py-2 rounded border-2 font-extrabold text-[11px] uppercase tracking-wide transition-all cursor-pointer ${
              importMode === 'append'
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)] shadow-sm'
                : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-muted)]'
            }`}
          >
            ➕ Додати до предмета
          </button>

          <button
            type="button"
            onClick={() => onChangeImportMode('extend_lesson')}
            className={`px-3.5 py-2 rounded border-2 font-extrabold text-[11px] uppercase tracking-wide transition-all cursor-pointer ${
              importMode === 'extend_lesson'
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)] shadow-sm'
                : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-muted)]'
            }`}
          >
            🔗 Доповнити урок
          </button>
        </div>

        {importMode !== 'create_new_book' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 bg-[var(--color-surface)] p-3 rounded border border-[var(--color-border)]">
            <div>
              <label className="block font-bold text-[11px] text-[var(--color-text)] mb-1">
                Оберіть предмет ({currentGrade.name}):
              </label>
              <select
                value={targetSubjectId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const subj: SubjectConfig | undefined = currentGrade.subjects.find(
                    (s) => s.id === nextId
                  );
                  onChangeTargetSubjectId(nextId, subj?.chapters[0]?.id || '');
                }}
                className="input-field text-xs py-1.5 w-full"
              >
                {currentGrade.subjects.length > 0 ? (
                  currentGrade.subjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.name} ({subj.isCustom ? 'Імпортований' : 'Базовий'})
                    </option>
                  ))
                ) : (
                  <option value="">У цьому класі ще немає предметів</option>
                )}
              </select>
            </div>

            {importMode === 'extend_lesson' && (
              <div>
                <label className="block font-bold text-[11px] text-[var(--color-text)] mb-1">
                  Оберіть урок для доповнення:
                </label>
                <select
                  value={targetChapterId}
                  onChange={(e) => onChangeTargetChapterId(e.target.value)}
                  className="input-field text-xs py-1.5 w-full"
                >
                  {availableChapters.length > 0 ? (
                    availableChapters.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.title}
                      </option>
                    ))
                  ) : (
                    <option value="">Немає уроків у предметі</option>
                  )}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      <AttributionFieldsEditor
        scope={importMode === 'append' || importMode === 'extend_lesson' ? 'chapter' : 'course'}
        value={attribution}
        onChange={onChangeAttribution}
      />
    </div>
  );
};
