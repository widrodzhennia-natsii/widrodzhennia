import React from 'react';
import {
  AUTHOR_PUBLISHER_PRESETS,
  EDUCATION_DOMAINS,
  EDUCATION_DOMAIN_ORDER,
  EducationDomainId,
  findEducationSubject,
  getSubjectsGroupedByDomain,
} from '../../core/curriculum/educationSubjectCatalog';
import {
  GRADE_BAND_OPTIONS,
  GradeBandId,
  PromptSubjectId,
} from '../author-studio/presets/promptTagRegistry';
import {
  NARRATIVE_MODE_OPTIONS,
  PEDAGOGICAL_FOCUS_OPTIONS,
  PedagogicalFocusId,
  PromptComposeOptions,
  PromptNarrativeMode,
  PromptScopeMode,
} from '../author-studio/presets/promptSpecComposer';

interface PromptContextSelectorsProps {
  options: PromptComposeOptions;
  hideDestinationMetaFields?: boolean;
  onUpdateOptions: (updater: (prev: PromptComposeOptions) => PromptComposeOptions) => void;
}

export const PromptContextSelectors: React.FC<PromptContextSelectorsProps> = ({
  options,
  hideDestinationMetaFields = false,
  onUpdateOptions,
}) => {
  const groupedDomains = React.useMemo(() => getSubjectsGroupedByDomain(), []);
  const scope: PromptScopeMode = options.promptScope || 'lesson';
  const isBookScope = scope === 'book';

  const handleSubjectChange = (nextSubject: PromptSubjectId) => {
    onUpdateOptions((prev) => {
      const prevBook = (prev.bookTitle || '').trim();
      const prevMatchedCatalogDefault = groupedDomains.some((g) =>
        g.subjects.some((s) => s.defaultBookTitle === prevBook)
      );
      const isGenericPlaceholder =
        prevBook === 'Авторський навчальний курс' || prevMatchedCatalogDefault;

      if (nextSubject === 'custom') {
        return {
          ...prev,
          subject: 'custom',
          subjectDomain: 'custom',
          bookTitle: isGenericPlaceholder || prev.subject !== 'custom' ? '' : prev.bookTitle,
        };
      }

      const found = findEducationSubject(nextSubject);
      return {
        ...prev,
        subject: nextSubject,
        customSubjectLabel: '',
        subjectDomain: found?.domain || 'custom',
        bookTitle: isGenericPlaceholder ? '' : prev.bookTitle,
      };
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold text-[var(--text-muted)]">Масштаб матеріалу:</span>
          {[
            { id: 'lesson' as const, label: '📄 Один урок' },
            { id: 'book' as const, label: '📚 Ціла книга / курс (серія уроків)' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onUpdateOptions((prev) => ({ ...prev, promptScope: item.id }))}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer transition-colors ${
                scope === item.id
                  ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className={`grid grid-cols-1 ${
          hideDestinationMetaFields ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
        } gap-2 text-[11px]`}
      >
        {!hideDestinationMetaFields && (
          <label className="space-y-1 font-bold min-w-0">
            <span className="text-[var(--text-muted)] block">Класи:</span>
            <select
              value={options.gradeBand}
              onChange={(e) =>
                onUpdateOptions((prev) => ({ ...prev, gradeBand: e.target.value as GradeBandId }))
              }
              className="input-field py-1 text-xs w-full"
            >
              {GRADE_BAND_OPTIONS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
        )}

        {!hideDestinationMetaFields && (
          <label className="space-y-1 font-bold min-w-0">
            <span className="text-[var(--text-muted)] block">Предмет:</span>
            <select
              value={options.subject}
              onChange={(e) => handleSubjectChange(e.target.value as PromptSubjectId)}
              className="input-field py-1 text-xs w-full"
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
                <option value="custom">✨ Власний предмет (без шаблону назви)</option>
                <option value="all">Усі предмети разом</option>
              </optgroup>
            </select>
          </label>
        )}

        <label className="space-y-1 font-bold min-w-0">
          <span className="text-[var(--text-muted)] block">Стиль і мета:</span>
          <select
            value={options.pedagogicalFocus || 'balanced'}
            onChange={(e) =>
              onUpdateOptions((prev) => ({
                ...prev,
                pedagogicalFocus: e.target.value as PedagogicalFocusId,
              }))
            }
            className="input-field py-1 text-xs w-full"
          >
            {PEDAGOGICAL_FOCUS_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 font-bold min-w-0">
          <span className="text-[var(--text-muted)] block">Сюжетна концепція:</span>
          <select
            value={options.narrativeMode || 'combined'}
            onChange={(e) =>
              onUpdateOptions((prev) => ({
                ...prev,
                narrativeMode: e.target.value as PromptNarrativeMode,
              }))
            }
            className="input-field py-1 text-xs w-full"
          >
            {NARRATIVE_MODE_OPTIONS.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </label>

        {hideDestinationMetaFields && (
          <label className="space-y-1 font-bold min-w-0">
            <span className="text-[var(--text-muted)] block">
              {isBookScope
                ? 'Теми або кількість уроків книги (необов’язково):'
                : 'Тема уроку (необов’язково):'}
            </span>
            <input
              type="text"
              value={options.lessonTitle || ''}
              onChange={(e) => onUpdateOptions((p) => ({ ...p, lessonTitle: e.target.value }))}
              placeholder={
                isBookScope
                  ? 'Напр.: 6 уроків — від дробів до рівнянь'
                  : 'Напр.: Звичайні дроби або Закон Ома'
              }
              className="input-field py-1 text-xs w-full"
            />
          </label>
        )}
      </div>

      {!hideDestinationMetaFields && options.subject === 'custom' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
          <label className="space-y-1 font-bold">
            <span className="text-[var(--text-muted)] block">Назва нового предмета:</span>
            <input
              type="text"
              value={options.customSubjectLabel || ''}
              onChange={(e) =>
                onUpdateOptions((prev) => ({ ...prev, customSubjectLabel: e.target.value }))
              }
              placeholder="Напр.: Логіка, Підготовка до НМТ, Робототехніка..."
              className="input-field py-1 text-xs w-full"
            />
          </label>
          <label className="space-y-1 font-bold">
            <span className="text-[var(--text-muted)] block">
              Освітня галузь (підкаже доречні тренажери й схеми):
            </span>
            <select
              value={options.subjectDomain || 'custom'}
              onChange={(e) =>
                onUpdateOptions((prev) => ({
                  ...prev,
                  subjectDomain: e.target.value as EducationDomainId,
                }))
              }
              className="input-field py-1 text-xs w-full"
            >
              <option value="custom">{EDUCATION_DOMAINS.custom.label}</option>
              {EDUCATION_DOMAIN_ORDER.map((domId) => (
                <option key={domId} value={domId}>
                  {EDUCATION_DOMAINS[domId].label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {!hideDestinationMetaFields && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
          <label className="space-y-1 font-bold">
            <span className="text-[var(--text-muted)] block">
              {isBookScope
                ? 'Теми або к-сть уроків (необов’язково):'
                : 'Тема уроку (необов’язково):'}
            </span>
            <input
              type="text"
              value={options.lessonTitle || ''}
              onChange={(e) => onUpdateOptions((p) => ({ ...p, lessonTitle: e.target.value }))}
              placeholder={
                isBookScope
                  ? 'Напр.: 6 уроків — основні розділи'
                  : 'Напр.: Звичайні дроби або Закон Ома'
              }
              className="input-field py-1 text-xs w-full"
            />
          </label>
          <label className="space-y-1 font-bold">
            <span className="text-[var(--text-muted)] block">Назва книги / курсу (необов’язково):</span>
            <input
              type="text"
              value={options.bookTitle || ''}
              onChange={(e) => onUpdateOptions((p) => ({ ...p, bookTitle: e.target.value }))}
              placeholder={
                options.subject === 'custom'
                  ? 'Введіть назву вашої книги чи курсу...'
                  : 'Напр.: Математика 5 кл.'
              }
              className="input-field py-1 text-xs w-full"
            />
          </label>
          <label className="space-y-1 font-bold">
            <span className="text-[var(--text-muted)] block">Автор / джерело (необов’язково):</span>
            <input
              type="text"
              list="prompt-author-presets"
              value={options.authorLabel || ''}
              onChange={(e) => onUpdateOptions((p) => ({ ...p, authorLabel: e.target.value }))}
              placeholder="Прізвище автора або власний курс..."
              className="input-field py-1 text-xs w-full"
            />
            <datalist id="prompt-author-presets">
              {AUTHOR_PUBLISHER_PRESETS.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </label>
        </div>
      )}
    </div>
  );
};
