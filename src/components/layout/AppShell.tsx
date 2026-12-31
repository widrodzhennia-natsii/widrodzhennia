import React, { useEffect, useRef } from 'react';
import { Header } from './Header';
import { ProgressBar } from './ProgressBar';
import { BottomDock } from './BottomDock';
import { ActiveView } from '../../app/appTypes';
import { useActiveLessonSession } from '../../hooks/useActiveLessonSession';
import { useLayoutPrefsStore } from '../../core/state/useLayoutPrefsStore';
import { useSessionGlossaryTrigger } from '../../core/state/selectors/sessionSelectors';
import { IrlenTintOverlay } from '../comfort/IrlenTintOverlay';
import { TypingAudioBridge } from '../comfort/TypingAudioBridge';
import { OfflineIndicator } from '../pwa/OfflineIndicator';

interface AppShellProps {
  resources: { wood: number; stone: number; energy: number };
  isMuted: boolean;
  isAmbientPlaying: boolean;
  onToggleMute: () => void;
  onToggleAmbient: () => void;
  onOpenProfile: () => void;
  onOpenSelector: () => void;
  activeView: ActiveView;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  resources,
  isMuted,
  isAmbientPlaying,
  onToggleMute,
  onToggleAmbient,
  onOpenProfile,
  onOpenSelector,
  activeView,
  children,
}) => {
  const lesson = useActiveLessonSession();
  const isDocumentExpanded = useLayoutPrefsStore((s) => s.isDocumentExpanded);
  const { openGlossary, selectedSubjectId } = useSessionGlossaryTrigger();
  const chromeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = chromeRef.current;
    if (!el) return;

    const updateHeight = () => {
      const rect = el.getBoundingClientRect();
      document.documentElement.style.setProperty('--sticky-chrome-h', `${Math.ceil(rect.height)}px`);
    };

    updateHeight();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateHeight);
      observer.observe(el);
    }
    window.addEventListener('resize', updateHeight);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateHeight);
      document.documentElement.style.removeProperty('--sticky-chrome-h');
    };
  }, [activeView]);

  return (
    <div className="app-shell">
      {/* WCAG 2.2 AAA Skip Links — hidden visually until keyboard focus */}
      <nav
        aria-label="Швидкий перехід сторінкою"
        className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:top-2 focus-within:left-2 focus-within:z-[100] focus-within:flex focus-within:flex-wrap focus-within:gap-2 focus-within:p-2 focus-within:rounded-[var(--radius-sm)] focus-within:bg-[var(--surface)] focus-within:border-2 focus-within:border-[var(--accent)] focus-within:shadow-lg"
      >
        <a
          href="#main-content"
          className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-text)] text-xs font-extrabold"
        >
          До основного змісту
        </a>
        <button
          type="button"
          onClick={() => openGlossary('', selectedSubjectId)}
          className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--text)] text-xs font-extrabold cursor-pointer"
        >
          До довідника (FSRS)
        </button>
      </nav>

      <div ref={chromeRef} className="sticky-top-chrome">
        <Header
          resources={resources}
          isMuted={isMuted}
          isAmbientPlaying={isAmbientPlaying}
          onToggleMute={onToggleMute}
          onToggleAmbient={onToggleAmbient}
          onOpenProfile={onOpenProfile}
          onOpenSelector={onOpenSelector}
          activeView={activeView}
        />

        {activeView === 'game' && (
          <ProgressBar
            currentStep={lesson.safeCurrentStep}
            totalSteps={lesson.safeTotal}
            chapterTitle={lesson.chapterTitle}
            steps={lesson.steps}
            completedBlockIds={lesson.completedBlockIds}
            deferredBlockIds={lesson.deferredBlockIds}
            onSelectStep={lesson.navigateAndScrollToStep}
            effectiveDensity={lesson.effectiveDensity}
            cascadeStart={lesson.cascadeStart}
            cascadeEnd={lesson.cascadeEnd}
            docScrollPercent={lesson.docScrollPercent}
            docActiveStepIndex={lesson.docActiveStepIndex}
          />
        )}
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        className={`main-container outline-none ${
          activeView === 'game' ? 'main-container--game-mobile' : ''
        } ${
          activeView === 'game' && isDocumentExpanded ? 'main-container--document-expanded' : ''
        }`}
      >
        {children}
      </main>

      <BottomDock
        activeView={activeView}
        onBackView={onOpenSelector}
        onOpenProfile={onOpenProfile}
      />
      <OfflineIndicator />
      <IrlenTintOverlay />
      <TypingAudioBridge />
    </div>
  );
};
