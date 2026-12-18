import React from 'react';
import {
  AUTHOR_PUBLISHER_PRESETS,
  EDUCATION_DOMAINS,
  EDUCATION_DOMAIN_ORDER,
  EducationDomainId,
  getSubjectsGroupedByDomain,
} from '../../core/curriculum/educationSubjectCatalog';
import {
  GRADE_BAND_OPTIONS,
  GradeBandId,
  PromptSubjectId,
} from '../author-studio/presets/promptTagRegistry';
import {
  PEDAGOGICAL_FOCUS_OPTIONS,
  PedagogicalFocusId,
  PromptComposeOptions,
} from '../author-studio/presets/promptSpecComposer';

interface PromptContextSelectorsProps {
  options: PromptComposeOptions;
  onUpdateOptions: (updater: (prev: PromptComposeOptions) => PromptComposeOptions) => void;
}

export const PromptContextSelectors: React.FC<PromptContextSelectorsProps> = ({
  options,
  onUpdateOptions,
}) => {
  const groupedDomains = React.useMemo(() => getSubjectsGroupedByDomain(), []);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
        <label className="space-y-1 font-bold min-w-0">
          <span className="text-[var(--text-muted)] block">Вікова ланка (Клас):</span>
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

        <label className="space-y-1 font-bold min-w-0">
          <span className="text-[var(--text-muted)] block">Предмет / напрям:</span>
          <select
            value={options.subject}
            onChange={(e) =>
              onUpdateOptions((prev) => ({
                ...prev,
                subject: e.target.value as PromptSubjectId,
              }))
            }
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
            <optgroup label="Особливе">
              <option value="custom">✨ Власний предмет / авторський курс</option>
              <option value="all">Усі предмети разом</option>
            </optgroup>
          </select>
        </label>

        <label className="space-y-1 font-bold min-w-0">
          <span className="text-[var(--text-muted)] block">Мета / формат подачі:</span>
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
      </div>

      {options.subject === 'custom' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
          <label className="space-y-1 font-bold">
            <span className="text-[var(--text-muted)] block">Назва вашого предмета:</span>
            <input
              type="text"
              value={options.customSubjectLabel || ''}
              onChange={(e) =>
                onUpdateOptions((prev) => ({ ...prev, customSubjectLabel: e.target.value }))
              }
              placeholder="Напр.: Логіка, Підготовка до НМТ, Польська мова..."
              className="input-field py-1 text-xs w-full"
            />
          </label>
          <label className="space-y-1 font-bold">
            <span className="text-[var(--text-muted)] block">
              Освітня галузь (підкаже доречні тренажери й схеми):
            </span>
            <select
              value={options.subjectDomain || 'math'}
              onChange={(e) =>
                onUpdateOptions((prev) => ({
                  ...prev,
                  subjectDomain: e.target.value as EducationDomainId,
                }))
              }
              className="input-field py-1 text-xs w-full"
            >
              {EDUCATION_DOMAIN_ORDER.map((domId) => (
                <option key={domId} value={domId}>
                  {EDUCATION_DOMAINS[domId].label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
        <label className="space-y-1 font-bold">
          <span className="text-[var(--text-muted)] block">Тема уроку (опційно):</span>
          <input
            type="text"
            value={options.lessonTitle || ''}
            onChange={(e) => onUpdateOptions((p) => ({ ...p, lessonTitle: e.target.value }))}
            placeholder="Напр.: Звичайні дроби або Закон Ома"
            className="input-field py-1 text-xs w-full"
          />
        </label>
        <label className="space-y-1 font-bold">
          <span className="text-[var(--text-muted)] block">Підручник / книга:</span>
          <input
            type="text"
            value={options.bookTitle || ''}
            onChange={(e) => onUpdateOptions((p) => ({ ...p, bookTitle: e.target.value }))}
            placeholder="Напр.: Математика 5 кл."
            className="input-field py-1 text-xs w-full"
          />
        </label>
        <label className="space-y-1 font-bold">
          <span className="text-[var(--text-muted)] block">Автор / видавництво:</span>
          <input
            type="text"
            list="prompt-author-presets"
            value={options.authorLabel || ''}
            onChange={(e) => onUpdateOptions((p) => ({ ...p, authorLabel: e.target.value }))}
            placeholder="Напр.: Мерзляк, Істер, Власний..."
            className="input-field py-1 text-xs w-full"
          />
          <datalist id="prompt-author-presets">
            {AUTHOR_PUBLISHER_PRESETS.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </label>
      </div>
    </div>
  );
};
