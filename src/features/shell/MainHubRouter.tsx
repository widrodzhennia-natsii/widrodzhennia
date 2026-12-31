import React, { Suspense } from 'react';
import { ClassDoorsHall } from '../../components/layout/ClassDoorsHall';
import { IslandScene } from '../../components/story/IslandScene';
import { StoryPanel } from '../../components/story/StoryPanel';

import { RouteFallbackBoundary } from '../../components/ui/RouteFallbackBoundary';
import { CalmLoader } from '../../components/ui/CalmLoader';
import { lazyWithRetry } from '../../components/ui/LazyBoundary';

const BookshelfView = lazyWithRetry(() =>
  import('../../components/layout/BookshelfView').then((m) => ({ default: m.BookshelfView }))
);
const SubjectHubView = lazyWithRetry(() =>
  import('../../components/layout/SubjectHubView').then((m) => ({ default: m.SubjectHubView }))
);

const QuestPipeline = lazyWithRetry(() =>
  import('../story-player/QuestPipeline').then((m) => ({ default: m.QuestPipeline }))
);
const AuthorStudio = lazyWithRetry(() =>
  import('../author-studio/AuthorStudio').then((m) => ({ default: m.AuthorStudio }))
);
const QuestionBankView = lazyWithRetry(() =>
  import('../question-bank/QuestionBankView').then((m) => ({ default: m.QuestionBankView }))
);
const SimulatorLabView = lazyWithRetry(() =>
  import('../simulator-lab/SimulatorLabView').then((m) => ({ default: m.SimulatorLabView }))
);
import { useShallow } from 'zustand/react/shallow';
import { useActiveLessonSession } from '../../hooks/useActiveLessonSession';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useLayoutPrefsStore } from '../../core/state/useLayoutPrefsStore';
import { useProfileStore } from '../../core/state/useProfileStore';
import { ReadingRuler } from '../../components/comfort/ReadingRuler';
import { useIdlePrefetch } from '../../hooks/useIdlePrefetch';

const PREFETCH_MAP: Record<string, (() => Promise<unknown>) | undefined> = {
  doors: () => import('../../components/layout/BookshelfView'),
  bookshelf: () => import('../../components/layout/SubjectHubView'),
  subject_hub: () => import('../story-player/QuestPipeline'),
};

export const MainHubRouter: React.FC = () => {
  const { nav, steps } = useActiveLessonSession();
  const studentName = useProfileStore((s) => s.profile.studentName);
  const isDocumentExpanded = useLayoutPrefsStore((s) => s.isDocumentExpanded);
  const {
    subjectViewMode,
    showLeftPanel,
    setShowLeftPanel,
    setActiveView,
  } = useSessionStore(
    useShallow((s) => ({
      subjectViewMode: s.subjectViewMode,
      showLeftPanel: s.showLeftPanel,
      setShowLeftPanel: s.setShowLeftPanel,
      setActiveView: s.setActiveView,
    }))
  );
  useIdlePrefetch(PREFETCH_MAP[nav.activeView], nav.activeView);
  const goHome = () => setActiveView('doors');

  switch (nav.activeView) {
    case 'doors':
      return (
        <ClassDoorsHall
          studentName={studentName}
          onOpenDoor={nav.openDoor}
          onOpenProfile={() => nav.toggleProfile(true)}
          onResumeLastLesson={nav.resumeLesson}
        />
      );

    case 'bookshelf':
      return (
        <RouteFallbackBoundary
          title="Не вдалося відкрити книжкову полицю"
          resetKey={nav.activeView}
          onGoHome={goHome}
        >
          <Suspense fallback={<CalmLoader mode="page" label="Відкриваємо книжкову полицю…" />}>
            <BookshelfView
              selectedGradeId={nav.selectedGradeId}
              onBackToDoors={() => nav.navigateBack()}
              onOpenSubject={nav.openSubject}
              onOpenYamlImporter={nav.openAuthorStudio}
            />
          </Suspense>
        </RouteFallbackBoundary>
      );

    case 'subject_hub':
      return (
        <RouteFallbackBoundary
          title="Не вдалося відкрити мапу предмета"
          resetKey={`${nav.activeView}:${nav.selectedSubjectId}`}
          onGoHome={goHome}
        >
          <Suspense fallback={<CalmLoader mode="page" label="Відкриваємо мапу предмета…" />}>
            <SubjectHubView
              selectedGradeId={nav.selectedGradeId}
              selectedSubjectId={nav.selectedSubjectId}
              viewMode={subjectViewMode}
              currentChapterIndex={nav.currentChapterIndex}
              onToggleViewMode={nav.toggleSubjectViewMode}
              onBackToBookshelf={nav.navigateBack}
              onSelectChapter={nav.selectChapter}
              onSelectChapterPractice={nav.selectChapterPractice}
              onOpenYamlImporter={nav.openAuthorStudio}
              onOpenQuestionBank={nav.openQuestionBank}
            />
          </Suspense>
        </RouteFallbackBoundary>
      );

    case 'question_bank':
      return (
        <RouteFallbackBoundary
          title="Не вдалося відкрити банк задач"
          resetKey={nav.activeView}
          onGoHome={goHome}
        >
          <Suspense fallback={<CalmLoader mode="page" label="Відкриваємо банк задач…" />}>
            <QuestionBankView
              selectedGradeId={nav.selectedGradeId}
              selectedSubjectId={nav.selectedSubjectId}
              onBackToSubject={() => nav.navigateBack()}
              onSelectSubject={(subjId) => nav.openSubject(subjId)}
              onJumpToChapter={(chapterIdx) => nav.selectChapter(chapterIdx)}
            />
          </Suspense>
        </RouteFallbackBoundary>
      );

    case 'author_studio':
      return (
        <RouteFallbackBoundary
          title="Не вдалося відкрити Майстерню уроків"
          resetKey={nav.activeView}
          onGoHome={goHome}
        >
          <Suspense fallback={<CalmLoader mode="page" label="Відкриваємо Майстерню уроків…" />}>
            <AuthorStudio
              initialGradeId={nav.selectedGradeId}
              initialSubjectId={nav.selectedSubjectId}
              onExitStudio={() => nav.navigateBack()}
              onOpenImportModal={() => nav.toggleYamlImporter(true)}
            />
          </Suspense>
        </RouteFallbackBoundary>
      );

    case 'simulator_lab':
      return (
        <RouteFallbackBoundary
          title="Не вдалося відкрити лабораторію симуляторів"
          resetKey={nav.activeView}
          onGoHome={goHome}
        >
          <Suspense fallback={<CalmLoader mode="page" label="Відкриваємо лабораторію симуляторів…" />}>
            <SimulatorLabView onBack={() => nav.navigateBack()} />
          </Suspense>
        </RouteFallbackBoundary>
      );

    case 'game': {
      const hasNextChapter = nav.currentChapterIndex + 1 < nav.chapters.length;
      const nextChapter = hasNextChapter ? nav.chapters[nav.currentChapterIndex + 1] : undefined;

      const hasLeftContent = Boolean(
        nav.currentChapter?.islandStageName ||
          nav.currentChapter?.description ||
          nav.currentChapter?.lesson?.storyText
      );
      const isLeftPanelVisible = showLeftPanel && hasLeftContent;

      const contentWidthClass = isLeftPanelVisible
        ? 'two-zone-layout'
        : isDocumentExpanded
        ? 'max-w-[1200px] mx-auto w-full'
        : 'max-w-[920px] mx-auto w-full';

      const breadcrumbPath = `${nav.currentGrade?.name || 'Клас'} ➔ ${nav.activeSubject?.name || 'Предмет'} ➔ ${nav.currentChapter?.title || 'Урок'}`;

      return (
        <div className="space-y-2">
          <ReadingRuler>
            <div className={contentWidthClass}>
              {isLeftPanelVisible && (
                <div className="scene-column">
                  {nav.currentChapter?.islandStageName && (
                    <IslandScene stageName={nav.currentChapter.islandStageName} />
                  )}

                  <StoryPanel
                    chapterTitle={nav.currentChapter?.title || 'Матеріали уроку'}
                    chapterDescription={nav.currentChapter?.description}
                    contextStory={nav.currentChapter?.lesson?.storyText}
                  />
                </div>
              )}

              <div className="learning-column space-y-2.5 min-w-0">
                <RouteFallbackBoundary
                  title="Не вдалося відкрити урок"
                  resetKey={`${nav.activeView}:${nav.currentChapter?.id || 'lesson'}`}
                  onGoHome={goHome}
                >
                  <Suspense fallback={<CalmLoader mode="page" label="Відкриваємо урок…" />}>
                    <QuestPipeline
                      questId={nav.currentChapter?.id || 'lesson'}
                      questTitle={nav.currentChapter?.title}
                      questDescription={nav.currentChapter?.description}
                      questStoryText={nav.currentChapter?.lesson?.storyText}
                      subjectId={nav.selectedSubjectId}
                      gradeId={nav.selectedGradeId}
                      steps={steps}
                      microAnchors={nav.currentChapter?.microAnchors}
                      hasNextChapter={hasNextChapter}
                      nextChapterTitle={nextChapter?.title}
                      onNextChapter={() => nav.goToNextChapter()}
                      onBackToSubject={() => nav.navigateBack()}
                      breadcrumbPath={breadcrumbPath}
                      hasContext={hasLeftContent}
                      showContextPanel={showLeftPanel}
                      onToggleContextPanel={() => setShowLeftPanel(!showLeftPanel)}
                    />
                  </Suspense>
                </RouteFallbackBoundary>
              </div>
            </div>
          </ReadingRuler>
        </div>
      );
    }

    default:
      return null;
  }
};
