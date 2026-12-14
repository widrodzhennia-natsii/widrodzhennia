import React, { useCallback, useEffect, useId, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { MicroFeedPaceTrack } from './MicroFeedPaceTrack';
import { useMicroFeedPaceTimer } from './useMicroFeedPaceTimer';

interface MicroFeedPaceBarProps {
  slideKey: string;
  currentIndex: number;
  totalSlides: number;
  estimatedSec: number;
  isActive?: boolean;
  isPaused: boolean;
  showPaceTimer: boolean;
  autoAdvanceOnTimer: boolean;
  calmMotion: boolean;
  onTogglePause: () => void;
  onToggleAutoAdvance: () => void;
  onPaceElapsed: () => void;
}

export const MicroFeedPaceBar: React.FC<MicroFeedPaceBarProps> = ({
  slideKey,
  currentIndex,
  totalSlides,
  estimatedSec,
  isActive = true,
  isPaused,
  showPaceTimer,
  autoAdvanceOnTimer,
  calmMotion,
  onTogglePause,
  onToggleAutoAdvance,
  onPaceElapsed,
}) => {
  const reactUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const safeSlideId = `${slideKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(-24)}_${reactUid}`;
  const clampedDurationSec = Math.max(5, Math.min(180, Math.round(estimatedSec || 20)));
  const signaledRef = useRef(false);
  const onPaceElapsedRef = useRef(onPaceElapsed);
  onPaceElapsedRef.current = onPaceElapsed;

  useEffect(() => {
    signaledRef.current = false;
  }, [slideKey, currentIndex, isActive, clampedDurationSec]);

  const handleTrackComplete = useCallback(() => {
    if (signaledRef.current || !isActive || isPaused) return;
    signaledRef.current = true;
    onPaceElapsedRef.current();
  }, [isActive, isPaused]);

  useMicroFeedPaceTimer({
    slideKey,
    durationSec: clampedDurationSec,
    enabled: showPaceTimer,
    isActive,
    isPaused,
    onElapsed: handleTrackComplete,
  });

  return (
    <div id={`pace_bar_${safeSlideId}`} className="space-y-1 sm:space-y-1.5 min-w-0 max-w-full">
      <MicroFeedPaceTrack
        safeSlideId={safeSlideId}
        slideKey={slideKey}
        currentIndex={currentIndex}
        totalSlides={totalSlides}
        durationSec={clampedDurationSec}
        isActive={isActive}
        isPaused={isPaused}
        showPaceTimer={showPaceTimer}
        calmMotion={calmMotion}
      />

      {showPaceTimer && (
        <div
          id={`pace_controls_${safeSlideId}`}
          className="flex flex-wrap items-center justify-between gap-1 text-[11px] sm:text-xs text-[var(--text-muted)] min-w-0 max-w-full"
        >
          <span className="tabular-nums font-semibold truncate">
            {isPaused || !isActive
              ? `⏸ Пауза · ${clampedDurationSec} с`
              : `⏱ ${clampedDurationSec} с${autoAdvanceOnTimer ? ' · авто' : ''}`}
          </span>
          <div className="flex items-center gap-1 min-w-0">
            <Button
              id={`pace_auto_btn_${safeSlideId}`}
              type="button"
              variant={autoAdvanceOnTimer ? 'accent' : 'outline'}
              size="sm"
              onClick={onToggleAutoAdvance}
              aria-pressed={autoAdvanceOnTimer}
              aria-label="Автоперехід після завершення таймера"
              className="!min-h-[30px] sm:!min-h-[34px] !py-0.5 !px-2 text-[11px] sm:text-xs"
            >
              {autoAdvanceOnTimer ? '↻ Авто' : '↻ Вручну'}
            </Button>
            <Button
              id={`pace_pause_btn_${safeSlideId}`}
              type="button"
              variant="outline"
              size="sm"
              onClick={onTogglePause}
              aria-label={isPaused ? 'Відновити темп' : 'Призупинити темп'}
              className="!min-h-[30px] sm:!min-h-[34px] !py-0.5 !px-2 text-[11px] sm:text-xs"
            >
              {isPaused ? '▶' : '⏸'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
