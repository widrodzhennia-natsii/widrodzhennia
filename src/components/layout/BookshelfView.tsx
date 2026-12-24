import React, { Suspense, useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { SubjectConfig } from '../../curriculum/types';
import { aggregateSubjectAttribution } from '../../core/curriculum/attributionHelper';
import { QuickToolsStrip } from './QuickToolsStrip';
import { resolveSubjectShelfIcon, resolveSubjectShelfStyle } from './subjectShelfStyle';

import { LazyModalErrorBoundary, lazyWithRetry } from '../ui/LazyBoundary';
import { CalmLoader } from '../ui/CalmLoader';

const LessonBookExportModal = lazyWithRetry(() =>
  import('../../features/export/LessonBookExportModal').then((m) => ({
    default: m.LessonBookExportModal,
  }))
);
const BookAttributionModal = lazyWithRetry(() =>
  import('../../features/curriculum/BookAttributionModal').then((m) => ({
    default: m.BookAttributionModal,
  }))
);
import { composeDescriptiveBookTitle } from '../../features/export/exportDataLoader';

interface BookshelfViewProps {
  selectedGradeId: string;
  onBackToDoors: () => void;
  onOpenSubject: (subjectId: string) => void;
  onOpenYamlImporter?: () => void;
}

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  selectedGradeId,
  onBackToDoors,
  onOpenSubject,
  onOpenYamlImporter,
}) => {
  const [refreshKey, setRefreshKey] = useState(0);
  const [exportSubjectTarget, setExportSubjectTarget] = useState<{ id: string; title: string } | null>(null);
  const [attributionTarget, setAttributionTarget] = useState<SubjectConfig | null>(null);

  useEffect(() => {
    const handleStorageChange = () => setRefreshKey((prev) => prev + 1);
    window.addEventListener('nush_storage_change', handleStorageChange);
    return () => window.removeEventListener('nush_storage_change', handleStorageChange);
  }, []);

  const grades = ContentLoaderService.getGrades();
  const grade = grades.find((g) => g.id === selectedGradeId) || grades[4] || grades[0];

  return (
    <div key={refreshKey} className="space-y-4 max-w-[960px] w-full min-w-0 mx-auto py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" size="sm" onClick={onBackToDoors} className="text-xs font-bold min-h-[40px] sm:min-h-0">
          ← До вибору класу
        </Button>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-extrabold text-[var(--color-primary-dark)] mr-1">
            🚪 {grade.name}
          </span>
          <QuickToolsStrip
            surface="bookshelf"
            useShortLabels
            onOpenAuthorStudio={onOpenYamlImporter}
          />
        </div>
      </div>

      <Card title={`📚 Навчальна полиця (${grade.gradeNumber} клас)`}>
        <p className="text-xs text-[var(--color-muted)] mb-3 leading-relaxed font-medium">
          Оберіть предмет для навчання або додайте власні навчальні матеріали.
        </p>

        {grade.subjects.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mt-2">
            {grade.subjects.map((subject) => {
              const icon = resolveSubjectShelfIcon(subject);
              const chaptersCount = Math.max(
                subject.chapters ? subject.chapters.length : 0,
                subject.plannedChapterCount || 0
              );
              const subjectCategoryTitle = ContentLoaderService.getSubjectCategoryName(
                subject.subjectCategory || subject.id,
                subject.subjectDomain
              );
              const isSeparateCourseTitle =
                subject.name.trim().toLowerCase() !== subjectCategoryTitle.trim().toLowerCase();
              const attrInfo = aggregateSubjectAttribution(subject);

              return (
                <div
                  key={subject.id}
                  style={resolveSubjectShelfStyle(subject)}
                  className="border-2 rounded-[var(--radius-md)] p-4 flex flex-col justify-between transition-all duration-150 hover:shadow-md"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-11 h-11 rounded-xl bg-[var(--color-surface)] shadow-xs border border-[var(--color-border)] flex items-center justify-center text-2xl shrink-0">
                        {icon}
                      </div>

                      <div className="flex items-center gap-1.5 text-right text-[11px] font-bold text-[var(--color-muted)] leading-snug">
                        <span className="tabular-nums">
                          {chaptersCount > 0 ? `${chaptersCount} тем(и)` : 'Матеріали неповні'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAttributionTarget(subject);
                          }}
                          aria-label={`Інформація про авторів, ШІ та ліцензію книги «${subject.name}»`}
                          title="Про книгу: автори, участь ШІ, ліцензія та співавторство"
                          className="min-h-[34px] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] text-[var(--color-primary-dark)] font-extrabold text-[11px] flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                        >
                          <span aria-hidden="true">ℹ️</span>
                          <span>Інфо</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--color-primary-dark)]">
                        Предмет: {subjectCategoryTitle}
                      </div>

                      {isSeparateCourseTitle ? (
                        <h3 className="font-extrabold text-sm text-[var(--color-text)] leading-snug">
                          {subject.name}
                        </h3>
                      ) : (
                        <h3 className="font-extrabold text-sm text-[var(--color-text)] leading-snug">
                          {subjectCategoryTitle}
                        </h3>
                      )}

                      <div className="text-[11px] font-semibold text-[var(--color-muted)]">
                        {attrInfo.courseAuthorDisplay}
                        {attrInfo.compactBannerBadge ? ` · ${attrInfo.compactBannerBadge}` : ''}
                      </div>

                      <div
                        className="text-[11px] font-bold flex items-center gap-1"
                        style={{
                          color: attrInfo.verification.meta.isWarning
                            ? 'var(--color-warning-text)'
                            : 'var(--color-success-text)',
                        }}
                        title={attrInfo.verification.meta.summary}
                      >
                        <span aria-hidden="true">{attrInfo.verification.meta.icon}</span>
                        <span>{attrInfo.verification.meta.shortLabel}</span>
                        {attrInfo.verification.meta.isWarning && (
                          <span className="font-normal opacity-90">· можливі неточності</span>
                        )}
                      </div>

                      <p className="text-xs text-[var(--color-muted)] line-clamp-2 pt-1 leading-relaxed">
                        {subject.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 mt-3 border-t border-[var(--color-border)] flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onOpenSubject(subject.id)}
                      className="flex-1 min-w-[140px] text-xs font-bold"
                    >
                      📖 Відкрити предмет
                    </Button>
                    {chaptersCount > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setExportSubjectTarget({
                            id: subject.id,
                            title: composeDescriptiveBookTitle({
                              subjectCategoryName: subjectCategoryTitle,
                              subjectName: subject.name,
                              gradeLabel: `${grade.gradeNumber} клас`,
                              isCustom: subject.isCustom,
                            }).bookTitle,
                          })
                        }
                        className="text-xs font-bold"
                        title="Експортувати всю книгу предмета у PDF, HTML або Markdown"
                      >
                        📥 Книга
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 bg-[var(--color-bg)] text-center rounded-[var(--radius-md)] space-y-2 border border-[var(--color-border)]">
            <span className="text-2xl block">📭</span>
            <h4 className="font-bold text-sm text-[var(--color-text)]">
              Для {grade.gradeNumber} класу навчальні матеріали ще відсутні
            </h4>
            <p className="text-xs text-[var(--color-muted)] max-w-md mx-auto">
              Учителі та батьки можуть створити або імпортувати уроки у захищеній Майстерні уроків.
            </p>
            {onOpenYamlImporter && (
              <Button variant="accent" size="sm" onClick={onOpenYamlImporter} className="text-xs font-bold mt-1">
                🔐 Відкрити Майстерню уроків
              </Button>
            )}
          </div>
        )}
      </Card>

      {exportSubjectTarget && (
        <LazyModalErrorBoundary
          mode="modal"
          fallbackTitle="Не вдалося відкрити експорт книги"
          onDismiss={() => setExportSubjectTarget(null)}
        >
          <Suspense fallback={<CalmLoader mode="overlay" label="Відкриваємо експорт книги…" />}>
            <LessonBookExportModal
              isOpen={true}
              onClose={() => setExportSubjectTarget(null)}
              defaultScope="book"
              subjectId={exportSubjectTarget.id}
              gradeId={selectedGradeId}
              subjectTitle={exportSubjectTarget.title}
            />
          </Suspense>
        </LazyModalErrorBoundary>
      )}

      {attributionTarget && (
        <LazyModalErrorBoundary
          mode="modal"
          fallbackTitle="Не вдалося відкрити відомості про книгу"
          onDismiss={() => setAttributionTarget(null)}
        >
          <Suspense fallback={<CalmLoader mode="overlay" label="Відкриваємо відомості про книгу…" />}>
            <BookAttributionModal
              subject={attributionTarget}
              isOpen={true}
              onClose={() => setAttributionTarget(null)}
            />
          </Suspense>
        </LazyModalErrorBoundary>
      )}
    </div>
  );
};
