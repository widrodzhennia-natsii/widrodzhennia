import React, { useState, useEffect, useMemo } from 'react';
import { EngineProps } from '../adapter';
import { soundEngine } from '../../services/soundEngineService';
import {
  ActiveInstrumentTimbreId,
  findNoteDef,
  MusicNoteDef,
  NOTE_DURATION_DEFS,
  RhythmBeatType,
} from '../../core/audio/musicTheory';
import { createDefaultMusicState, useMusicEngineStore } from '../../core/state/useMusicEngineStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import {
  findNextEmptyIdx,
  MusicSequencerConfig,
  nextBeatType,
  resolveMusicPresetContext,
  resolveTargetPattern,
  resolveTargetStepSpecs,
  ScheduledStepEvent,
} from './musicTheoryAndPresets';
import { useSequencerPlayback } from './useSequencerPlayback';
import { SequencerControlHeader } from './SequencerControlHeader';
import { SequencerGridAndStaff } from './SequencerGridAndStaff';

export type { MusicSequencerConfig, MusicStepSpec, MusicDifficulty, RhythmBeatType } from './musicTheoryAndPresets';

export const MusicSequencerEarEngine: React.FC<EngineProps<MusicSequencerConfig>> = ({
  config,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const selectedGradeId = useSessionStore((s) => s.selectedGradeId);
  const preset = useMemo(() => resolveMusicPresetContext(config, selectedGradeId), [config, selectedGradeId]);

  const [speedMultiplier, setSpeedMultiplier] = useState<0.75 | 1 | 1.25>(1);
  const [timbre, setTimbre] = useState<ActiveInstrumentTimbreId>(config.timbre === 'marimba' ? 'marimba' : 'piano');
  const [metronomeOn, setMetronomeOn] = useState<boolean>(Boolean(config.metronomeEnabled));

  useEffect(() => {
    setTimbre(config.timbre === 'marimba' ? 'marimba' : 'piano');
  }, [config.timbre]);

  const effectiveTempoBpm = Math.round(preset.baseTempoBpm * speedMultiplier);
  const beatIntervalSec = 60 / effectiveTempoBpm;
  const targetStepSpecs = useMemo(() => resolveTargetStepSpecs(config, preset.subdivision), [config, preset.subdivision]);
  const targetNotes = useMemo(() => targetStepSpecs.map((s) => s.noteId), [targetStepSpecs]);
  const targetPattern = useMemo(() => resolveTargetPattern(config), [config]);

  const allowSubdivisionBeat = useMemo(
    () => preset.gradeProfile.allowSubdivisionBeat || preset.subdivision !== 'quarter' || targetPattern.includes('sub'),
    [preset.gradeProfile.allowSubdivisionBeat, preset.subdivision, targetPattern]
  );

  const baseNoteDurationSec = useMemo(() => {
    const raw = Number(config.noteDurationSec);
    if (Number.isFinite(raw) && raw > 0.15) return Math.max(0.22, Math.min(1.4, raw / speedMultiplier));
    return Number(Math.max(0.26, Math.min(1.05, beatIntervalSec * 0.92)).toFixed(2));
  }, [config.noteDurationSec, beatIntervalSec, speedMultiplier]);

  const configSignature = useMemo(() => JSON.stringify(config ?? {}), [config]);
  const storeKey = `music::${preset.mode}::${configSignature}`;
  const storedInstance = useMusicEngineStore((s) => s.instances[storeKey]);
  const ensureInstance = useMusicEngineStore((s) => s.ensureInstance);
  const setStoredSlotNotes = useMusicEngineStore((s) => s.setSlotNotes);
  const setStoredActiveSlotIdx = useMusicEngineStore((s) => s.setActiveSlotIdx);
  const setStoredBeatPattern = useMusicEngineStore((s) => s.setBeatPattern);
  const setStoredStatus = useMusicEngineStore((s) => s.setStatus);

  const fallbackState = useMemo(() => createDefaultMusicState(targetNotes.length, targetPattern.length), [targetNotes.length, targetPattern.length]);
  const engineState = storedInstance ?? fallbackState;
  const slotNotes = engineState.slotNotes.length === targetNotes.length ? engineState.slotNotes : fallbackState.slotNotes;
  const activeSlotIdx = Math.max(0, Math.min(Math.max(0, targetNotes.length - 1), engineState.activeSlotIdx));
  const beatPattern = engineState.beatPattern.length === targetPattern.length ? engineState.beatPattern : fallbackState.beatPattern;
  const statusMsg = engineState.statusMsg;
  const isSolved = engineState.isSolved;

  useEffect(() => {
    ensureInstance(storeKey, targetNotes.length, targetPattern.length);
  }, [ensureInstance, storeKey, targetNotes.length, targetPattern.length]);

  const playback = useSequencerPlayback({
    storeKey,
    mode: preset.mode,
    availableNotes: preset.availableNotes,
    targetStepSpecs,
    baseNoteDurationSec,
    beatIntervalSec,
    timbre,
    metronomeOn,
  });

  const filledNotesCount = useMemo(() => slotNotes.filter((n): n is string => Boolean(n)).length, [slotNotes]);

  const setSlotNotes = (next: Array<string | null>) => setStoredSlotNotes(storeKey, targetNotes.length, targetPattern.length, next);
  const setActiveSlotIdx = (idx: number) => setStoredActiveSlotIdx(storeKey, targetNotes.length, targetPattern.length, idx);
  const setBeatPattern = (next: RhythmBeatType[]) => setStoredBeatPattern(storeKey, targetNotes.length, targetPattern.length, next);
  const setStatus = (msg: string | null, solved?: boolean) => setStoredStatus(storeKey, targetNotes.length, targetPattern.length, msg, solved);

  const handleAuditionReferenceSlot = (idx: number) => {
    if (preset.difficulty !== 'beginner') return;
    const spec = targetStepSpecs[idx];
    if (!spec || spec.freqs.length === 0) return;
    const playDur = Math.max(0.28, NOTE_DURATION_DEFS[spec.durationId].beats * beatIntervalSec * 0.94);
    if (!preset.strictSequential) setActiveSlotIdx(idx);
    playback.runLookaheadSchedule([{ slotIdx: idx, offsetSec: 0, durationSec: playDur, freqs: spec.freqs }], 'reference', playDur);
  };

  const handleCompareActiveSlot = () => {
    if (preset.difficulty !== 'beginner') return;
    const idx = Math.max(0, Math.min(targetNotes.length - 1, activeSlotIdx));
    const spec = targetStepSpecs[idx];
    const userFound = slotNotes[idx] ? findNoteDef(slotNotes[idx]!) : null;
    if (!spec || spec.freqs.length === 0) return;
    const stepDur = Math.max(0.28, NOTE_DURATION_DEFS[spec.durationId].beats * beatIntervalSec * 0.94);
    const gapSec = Math.max(stepDur * 1.2, beatIntervalSec * 1.05);
    const events: ScheduledStepEvent[] = [{ slotIdx: idx, offsetSec: 0, durationSec: stepDur, freqs: spec.freqs }];
    if (userFound) events.push({ slotIdx: idx, offsetSec: gapSec, durationSec: stepDur, freqs: [userFound.freq] });
    playback.runLookaheadSchedule(events, 'reference', userFound ? gapSec + stepDur : stepDur);
  };

  const handleAssignNoteToSlot = (note: MusicNoteDef) => {
    if (isReadOnly || isSolved) return;
    playback.playSingleNote(note.freq);
    setStatus(null);
    if (preset.strictSequential) {
      const nextAppendIdx = slotNotes.findIndex((n) => !n);
      const targetIdx = nextAppendIdx === -1 ? targetNotes.length - 1 : nextAppendIdx;
      const updated = [...slotNotes];
      updated[targetIdx] = note.id;
      setSlotNotes(updated);
      const upcomingEmpty = updated.findIndex((n) => !n);
      setActiveSlotIdx(upcomingEmpty === -1 ? targetNotes.length - 1 : upcomingEmpty);
      return;
    }
    const safeIdx = Math.max(0, Math.min(targetNotes.length - 1, activeSlotIdx));
    const wasEmpty = !slotNotes[safeIdx];
    const updated = [...slotNotes];
    updated[safeIdx] = note.id;
    setSlotNotes(updated);
    if (wasEmpty) setActiveSlotIdx(findNextEmptyIdx(updated, safeIdx));
  };

  const handleSelectSlot = (idx: number) => {
    const existingId = slotNotes[idx];
    if (existingId) {
      const found = findNoteDef(existingId);
      if (found) playback.playSingleNote(found.freq);
    }
    if (!isReadOnly && !isSolved && !preset.strictSequential) setActiveSlotIdx(idx);
  };

  const handleClearSlot = (idx: number) => {
    if (isReadOnly || isSolved || preset.strictSequential) return;
    const next = [...slotNotes];
    next[idx] = null;
    setSlotNotes(next);
    setStatus(null);
    setActiveSlotIdx(idx);
  };

  const handleClearLastFilled = () => {
    if (isReadOnly || isSolved) return;
    let lastFilled = -1;
    for (let i = slotNotes.length - 1; i >= 0; i -= 1) {
      if (slotNotes[i]) { lastFilled = i; break; }
    }
    if (lastFilled === -1) return;
    const next = [...slotNotes];
    next[lastFilled] = null;
    setSlotNotes(next);
    setStatus(null);
    setActiveSlotIdx(lastFilled);
  };

  const handleVerifyMelody = () => {
    const emptyPositions = slotNotes.map((n, idx) => (!n ? idx + 1 : null)).filter((n): n is number => n !== null);
    if (emptyPositions.length > 0) {
      soundEngine.playError();
      setActiveSlotIdx(emptyPositions[0] - 1);
      const hint = `Заповніть порожні позиції (${emptyPositions.map((n) => `#${n}`).join(', ')}), щоб завершити всі ${targetNotes.length} нот.`;
      setStatus(hint);
      onWrongAttempt?.({ signature: 'music_melody_incomplete', expected: targetNotes.length, actual: targetNotes.length - emptyPositions.length, misconceptionHint: hint });
      return;
    }
    const matchedCount = targetNotes.reduce((sum, target, idx) => sum + (slotNotes[idx] === target ? 1 : 0), 0);
    if (matchedCount === targetNotes.length) {
      soundEngine.playSuccess();
      const dualChain = targetNotes.map((id) => findNoteDef(id)?.dualLabel || id).join(' — ');
      setStatus(config.successMessage || `🎵 Чудовий слух! Мелодію (${dualChain}) відтворено безпомилково.`, true);
      onSubmitAnswer?.(slotNotes.filter((n): n is string => Boolean(n)));
    } else {
      soundEngine.playError();
      const firstDiffIdx = targetNotes.findIndex((t, idx) => slotNotes[idx] !== t);
      if (!preset.strictSequential && firstDiffIdx >= 0) setActiveSlotIdx(firstDiffIdx);
      const hint = `Збіглося ${matchedCount} з ${targetNotes.length} нот. Переслухайте зразок і перевірте позицію №${firstDiffIdx + 1} (вона вже вибрана для заміни).`;
      setStatus(hint);
      onWrongAttempt?.({ signature: 'music_melody_mismatch', expected: targetNotes, actual: slotNotes, misconceptionHint: hint });
    }
  };

  const handleToggleBeat = (idx: number) => {
    if (isReadOnly || isSolved) return;
    const next = [...beatPattern];
    const updated = nextBeatType(next[idx] || 'rest', allowSubdivisionBeat);
    next[idx] = updated;
    playback.playPercussion(updated);
    setBeatPattern(next);
    setStatus(null);
  };

  const handleVerifyRhythm = () => {
    const matched = targetPattern.reduce((sum, target, idx) => sum + (beatPattern[idx] === target ? 1 : 0), 0);
    if (matched === targetPattern.length) {
      soundEngine.playSuccess();
      setStatus(config.successMessage || `🥁 Точний ритмічний малюнок! Усі ${targetPattern.length} долі такту збігаються.`, true);
      onSubmitAnswer?.(beatPattern);
    } else {
      soundEngine.playError();
      const hint = `Правильно виставлено ${matched} з ${targetPattern.length} долей. Порівняйте свій такт зі звучанням зразка.`;
      setStatus(hint);
      onWrongAttempt?.({ signature: 'music_rhythm_mismatch', expected: targetPattern, actual: beatPattern, misconceptionHint: hint });
    }
  };

  return (
    <div className="p-2.5 sm:p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2.5 sm:space-y-3 text-[var(--text)]">
      <SequencerControlHeader
        mode={preset.mode}
        title={config.title}
        instruction={config.instruction}
        gradeProfile={preset.gradeProfile}
        timeSignature={preset.timeSignature}
        scaleLabel={preset.scaleLabel}
        effectiveTempoBpm={effectiveTempoBpm}
        difficulty={preset.difficulty}
        timbre={timbre}
        onChangeTimbre={setTimbre}
        allowTempoControl={preset.allowTempoControl}
        speedMultiplier={speedMultiplier}
        onChangeSpeed={setSpeedMultiplier}
        metronomeOn={metronomeOn}
        onToggleMetronome={() => setMetronomeOn((prev) => !prev)}
        playingKind={playback.playingKind}
        playingSlotIdx={playback.playingSlotIdx}
        auditioningNoteId={playback.auditioningNoteId}
        totalSlotsCount={preset.mode === 'rhythm_grid' ? targetPattern.length : targetNotes.length}
        filledNotesCount={slotNotes[activeSlotIdx] ? filledNotesCount : 0}
        activeSlotIdx={activeSlotIdx}
        onPlayReference={() => (preset.mode === 'rhythm_grid' ? playback.playRhythmSequence(targetPattern, 'reference') : playback.playNoteSequence(targetNotes, 'reference'))}
        onPlayUser={() => (preset.mode === 'rhythm_grid' ? playback.playRhythmSequence(beatPattern, 'user') : playback.playNoteSequence(slotNotes, 'user'))}
        onCompareActiveSlot={handleCompareActiveSlot}
        onStopPlayback={playback.clearPlaybackTimers}
      />

      <SequencerGridAndStaff
        mode={preset.mode}
        difficulty={preset.difficulty}
        isReadOnly={isReadOnly}
        isSolved={isSolved}
        strictSequential={preset.strictSequential}
        playingKind={playback.playingKind}
        playingSlotIdx={playback.playingSlotIdx}
        auditioningNoteId={playback.auditioningNoteId}
        activeSlotIdx={activeSlotIdx}
        targetStepSpecs={targetStepSpecs}
        targetNotesCount={targetNotes.length}
        slotNotes={slotNotes}
        filledNotesCount={filledNotesCount}
        availableNotes={preset.availableNotes}
        beatPattern={beatPattern}
        allowSubdivisionBeat={allowSubdivisionBeat}
        onAuditionReferenceSlot={handleAuditionReferenceSlot}
        onClearLastFilled={handleClearLastFilled}
        onClearAllSlots={() => { setSlotNotes(Array.from({ length: targetNotes.length }, () => null)); setActiveSlotIdx(0); setStatus(null); }}
        onClearSlot={handleClearSlot}
        onSelectSlot={handleSelectSlot}
        onAuditionNote={playback.handleAuditionNote}
        onAssignNoteToSlot={handleAssignNoteToSlot}
        onVerifyMelody={handleVerifyMelody}
        onToggleBeat={handleToggleBeat}
        onResetRhythm={() => { setBeatPattern(Array.from({ length: targetPattern.length }, () => 'rest')); setStatus(null); }}
        onVerifyRhythm={handleVerifyRhythm}
      />

      <div className={`status-panel min-h-[3rem] flex items-center ${statusMsg ? (isSolved ? 'status-panel--success' : 'status-panel--warning') : 'status-panel--neutral'}`}>
        <span>
          {statusMsg || (preset.mode === 'rhythm_grid' ? 'Налаштуйте долі такту й натисніть «Перевірити ритм».' : 'Прослухайте ноти (також працюють клавіші A–K), заповніть усі позиції й натисніть «Перевірити мелодію».')}
        </span>
      </div>
    </div>
  );
};
