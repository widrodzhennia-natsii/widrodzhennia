import React from 'react';

interface MicroFeedPaceTrackProps {
  safeSlideId: string;
  slideKey: string;
  currentIndex: number;
  totalSlides: number;
  durationSec: number;
  isActive: boolean;
  isPaused: boolean;
  showPaceTimer: boolean;
  calmMotion: boolean;
  onAnimationEnd: () => void;
}

export const MicroFeedPaceTrack: React.FC<MicroFeedPaceTrackProps> = ({
  safeSlideId,
  slideKey,
  currentIndex,
  totalSlides,
  durationSec,
  isActive,
  isPaused,
  showPaceTimer,
  calmMotion,
  onAnimationEnd,
}) => {
  const effectivePaused = isPaused || !isActive;

  return (
    <div
      id={`pace_tracks_${safeSlideId}`}
      className={`flex items-center ${totalSlides > 16 ? 'gap-0.5' : 'gap-1'}`}
      aria-hidden="true"
    >
      {Array.from({ length: totalSlides }, (_, idx) => {
        if (idx < currentIndex) {
          return (
            <div
              key={`seg_${safeSlideId}_${idx}`}
              id={`pace_seg_${safeSlideId}_${idx}`}
              className="micro-pace-track"
            >
              <div
                id={`pace_fill_${safeSlideId}_${idx}`}
                className="micro-pace-fill micro-pace-fill--done"
              />
            </div>
          );
        }

        if (idx > currentIndex) {
          return (
            <div
              key={`seg_${safeSlideId}_${idx}`}
              id={`pace_seg_${safeSlideId}_${idx}`}
              className="micro-pace-track"
            >
              <div
                id={`pace_fill_${safeSlideId}_${idx}`}
                className="micro-pace-fill micro-pace-fill--upcoming"
              />
            </div>
          );
        }

        if (!showPaceTimer || calmMotion) {
          return (
            <div
              key={`seg_${safeSlideId}_${idx}`}
              id={`pace_seg_${safeSlideId}_${idx}`}
              className="micro-pace-track"
            >
              <div
                id={`pace_fill_${safeSlideId}_${idx}`}
                className="micro-pace-fill micro-pace-fill--static"
              />
            </div>
          );
        }

        const fillStateClass = effectivePaused
          ? 'micro-pace-fill--paused'
          : 'micro-pace-fill--running';

        return (
          <div
            key={`seg_${safeSlideId}_${idx}`}
            id={`pace_seg_${safeSlideId}_${idx}`}
            className="micro-pace-track"
          >
            <div
              key={`anim_${slideKey}_${idx}_${isActive ? '1' : '0'}`}
              id={`pace_fill_${safeSlideId}_${idx}`}
              className={`micro-pace-fill ${fillStateClass}`}
              style={{ animationDuration: `${durationSec}s` }}
              onAnimationEnd={() => {
                if (isActive && !effectivePaused) {
                  onAnimationEnd();
                }
              }}
            />
          </div>
        );
      })}
    </div>
  );
};
