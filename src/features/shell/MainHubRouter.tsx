import React, { Suspense } from 'react';
import { ClassDoorsHall } from '../../components/layout/ClassDoorsHall';
import { IslandScene } from '../../components/story/IslandScene';
import { StoryPanel } from '../../components/story/StoryPanel';

const BookshelfView = React.lazy(() =>
  import('../../components/layout/BookshelfView').then((m) => ({ default: m.BookshelfView }))
);
const SubjectHubView = React.lazy(() =>
  import('../../components/layout/SubjectHubView').then((m) => ({ default: m.SubjectHubView }))
);

const QuestPipeline = React.lazy(() =>
  import('../story-player/QuestPipeline').then((m) => ({ default: m.QuestPipeline }))
);
const AuthorStudio = React.lazy(() =>
  import('../author-studio/AuthorStudio').then((m) => ({ default: m.AuthorStudio }))
);
const QuestionBankView = React.lazy(() =>
  import('../question-bank/QuestionBankView').then((m) => ({ default: m.QuestionBankView }))
);
const SimulatorLabView = React.lazy(() =>
  import('../simulator-lab/SimulatorLabView').then((m) => ({ default: m.SimulatorLabView }))
);
import { useActiveLessonSession } from '../../hooks/useActiveLessonSession';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useLayoutPrefsStore } from '../../core/state/useLayoutPrefsStore';
import { useProfileStore } from '../../core/state/useProfileStore';
import { ReadingRuler } from '../../components/comfort/ReadingRuler';

export const MainHubRouter: React.FC = () => {
  const { nav, steps } = useActiveLessonSession();
  const { profile } = useProfileStore();
  const isDocumentExpanded = useLayoutPrefsStore((s) => s.isDocumentExpanded);
  const {
    subjectViewMode,
    showLeftPanel,
    setShowLeftPanel,
  } = useSessionStore();

  switch (nav.activeView) {
    case 'doors':
      return (
        <ClassDoorsHall
          studentName={profile.studentName}
          onOpenDoor={nav.openDoor}
          onOpenProfile={() => nav.toggleProfile(true)}
        />
      );

    case 'bookshelf':
      return (
        <Suspense
          fallback={
            <div className="p-6 text-center text-sm font-bold text-[var(--text-muted)]">
              Завантаження книжкової полиці…
            </div>
          }
        >
          <BookshelfView
            selectedGradeId={nav.selectedGradeId}
            onBackToDoors={() => nav.navigateBack()}
            onOpenSubject={nav.openSubject}
            onOpenYamlImporter={nav.openAuthorStudio}
          />
        </Suspense>
      );

    case 'subject_hub':
    case 'chapter_map':
      return (
        <Suspense
          fallback={
            <div className="p-6 text-center text-sm font-bold text-[var(--text-muted)]">
              Завантаження мапи предмета…
            </div>
          }
        >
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
      );

    case 'question_bank':
      return (
        <Suspense
          fallback={
            <div className="p-6 text-center text-sm font-bold text-[var(--text-muted)]">
              Завантаження банку задач…
            </div>
          }
        >
          <QuestionBankView
            selectedGradeId={nav.selectedGradeId}
            selectedSubjectId={nav.selectedSubjectId}
            onBackToSubject={() => nav.navigateBack()}
            onSelectSubject={(subjId) => nav.openSubject(subjId)}
            onJumpToChapter={(chapterIdx) => nav.selectChapter(chapterIdx)}
          />
        </Suspense>
      );

    case 'author_studio':
      return (
        <Suspense
          fallback={
            <div className="p-6 text-center text-sm font-bold text-[var(--text-muted)]">
              Завантаження Майстерні уроків…
            </div>
          }
        >
          <AuthorStudio
            initialGradeId={nav.selectedGradeId}
            initialSubjectId={nav.selectedSubjectId}
            onExitStudio={() => nav.navigateBack()}
            onOpenImportModal={() => nav.toggleYamlImporter(true)}
          />
        </Suspense>
      );

    case 'simulator_lab':
      return (
        <Suspense
          fallback={
            <div className="p-6 text-center text-sm font-bold text-[var(--text-muted)]">
              Завантаження лабораторії симуляторів…
            </div>
          }
        >
          <SimulatorLabView onBack={() => nav.navigateBack()} />
        </Suspense>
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

      return (
        <div className="space-y-2 sm:space-y-2.5">
          <div
            className={`hidden md:flex flex-wrap justify-between items-center gap-2 text-xs ${
              isLeftPanelVisible ? 'w-full' : contentWidthClass
            }`}
          >
            <button
              type="button"
              onClick={nav.navigateBack}
              className="font-bold text-[var(--primary-dark)] hover:underline flex items-center gap-1 cursor-pointer"
            >
              ← Повернутися до тем предмета
            </button>

            <span className="font-semibold text-[var(--text-muted)] truncate max-w-[460px]">
              🚪 {nav.currentGrade?.name || 'Клас'} ➔ {nav.activeSubject?.iconName || '📘'}{' '}
              {nav.activeSubject?.name || 'Предмет'} ➔ {nav.currentChapter?.title || 'Урок'}
            </span>
          </div>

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

              <div className="learning-column space-y-4 min-w-0">
                <Suspense
                  fallback={
                    <div className="p-6 text-center text-sm font-bold text-[var(--text-muted)]">
                      Завантаження уроку…
                    </div>
                  }
                >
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
                    hasContext={hasLeftContent}
                    showContextPanel={showLeftPanel}
                    onToggleContextPanel={() => setShowLeftPanel(!showLeftPanel)}
                  />
                </Suspense>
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
