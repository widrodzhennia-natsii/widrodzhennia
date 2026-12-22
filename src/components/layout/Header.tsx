import React, { useRef, useState } from 'react';
import { Button } from '../ui/Button';
import { RadialThemeMenu } from './RadialThemeMenu';
import { HeaderSettingsMenu } from './HeaderSettingsMenu';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useMusicStudioStore } from '../../features/music-studio/useMusicStudioStore';
import { useNotebookStore } from '../../features/notebook/useNotebookStore';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { ActiveView } from '../../app/appTypes';

interface HeaderProps {
  resources: { wood: number; stone: number; energy: number };
  isMuted: boolean;
  isAmbientPlaying: boolean;
  onToggleMute: () => void;
  onToggleAmbient: () => void;
  onOpenProfile: () => void;
  onOpenSelector: () => void;
  activeView: ActiveView;
}

export const Header: React.FC<HeaderProps> = ({
  resources,
  isMuted,
  isAmbientPlaying,
  onToggleMute,
  onToggleAmbient,
  onOpenProfile,
  onOpenSelector,
  activeView,
}) => {
  const isGameMode = activeView === 'game';
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const settingsBtnRef = useRef<HTMLButtonElement | null>(null);
  const { openGlossary, selectedSubjectId } = useSessionStore();
  const { setStudioModalOpen } = useMusicStudioStore();
  const { isOpen: isNotebookOpen, toggleOpen: toggleNotebook } = useNotebookStore();
  const isMicroFeedOpen = useMicroFeedStore((s) => s.isFeedOpen);
  const requestOpenMicroFeed = useMicroFeedStore((s) => s.requestOpenFeed);

  const getBackTitle = () => {
    switch (activeView) {
      case 'game':
        return 'Повернутися до тем предмета';
      case 'subject_hub':
      case 'chapter_map':
        return 'Повернутися до предметів';
      case 'bookshelf':
        return 'Повернутися до класів';
      default:
        return 'На головну';
    }
  };

  return (
    <header className="relative">
      <div className="app-header-bar">
        {/* Compact Brand / Navigation Home */}
        <button
          type="button"
          onClick={onOpenSelector}
          className="header-brand-btn min-w-0"
          title={getBackTitle()}
          aria-label={getBackTitle()}
        >
          {activeView !== 'doors' && <span aria-hidden="true">←</span>}
          <span aria-hidden="true">🏛️</span>
          <span className="hidden sm:inline truncate">Навчальний Простір</span>
          <span className="sm:hidden">Простір</span>
        </button>

        {/* Desktop Resource Strip centered in Game Mode */}
        {isGameMode && (
          <div className="hidden sm:flex flex-wrap items-center gap-1.5 min-w-0 max-w-full" aria-label="Ресурси учня">
            <span className="header-resource-pill" title="Деревина">
              <span>🪵</span>
              <span>{resources.wood}</span>
            </span>
            <span className="header-resource-pill" title="Камінь">
              <span>🪨</span>
              <span>{resources.stone}</span>
            </span>
            <span className="header-resource-pill" title="Енергія">
              <span>⚡</span>
              <span>{resources.energy}</span>
            </span>
          </div>
        )}

        {/* Symmetrical Right Controls: Radial Theme Picker + Glossary + Profile + Unified [⚙️] Settings */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 min-w-0 max-w-full">
          <PWAInstallButton />
          <RadialThemeMenu />

          <Button
            id="header_micro_feed_btn"
            type="button"
            variant={isMicroFeedOpen ? 'primary' : 'outline'}
            size="sm"
            onClick={() => requestOpenMicroFeed()}
            aria-pressed={isMicroFeedOpen}
            aria-label="Мікрострічка (5–60 сек)"
            title="Запустити мікрострічку (5–60 сек)"
          >
            <span>⚡</span>
            <span className="hidden xl:inline header-secondary-label">Мікрострічка</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setStudioModalOpen(true)}
            aria-label="Вільна музична майстерня"
            title="Вільна музична майстерня"
            className="hidden sm:inline-flex"
          >
            <span>🎼</span>
          </Button>

          <Button
            type="button"
            variant={isNotebookOpen ? 'primary' : 'outline'}
            size="sm"
            onClick={toggleNotebook}
            aria-pressed={isNotebookOpen}
            aria-label="Глобальний записничок учня"
            title="Глобальний записничок учня"
          >
            <span>📓</span>
            <span className="hidden lg:inline header-secondary-label">Записник</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openGlossary('', selectedSubjectId)}
            aria-label="Офлайн-довідник орфограм, формул та Фейнман SRS"
            title="Офлайн-довідник і повторення"
          >
            <span>📚</span>
            <span className="hidden md:inline header-secondary-label">Довідник</span>
          </Button>

          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={onOpenProfile}
            aria-label="Відкрити профіль учня"
            title="Профіль учня"
          >
            <span>👤</span>
            <span className="hidden sm:inline header-secondary-label">Профіль</span>
          </Button>

          <button
            ref={settingsBtnRef}
            type="button"
            onClick={() => setIsSettingsOpen((prev) => !prev)}
            aria-expanded={isSettingsOpen}
            aria-label="Налаштування інтерфейсу та звуку"
            title="Налаштування"
            className="btn btn-outline btn-sm"
          >
            <span>⚙️</span>
            <span className="hidden md:inline header-secondary-label">Налаштування</span>
          </button>

          <HeaderSettingsMenu
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            triggerRef={settingsBtnRef}
            isMuted={isMuted}
            isAmbientPlaying={isAmbientPlaying}
            onToggleMute={onToggleMute}
            onToggleAmbient={onToggleAmbient}
          />
        </div>
      </div>

      {/* Dedicated slim mobile resource row in Game Mode so top icons never crowd or wrap unevenly */}
      {isGameMode && (
        <div
          className="sm:hidden flex items-center justify-center gap-2 px-2 py-1 border-t border-[var(--border)] bg-[var(--surface-alt)] min-w-0 max-w-full"
          aria-label="Ресурси учня"
        >
          <span className="header-resource-pill" title="Деревина">
            <span>🪵</span>
            <span>{resources.wood}</span>
          </span>
          <span className="header-resource-pill" title="Камінь">
            <span>🪨</span>
            <span>{resources.stone}</span>
          </span>
          <span className="header-resource-pill" title="Енергія">
            <span>⚡</span>
            <span>{resources.energy}</span>
          </span>
        </div>
      )}
    </header>
  );
};
