import React from 'react';
import { Button } from '../../components/ui/Button';

interface MicroFeedRoundSummaryProps {
  framesCount: number;
  anchorsSaved: number;
  checksPassed: number;
  lessonJumps: number;
  onAddMoreRound: () => void;
  onExportSession?: () => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

export const MicroFeedRoundSummary: React.FC<MicroFeedRoundSummaryProps> = ({
  framesCount,
  anchorsSaved,
  checksPassed,
  lessonJumps,
  onAddMoreRound,
  onExportSession,
  onOpenSettings,
  onClose,
}) => {
  return (
    <section
      aria-label="Підсумок раунду мікрострічки"
      className="h-full w-full snap-start snap-always flex flex-col justify-center bg-[var(--surface)] text-[var(--text)] p-5 sm:p-7 overflow-y-auto"
    >
      <div className="space-y-4 max-w-md mx-auto w-full text-center">
        <div className="text-3xl" aria-hidden="true">
          🌱
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--primary-dark)]">
          Раунд із {framesCount} фреймів завершено
        </h2>
        <p className="text-[15px] text-[var(--text-muted)] leading-relaxed">
          Зернятка пам’яті посіяно спокійно та без перевантаження.
        </p>

        <div className="surface-subtle rounded-[var(--radius-md)] p-4 space-y-2 text-[15px] text-left">
          <div className="flex justify-between gap-2">
            <span>Закріплено якорів / FSRS:</span>
            <strong className="tabular-nums text-[var(--accent)]">{anchorsSaved}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span>Успішних перевірок:</span>
            <strong className="tabular-nums text-[var(--ok-text)]">{checksPassed}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span>Переходів у повний урок:</span>
            <strong className="tabular-nums">{lessonJumps}</strong>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 pt-2 min-w-0 max-w-full">
          <Button type="button" variant="primary" onClick={onAddMoreRound} className="min-h-[44px]">
            ⚡ Додати ще 5 фреймів
          </Button>
          {onExportSession && framesCount > 0 && (
            <Button type="button" variant="outline" onClick={onExportSession} className="min-h-[44px]">
              🎬 Експортувати серію ({framesCount} карток) у PNG/відео/GIF
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onOpenSettings} className="min-h-[44px]">
            ⚙️ Змінити клас / режим
          </Button>
          <Button type="button" variant="accent" onClick={onClose} className="min-h-[44px]">
            Повернутися до навчання
          </Button>
        </div>
      </div>
    </section>
  );
};
