import React, { useEffect, useRef, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { SomaticPauseModal, SomaticActivityId } from '../story-player/SomaticPauseModal';
import type { DevelopmentalScenario } from '../../core/contracts/developmental.schema';
import { DEFAULT_BREAK_END_PHRASE, GuidedSoundMode, playGuidedAlert } from './guidedScheduleAudio';
import { formatClockMmSs } from './GuidedLessonHud';

const MOVEMENT_PROMPTS = [
  '🧍 Встаньте зі стільця та м’яко потягніться руками вгору й у сторони.',
  '👀 Подивіться у вікно вдалину на 20 секунд, щоб розслабити м’язи очей.',
  '💧 Зробіть кілька ковтків води та провітріть кімнату, якщо є можливість.',
  '🔄 Виконайте 5 повільних обертів плечима назад і розправте спину.',
  '🚶 Пройдіться по кімнаті хвилину — дайте ногам і спині змінити позу.',
];

interface GuidedBreakModalProps {
  isOpen: boolean;
  breakMinutes: number;
  fullBreakTimer: boolean;
  activityId: SomaticActivityId;
  scenario?: DevelopmentalScenario;
  nextSlotTitle?: string;
  soundMode: GuidedSoundMode;
  soundVolume: number;
  breakEndPhrase?: string;
  onComplete: (elapsedBreakSec: number) => void;
  onSkip: () => void;
}

export const GuidedBreakModal: React.FC<GuidedBreakModalProps> = ({
  isOpen,
  breakMinutes,
  fullBreakTimer,
  activityId,
  scenario,
  nextSlotTitle,
  soundMode,
  soundVolume,
  breakEndPhrase,
  onComplete,
  onSkip,
}) => {
  const totalSec = fullBreakTimer
    ? Math.max(60, Math.round((breakMinutes || 5) * 60))
    : Math.min(45, Math.max(15, Math.round((breakMinutes || 5) * 4)));

  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isSomaticOpen, setIsSomaticOpen] = useState(() => Boolean(isOpen && scenario));
  const alertedEndRef = useRef(false);
  const anchorMsRef = useRef<number>(Date.now());
  const promptIdx = Math.floor(elapsedSec / 45) % MOVEMENT_PROMPTS.length;

  useEffect(() => {
    if (!isOpen) return;
    setElapsedSec(0);
    setIsPaused(false);
    setIsSomaticOpen(Boolean(scenario));
    alertedEndRef.current = false;
    anchorMsRef.current = Date.now();
  }, [isOpen, totalSec, scenario?.id]);

  useEffect(() => {
    if (!isOpen || isPaused || isSomaticOpen) return;
    anchorMsRef.current = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.floor((now - anchorMsRef.current) / 1000);
      if (delta <= 0) return;
      anchorMsRef.current += delta * 1000;
      setElapsedSec((prev) => Math.min(totalSec, prev + Math.min(delta, 30)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, isPaused, isSomaticOpen, totalSec]);

  const remainingSec = Math.max(0, totalSec - elapsedSec);
  const isFinished = remainingSec <= 0;

  useEffect(() => {
    if (!isOpen || !isFinished || alertedEndRef.current) return;
    alertedEndRef.current = true;
    void playGuidedAlert('break_end', {
      mode: soundMode,
      volume: soundVolume,
      breakEndPhrase: breakEndPhrase || DEFAULT_BREAK_END_PHRASE,
    });
  }, [isOpen, isFinished, soundMode, soundVolume, breakEndPhrase]);

  if (!isOpen) return null;

  if (isSomaticOpen) {
    const somaticDurationSec = Math.min(60, Math.max(20, scenario?.durationSec ?? 35));
    return (
      <SomaticPauseModal
        isOpen={true}
        activityId={activityId}
        scenario={scenario}
        durationSec={somaticDurationSec}
        onComplete={() => {
          setIsSomaticOpen(false);
          setElapsedSec((prev) => Math.min(totalSec, prev + somaticDurationSec));
        }}
        onClose={() => setIsSomaticOpen(false)}
      />
    );
  }

  const progressPct = totalSec > 0 ? Math.min(100, Math.round((elapsedSec / totalSec) * 100)) : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onSkip}
      title={isFinished ? '✨ Перерва завершена!' : '🧘 Перерва для руху та відпочинку'}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-3.5 text-center text-xs">
        <div
          className={`p-3 rounded-[var(--radius-sm)] border ${
            isFinished
              ? 'border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)]'
              : 'border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)]'
          } space-y-1`}
        >
          <div className="text-3xl font-black font-mono tabular-nums">
            {isFinished ? '00:00' : formatClockMmSs(remainingSec)}
          </div>
          <div className="font-bold">
            {isFinished
              ? breakEndPhrase?.trim() || DEFAULT_BREAK_END_PHRASE
              : `Запланована перерва: ${breakMinutes} хв${nextSlotTitle ? ` · Далі: ${nextSlotTitle}` : ''}`}
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-[var(--surface-alt)] border border-[var(--border)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)] leading-relaxed font-semibold space-y-1">
          <div>
            {isFinished
              ? 'Час повертатися з новими силами до наступного етапу маршруту!'
              : MOVEMENT_PROMPTS[promptIdx]}
          </div>
          {!isFinished && scenario && (
            <div className="text-[11px] font-bold text-[var(--text-muted)]">
              Вправа перерви: {scenario.title}
            </div>
          )}
        </div>

        {!isFinished && (
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsPaused((p) => !p)}
            >
              {isPaused ? '▶ Продовжити таймер' : '⏸ Пауза'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsSomaticOpen(true)}
            >
              {scenario ? '🌿 Повторити вправу розвантаження' : '🧘 Коротка розминка'}
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border)]">
          <Button type="button" variant="outline" size="sm" onClick={onSkip}>
            ⏩ Пропустити перерву
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => onComplete(elapsedSec)}
          >
            {isFinished ? '▶ До наступного уроку' : '✓ Завершити перерву'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
