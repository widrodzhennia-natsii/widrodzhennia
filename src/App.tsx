import { useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { MainHubRouter } from './features/shell/MainHubRouter';
import { ModalsContainer } from './features/shell/ModalsContainer';
import { FeedbackHost } from './components/ui/FeedbackHost';
import { CareRhythmHeartbeat } from './features/care-rhythm/CareRhythmHeartbeat';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useAppNavigation } from './hooks/useAppNavigation';
import { useNavigationHistorySync } from './hooks/useNavigationHistorySync';
import { useSessionStore } from './core/state/useSessionStore';
import { useProfileStore } from './core/state/useProfileStore';
import { useProfileDataView } from './core/state/selectors/sessionSelectors';
import { CrashGuard } from './core/storage/crash-guard';
import { ContentLoaderService } from './services/contentLoaderService';

export default function App() {
  const audio = useAudioEngine();
  const nav = useAppNavigation();
  useNavigationHistorySync();
  const { activeView, selectedGradeId } = useProfileDataView();
  const resources = useProfileStore((s) => s.profile.resources);

  useEffect(() => {
    void ContentLoaderService.loadGradeContent(selectedGradeId || 'grade_5');
  }, [selectedGradeId]);

  useEffect(() => {
    CrashGuard.init(() => {
      const s = useSessionStore.getState();
      return {
        questId: s.currentQuestId || 'none',
        stepIndex: s.currentStepIndex,
        inputDrafts: s.inputDrafts,
        completedBlockIds: s.completedBlockIds,
        deferredBlockIds: s.deferredBlockIds,
        sandboxState: s.sandboxState,
        timestamp: Date.now(),
      };
    });
  }, []);

  return (
    <AppShell
      resources={resources}
      isMuted={audio.isMuted}
      isAmbientPlaying={audio.isAmbientPlaying}
      onToggleMute={audio.toggleMute}
      onToggleAmbient={audio.toggleAmbient}
      onOpenProfile={() => nav.toggleProfile(true)}
      onOpenSelector={() => nav.navigateBack()}
      activeView={activeView}
    >
      <MainHubRouter />
      <ModalsContainer />
      <FeedbackHost />
      <CareRhythmHeartbeat />
    </AppShell>
  );
}
