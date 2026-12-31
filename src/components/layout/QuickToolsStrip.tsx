import React from 'react';
import {
  CalendarDays,
  FlaskConical,
  Handshake,
  Headphones,
  Landmark,
  Lock,
  Music,
  Shield,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useMusicStudioStore } from '../../features/music-studio/useMusicStudioStore';
import { useAuthorGateStore } from '../../core/state/useAuthorGateStore';
import { prefetchChunkOnce } from '../../hooks/useIdlePrefetch';

const TOOL_PREFETCHERS: Partial<Record<QuickToolDescriptor['id'], () => Promise<unknown>>> = {
  author_studio: () => import('../../features/author-studio/AuthorStudio'),
  simulator_lab: () => import('../../features/simulator-lab/SimulatorLabView'),
  diary: () => import('../../features/diary/DiaryAndScheduleModal'),
};
import {
  DEFAULT_LIFE_SKILLS_TAB,
  QuickToolDescriptor,
  QuickToolId,
  QuickToolSurface,
  getQuickToolsForSurface,
} from './quickToolsRegistry';

const QUICK_TOOL_ICONS: Record<QuickToolId, LucideIcon> = {
  simulator_lab: FlaskConical,
  diary: CalendarDays,
  audiobook: Headphones,
  coop: Handshake,
  life_skills: Shield,
  keepsakes: Landmark,
  music_studio: Music,
  author_studio: Lock,
};

export interface QuickToolLaunchContext {
  surface: QuickToolSurface;
  openSimulatorLab: (fromView?: 'doors' | 'bookshelf') => void;
  openDiary: (tab?: 'schedule' | 'diary') => void;
  openAudiobook: () => void;
  openCoop: () => void;
  openCartridges: (tab?: 'law' | 'valeology' | 'ecology' | 'diction' | 'resilience') => void;
  openKeepsakesHall: () => void;
  openMusicStudio: () => void;
  openAuthorStudio: () => void;
}

export function launchQuickTool(tool: QuickToolDescriptor, ctx: QuickToolLaunchContext): void {
  switch (tool.id) {
    case 'simulator_lab':
      ctx.openSimulatorLab(ctx.surface === 'settings' ? undefined : ctx.surface);
      return;
    case 'diary':
      ctx.openDiary(tool.defaultDiaryTab ?? 'schedule');
      return;
    case 'audiobook':
      ctx.openAudiobook();
      return;
    case 'coop':
      ctx.openCoop();
      return;
    case 'life_skills':
      ctx.openCartridges(tool.defaultCartridgeTab ?? DEFAULT_LIFE_SKILLS_TAB);
      return;
    case 'keepsakes':
      ctx.openKeepsakesHall();
      return;
    case 'music_studio':
      ctx.openMusicStudio();
      return;
    case 'author_studio':
      ctx.openAuthorStudio();
      return;
  }
}

interface QuickToolsStripProps {
  surface: 'doors' | 'bookshelf';
  onOpenAuthorStudio?: () => void;
  useShortLabels?: boolean;
  buttonClassName?: string;
}

export const QuickToolsStrip: React.FC<QuickToolsStripProps> = ({
  surface,
  onOpenAuthorStudio,
  useShortLabels = false,
  buttonClassName = 'font-bold text-xs',
}) => {
  const {
    openSimulatorLab,
    openDiary,
    openAudiobook,
    openCoop,
    openCartridges,
    openKeepsakesHall,
    openAuthorStudio,
  } = useSessionStore(
    useShallow((s) => ({
      openSimulatorLab: s.openSimulatorLab,
      openDiary: s.openDiary,
      openAudiobook: s.openAudiobook,
      openCoop: s.openCoop,
      openCartridges: s.openCartridges,
      openKeepsakesHall: s.openKeepsakesHall,
      openAuthorStudio: s.openAuthorStudio,
    }))
  );
  const setStudioModalOpen = useMusicStudioStore((s) => s.setStudioModalOpen);
  const requestAuthorAccess = useAuthorGateStore((s) => s.requestAuthorAccess);

  const tools = getQuickToolsForSurface(surface);

  const ctx: QuickToolLaunchContext = {
    surface,
    openSimulatorLab,
    openDiary,
    openAudiobook,
    openCoop,
    openCartridges,
    openKeepsakesHall,
    openMusicStudio: () => setStudioModalOpen(true),
    openAuthorStudio: () => {
      if (onOpenAuthorStudio) {
        onOpenAuthorStudio();
        return;
      }
      requestAuthorAccess(() => {
        openAuthorStudio(surface);
      });
    },
  };

  return (
    <>
      {tools.map((tool) => {
        const isAuthor = Boolean(tool.requiresAuthorGate);
        const label = useShortLabels ? tool.shortLabel : tool.label;
        const prefetcher = TOOL_PREFETCHERS[tool.id];
        const handlePrefetch = prefetcher
          ? () => prefetchChunkOnce(`tool:${tool.id}`, prefetcher)
          : undefined;
        const ToolIcon = QUICK_TOOL_ICONS[tool.id];
        return (
          <Button
            key={tool.id}
            type="button"
            variant={isAuthor ? 'accent' : 'outline'}
            size="sm"
            title={tool.description}
            onMouseEnter={handlePrefetch}
            onFocus={handlePrefetch}
            onClick={() => launchQuickTool(tool, ctx)}
            className={
              isAuthor
                ? 'font-bold text-xs min-h-[40px] sm:min-h-0'
                : `${buttonClassName} min-h-[40px] sm:min-h-0`
            }
          >
            <ToolIcon size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>{label}</span>
          </Button>
        );
      })}
    </>
  );
};
