import React from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Settings,
  Volume2,
  Zap,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { FsrsRating } from '../../core/storage/db';
import { formatFsrsIntervalUk, previewFsrsIntervals } from '../../core/pedagogy/fsrsScheduler';

interface MicroFeedActionRailProps {
  frameId: string;
  index: number;
  total: number;
  isSpeaking: boolean;
  isSavedToNote: boolean;
  ratedFsrs?: FsrsRating;
  isFsrsOpen: boolean;
  hasNextPulse: boolean;
  onGoPrev: () => void;
  onGoNext: () => void;
  onToggleSpeak: () => void;
  onToggleFsrsDrawer: () => void;
  onRateFsrs: (rating: FsrsRating) => void;
  onSaveToNote: () => void;
  onJumpToLesson: () => void;
  onOpenSettings: () => void;
}

const FSRS_LABELS: Array<{ rating: FsrsRating; label: string }> = [
  { rating: 1, label: 'Знову' },
  { rating: 2, label: 'Важко' },
  { rating: 3, label: 'Добре' },
  { rating: 4, label: 'Легко' },
];

export const MicroFeedFsrsBar: React.FC<{
  ratedFsrs?: FsrsRating;
  onRateFsrs: (rating: FsrsRating) => void;
}> = ({ ratedFsrs, onRateFsrs }) => {
  const intervals = previewFsrsIntervals(null);

  return (
    <div className="surface-subtle rounded-[var(--radius-sm)] p-2.5 space-y-2 min-w-0 max-w-full">
      <div className="text-xs font-bold text-[var(--text-muted)]">
        Закріпити в інтервальному повторенні FSRS (1 тап):
      </div>
      <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
        {FSRS_LABELS.map((item) => (
          <Button
            key={item.rating}
            type="button"
            variant={ratedFsrs === item.rating ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onRateFsrs(item.rating)}
            className="min-h-[40px]"
          >
            {item.rating} · {item.label} ({formatFsrsIntervalUk(intervals[item.rating])})
          </Button>
        ))}
      </div>
    </div>
  );
};

export const MicroFeedDesktopRail: React.FC<MicroFeedActionRailProps> = ({
  frameId,
  index,
  total,
  isSpeaking,
  isSavedToNote,
  ratedFsrs,
  isFsrsOpen,
  hasNextPulse,
  onGoPrev,
  onGoNext,
  onToggleSpeak,
  onToggleFsrsDrawer,
  onSaveToNote,
  onJumpToLesson,
  onOpenSettings,
}) => {
  const safeId = frameId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(-24);
  return (
    <aside
      id={`desktop_rail_${safeId}`}
      aria-label="Швидкі дії картки"
      className="hidden sm:flex flex-col items-stretch gap-1 lg:gap-1.5 pb-1 w-[74px] lg:w-[76px] min-h-0 max-h-full overflow-y-auto shrink-0"
    >
      <button
        id={`rail_prev_${safeId}`}
        type="button"
        onClick={onGoPrev}
        disabled={index === 0}
        aria-label="Попередня картка"
        title="Попередня картка (↑)"
        className="micro-action-tile w-full mt-auto"
      >
        <ChevronUp className="w-4 h-4 shrink-0" />
        <span>Назад</span>
      </button>

      <button
        id={`rail_speak_${safeId}`}
        type="button"
        onClick={onToggleSpeak}
        aria-label="Озвучити картку"
        title="Озвучити текст картки"
        className={`micro-action-tile w-full ${isSpeaking ? 'micro-action-tile--primary' : ''}`}
      >
        <Volume2 className="w-4 h-4 shrink-0" />
        <span>Звук</span>
      </button>

      <button
        id={`rail_fsrs_${safeId}`}
        type="button"
        onClick={onToggleFsrsDrawer}
        aria-label="Інтервальне повторення FSRS"
        title="Оцінити та запланувати повторення FSRS"
        className={`micro-action-tile w-full ${
          ratedFsrs || isFsrsOpen ? 'micro-action-tile--accent' : ''
        }`}
      >
        {ratedFsrs ? <Check className="w-4 h-4 shrink-0" /> : <Zap className="w-4 h-4 shrink-0" />}
        <span>FSRS</span>
      </button>

      <button
        id={`rail_note_${safeId}`}
        type="button"
        onClick={onSaveToNote}
        aria-label="Зберегти в записник"
        title="Зберегти якір у записник"
        className={`micro-action-tile w-full ${isSavedToNote ? 'micro-action-tile--primary' : ''}`}
      >
        <Bookmark className="w-4 h-4 shrink-0" />
        <span>{isSavedToNote ? 'У нот.' : 'Нотатка'}</span>
      </button>

      <button
        id={`rail_lesson_${safeId}`}
        type="button"
        onClick={onJumpToLesson}
        aria-label="Відкрити повний урок"
        title="Перейти до повного уроку цієї теми"
        className="micro-action-tile w-full"
      >
        <BookOpen className="w-4 h-4 shrink-0" />
        <span>Урок</span>
      </button>

      <button
        id={`rail_settings_${safeId}`}
        type="button"
        onClick={onOpenSettings}
        aria-label="Налаштування стрічки"
        title="Налаштування та власні слайди"
        className="micro-action-tile w-full lg:hidden"
      >
        <Settings className="w-4 h-4 shrink-0" />
        <span>Опції</span>
      </button>

      <button
        id={`rail_next_${safeId}`}
        type="button"
        onClick={onGoNext}
        disabled={index >= total - 1}
        aria-label="Наступна картка"
        title="Наступна картка (↓ або свайп)"
        className={`micro-action-tile w-full ${
          hasNextPulse ? 'micro-action-tile--accent' : 'micro-action-tile--primary'
        }`}
      >
        <ChevronDown className="w-4 h-4 shrink-0" />
        <span>Далі</span>
      </button>
    </aside>
  );
};

export const MicroFeedMobileDock: React.FC<MicroFeedActionRailProps> = ({
  frameId,
  index,
  total,
  isSpeaking,
  isSavedToNote,
  ratedFsrs,
  isFsrsOpen,
  hasNextPulse,
  onGoPrev,
  onGoNext,
  onToggleSpeak,
  onToggleFsrsDrawer,
  onSaveToNote,
  onJumpToLesson,
}) => {
  const safeId = frameId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(-24);
  return (
    <nav
      id={`mobile_dock_${safeId}`}
      aria-label="Панель дій для мобільного"
      className="sm:hidden grid grid-cols-6 gap-1 pt-1.5 min-w-0 max-w-full"
    >
      <button
        id={`dock_prev_${safeId}`}
        type="button"
        onClick={onGoPrev}
        disabled={index === 0}
        aria-label="Попередня картка"
        className="micro-action-tile"
      >
        <ChevronUp className="w-4 h-4 shrink-0" />
        <span className="truncate max-w-full">Назад</span>
      </button>

      <button
        id={`dock_speak_${safeId}`}
        type="button"
        onClick={onToggleSpeak}
        aria-label="Озвучити"
        className={`micro-action-tile ${isSpeaking ? 'micro-action-tile--primary' : ''}`}
      >
        <Volume2 className="w-4 h-4 shrink-0" />
        <span className="truncate max-w-full">Звук</span>
      </button>

      <button
        id={`dock_fsrs_${safeId}`}
        type="button"
        onClick={onToggleFsrsDrawer}
        aria-label="Закріпити в FSRS"
        className={`micro-action-tile ${
          ratedFsrs || isFsrsOpen ? 'micro-action-tile--accent' : ''
        }`}
      >
        {ratedFsrs ? <Check className="w-4 h-4 shrink-0" /> : <Zap className="w-4 h-4 shrink-0" />}
        <span className="truncate max-w-full">FSRS</span>
      </button>

      <button
        id={`dock_note_${safeId}`}
        type="button"
        onClick={onSaveToNote}
        aria-label="Зберегти у записник"
        className={`micro-action-tile ${isSavedToNote ? 'micro-action-tile--primary' : ''}`}
      >
        <Bookmark className="w-4 h-4 shrink-0" />
        <span className="truncate max-w-full">{isSavedToNote ? 'Є' : 'Нотат.'}</span>
      </button>

      <button
        id={`dock_lesson_${safeId}`}
        type="button"
        onClick={onJumpToLesson}
        aria-label="Відкрити повний урок"
        className="micro-action-tile"
      >
        <BookOpen className="w-4 h-4 shrink-0" />
        <span className="truncate max-w-full">Урок</span>
      </button>

      <button
        id={`dock_next_${safeId}`}
        type="button"
        onClick={onGoNext}
        disabled={index >= total - 1}
        aria-label="Наступна картка"
        className={`micro-action-tile ${
          hasNextPulse ? 'micro-action-tile--accent' : 'micro-action-tile--primary'
        }`}
      >
        <ChevronDown className="w-4 h-4 shrink-0" />
        <span className="truncate max-w-full">Далі</span>
      </button>
    </nav>
  );
};
