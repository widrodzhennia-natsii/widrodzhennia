import React from 'react';
import {
  findNoteDef,
  MusicNoteDef,
  NOTE_DURATION_DEFS,
  RHYTHM_BEAT_META,
  RhythmBeatType,
} from '../../core/audio/musicTheory';
import { Button } from '../../components/ui/Button';
import { BeatNotationSvg, MiniStaffNoteSvg } from '../../components/widgets/MusicNotationSvg';
import { MusicDifficulty, ResolvedMusicStep } from './musicTheoryAndPresets';

interface SequencerGridAndStaffProps {
  mode: 'ear_melody' | 'rhythm_grid';
  difficulty: MusicDifficulty;
  isReadOnly: boolean;
  isSolved: boolean;
  strictSequential: boolean;
  playingKind: 'none' | 'reference' | 'user' | 'compare';
  playingSlotIdx: number | null;
  auditioningNoteId: string | null;
  activeSlotIdx: number;
  targetStepSpecs: ResolvedMusicStep[];
  targetNotesCount: number;
  slotNotes: Array<string | null>;
  filledNotesCount: number;
  availableNotes: MusicNoteDef[];
  beatPattern: RhythmBeatType[];
  allowSubdivisionBeat: boolean;
  onAuditionReferenceSlot: (idx: number) => void;
  onClearLastFilled: () => void;
  onClearAllSlots: () => void;
  onClearSlot: (idx: number) => void;
  onSelectSlot: (idx: number) => void;
  onAuditionNote: (note: MusicNoteDef) => void;
  onAssignNoteToSlot: (note: MusicNoteDef) => void;
  onVerifyMelody: () => void;
  onToggleBeat: (idx: number) => void;
  onResetRhythm: () => void;
  onVerifyRhythm: () => void;
}

export const SequencerGridAndStaff: React.FC<SequencerGridAndStaffProps> = ({
  mode,
  difficulty,
  isReadOnly,
  isSolved,
  strictSequential,
  playingKind,
  playingSlotIdx,
  auditioningNoteId,
  activeSlotIdx,
  targetStepSpecs,
  targetNotesCount,
  slotNotes,
  filledNotesCount,
  availableNotes,
  beatPattern,
  allowSubdivisionBeat,
  onAuditionReferenceSlot,
  onClearLastFilled,
  onClearAllSlots,
  onClearSlot,
  onSelectSlot,
  onAuditionNote,
  onAssignNoteToSlot,
  onVerifyMelody,
  onToggleBeat,
  onResetRhythm,
  onVerifyRhythm,
}) => {
  if (mode === 'rhythm_grid') {
    return (
      <>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[var(--text-muted)]">
            <span>Натискайте на долі такту, щоб змінити тривалість / акцент:</span>
            <span className="font-mono">
              {allowSubdivisionBeat
                ? '> ♩ Сильна → ♩ Легка (1/4) → ♪ Дрібна (1/8) → 𝄽 Пауза'
                : '> ♩ Сильна → ♩ Легка (1/4) → 𝄽 Пауза'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {beatPattern.map((beat, idx) => {
              const meta = RHYTHM_BEAT_META[beat] || RHYTHM_BEAT_META.rest;
              const isPlayingBeat = playingSlotIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isReadOnly || isSolved}
                  onClick={() => onToggleBeat(idx)}
                  className={`p-3 rounded-[var(--radius-sm)] border-2 flex flex-col items-center justify-center gap-1 min-h-[104px] cursor-pointer transition-colors tabular-nums touch-manipulation ${
                    isPlayingBeat
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)] ring-2 ring-[var(--accent)]'
                      : beat === 'strong'
                      ? 'bg-[var(--surface-alt)] border-[var(--accent)] text-[var(--primary-dark)]'
                      : beat === 'weak' || beat === 'sub'
                      ? 'bg-[var(--bg)] border-[var(--border-hover)] text-[var(--text)]'
                      : 'bg-[var(--surface)] border-dashed border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  <span className="text-[10px] font-mono font-bold">
                    Доля {idx + 1} · {meta.beats}×
                  </span>
                  <BeatNotationSvg kind={beat} active={isPlayingBeat} size={30} />
                  <span className="text-xs font-extrabold">{meta.uaLabel}</span>
                  <span className="text-[10px] font-mono font-medium opacity-85">{meta.intlLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="button" variant="outline" size="sm" disabled={isReadOnly || isSolved} onClick={onResetRhythm}>
            ↺ Скинути такт
          </Button>
          <Button type="button" variant="accent" disabled={isReadOnly || isSolved} onClick={onVerifyRhythm}>
            ✓ Перевірити ритм
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      {difficulty !== 'advanced' && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--text-muted)] min-h-[1.25rem]">
            <span>
              {difficulty === 'beginner'
                ? 'Приклад мелодії (нотний стан, тривалість і покрокове прослуховування):'
                : 'Індикатор кроків зразка (без підказки висоти):'}
            </span>
            {difficulty === 'beginner' && (
              <span className="font-normal">Натискайте «🔊 #N» для прослуховування окремої ноти</span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {targetStepSpecs.map((spec, idx) => {
              const refNote = findNoteDef(spec.noteId);
              const prevNote = idx > 0 ? findNoteDef(targetStepSpecs[idx - 1].noteId) : null;
              const durDef = NOTE_DURATION_DEFS[spec.durationId];
              const contour =
                refNote && prevNote
                  ? refNote.freq > prevNote.freq
                    ? '↗ вище'
                    : refNote.freq < prevNote.freq
                    ? '↘ нижче'
                    : '→ рівно'
                  : '● старт';
              const isRefPlaying = playingKind === 'reference' && playingSlotIdx === idx;
              const isTargetActive = !strictSequential && activeSlotIdx === idx && !isSolved;

              return difficulty === 'beginner' ? (
                <button
                  key={`ref_${idx}`}
                  type="button"
                  onClick={() => onAuditionReferenceSlot(idx)}
                  className={`h-[6.5rem] p-1.5 rounded-[var(--radius-sm)] border-2 flex flex-col justify-between transition-colors cursor-pointer tabular-nums touch-manipulation ${
                    isRefPlaying
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)] ring-2 ring-[var(--accent)]'
                      : isTargetActive
                      ? 'bg-[var(--surface-alt)] border-[var(--accent)] text-[var(--primary-dark)]'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] hover:border-[var(--accent)] text-[var(--text)]'
                  }`}
                  title={`Послухати крок #${idx + 1}: ${durDef.uaName} / ${durDef.intlName}`}
                >
                  <div className="w-full flex items-center justify-between text-[10px] font-mono font-bold px-0.5">
                    <span>🔊 #{idx + 1}</span>
                    <span className="opacity-85">{contour}</span>
                  </div>
                  {refNote && <MiniStaffNoteSvg staffStep={refNote.staffStep} isFlat={refNote.isFlat} active={isRefPlaying} />}
                  <span className="text-[10px] font-bold text-[var(--text-muted)] truncate w-full">
                    {durDef.symbolText} {durDef.uaName} · {durDef.ratioLabel}
                  </span>
                </button>
              ) : (
                <div
                  key={`ref_${idx}`}
                  className={`min-h-[2.75rem] py-2 px-2.5 rounded-[var(--radius-sm)] border flex items-center justify-between gap-1 text-[11px] font-mono font-bold transition-colors tabular-nums ${
                    isRefPlaying
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  <span>{isRefPlaying ? `🔊 #${idx + 1}` : `Крок #${idx + 1}`}</span>
                  <span>{durDef.ratioLabel}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--text-muted)] min-h-[1.25rem] tabular-nums">
          <span>
            Ваша мелодія ({filledNotesCount}/{targetNotesCount})
            {!strictSequential && !isSolved && !isReadOnly && <> · активна позиція #{activeSlotIdx + 1}</>}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={filledNotesCount === 0 || isReadOnly || isSolved}
              onClick={onClearLastFilled}
              className="underline hover:text-[var(--accent)] disabled:opacity-40 cursor-pointer"
            >
              ← Стерти останню
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              disabled={filledNotesCount === 0 || isReadOnly || isSolved}
              onClick={onClearAllSlots}
              className="underline hover:text-[var(--accent)] disabled:opacity-40 cursor-pointer"
            >
              Очистити все
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {targetStepSpecs.map((spec, idx) => {
            const chosenId = slotNotes[idx];
            const noteObj = chosenId ? findNoteDef(chosenId) : null;
            const durDef = NOTE_DURATION_DEFS[spec.durationId];
            const isActivePlay = playingKind === 'user' && playingSlotIdx === idx;
            const isSelectedSlot = !isSolved && !isReadOnly && !strictSequential && activeSlotIdx === idx;
            return (
              <div
                key={idx}
                className={`h-28 rounded-[var(--radius-sm)] border-2 flex flex-col overflow-hidden transition-colors tabular-nums ${
                  isActivePlay
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)] ring-2 ring-[var(--accent)]'
                    : isSelectedSlot
                    ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--primary-dark)] ring-2 ring-[var(--accent)]/35'
                    : noteObj
                    ? 'bg-[var(--surface-alt)] border-[var(--accent)] text-[var(--primary-dark)]'
                    : 'bg-[var(--bg)] border-dashed border-[var(--border)] text-[var(--text-muted)]'
                }`}
              >
                <div className="flex items-center justify-between px-2 pt-1 h-6 shrink-0 text-[10px] font-mono font-bold">
                  <span>#{idx + 1} · {durDef.ratioLabel}{isSelectedSlot ? ' · ✎' : ''}</span>
                  {noteObj && !isReadOnly && !isSolved && !strictSequential ? (
                    <button
                      type="button"
                      onClick={() => onClearSlot(idx)}
                      aria-label={`Очистити позицію #${idx + 1}`}
                      title={`Прибрати ноту з #${idx + 1}`}
                      className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--primary-dark)] cursor-pointer leading-none"
                    >
                      ✕
                    </button>
                  ) : (
                    <span className="w-5 h-5 shrink-0" aria-hidden="true" />
                  )}
                </div>

                <button
                  type="button"
                  disabled={isReadOnly && !noteObj}
                  onClick={() => onSelectSlot(idx)}
                  className="flex-1 px-1.5 pb-1.5 flex flex-col items-center justify-between cursor-pointer w-full text-center"
                  title={
                    strictSequential
                      ? noteObj ? `Прослухати ноту #${idx + 1} (${noteObj.dualLabel})` : `Позиція #${idx + 1}`
                      : noteObj ? `Натисніть, щоб послухати й замінити ноту у #${idx + 1}` : `Обрати позицію #${idx + 1} для запису`
                  }
                >
                  {noteObj ? (
                    <>
                      <MiniStaffNoteSvg staffStep={noteObj.staffStep} isFlat={noteObj.isFlat} active={isActivePlay} />
                      <span className="text-[11px] font-extrabold leading-tight">{noteObj.dualLabel}</span>
                    </>
                  ) : (
                    <span className="text-[11px] font-bold my-auto opacity-80">{isSelectedSlot ? 'Оберіть ноту' : 'Порожньо'}</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[var(--text-muted)] min-h-[1.25rem] tabular-nums">
          <span className="font-extrabold">Звукоряд · слухайте наживо (🔊 / клавіші A–K), потім додайте у #{activeSlotIdx + 1}:</span>
          {strictSequential && <span className="font-mono text-[10px]">Складний режим: послідовний запис</span>}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
          {availableNotes.map((note) => {
            const isAuditioning = auditioningNoteId === note.id;
            const currentSlotHasSame = slotNotes[activeSlotIdx] === note.id;
            const targetSlotFilled = Boolean(slotNotes[activeSlotIdx]);
            return (
              <div
                key={note.id}
                className={`rounded-[var(--radius-sm)] border-2 flex flex-col overflow-hidden transition-colors ${
                  isAuditioning
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)]'
                    : currentSlotHasSame && !strictSequential
                    ? 'bg-[var(--surface-alt)] border-[var(--accent)]'
                    : 'bg-[var(--bg)] border-[var(--border)] hover:border-[var(--accent)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onAuditionNote(note)}
                  className="p-1.5 flex flex-col items-center gap-1 cursor-pointer hover:bg-[var(--surface-hover)] transition-colors flex-1 text-center"
                  title={`Прослухати ${note.dualLabel} (клавіша ${note.keyHint || ''})`}
                >
                  <div className="w-full flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] px-0.5">
                    <span>{note.degree}</span>
                    <span>{note.keyHint ? `[${note.keyHint}]` : '🔊'}</span>
                  </div>
                  <MiniStaffNoteSvg staffStep={note.staffStep} isFlat={note.isFlat} active={isAuditioning} />
                  <div className="leading-tight">
                    <div className="text-xs font-extrabold text-[var(--primary-dark)]">{note.uaLabel}</div>
                    <div className="text-[10px] font-mono font-bold text-[var(--text-muted)]">{note.intlLabel} · 🔊</div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={isReadOnly || isSolved}
                  onClick={() => onAssignNoteToSlot(note)}
                  className={`min-h-[2.5rem] px-2 text-[11px] font-extrabold border-t border-[var(--border)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-45 tabular-nums touch-manipulation ${
                    currentSlotHasSame && !strictSequential
                      ? 'bg-[var(--hl-bg)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface-alt)] hover:bg-[var(--accent)] hover:text-[var(--accent-text)] text-[var(--primary-dark)]'
                  }`}
                >
                  {strictSequential ? '+ Додати' : targetSlotFilled ? `↻ В #${activeSlotIdx + 1}` : `+ В #${activeSlotIdx + 1}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="accent" disabled={isReadOnly || isSolved} onClick={onVerifyMelody}>
          ✓ Перевірити мелодію
        </Button>
      </div>
    </>
  );
};
