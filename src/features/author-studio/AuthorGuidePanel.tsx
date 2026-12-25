import React, { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { RichBlockText } from '../../components/ui/RichBlockText';
import {
  EducationDomainId,
  getSubjectsGroupedByDomain,
} from '../../core/curriculum/educationSubjectCatalog';
import {
  GUIDE_WIDGET_EXAMPLES,
  SUBJECT_FILTERS,
  SubjectFilterId,
  YAML_PATTERNS,
  matchesGuideSubjectFilter,
} from './presets/authorGuideCatalog';
import {
  GRADE_BAND_OPTIONS,
  GradeBandId,
  WIDGET_TAG_SPECS,
  gradeIdToBand,
  normalizePromptSubject,
} from './presets/promptTagRegistry';

interface AuthorGuidePanelProps {
  onCopySnippet: (snippet: string) => void;
  onInsertIntoEditor?: (snippet: string) => void;
  initialGradeId?: string;
  initialSubjectCategory?: string;
  initialSubjectDomain?: EducationDomainId;
}

const WIDGET_META_BY_ID = new Map(WIDGET_TAG_SPECS.map((w) => [w.id, w]));

const PATTERN_GRADE_BANDS: Record<string, GradeBandId[]> = {
  '1.': ['5-6', '7-9', '10-12'],
  '2.': ['5-6', '7-9', '10-12'],
  '3.': ['1-4', '5-6', '7-9'],
  '4.': ['1-4', '5-6', '7-9', '10-12'],
  '5.': ['5-6', '7-9'],
  '6.': ['1-4', '5-6', '7-9', '10-12'],
  '7.': ['1-4', '5-6', '7-9'],
  '8.': ['5-6', '7-9', '10-12'],
};

export const AuthorGuidePanel: React.FC<AuthorGuidePanelProps> = ({
  onCopySnippet,
  onInsertIntoEditor,
  initialGradeId,
  initialSubjectCategory,
  initialSubjectDomain,
}) => {
  const [gradeFilter, setGradeFilter] = useState<'all' | GradeBandId>(() =>
    initialGradeId ? gradeIdToBand(initialGradeId) : 'all'
  );
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilterId>(() => {
    const norm = normalizePromptSubject(initialSubjectCategory);
    return SUBJECT_FILTERS.some((s) => s.id === norm) ? (norm as SubjectFilterId) : 'all';
  });
  const [searchQuery, setSearchQuery] = useState('');

  const groupedDomains = useMemo(() => getSubjectsGroupedByDomain(), []);

  const filteredWidgets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GUIDE_WIDGET_EXAMPLES.filter((item) => {
      const regMeta = WIDGET_META_BY_ID.get(item.id);
      const matchesGrade =
        gradeFilter === 'all' || !regMeta || regMeta.gradeBands.includes(gradeFilter);
      const matchesSubject = matchesGuideSubjectFilter(
        item.subjects,
        subjectFilter,
        initialSubjectDomain
      );
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.snippet.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q);
      return matchesGrade && matchesSubject && matchesSearch;
    });
  }, [gradeFilter, subjectFilter, initialSubjectDomain, searchQuery]);

  const filteredPatterns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return YAML_PATTERNS.filter((item) => {
      const prefix = item.title.slice(0, 2);
      const allowedGrades = PATTERN_GRADE_BANDS[prefix];
      const matchesGrade =
        gradeFilter === 'all' || !allowedGrades || allowedGrades.includes(gradeFilter);
      const matchesSubject = matchesGuideSubjectFilter(
        item.subjects,
        subjectFilter,
        initialSubjectDomain
      );
      const matchesSearch =
        !q || item.title.toLowerCase().includes(q) || item.code.toLowerCase().includes(q);
      return matchesGrade && matchesSubject && matchesSearch;
    });
  }, [gradeFilter, subjectFilter, initialSubjectDomain, searchQuery]);

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[var(--primary-dark)]">
              📖 Інтерактивний довідник автора ({GUIDE_WIDGET_EXAMPLES.length} віджетів + синтаксис)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Кожен приклад рендериться наживо через реальний рушій. Оберіть вікову ланку та предмет, щоб бачити лише доречні для уроку теги.
            </p>
          </div>
        </div>

        {/* Grade Band Filter */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1">Клас:</span>
          <Button
            type="button"
            variant={gradeFilter === 'all' ? 'accent' : 'outline'}
            size="sm"
            onClick={() => setGradeFilter('all')}
          >
            Усі класи
          </Button>
          {GRADE_BAND_OPTIONS.map((gb) => (
            <Button
              key={gb.id}
              type="button"
              variant={gradeFilter === gb.id ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setGradeFilter(gb.id)}
            >
              {gb.label}
            </Button>
          ))}
        </div>

        {/* Subject & Search Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
          <div>
            <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">
              Предмет (система освіти):
            </label>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value as SubjectFilterId)}
              className="input-field py-1.5 text-xs w-full"
            >
              <option value="all">Усі предмети</option>
              {groupedDomains.map((grp) => (
                <optgroup key={grp.domain.id} label={grp.domain.label}>
                  {grp.subjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.icon} {subj.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Пошук віджета або тегу (наприклад: circuit, vars, venn)..."
              className="input-field py-1.5 text-xs flex-1 min-w-0"
            />
            {searchQuery && (
              <Button type="button" variant="outline" size="sm" onClick={() => setSearchQuery('')}>
                Очистити
              </Button>
            )}
          </div>
        </div>

        <details className="p-2.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-xs">
          <summary className="cursor-pointer font-extrabold text-[var(--primary-dark)] select-none">
            📐 Пам’ятка форматування для автора (екран + друк у PDF / EPUB)
          </summary>
          <ul className="mt-2 space-y-1 list-disc pl-5 text-[11px] leading-relaxed text-[var(--text)]">
            <li>
              <strong>Структура без сирого HTML:</strong> використовуйте лише типові YAML-блоки та інлайн-теги{' '}
              <code className="code-inline">{'{{віджет:...}}'}</code> / <code className="code-inline">{'[[маркер:...]]'}</code> — при експорті у PDF/EPUB вони автоматично розгортаються у окремі картки.
            </li>
            <li>
              <strong>Формули й дроби:</strong> записуйте у <code className="code-inline">{'$c^2 = a^2 + b^2$'}</code> або <code className="code-inline">{'$\\frac{3}{4}$'}</code> — застосунок рендерить їх через KaTeX, а PDF/EPUB перетворює на чіткі друковані формули.
            </li>
            <li>
              <strong>Рівномірні тести:</strong> робіть варіанти відповідей стислими й приблизно однаковими за довжиною — тоді у PDF та книзі вони вирівнюються у компактні 2 колонки.
            </li>
            <li>
              <strong>Промт для ШІ:</strong> у вкладці імпорту (<code className="code-inline">📥 Імпорт → Конструктор промтів</code>) є генератор інструкцій для ШІ: він просить строгий <strong>JSON</strong> (менше помилок розмітки), а комбайн автоматично конвертує його у <strong>YAML</strong>.
            </li>
          </ul>
        </details>
      </div>

      {(subjectFilter === 'all' || subjectFilter === 'ukrainian' || subjectFilter === 'history') && (
        <div className="card space-y-3">
          <h3 className="text-sm font-extrabold text-[var(--primary-dark)]">
            ✍️ Гуманітарні маркери розмітки (подвійне кодування для Ч/Б)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {gradeFilter !== '1-4' && (
              <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2">
                <strong className="block text-[var(--primary-dark)]">Синтаксичні члени речення (5–12 кл.):</strong>
                <div className="leading-loose">
                  <RichBlockText text="[[attr:Ясний]] [[subj:місяць]] [[adv:тихо]] [[pred:освітлював]] [[obj:берег]]." />
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] pt-1">
                  <li className="flex items-center gap-1.5">
                    <span className="syntax-preview-chip" aria-hidden="true">
                      <span className="sem-subj inline-block min-w-[24px] h-[11px]" />
                    </span>
                    <span>
                      <strong>Підмет</strong> — 1 лінія (<code className="font-mono">───</code>)
                    </span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="syntax-preview-chip" aria-hidden="true">
                      <span className="sem-pred inline-block min-w-[24px] h-[11px]" />
                    </span>
                    <span>
                      <strong>Присудок</strong> — 2 лінії (<code className="font-mono">═══</code>)
                    </span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="syntax-preview-chip" aria-hidden="true">
                      <span className="sem-attr inline-block min-w-[24px] h-[11px]" />
                    </span>
                    <span>
                      <strong>Означення</strong> — хвиляста (<code className="font-mono">〰</code>)
                    </span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="syntax-preview-chip" aria-hidden="true">
                      <span className="sem-obj inline-block min-w-[24px] h-[11px]" />
                    </span>
                    <span>
                      <strong>Додаток</strong> — пунктир (<code className="font-mono">- - -</code>)
                    </span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="syntax-preview-chip" aria-hidden="true">
                      <span className="sem-adv inline-block min-w-[24px] h-[11px]" />
                    </span>
                    <span>
                      <strong>Обставина</strong> — штрихпунктир (<code className="font-mono">─·─·</code>)
                    </span>
                  </li>
                </ul>
                <code className="block text-[11px] font-mono bg-[var(--surface)] p-2 rounded border border-[var(--border)]">
                  {'[[attr:...]] [[subj:...]] [[adv:...]] [[pred:...]] [[obj:...]]'}
                </code>
              </div>
            )}

            <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2">
              <strong className="block text-[var(--primary-dark)]">Орфограми, морфеми, цитати, тези та винятки:</strong>
              <div className="space-y-1.5 leading-relaxed">
                <div>
                  <RichBlockText text="Орфограма: [[ortho:з[е/и]лений]] · Морфеми: [[morpheme:prefix:при|root:клад|suffix:н|ending:ий]]" />
                </div>
                <div>
                  <RichBlockText text="[[quote:Мудрість приходить із досвідом.]]" />
                </div>
                <div>
                  <RichBlockText text="[[thesis:Головна ідея уроку]] [[law_warn:Виняток із правила!]]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-extrabold text-[var(--primary-dark)] px-1">
          📊 Жива галерея інлайн-віджетів (показано {filteredWidgets.length} із {GUIDE_WIDGET_EXAMPLES.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
          {filteredWidgets.map((item) => {
            const regMeta = WIDGET_META_BY_ID.get(item.id);
            return (
              <div key={item.id} className="card space-y-2.5 flex flex-col justify-between min-w-0 overflow-hidden">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0 space-y-0.5">
                      <strong className="text-xs font-extrabold text-[var(--primary-dark)] block break-words">
                        {item.title}
                      </strong>
                      {regMeta && (
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          Класи: {regMeta.gradeBands.join(', ')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1 max-w-full">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onCopySnippet(item.snippet)}
                      >
                        📋 Копіювати
                      </Button>
                      {onInsertIntoEditor && (
                        <Button
                          type="button"
                          variant="accent"
                          size="sm"
                          onClick={() => onInsertIntoEditor(item.snippet)}
                        >
                          + У редактор
                        </Button>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">{item.notes}</p>

                  <div className="p-2.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] min-w-0 overflow-hidden">
                    <RichBlockText
                      text={item.snippet}
                      interactiveWidgets={true}
                      resetSignal={`guide_${item.id}`}
                    />
                  </div>
                </div>

                <code className="block text-[11px] font-mono bg-[var(--surface)] px-2.5 py-1.5 rounded border border-[var(--border)] break-all">
                  {item.snippet}
                </code>
              </div>
            );
          })}
        </div>
      </div>

      {filteredPatterns.length > 0 && (
        <div className="card space-y-3">
          <h3 className="text-sm font-extrabold text-[var(--primary-dark)]">
            🧩 Готові YAML-шаблони ключових механік
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
            {filteredPatterns.map((pat) => (
              <div
                key={pat.title}
                className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[var(--primary-dark)]">{pat.title}</strong>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onCopySnippet(pat.code)}
                  >
                    📋 YAML
                  </Button>
                </div>
                <pre className="text-[11px] font-mono bg-[var(--surface)] p-2.5 rounded border border-[var(--border)] overflow-x-auto leading-relaxed">
                  {pat.code}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
