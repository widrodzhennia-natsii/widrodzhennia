import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { WorldMapView } from './WorldMapView';
import { ClassicTopicListView } from './ClassicTopicListView';
import { SubjectViewMode } from '../../app/appTypes';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useMasteryStore } from '../../core/state/useMasteryStore';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useSolutionLogStore } from '../../core/state/useSolutionLogStore';
import { normalizeSubjectKey } from '../../core/pedagogy/conceptMasteryEngine';
import {
  ChapterMasteryRecommendation,
  getChapterMasterySummary,
} from '../../core/pedagogy/chapterMasterySummary';
import { SubjectStaticBackdrop } from '../canvas/SubjectStaticBackdrop';
import { LazyModalErrorBoundary, lazyWithRetry } from '../ui/LazyBoundary';
import { CalmLoader } from '../ui/CalmLoader';

const LessonBookExportModal = lazyWithRetry(() =>
  import('../../features/export/LessonBookExportModal').then((m) => ({
    default: m.LessonBookExportModal,
  }))
);
import { composeDescriptiveBookTitle } from '../../features/export/exportDataLoader';
const SubjectDiagnosticCheckIn = lazyWithRetry(() =>
  import('../../features/question-bank/SubjectDiagnosticCheckIn').then((m) => ({
    default: m.SubjectDiagnosticCheckIn,
  }))
);
const MultidimGrowthCard = lazyWithRetry(() =>
  import('../../features/analytics/MultidimGrowthCard').then((m) => ({
    default: m.MultidimGrowthCard,
  }))
);
const SubjectKeepsakesShelf = lazyWithRetry(() =>
  import('../../features/keepsakes/SubjectKeepsakesShelf').then((m) => ({
    default: m.SubjectKeepsakesShelf,
  }))
);
const BookAttributionModal = lazyWithRetry(() =>
  import('../../features/curriculum/BookAttributionModal').then((m) => ({
    default: m.BookAttributionModal,
  }))
);
import { useSessionStore } from '../../core/state/useSessionStore';
import { aggregateSubjectAttribution } from '../../core/curriculum/attributionHelper';

interface SubjectHubViewProps {
  selectedGradeId: string;
  selectedSubjectId: string;
  viewMode: SubjectViewMode;
  currentChapterIndex: number;
  onToggleViewMode: (mode?: SubjectViewMode) => void;
  onBackToBookshelf: () => void;
  onSelectChapter: (index: number) => void;
  onSelectChapterPractice: (index: number) => void;
  onOpenYamlImporter: () => void;
  onOpenQuestionBank?: () => void;
}

export const SubjectHubView: React.FC<SubjectHubViewProps> = ({
  selectedGradeId,
  selectedSubjectId,
  viewMode,
  currentChapterIndex,
  onToggleViewMode,
  onBackToBookshelf,
  onSelectChapter,
  onSelectChapterPractice,
  onOpenYamlImporter,
  onOpenQuestionBank,
}) => {
  const profile = useProfileStore((s) => s.profile);
  const conceptMastery = useMasteryStore((s) => s.conceptMastery);
  const hydrated = useMasteryStore((s) => s.hydrated);
  const hydrationStatus = useMasteryStore((s) => s.hydrationStatus);
  const hydrationError = useMasteryStore((s) => s.hydrationError);
  const hydrateMastery = useMasteryStore((s) => s.hydrateMastery);
  const retryHydration = useMasteryStore((s) => s.retryHydration);
  const requestOpenFeed = useMicroFeedStore((s) => s.requestOpenFeed);
  const openKeepsakesHall = useSessionStore((s) => s.openKeepsakesHall);
  const [isDiagnosticOpen, setIsDiagnosticOpen] = useState(false);
  const [dismissDiagBanner, setDismissDiagBanner] = useState(false);
  const [isBookExportOpen, setIsBookExportOpen] = useState(false);
  const [isAttributionOpen, setIsAttributionOpen] = useState(false);
  const [showGrowthCard, setShowGrowthCard] = useState(false);

  useEffect(() => {
    void hydrateMastery();
  }, [hydrateMastery]);

  const grades = ContentLoaderService.getGrades();
  const currentGrade = grades.find((g) => g.id === selectedGradeId);
  const subject = ContentLoaderService.getSubjectById(selectedSubjectId, selectedGradeId);
  const chapters = ContentLoaderService.getChaptersForSubject(selectedSubjectId, selectedGradeId);
  const subjectKeepsakes = useMemo(
    () => ContentLoaderService.getKeepsakesForSubject(selectedSubjectId, selectedGradeId),
    [selectedSubjectId, selectedGradeId]
  );

  const normCategory = normalizeSubjectKey(subject?.subjectCategory || selectedSubjectId);
  const hasSubjectMastery = useMemo(
    () =>
      Object.values(conceptMastery).some(
        (m) => normalizeSubjectKey(m.subjectId) === normCategory
      ),
    [conceptMastery, normCategory]
  );

  const chapterRecommendations = useMemo(() => {
    const map: Record<string, ChapterMasteryRecommendation> = {};
    if (Object.keys(conceptMastery).length === 0) {
      return map;
    }
    chapters.forEach((ch) => {
      const pipeline = ContentLoaderService.getPipelineForChapter(ch.id, selectedSubjectId) || [];
      map[ch.id] = getChapterMasterySummary({
        chapterId: ch.id,
        subjectId: normCategory,
        pipeline,
        conceptMastery,
      }).recommendation;
    });
    return map;
  }, [chapters, selectedSubjectId, normCategory, conceptMastery]);

  const chapterIdsOrder = useMemo(() => chapters.map((c) => c.id), [chapters]);

  const subjectConceptIds = useMemo(() => {
    const ids = new Set<string>();
    chapters.forEach((ch) => {
      const pipeline = ContentLoaderService.getPipelineForChapter(ch.id, selectedSubjectId) || [];
      pipeline.forEach((step) => {
        const cid = (step as { conceptId?: unknown }).conceptId;
        if (typeof cid === 'string' && cid.trim()) {
          ids.add(cid.trim());
        }
      });
    });
    return Array.from(ids);
  }, [chapters, selectedSubjectId]);

  const gradeLabel = currentGrade ? currentGrade.name : 'Клас';
  const subjectCategoryName = ContentLoaderService.getSubjectCategoryName(
    subject?.subjectCategory || subject?.id,
    subject?.subjectDomain
  );
  const subjectTitle = subject ? subject.name : 'Навчальний предмет';
  const hasSeparateTitle = subjectTitle.trim().toLowerCase() !== subjectCategoryName.trim().toLowerCase();
  const subjectAttr = useMemo(
    () => (subject ? aggregateSubjectAttribution(subject, chapters) : undefined),
    [subject, chapters]
  );

  return (
    <div className="space-y-2.5 sm:space-y-3.5 max-w-[1020px] w-full min-w-0 mx-auto py-1 sm:py-2">
      <div className="relative overflow-hidden p-2 sm:p-3 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-xs space-y-2 min-w-0">
        <SubjectStaticBackdrop subjectKey={normCategory || selectedSubjectId} opacity={0.14} />
        {/* Row 1: Back, compact subject breadcrumb, and Map/Topics switcher */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs flex-prose-safe">
            <Button
              variant="outline"
              size="sm"
              onClick={onBackToBookshelf}
              aria-label="Повернутися до полиці предметів"
              title="Повернутися до полиці предметів"
              className="text-xs font-bold px-2 sm:px-2.5 py-1 shrink-0 !min-h-[34px] sm:!min-h-0"
            >
              <span>←</span>
              <span className="hidden sm:inline">До полиці</span>
            </Button>
            <div className="flex items-center gap-1 sm:gap-1.5 font-extrabold text-[var(--color-primary-dark)] min-w-0 truncate">
              <span className="shrink-0 text-[11px] sm:text-xs text-[var(--color-muted)] font-bold">
                {gradeLabel}
              </span>
              <span className="text-[var(--color-muted)] shrink-0" aria-hidden="true">·</span>
              <span className="truncate text-xs sm:text-sm">
                {subject?.iconName || '📘'} {hasSeparateTitle ? `${subjectCategoryName} — ${subjectTitle}` : subjectCategoryName}
              </span>
              {subject?.authorLabel && (
                <span className="hidden lg:inline font-semibold text-[var(--color-muted)] text-xs shrink-0">
                  ({subject.authorLabel})
                </span>
              )}
              {subject && subjectAttr && (
                <button
                  type="button"
                  onClick={() => setIsAttributionOpen(true)}
                  aria-label="Інформація про авторів, участь ШІ, статус перевірки та ліцензію курсу"
                  title={`${subjectAttr.verification.meta.title} — натисніть для деталей`}
                  className="min-h-[28px] px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                  style={{
                    color: subjectAttr.verification.meta.isWarning
                      ? 'var(--color-warning-text)'
                      : 'var(--color-success-text)',
                  }}
                >
                  <span aria-hidden="true">{subjectAttr.verification.meta.icon}</span>
                  <span className="hidden md:inline">{subjectAttr.verification.meta.shortLabel}</span>
                </button>
              )}
            </div>
          </div>

          <div
            className="flex items-center gap-0.5 p-0.5 bg-[var(--color-bg)] rounded-[var(--radius-sm)] border border-[var(--color-border)] text-[11px] font-bold shrink-0"
            role="group"
            aria-label="Режим перегляду тем"
          >
            <button
              type="button"
              onClick={() => onToggleViewMode('map')}
              aria-pressed={viewMode === 'map'}
              title="Перегляд мапою"
              className={`px-2 sm:px-3 py-1 rounded-[calc(var(--radius-sm)-2px)] transition-all cursor-pointer flex items-center gap-1 ${
                viewMode === 'map'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-xs'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              <span aria-hidden="true">🗺️</span>
              <span>Мапа</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleViewMode('topic_list')}
              aria-pressed={viewMode === 'topic_list'}
              title="Перегляд списком тем"
              className={`px-2 sm:px-3 py-1 rounded-[calc(var(--radius-sm)-2px)] transition-all cursor-pointer flex items-center gap-1 ${
                viewMode === 'topic_list'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-xs'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              <span aria-hidden="true">📋</span>
              <span>Теми</span>
            </button>
          </div>
        </div>

        {/* Row 2: Compact icon action dock (wraps cleanly on narrow tablets and phones) */}
        <div
          className="relative z-10 flex flex-wrap items-center gap-1 sm:gap-1.5 pt-1.5 border-t border-[var(--color-border)] min-w-0"
          role="toolbar"
          aria-label="Інструменти книги предмета"
        >
          {chapters.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setIsBookExportOpen(true)}
                title="Експорт книги (PDF, EPUB, HTML)"
                aria-label="Експорт книги"
                className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] text-[var(--color-text)] font-bold text-[10px] sm:text-xs leading-tight cursor-pointer transition-colors min-w-0"
              >
                <span aria-hidden="true" className="text-sm sm:text-xs">📥</span>
                <span className="truncate max-w-full">Експорт</span>
              </button>
              <button
                type="button"
                onClick={() => setIsDiagnosticOpen(true)}
                title="Вхідний скринінг знань"
                aria-label="Вхідний скринінг знань"
                className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] text-[var(--color-text)] font-bold text-[10px] sm:text-xs leading-tight cursor-pointer transition-colors min-w-0"
              >
                <span aria-hidden="true" className="text-sm sm:text-xs">🧭</span>
                <span className="truncate max-w-full">Скринінг</span>
              </button>
            </>
          )}

          {onOpenQuestionBank && (
            <button
              type="button"
              onClick={onOpenQuestionBank}
              title="Банк задач предмета"
              aria-label="Банк задач"
              className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] text-[var(--color-text)] font-bold text-[10px] sm:text-xs leading-tight cursor-pointer transition-colors min-w-0"
            >
              <span aria-hidden="true" className="text-sm sm:text-xs">🧠</span>
              <span className="truncate max-w-full">Задачі</span>
            </button>
          )}

          {chapters.length > 0 && (
            <button
              type="button"
              onClick={() =>
                requestOpenFeed({
                  gradeIds: [selectedGradeId],
                  subjectIdFilter: selectedSubjectId,
                  focusMode: 'anchors_only',
                  previewLabel: subjectTitle,
                })
              }
              title="Зернята теми (мікрострічка повторення)"
              aria-label="Зернята теми"
              className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] text-[var(--color-text)] font-bold text-[10px] sm:text-xs leading-tight cursor-pointer transition-colors min-w-0"
            >
              <span aria-hidden="true" className="text-sm sm:text-xs">⚡</span>
              <span className="truncate max-w-full">Зернята</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              useSolutionLogStore.getState().openSolutionLog({
                subjectId: selectedSubjectId,
              })
            }
            title="Мій журнал вправ і розв’язаних задач предмета"
            aria-label="Журнал вправ"
            className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] text-[var(--color-text)] font-bold text-[10px] sm:text-xs leading-tight cursor-pointer transition-colors min-w-0"
          >
            <span aria-hidden="true" className="text-sm sm:text-xs">📜</span>
            <span className="truncate max-w-full">Журнал</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGrowthCard((v) => !v)}
            aria-pressed={showGrowthCard}
            title="Карта зростання і корисного залишку предмета"
            aria-label="Карта зростання"
            className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border font-bold text-[10px] sm:text-xs leading-tight cursor-pointer transition-colors min-w-0 ${
              showGrowthCard
                ? 'border-[var(--accent)] bg-[var(--hl-bg)] text-[var(--hl-text)]'
                : 'border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--accent)] text-[var(--color-text)]'
            }`}
          >
            <span aria-hidden="true" className="text-sm sm:text-xs">🌱</span>
            <span className="truncate max-w-full">Ріст</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAttributionOpen(true)}
            title="Авторство, участь ШІ, ліцензія та співавторство"
            aria-label="Про книгу та ліцензію"
            className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] text-[var(--color-text)] font-bold text-[10px] sm:text-xs leading-tight cursor-pointer transition-colors min-w-0"
          >
            <span aria-hidden="true" className="text-sm sm:text-xs">ℹ️</span>
            <span className="truncate max-w-full">Про курс</span>
          </button>

          <button
            type="button"
            onClick={onOpenYamlImporter}
            title="Майстерня уроків"
            aria-label="Майстерня уроків"
            className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)] hover:opacity-95 font-bold text-[10px] sm:text-xs leading-tight cursor-pointer transition-opacity min-w-0 sm:ml-auto"
          >
            <span aria-hidden="true" className="text-sm sm:text-xs">🔐</span>
            <span className="truncate max-w-full">Майстерня</span>
          </button>
        </div>
      </div>

      {hydrationStatus === 'loading' && (
        <CalmLoader mode="inline" label="Підчитуємо прогрес із локального сховища…" />
      )}

      {hydrationStatus === 'error' && (
        <div
          role="alert"
          className="p-2.5 sm:p-3 rounded-[var(--radius-md)] border border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-main)] flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="flex-prose-safe">
            {hydrationError || 'Не вдалося завантажити дані прогресу з локального сховища.'}
          </span>
          <Button variant="outline" size="sm" onClick={() => void retryHydration()}>
            Спробувати знову
          </Button>
        </div>
      )}

      {hydrated && !hasSubjectMastery && !dismissDiagBanner && chapters.length > 0 && (
        <div className="p-2.5 sm:p-3 rounded-[var(--radius-md)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex-prose-safe">
            <span className="font-extrabold">🧭 Новий у предметі «{subjectTitle}»?</span>{' '}
            <span className="opacity-90">
              Пройдіть короткий 4–6-кроковий скринінг знань, щоб підсвітити сильні теми та прогалини на мапі.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="primary" size="sm" onClick={() => setIsDiagnosticOpen(true)}>
              Розпочати скринінг
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDismissDiagBanner(true)}>
              Пізніше
            </Button>
          </div>
        </div>
      )}

      {viewMode === 'map' ? (
        <WorldMapView
          selectedGradeId={selectedGradeId}
          selectedSubjectId={selectedSubjectId}
          currentChapterIndex={currentChapterIndex}
          startedQuestIds={profile.startedQuestIds}
          completedQuestIds={profile.completedQuestIds}
          chapterRecommendations={chapterRecommendations}
          onBackToBookshelf={onBackToBookshelf}
          onSelectChapter={onSelectChapter}
          onOpenYamlImporter={onOpenYamlImporter}
        />
      ) : (
        <ClassicTopicListView
          subjectName={hasSeparateTitle ? `${subjectCategoryName} — ${subjectTitle}` : subjectCategoryName}
          subject={subject}
          chapters={chapters}
          currentChapterIndex={currentChapterIndex}
          startedQuestIds={profile.startedQuestIds}
          completedQuestIds={profile.completedQuestIds}
          completedTaskIds={profile.completedTaskIds}
          questProgressMap={profile.questProgressMap}
          chapterRecommendations={chapterRecommendations}
          onSelectChapter={onSelectChapter}
          onSelectChapterPractice={onSelectChapterPractice}
        />
      )}

      {showGrowthCard && (
        <LazyModalErrorBoundary mode="inline" fallbackTitle="Не вдалося показати картку росту">
          <Suspense fallback={<CalmLoader mode="card" label="Підчитуємо зріз росту…" />}>
            <MultidimGrowthCard
              subjectId={selectedSubjectId}
              subjectCategory={subject?.subjectCategory || subject?.id}
              subjectTitle={subjectTitle}
              gradeId={selectedGradeId}
              gradeLabel={gradeLabel}
              subjectQuestIds={chapterIdsOrder}
              subjectConceptIds={subjectConceptIds}
              defaultScope="bySubject"
            />
          </Suspense>
        </LazyModalErrorBoundary>
      )}

      <LazyModalErrorBoundary mode="inline" fallbackTitle="Не вдалося показати полицю пам’яток">
        <Suspense fallback={<CalmLoader mode="card" label="Відкриваємо полицю пам’яток…" />}>
          <SubjectKeepsakesShelf
            subjectId={selectedSubjectId}
            subjectTitle={subjectTitle}
            authoredKeepsakes={subjectKeepsakes}
            onOpenKeepsakesHall={openKeepsakesHall}
            onJumpToChapterId={(chId) => {
              const idx = chapters.findIndex((c) => c.id === chId);
              if (idx >= 0) onSelectChapter(idx);
            }}
          />
        </Suspense>
      </LazyModalErrorBoundary>

      {isDiagnosticOpen && (
        <Modal
          isOpen={isDiagnosticOpen}
          onClose={() => setIsDiagnosticOpen(false)}
          title={`🧭 Вхідний скринінг знань · ${subjectTitle}`}
          maxWidthClass="max-w-3xl"
        >
          <LazyModalErrorBoundary
            mode="inline"
            fallbackTitle="Не вдалося відкрити скринінг"
            onDismiss={() => setIsDiagnosticOpen(false)}
          >
            <Suspense fallback={<CalmLoader mode="card" label="Готуємо діагностичний скринінг…" />}>
              <SubjectDiagnosticCheckIn
                activeSubject={subject}
                selectedGradeId={selectedGradeId}
                selectedSubjectId={selectedSubjectId}
                profileSeed={profile.profileSeed || profile.id}
                normCategory={normCategory}
                chapterIdsOrder={chapterIdsOrder}
                onJumpToChapter={(idx) => {
                  setIsDiagnosticOpen(false);
                  onSelectChapter(idx);
                }}
              />
            </Suspense>
          </LazyModalErrorBoundary>
        </Modal>
      )}

      {isBookExportOpen && (
        <LazyModalErrorBoundary
          mode="modal"
          fallbackTitle="Не вдалося відкрити експорт книги"
          onDismiss={() => setIsBookExportOpen(false)}
        >
          <Suspense fallback={<CalmLoader mode="overlay" label="Відкриваємо експорт книги…" />}>
            <LessonBookExportModal
              isOpen={true}
              onClose={() => setIsBookExportOpen(false)}
              defaultScope="book"
              subjectId={selectedSubjectId}
              gradeId={selectedGradeId}
              subjectTitle={
                composeDescriptiveBookTitle({
                  subjectCategoryName,
                  subjectName: subject?.name,
                  gradeLabel: currentGrade ? `${currentGrade.gradeNumber} клас` : undefined,
                  isCustom: subject?.isCustom,
                }).bookTitle
              }
            />
          </Suspense>
        </LazyModalErrorBoundary>
      )}

      {isAttributionOpen && subject && (
        <LazyModalErrorBoundary
          mode="modal"
          fallbackTitle="Не вдалося відкрити інформацію про книгу"
          onDismiss={() => setIsAttributionOpen(false)}
        >
          <Suspense fallback={<CalmLoader mode="overlay" label="Відкриваємо відомості про книгу…" />}>
            <BookAttributionModal
              subject={subject}
              chaptersOverride={chapters}
              isOpen={true}
              onClose={() => setIsAttributionOpen(false)}
            />
          </Suspense>
        </LazyModalErrorBoundary>
      )}
    </div>
  );
};
