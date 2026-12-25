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
  CURRICULUM_PROFILE_OPTIONS,
  CurriculumProfileId,
  GRADE_BAND_OPTIONS,
  GRADE_NUMBER_OPTIONS,
  PromptSubjectId,
  gradeNumberToBand,
} from '../author-studio/presets/promptTagRegistry';
import {
  PEDAGOGICAL_FOCUS_OPTIONS,
  PedagogicalFocusId,
  PromptComposeOptions,
  PromptScopeMode,
  getRecommendedScopePatch,
} from '../author-studio/presets/promptSpecComposer';

interface PromptContextSelectorsProps {
  options: PromptComposeOptions;
  hideDestinationMetaFields?: boolean;
  onScopeChanged?: (nextScope: PromptScopeMode) => void;
  onUpdateOptions: (updater: (prev: PromptComposeOptions) => PromptComposeOptions) => void;
}

export const PromptContextSelectors: React.FC<PromptContextSelectorsProps> = ({
  options,
  hideDestinationMetaFields = false,
  onScopeChanged,
  onUpdateOptions,
}) => {
  const groupedDomains = React.useMemo(() => getSubjectsGroupedByDomain(), []);
  const scope: PromptScopeMode = options.promptScope || 'lesson';
  const isBookScope = scope === 'book';

  const currentExactGrade =
    options.exactGrade ||
    (options.gradeBand === '1-4'
      ? 2
      : options.gradeBand === '7-9'
      ? 8
      : options.gradeBand === '10-12'
      ? 10
      : 5);

  const activeBandMeta =
    GRADE_BAND_OPTIONS.find((g) => g.id === options.gradeBand) || GRADE_BAND_OPTIONS[1];

  const activeProfiles: CurriculumProfileId[] =
    options.curriculumProfiles && options.curriculumProfiles.length > 0
      ? options.curriculumProfiles
      : [options.curriculumProfile || 'standard'];

  const toggleProfile = (profileId: CurriculumProfileId) => {
    onUpdateOptions((prev) => {
      const current: CurriculumProfileId[] =
        prev.curriculumProfiles && prev.curriculumProfiles.length > 0
          ? prev.curriculumProfiles
          : [prev.curriculumProfile || 'standard'];
      const exists = current.includes(profileId);
      const next: CurriculumProfileId[] = exists
        ? current.length > 1
          ? current.filter((p) => p !== profileId)
          : current
        : [...current, profileId];
      return {
        ...prev,
        curriculumProfiles: next,
        curriculumProfile: next[0] || 'standard',
      };
    });
  };

  const handleScopeChange = (nextScope: PromptScopeMode) => {
    onUpdateOptions((prev) => {
      if ((prev.promptScope || 'lesson') === nextScope) return prev;
      return {
        ...prev,
        ...getRecommendedScopePatch(nextScope),
        // Preserve user's selected engines, combined profiles, and ambient picks
        selectedEngineIds: prev.selectedEngineIds,
        curriculumProfiles: prev.curriculumProfiles,
        preferredAmbientPresetIds: prev.preferredAmbientPresetIds,
        // Do not carry an individual lesson title into a whole-book prompt automatically
        lessonTitle: nextScope === 'book' ? '' : prev.lessonTitle,
      };
    });
    onScopeChanged?.(nextScope);
  };

  const handleSubjectChange = (nextSubject: PromptSubjectId) => {
    onUpdateOptions((prev) => {
      if (prev.subject === nextSubject) return prev;

      if (nextSubject === 'custom') {
        return {
          ...prev,
          subject: 'custom',
          subjectDomain: 'custom',
          bookTitle: '',
          lessonTitle: '',
        };
      }

      const found = findEducationSubject(nextSubject);
      return {
        ...prev,
        subject: nextSubject,
        customSubjectLabel: '',
        subjectDomain: found?.domain || 'custom',
        // Always clear previous lesson/book context when switching subjects to prevent leaking old topics
        bookTitle: '',
        lessonTitle: '',
      };
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <span className="font-bold text-[var(--text-muted)]">Масштаб матеріалу:</span>
          {[
            { id: 'lesson' as const, label: '📄 Один урок' },
            { id: 'book' as const, label: '📚 Ціла книга / курс (серія уроків)' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleScopeChange(item.id)}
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
        <span className="text-[10px] text-[var(--text-muted)]">
          {isBookScope
            ? 'Увімкнено структурні секції 1–6 нижче — комбінуйте модулі без скидання масштабу'
            : 'Компактний набір для окремого уроку (будь-який модуль можна додати вручну)'}
        </span>
      </div>

      <div
        className={`grid grid-cols-1 ${
          hideDestinationMetaFields ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
        } gap-2 text-[11px]`}
      >
        {!hideDestinationMetaFields && (
          <label className="space-y-1 font-bold min-w-0">
            <span className="text-[var(--text-muted)] block">
              Клас <span className="font-normal">(група {activeBandMeta.label})</span>:
            </span>
            <select
              value={currentExactGrade}
              onChange={(e) => {
                const num = Number(e.target.value);
                onUpdateOptions((prev) => ({
                  ...prev,
                  exactGrade: num,
                  gradeBand: gradeNumberToBand(num),
                }));
              }}
              className="input-field py-1 text-xs w-full"
            >
              {GRADE_NUMBER_OPTIONS.map((num) => (
                <option key={num} value={num}>
                  {num} клас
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

      {/* Combinable Learning Profiles (multi-select for holistic book or lesson planning) */}
      {!hideDestinationMetaFields && (
        <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] space-y-1.5 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-bold text-[var(--text-muted)]">
              Профілі навчання (можна комбінувати декілька):
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              Обрано: {activeProfiles.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {CURRICULUM_PROFILE_OPTIONS.map((p) => {
              const checked = activeProfiles.includes(p.id);
              return (
                <label
                  key={p.id}
                  title={p.promptHint}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] border text-[11px] font-semibold cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[var(--hl-bg)] border-[var(--primary)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleProfile(p.id)}
                  />
                  <span>{p.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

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
