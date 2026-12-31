import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Landmark,
  Music,
  NotebookPen,
  Settings,
  User,
  Zap,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { RadialThemeMenu } from './RadialThemeMenu';
import { HeaderSettingsMenu } from './HeaderSettingsMenu';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { useSessionGlossaryTrigger } from '../../core/state/selectors/sessionSelectors';
import { useMusicStudioStore } from '../../features/music-studio/useMusicStudioStore';
import { useNotebookStore } from '../../features/notebook/useNotebookStore';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { prefetchChunkOnce } from '../../hooks/useIdlePrefetch';
import { ActiveView } from '../../app/appTypes';

const warmMicroFeed = () =>
  prefetchChunkOnce('modal:micro_feed', () => import('../../features/micro-feed/MicroFeedModal'));
const warmNotebook = () =>
  prefetchChunkOnce('modal:notebook', () => import('../../features/notebook/GlobalNotebookDrawer'));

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
  const { openGlossary, selectedSubjectId } = useSessionGlossaryTrigger();
  const setStudioModalOpen = useMusicStudioStore((s) => s.setStudioModalOpen);
  const isNotebookOpen = useNotebookStore((s) => s.isOpen);
  const toggleNotebook = useNotebookStore((s) => s.toggleOpen);
  const isMicroFeedOpen = useMicroFeedStore((s) => s.isFeedOpen);
  const requestOpenMicroFeed = useMicroFeedStore((s) => s.requestOpenFeed);

  const getBackTitle = () => {
    switch (activeView) {
      case 'game':
        return 'Повернутися до тем предмета';
      case 'subject_hub':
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
          {activeView !== 'doors' && (
            <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          )}
          <Landmark size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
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

        {/* Symmetrical Right Controls: streamlined on <640px (Back, Glossary, Profile, Menu/Settings); full quick bar on sm+ */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 min-w-0 max-w-full">
          <span className="hidden sm:inline-flex items-center">
            <PWAInstallButton />
          </span>
          <span className="hidden sm:inline-flex items-center">
            <RadialThemeMenu />
          </span>

          <Button
            id="header_micro_feed_btn"
            type="button"
            variant={isMicroFeedOpen ? 'primary' : 'outline'}
            size="sm"
            onMouseEnter={warmMicroFeed}
            onFocus={warmMicroFeed}
            onClick={() => requestOpenMicroFeed()}
            aria-pressed={isMicroFeedOpen}
            aria-label="Мікрострічка (5–60 сек)"
            title="Запустити мікрострічку (5–60 сек)"
            className="hidden sm:inline-flex"
          >
            <Zap size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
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
            <Music size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          </Button>

          <Button
            type="button"
            variant={isNotebookOpen ? 'primary' : 'outline'}
            size="sm"
            onMouseEnter={warmNotebook}
            onFocus={warmNotebook}
            onClick={toggleNotebook}
            aria-pressed={isNotebookOpen}
            aria-label="Глобальний записничок учня"
            title="Глобальний записничок учня"
            className="hidden sm:inline-flex"
          >
            <NotebookPen size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span className="hidden lg:inline header-secondary-label">Записник</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openGlossary('', selectedSubjectId)}
            aria-label="Офлайн-довідник орфограм, формул та Фейнман SRS"
            title="Офлайн-довідник і повторення"
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
          >
            <BookOpen size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span className="hidden md:inline header-secondary-label">Довідник</span>
          </Button>

          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={onOpenProfile}
            aria-label="Відкрити профіль учня"
            title="Профіль учня"
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
          >
            <User size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span className="hidden sm:inline header-secondary-label">Профіль</span>
          </Button>

          <button
            ref={settingsBtnRef}
            type="button"
            onClick={() => setIsSettingsOpen((prev) => !prev)}
            aria-expanded={isSettingsOpen}
            aria-label="Меню інструментів і налаштування інтерфейсу та звуку"
            title="Інструменти та налаштування"
            className="btn btn-outline btn-sm min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
          >
            <Settings size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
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
