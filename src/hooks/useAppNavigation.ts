import { useSyncExternalStore } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../core/state/useSessionStore';
import { useProfileStore } from '../core/state/useProfileStore';
import { useAudioEngine } from './useAudioEngine';
import { ScenarioBuilderService } from '../services/scenarioBuilderService';
import { ContentLoaderService } from '../services/contentLoaderService';
import { useAuthorGateStore } from '../core/state/useAuthorGateStore';
import { SubjectViewMode } from '../app/appTypes';
import { resolveBackView } from '../app/navigationRoutes';

export function useAppNavigation() {
  const audio = useAudioEngine();

  const {
    activeView,
    simulatorLabReturnView,
    authorStudioReturnView,
    selectedGradeId,
    selectedSubjectId,
    subjectViewMode,
    isMapExpanded,
    isProfileOpen,
    isYamlImporterOpen,
    setActiveView,
    openSimulatorLab: openSimulatorLabAction,
    openAuthorStudio: openAuthorStudioAction,
    setSelectedGradeId,
    setSelectedSubjectId,
    setSubjectViewMode,
    setMapExpanded,
    setProfileOpen,
    setYamlImporterOpen,
    setPracticeModeOnly,
  } = useSessionStore(
    useShallow((s) => ({
      activeView: s.activeView,
      simulatorLabReturnView: s.simulatorLabReturnView,
      authorStudioReturnView: s.authorStudioReturnView,
      selectedGradeId: s.selectedGradeId,
      selectedSubjectId: s.selectedSubjectId,
      subjectViewMode: s.subjectViewMode,
      isMapExpanded: s.isMapExpanded,
      isProfileOpen: s.isProfileOpen,
      isYamlImporterOpen: s.isYamlImporterOpen,
      setActiveView: s.setActiveView,
      openSimulatorLab: s.openSimulatorLab,
      openAuthorStudio: s.openAuthorStudio,
      setSelectedGradeId: s.setSelectedGradeId,
      setSelectedSubjectId: s.setSelectedSubjectId,
      setSubjectViewMode: s.setSubjectViewMode,
      setMapExpanded: s.setMapExpanded,
      setProfileOpen: s.setProfileOpen,
      setYamlImporterOpen: s.setYamlImporterOpen,
      setPracticeModeOnly: s.setPracticeModeOnly,
    }))
  );

  const {
    profile,
    markQuestStarted,
    setSubjectChapterIndex,
    setSelectedSubject,
    setCurrentGrade,
  } = useProfileStore(
    useShallow((s) => ({
      profile: s.profile,
      markQuestStarted: s.markQuestStarted,
      setSubjectChapterIndex: s.setSubjectChapterIndex,
      setSelectedSubject: s.setSelectedSubject,
      setCurrentGrade: s.setCurrentGrade,
    }))
  );

  const catalogVersion = useSyncExternalStore(
    ContentLoaderService.subscribeCatalogVersion,
    ContentLoaderService.getCatalogVersion
  );
  void catalogVersion;

  const grades = ContentLoaderService.getGrades();
  const currentGrade = grades.find((g) => g.id === selectedGradeId) || grades[4] || grades[0];
  const activeSubject = ContentLoaderService.getSubjectById(selectedSubjectId, selectedGradeId);
  const chapters = ContentLoaderService.getChaptersForSubject(selectedSubjectId, selectedGradeId);
  const subjectProgress = profile.chapterProgressBySubject[selectedSubjectId] || {
    currentChapterIndex: 0,
    currentTaskIndex: 0,
  };
  const currentChapterIndex = Math.min(
    subjectProgress.currentChapterIndex,
    Math.max(0, chapters.length - 1)
  );
  const currentChapter = chapters[currentChapterIndex];

  const openDoor = (gradeId: string) => {
    audio.playClick();
    const parsedNum = Number(gradeId.replace(/\D+/g, ''));
    if (Number.isFinite(parsedNum) && parsedNum >= 1 && parsedNum <= 12) {
      setCurrentGrade(parsedNum);
    }
    setSelectedGradeId(gradeId);
    setSelectedSubjectId('');
    setActiveView('bookshelf');
  };

  const openSubject = (subjectId: string) => {
    audio.playClick();
    const subj = ContentLoaderService.getSubjectById(subjectId, selectedGradeId);
    const resolvedId = subj ? subj.id : subjectId;
    setSelectedSubjectId(resolvedId);
    setSelectedSubject(currentGrade.gradeNumber, resolvedId);
    setActiveView('subject_hub');
  };

  const launchChapter = (index: number, practiceOnly: boolean) => {
    audio.playClick();
    setPracticeModeOnly(practiceOnly);
    const targetChapter = chapters[index] || currentChapter;
    if (selectedSubjectId) {
      setSubjectChapterIndex(selectedSubjectId, index, 0);
    }
    if (targetChapter) {
      markQuestStarted(targetChapter.id);
      ScenarioBuilderService.loadChapterScenario(targetChapter, selectedSubjectId);
    }
    setActiveView('game');
  };

  const selectChapter = (index: number) => launchChapter(index, false);
  const selectChapterPractice = (index: number) => launchChapter(index, true);

  const goToNextChapter = () => {
    const nextIdx = currentChapterIndex + 1;
    if (nextIdx < chapters.length) {
      launchChapter(nextIdx, false);
      return true;
    }
    return false;
  };

  const toggleSubjectViewMode = (mode?: SubjectViewMode) => {
    audio.playClick();
    if (mode) {
      setSubjectViewMode(mode);
    } else {
      setSubjectViewMode(subjectViewMode === 'map' ? 'topic_list' : 'map');
    }
  };

  const toggleMapExpand = (isExpanded?: boolean) => {
    audio.playClick();
    setMapExpanded(isExpanded !== undefined ? isExpanded : !isMapExpanded);
  };

  const navigateBack = () => {
    audio.playClick();
    if (isMapExpanded) {
      setMapExpanded(false);
      return;
    }

    const target = resolveBackView({
      activeView,
      simulatorLabReturnView,
      authorStudioReturnView,
    });
    setActiveView(target);
  };

  const toggleProfile = (isOpen?: boolean) => {
    audio.playClick();
    setProfileOpen(isOpen !== undefined ? isOpen : !isProfileOpen);
  };

  const toggleYamlImporter = (isOpen?: boolean) => {
    audio.playClick();
    setYamlImporterOpen(isOpen !== undefined ? isOpen : !isYamlImporterOpen);
  };

  const openAuthorStudio = () => {
    audio.playClick();
    const originView = activeView;
    useAuthorGateStore.getState().requestAuthorAccess(() => {
      openAuthorStudioAction(originView);
    });
  };

  const openQuestionBank = () => {
    audio.playClick();
    setActiveView('question_bank');
  };

  const openSimulatorLab = (fromView?: 'doors' | 'bookshelf') => {
    audio.playClick();
    openSimulatorLabAction(fromView);
  };

  const resumeLesson = async (gradeId: string, subjectId: string, chapterIndex: number) => {
    audio.playClick();
    const normalizedGrade = ContentLoaderService.normalizeGradeId(gradeId);
    if (!ContentLoaderService.isGradeContentLoaded(normalizedGrade)) {
      await ContentLoaderService.loadGradeContent(normalizedGrade);
    }
    const parsedNum = Number(normalizedGrade.replace(/\D+/g, ''));
    const resolvedGradeNum = Number.isFinite(parsedNum) && parsedNum >= 1 && parsedNum <= 12 ? parsedNum : currentGrade.gradeNumber;
    const subj = ContentLoaderService.getSubjectById(subjectId, normalizedGrade);
    const resolvedSubjectId = subj ? subj.id : subjectId;
    const subjChapters = ContentLoaderService.getChaptersForSubject(resolvedSubjectId, normalizedGrade);
    const clampedIdx = Math.max(0, Math.min(chapterIndex, Math.max(0, subjChapters.length - 1)));
    const targetChapter = subjChapters[clampedIdx];
    const existingStep = profile.questProgressMap?.[targetChapter?.id || '']?.lastStepIndex ?? 0;

    setCurrentGrade(resolvedGradeNum);
    setSelectedGradeId(normalizedGrade);
    setSelectedSubjectId(resolvedSubjectId);
    setSelectedSubject(resolvedGradeNum, resolvedSubjectId);
    setPracticeModeOnly(false);

    if (resolvedSubjectId) {
      setSubjectChapterIndex(resolvedSubjectId, clampedIdx, existingStep);
    }
    if (targetChapter) {
      markQuestStarted(targetChapter.id);
      ScenarioBuilderService.loadChapterScenario(targetChapter, resolvedSubjectId);
    }
    setActiveView('game');
  };

  return {
    activeView,
    selectedGradeId,
    selectedSubjectId,
    subjectViewMode,
    isMapExpanded,
    isProfileOpen,
    isYamlImporterOpen,
    currentGrade,
    activeSubject,
    chapters,
    currentChapterIndex,
    currentChapter,
    openDoor,
    openSubject,
    selectChapter,
    selectChapterPractice,
    resumeLesson,
    goToNextChapter,
    toggleSubjectViewMode,
    toggleMapExpand,
    navigateBack,
    toggleProfile,
    toggleYamlImporter,
    openAuthorStudio,
    openQuestionBank,
    openSimulatorLab,
  };
}
