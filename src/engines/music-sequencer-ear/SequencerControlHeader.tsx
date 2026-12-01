import React from 'react';
import { Button } from '../../components/ui/Button';
import {
  ACTIVE_INSTRUMENTS,
  ActiveInstrumentTimbreId,
  GradeMusicProfile,
  TimeSignatureId,
} from '../../core/audio/musicTheory';
import { MusicDifficulty } from './musicTheoryAndPresets';

interface SequencerControlHeaderProps {
  mode: 'ear_melody' | 'rhythm_grid';
  title?: string;
  instruction?: string;
  gradeProfile: GradeMusicProfile;
  timeSignature: TimeSignatureId;
  scaleLabel: string;
  effectiveTempoBpm: number;
  difficulty: MusicDifficulty;
  timbre: ActiveInstrumentTimbreId;
  onChangeTimbre: (t: ActiveInstrumentTimbreId) => void;
  allowTempoControl: boolean;
  speedMultiplier: 0.75 | 1 | 1.25;
  onChangeSpeed: (mult: 0.75 | 1 | 1.25) => void;
  metronomeOn: boolean;
  onToggleMetronome: () => void;
  playingKind: 'none' | 'reference' | 'user' | 'compare';
  playingSlotIdx: number | null;
  auditioningNoteId: string | null;
  totalSlotsCount: number;
  filledNotesCount: number;
  activeSlotIdx: number;
  onPlayReference: () => void;
  onPlayUser: () => void;
  onCompareActiveSlot: () => void;
  onStopPlayback: () => void;
}

export const SequencerControlHeader: React.FC<SequencerControlHeaderProps> = ({
  mode,
  title,
  instruction,
  gradeProfile,
  timeSignature,
  scaleLabel,
  effectiveTempoBpm,
  difficulty,
  timbre,
  onChangeTimbre,
  allowTempoControl,
  speedMultiplier,
  onChangeSpeed,
  metronomeOn,
  onToggleMetronome,
  playingKind,
  playingSlotIdx,
  auditioningNoteId,
  totalSlotsCount,
  filledNotesCount,
  activeSlotIdx,
  onPlayReference,
  onPlayUser,
  onCompareActiveSlot,
  onStopPlayback,
}) => (
  <>
    <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[var(--border)]">
      <div className="space-y-1 min-w-0">
        <h4 className="text-sm font-extrabold text-[var(--primary-dark)] flex items-center gap-1.5">
          <span aria-hidden="true">{mode === 'rhythm_grid' ? '🥁' : '🎹'}</span>
          <span>{title || (mode === 'rhythm_grid' ? 'Конструктор музичного ритму' : 'Музичний слуховий тренажер')}</span>
        </h4>
        <p className="text-xs text-[var(--text-muted)] font-medium">
          {instruction ||
            (mode === 'rhythm_grid'
              ? 'Послухайте ритм-зразок і відтворіть чергування сильних, легких долей та пауз.'
              : 'Прослухайте мелодію та зберіть її у подвійному українсько-міжнародному позначенні.')}
        </p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono font-bold text-[var(--text-muted)] tabular-nums">
          <span>{gradeProfile.band} кл.</span>
          <span aria-hidden="true">·</span>
          <span>{mode === 'rhythm_grid' ? `Розмір ${timeSignature}` : scaleLabel}</span>
          <span aria-hidden="true">·</span>
          <span>♩ = {effectiveTempoBpm} BPM</span>
          {mode === 'ear_melody' && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {difficulty === 'beginner'
                  ? 'Початковий (за прикладом)'
                  : difficulty === 'intermediate'
                  ? 'Середній (на слух)'
                  : 'Складний (сліпий диктант)'}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
        {mode === 'ear_melody' && (
          <div className="inline-flex flex-wrap max-w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-0.5">
            {ACTIVE_INSTRUMENTS.map((inst) => (
              <button
                key={inst.id}
                type="button"
                onClick={() => onChangeTimbre(inst.id)}
                className={`px-2 py-1 text-[11px] font-bold rounded-[4px] whitespace-nowrap cursor-pointer transition-colors ${
                  timbre === inst.id
                    ? 'bg-[var(--surface)] text-[var(--primary-dark)] shadow-xs border border-[var(--border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
                title={`${inst.uaName} / ${inst.intlName}: ${inst.description}`}
              >
                {inst.uaName}
              </button>
            ))}
          </div>
        )}

        {allowTempoControl && (
          <div
            className="inline-flex flex-wrap max-w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-0.5 tabular-nums"
            title="Швидкість відтворення в реальному часі"
          >
            {([0.75, 1, 1.25] as const).map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => onChangeSpeed(mult)}
                className={`px-2 py-1 text-[11px] font-mono font-bold rounded-[4px] whitespace-nowrap cursor-pointer transition-colors ${
                  speedMultiplier === mult
                    ? 'bg-[var(--surface)] text-[var(--primary-dark)] shadow-xs border border-[var(--border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {mult}×
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleMetronome}
          className={`px-2.5 py-1.5 text-[11px] font-bold rounded-[var(--radius-sm)] border whitespace-nowrap cursor-pointer transition-colors ${
            metronomeOn
              ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
              : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
          title="Супровідний пульс метронома під час програвання послідовності"
        >
          ⏱ Метроном
        </button>
      </div>
    </div>

    <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] flex flex-col gap-2.5">
      <div className="flex items-center gap-2 text-xs font-bold min-h-[1.25rem] leading-5 tabular-nums">
        <span aria-hidden="true" className="shrink-0">🔊</span>
        <span className="truncate">
          {playingKind === 'reference' && playingSlotIdx !== null
            ? `Звучить зразок: крок ${playingSlotIdx + 1} з ${totalSlotsCount}`
            : playingKind === 'user' && playingSlotIdx !== null
            ? `Звучить ваш варіант: крок ${playingSlotIdx + 1} з ${totalSlotsCount}`
            : mode === 'ear_melody'
            ? 'Натисніть «Послухати зразок» або спробуйте звукоряд клавішами A–K'
            : 'Натисніть «Послухати зразок», щоб почути ритмічний малюнок'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="primary" size="sm" onClick={onPlayReference}>
          🔊 Послухати зразок
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onPlayUser} disabled={mode === 'ear_melody' && filledNotesCount === 0}>
          ▶ Мій варіант
        </Button>
        {mode === 'ear_melody' && difficulty === 'beginner' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-w-[8.75rem] tabular-nums"
            disabled={!filledNotesCount}
            onClick={onCompareActiveSlot}
            title="Звучить спочатку еталонна нота позиції, потім ваша для прямого порівняння"
          >
            ⚖️ Порівняти #{activeSlotIdx + 1}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={playingKind === 'none' && !auditioningNoteId}
          onClick={onStopPlayback}
          title="Плавно заглушити звук"
        >
          ⏹ Стоп
        </Button>
      </div>
    </div>
  </>
);
