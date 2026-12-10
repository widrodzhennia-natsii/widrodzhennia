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
    subject?.subjectCategory || subject?.id
  );
  const subjectTitle = subject ? subject.name : 'Навчальний предмет';
  const hasSeparateTitle = subjectTitle.trim().toLowerCase() !== subjectCategoryName.trim().toLowerCase();

  return (
    <div className="space-y-3 sm:space-y-4 max-w-[1020px] mx-auto py-1 sm:py-2">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 p-2.5 sm:p-3.5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-xs">
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <Button variant="outline" size="sm" onClick={onBackToBookshelf} className="text-xs font-bold py-1">
            ← До полиці
          </Button>
          <span className="text-[var(--color-muted)]" aria-hidden="true">·</span>
          <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-[var(--color-primary-dark)]">
            <span>🚪 {gradeLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{subject?.iconName || '📘'} {subjectCategoryName}</span>
            {hasSeparateTitle && (
              <>
                <span aria-hidden="true">—</span>
                <span className="text-[var(--color-text)]">{subjectTitle}</span>
              </>
            )}
            {subject?.authorLabel && (
              <span className="hidden sm:inline font-semibold text-[var(--color-muted)]">
                ({subject.authorLabel})
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-3 min-w-0 max-w-full">
          <div className="flex flex-wrap gap-1 p-0.5 sm:p-1 bg-[var(--color-bg)] rounded-lg border border-[var(--color-border)] text-[11px] font-bold max-w-full">
            <button
              type="button"
              onClick={() => onToggleViewMode('map')}
              className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-md transition-all cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-xs'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              🗺️ Мапа
            </button>
            <button
              type="button"
              onClick={() => onToggleViewMode('topic_list')}
              className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-md transition-all cursor-pointer ${
                viewMode === 'topic_list'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-xs'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              📋 Теми
            </button>
          </div>

          {chapters.length > 0 && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsBookExportOpen(true)}
                className="font-bold text-xs py-1 sm:py-1.5"
              >
                📥 Експорт книги
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsDiagnosticOpen(true)}
                className="font-bold text-xs py-1 sm:py-1.5"
              >
                🧭 Вхідний скринінг знань
              </Button>
            </>
          )}

          {onOpenQuestionBank && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenQuestionBank}
              className="font-bold text-xs py-1 sm:py-1.5"
            >
              🧠 Банк задач
            </Button>
          )}

          {chapters.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                requestOpenFeed({
                  gradeIds: [selectedGradeId],
                  subjectIdFilter: selectedSubjectId,
                  focusMode: 'anchors_only',
                  previewLabel: subjectTitle,
                })
              }
              className="font-bold text-xs py-1 sm:py-1.5"
            >
              ⚡ Зернята теми
            </Button>
          )}

          <Button
            variant="accent"
            size="sm"
            onClick={onOpenYamlImporter}
            className="font-bold text-xs py-1 sm:py-1.5"
          >
            🔐 Майстерня уроків
          </Button>
        </div>
      </div>

      {hydrated && !hasSubjectMastery && !dismissDiagBanner && chapters.length > 0 && (
        <div className="p-3 rounded-[var(--radius-md)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] flex flex-wrap items-center justify-between gap-2 text-xs">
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
