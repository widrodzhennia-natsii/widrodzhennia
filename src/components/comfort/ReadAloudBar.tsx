import React, { useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { SpeechSnapshot, systemSpeechService } from '../../core/audio/systemSpeechService';
import { bufferedAmbientEngine } from '../../core/audio/bufferedAmbientEngine';

interface ReadAloudBarProps {
  sourceId: string;
  text: string;
  clipKey?: string;
  showRevealWithSoundButton?: boolean;
  isRevealWithSoundActive?: boolean;
  onReplayRevealWithSound?: () => void;
  compact?: boolean;
}

export const ReadAloudBar: React.FC<ReadAloudBarProps> = ({
  sourceId,
  text,
  clipKey,
  showRevealWithSoundButton = false,
  isRevealWithSoundActive = false,
  onReplayRevealWithSound,
  compact = true,
}) => {
  const [snapshot, setSnapshot] = useState<SpeechSnapshot>(() =>
    systemSpeechService.getSnapshot()
  );

  useEffect(() => {
    return systemSpeechService.subscribe(setSnapshot);
  }, []);

  const isThisActive = snapshot.activeSourceId === sourceId;
  const isSpeakingHere = isThisActive && snapshot.status === 'speaking';
  const isPausedHere = isThisActive && snapshot.status === 'paused';
  const isUnavailableHere = isThisActive && snapshot.status === 'unavailable';

  useEffect(() => {
    if (!isSpeakingHere) return;
    bufferedAmbientEngine.setDucking(true);
    return () => {
      bufferedAmbientEngine.setDucking(false);
    };
  }, [isSpeakingHere]);

  const handleReadClick = () => {
    if (!snapshot.supported) {
      systemSpeechService.speak(text, { sourceId, clipKey });
      return;
    }
    if (isSpeakingHere) {
      systemSpeechService.pause();
    } else if (isPausedHere) {
      systemSpeechService.resume();
    } else {
      systemSpeechService.speak(text, { sourceId, clipKey });
    }
  };

  return (
    <div
      className="read-aloud-bar flex flex-wrap items-center gap-1.5 min-w-0 max-w-full"
      role="group"
      aria-label="Озвучення тексту та ефекти діалогу"
    >
      <Button
        type="button"
        variant={isSpeakingHere || isPausedHere ? 'accent' : 'outline'}
        size="sm"
        onClick={handleReadClick}
        title="Системний голос пристрою (Web Speech API · uk-UA), не аудіосимуляція"
        aria-label="Прочитати текст вголос системним голосом пристрою (Web Speech API)"
      >
        {isSpeakingHere ? (
          <span>⏸ Пауза</span>
        ) : isPausedHere ? (
          <span>▶ Продовжити</span>
        ) : (
          <span>🔊 {compact ? 'Прочитати вголос' : 'Прочитати текст вголос'}</span>
        )}
      </Button>

      {(isSpeakingHere || isPausedHere) && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => systemSpeechService.stop()}
          aria-label="Зупинити озвучення"
        >
          ⏹ Стоп
        </Button>
      )}

      {showRevealWithSoundButton && onReplayRevealWithSound && (
        <Button
          type="button"
          variant={isRevealWithSoundActive ? 'accent' : 'outline'}
          size="sm"
          onClick={onReplayRevealWithSound}
          title="Поступова поява тексту діалогу з легким аудіоефектом"
          aria-label="Увімкнути або повторити поступову появу діалогу з аудіоефектами"
        >
          🎭 Поява з аудіоефектами
        </Button>
      )}

      {isUnavailableHere && (
        <span className="text-[11px] font-semibold text-[var(--text-muted)]">
          Системне озвучення недоступне у цьому браузері
        </span>
      )}
    </div>
  );
};
