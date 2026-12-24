import { useEffect, useRef } from 'react';
import { ActiveView } from '../app/appTypes';
import { normalizeActiveView, resolveBackView } from '../app/navigationRoutes';
import { useSessionStore } from '../core/state/useSessionStore';
import { useAuthorGateStore } from '../core/state/useAuthorGateStore';
import { useComfortStore } from '../core/state/useComfortStore';
import { useSolutionLogStore } from '../core/state/useSolutionLogStore';
import { useMicroFeedStore } from '../core/state/useMicroFeedStore';
import { useMusicStudioStore } from '../features/music-studio/useMusicStudioStore';
import { useNotebookStore } from '../features/notebook/useNotebookStore';

export interface HistoryNavSnapshot {
  __widrNav: true;
  activeView: ActiveView;
  selectedGradeId: string;
  selectedSubjectId: string;
}

export function createHistorySnapshot(params: {
  activeView: ActiveView;
  selectedGradeId: string;
  selectedSubjectId: string;
}): HistoryNavSnapshot {
  return {
    __widrNav: true,
    activeView: normalizeActiveView(params.activeView),
    selectedGradeId: params.selectedGradeId,
    selectedSubjectId: params.selectedSubjectId,
  };
}

export function readHistorySnapshot(rawState: unknown): HistoryNavSnapshot | null {
  if (!rawState || typeof rawState !== 'object') return null;
  const candidate = rawState as Partial<HistoryNavSnapshot>;
  if (candidate.__widrNav !== true) return null;
  return {
    __widrNav: true,
    activeView: normalizeActiveView(candidate.activeView),
    selectedGradeId:
      typeof candidate.selectedGradeId === 'string' ? candidate.selectedGradeId : 'grade_5',
    selectedSubjectId:
      typeof candidate.selectedSubjectId === 'string' ? candidate.selectedSubjectId : '',
  };
}

/**
 * Закриває найвищу відкриту модалку, повертаючи `true`, якщо щось було закрито.
 */
export function closeTopOpenModal(): boolean {
  const micro = useMicroFeedStore.getState();
  if (micro.isSettingsOpen) {
    micro.setSettingsOpen(false);
    return true;
  }
  if (micro.isFeedOpen) {
    micro.closeFeed();
    return true;
  }

  const authorGate = useAuthorGateStore.getState();
  if (authorGate.isGateModalOpen) {
    authorGate.closeGateModal();
    return true;
  }

  const comfort = useComfortStore.getState();
  if (comfort.isPanelOpen) {
    comfort.setPanelOpen(false);
    return true;
  }

  const notebook = useNotebookStore.getState();
  if (notebook.isOpen) {
    notebook.setOpen(false);
    return true;
  }

  const solutionLog = useSolutionLogStore.getState();
  if (solutionLog.isOpen) {
    solutionLog.closeSolutionLog();
    return true;
  }

  const music = useMusicStudioStore.getState();
  if (music.isStudioModalOpen) {
    music.setStudioModalOpen(false);
    return true;
  }

  const s = useSessionStore.getState();
  if (s.isYamlImporterOpen) { s.setYamlImporterOpen(false); return true; }
  if (s.isProfileOpen) { s.setProfileOpen(false); return true; }
  if (s.isGlossaryOpen) { s.closeGlossary(); return true; }
  if (s.isRewardGameOpen) { s.closeRewardGame(); return true; }
  if (s.isCartridgesOpen) { s.closeCartridges(); return true; }
  if (s.isCoopOpen) { s.closeCoop(); return true; }
  if (s.isPortfolioOpen) { s.closePortfolio(); return true; }
  if (s.isDiaryOpen) { s.closeDiary(); return true; }
  if (s.isAudiobookOpen) { s.closeAudiobook(); return true; }
  if (s.isKeepsakesHallOpen) { s.closeKeepsakesHall(); return true; }

  return false;
}

/**
 * Синхронізує навігацію з `window.history.state` БЕЗ зміни `pathname`
 * (критично для `base: './'` у PWA, Tauri та Android WebView).
 */
export function useNavigationHistorySync(): void {
  const activeView = useSessionStore((s) => s.activeView);
  const selectedGradeId = useSessionStore((s) => s.selectedGradeId);
  const selectedSubjectId = useSessionStore((s) => s.selectedSubjectId);

  const isInitializedRef = useRef(false);
  const suppressPushRef = useRef(false);
  const lastKeyRef = useRef('');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.history) return;

    const snapshot = createHistorySnapshot({
      activeView,
      selectedGradeId,
      selectedSubjectId,
    });
    const nextKey = `${snapshot.activeView}|${snapshot.selectedGradeId}|${snapshot.selectedSubjectId}`;

    if (!isInitializedRef.current) {
      isInitializedRef.current = true;
      lastKeyRef.current = nextKey;
      try {
        window.history.replaceState(snapshot, '');
      } catch {
        // У середовищах із обмеженою history безпечно пропускаємо.
      }
      return;
    }

    if (suppressPushRef.current) {
      suppressPushRef.current = false;
      lastKeyRef.current = nextKey;
      return;
    }

    if (lastKeyRef.current === nextKey) return;
    lastKeyRef.current = nextKey;

    try {
      window.history.pushState(snapshot, '');
    } catch {
      // Безпечний фолбек для обмежених WebView.
    }
  }, [activeView, selectedGradeId, selectedSubjectId]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.history) return;

    const handlePopState = (event: PopStateEvent) => {
      const s = useSessionStore.getState();
      const currentSnapshot = createHistorySnapshot({
        activeView: s.activeView,
        selectedGradeId: s.selectedGradeId,
        selectedSubjectId: s.selectedSubjectId,
      });

      if (closeTopOpenModal()) {
        try {
          window.history.pushState(currentSnapshot, '');
        } catch {
          // ignore
        }
        return;
      }

      if (s.isMapExpanded) {
        s.setMapExpanded(false);
        try {
          window.history.pushState(currentSnapshot, '');
        } catch {
          // ignore
        }
        return;
      }

      const restored = readHistorySnapshot(event.state);
      if (
        restored &&
        (restored.activeView !== s.activeView ||
          restored.selectedGradeId !== s.selectedGradeId ||
          restored.selectedSubjectId !== s.selectedSubjectId)
      ) {
        suppressPushRef.current = true;
        lastKeyRef.current = `${restored.activeView}|${restored.selectedGradeId}|${restored.selectedSubjectId}`;
        if (restored.selectedGradeId !== s.selectedGradeId) {
          s.setSelectedGradeId(restored.selectedGradeId);
        }
        if (restored.selectedSubjectId !== s.selectedSubjectId) {
          s.setSelectedSubjectId(restored.selectedSubjectId);
        }
        s.setActiveView(restored.activeView);
        return;
      }

      if (s.activeView !== 'doors') {
        const backView = resolveBackView({
          activeView: s.activeView,
          simulatorLabReturnView: s.simulatorLabReturnView,
          authorStudioReturnView: s.authorStudioReturnView,
        });
        suppressPushRef.current = true;
        s.setActiveView(backView);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
}
