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
import { normalizeSubjectKey } from '../../core/pedagogy/conceptMasteryEngine';
import {
  ChapterMasteryRecommendation,
  getChapterMasterySummary,
} from '../../core/pedagogy/chapterMasterySummary';
import { SubjectStaticBackdrop } from '../canvas/SubjectStaticBackdrop';
const LessonBookExportModal = React.lazy(() =>
  import('../../features/export/LessonBookExportModal').then((m) => ({
    default: m.LessonBookExportModal,
  }))
);
import { composeDescriptiveBookTitle } from '../../features/export/exportDataLoader';
const SubjectDiagnosticCheckIn = React.lazy(() =>
  import('../../features/question-bank/SubjectDiagnosticCheckIn').then((m) => ({
    default: m.SubjectDiagnosticCheckIn,
  }))
);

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
  const { profile } = useProfileStore();
  const { conceptMastery, hydrated, hydrateMastery } = useMasteryStore();
  const requestOpenFeed = useMicroFeedStore((s) => s.requestOpenFeed);
  const [isDiagnosticOpen, setIsDiagnosticOpen] = useState(false);
  const [dismissDiagBanner, setDismissDiagBanner] = useState(false);
  const [isBookExportOpen, setIsBookExportOpen] = useState(false);

  useEffect(() => {
    void hydrateMastery();
  }, [hydrateMastery]);

  const grades = ContentLoaderService.getGrades();
  const currentGrade = grades.find((g) => g.id === selectedGradeId);
  const subject = ContentLoaderService.getSubjectById(selectedSubjectId, selectedGradeId);
  const chapters = ContentLoaderService.getChaptersForSubject(selectedSubjectId, selectedGradeId);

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

  const gradeLabel = currentGrade ? currentGrade.name : 'Клас';
  const subjectCategoryName = ContentLoaderService.getSubjectCategoryName(
    subject?.subjectCategory || subject?.id,
    subject?.subjectDomain
  );
  const subjectTitle = subject ? subject.name : 'Навчальний предмет';
  const hasSeparateTitle = subjectTitle.trim().toLowerCase() !== subjectCategoryName.trim().toLowerCase();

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
          chapters={chapters}
          currentChapterIndex={currentChapterIndex}
          startedQuestIds={profile.startedQuestIds}
          completedQuestIds={profile.completedQuestIds}
          chapterRecommendations={chapterRecommendations}
          onSelectChapter={onSelectChapter}
          onSelectChapterPractice={onSelectChapterPractice}
        />
      )}

      {isDiagnosticOpen && (
        <Modal
          isOpen={isDiagnosticOpen}
          onClose={() => setIsDiagnosticOpen(false)}
          title={`🧭 Вхідний скринінг знань · ${subjectTitle}`}
          maxWidthClass="max-w-3xl"
        >
          <Suspense
            fallback={
              <div className="p-6 text-center text-xs font-bold text-[var(--text-muted)]">
                Підготовка діагностичного скринінгу…
              </div>
            }
          >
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
        </Modal>
      )}

      {isBookExportOpen && (
        <Suspense fallback={null}>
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
      )}
    </div>
  );
};
