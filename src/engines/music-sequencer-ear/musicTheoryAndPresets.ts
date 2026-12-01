import {
  DURATION_DEFAULT_BY_SUBDIVISION,
  findNoteDef,
  getScaleNotes,
  GRADE_MUSIC_PROFILES,
  GradeBandId,
  inferGradeBandFromId,
  MusicNoteDef,
  MusicScaleId,
  NOTE_DURATION_DEFS,
  NoteDurationId,
  normalizeNoteId,
  RHYTHM_BEAT_META,
  RhythmBeatType,
  SubdivisionId,
  TimeSignatureId,
  ActiveInstrumentTimbreId,
} from '../../core/audio/musicTheory';

export type { RhythmBeatType };

export type MusicDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface MusicStepSpec {
  note?: string;
  notes?: string[];
  duration?: NoteDurationId;
}

export interface MusicSequencerConfig {
  mode?: 'ear_melody' | 'rhythm_grid';
  title?: string;
  instruction?: string;
  gradeBand?: GradeBandId;
  scale?: MusicScaleId;
  difficulty?: MusicDifficulty;
  timbre?: ActiveInstrumentTimbreId;
  timeSignature?: TimeSignatureId;
  subdivision?: SubdivisionId;
  targetNotes?: string[];
  targetSteps?: MusicStepSpec[];
  beats?: number;
  targetPattern?: RhythmBeatType[];
  tempoBpm?: number;
  noteDurationSec?: number;
  strictSequential?: boolean;
  allowTempoControl?: boolean;
  metronomeEnabled?: boolean;
  successMessage?: string;
}

export interface ResolvedMusicStep {
  noteId: string;
  freqs: number[];
  durationId: NoteDurationId;
}

export interface ScheduledStepEvent {
  slotIdx: number;
  offsetSec: number;
  durationSec: number;
  freqs: number[];
  beatKind?: RhythmBeatType;
}

export const nextBeatType = (cur: RhythmBeatType, allowSub: boolean): RhythmBeatType => {
  if (cur === 'rest') return 'strong';
  if (cur === 'strong') return 'weak';
  if (cur === 'weak') return allowSub ? 'sub' : 'rest';
  return 'rest';
};

export const findNextEmptyIdx = (arr: Array<string | null>, fromIdx: number): number => {
  for (let i = fromIdx + 1; i < arr.length; i += 1) {
    if (!arr[i]) return i;
  }
  for (let i = 0; i < fromIdx; i += 1) {
    if (!arr[i]) return i;
  }
  return fromIdx;
};

export function resolveMusicPresetContext(
  config: MusicSequencerConfig,
  selectedGradeId: string
) {
  const gradeBand: GradeBandId = config.gradeBand || inferGradeBandFromId(selectedGradeId);
  const gradeProfile = GRADE_MUSIC_PROFILES[gradeBand] || GRADE_MUSIC_PROFILES['5-7'];
  const mode: 'ear_melody' | 'rhythm_grid' =
    config.mode === 'rhythm_grid' ? 'rhythm_grid' : 'ear_melody';
  const scaleType: MusicScaleId =
    config.scale === 'major' || config.scale === 'minor' || config.scale === 'pentatonic'
      ? config.scale
      : gradeProfile.defaultScale;

  const difficulty: MusicDifficulty =
    config.difficulty === 'advanced'
      ? 'advanced'
      : config.difficulty === 'intermediate'
      ? 'intermediate'
      : 'beginner';

  const subdivision: SubdivisionId =
    config.subdivision === 'eighth' || config.subdivision === 'mixed'
      ? config.subdivision
      : 'quarter';

  const timeSignature: TimeSignatureId =
    config.timeSignature === '2/4' ||
    config.timeSignature === '3/4' ||
    config.timeSignature === '4/4' ||
    config.timeSignature === '6/8'
      ? config.timeSignature
      : gradeProfile.allowedMeters[0] || '4/4';

  const allowTempoControl =
    config.allowTempoControl !== false && gradeProfile.allowSpeedControl;
  const baseTempoBpm = Math.max(
    gradeProfile.minBpm,
    Math.min(gradeProfile.maxBpm, Number(config.tempoBpm || gradeProfile.defaultTempoBpm))
  );
  const strictSequential =
    config.strictSequential !== undefined
      ? Boolean(config.strictSequential)
      : difficulty === 'advanced';

  const scaleLabel =
    scaleType === 'major'
      ? 'Мажор / Major (8)'
      : scaleType === 'minor'
      ? 'Мінор / Minor (8)'
      : 'Пентатоніка / Pentatonic (6)';

  const availableNotes: MusicNoteDef[] = getScaleNotes(scaleType);

  return {
    gradeBand,
    gradeProfile,
    mode,
    scaleType,
    scaleLabel,
    difficulty,
    subdivision,
    timeSignature,
    allowTempoControl,
    baseTempoBpm,
    strictSequential,
    availableNotes,
  };
}

export function resolveTargetStepSpecs(
  config: MusicSequencerConfig,
  subdivision: SubdivisionId
): ResolvedMusicStep[] {
  const defaultDur = DURATION_DEFAULT_BY_SUBDIVISION[subdivision];
  if (Array.isArray(config.targetSteps) && config.targetSteps.length > 0) {
    return config.targetSteps.map((step) => {
      const rawList =
        Array.isArray(step.notes) && step.notes.length > 0
          ? step.notes
          : [step.note || 'До'];
      const normList = rawList.map(normalizeNoteId);
      const freqs = normList
        .map((id) => findNoteDef(id)?.freq)
        .filter((f): f is number => Number.isFinite(f));
      const durId =
        step.duration && NOTE_DURATION_DEFS[step.duration] ? step.duration : defaultDur;
      return {
        noteId: normList[0],
        freqs,
        durationId: durId,
      };
    });
  }

  const raw =
    Array.isArray(config.targetNotes) && config.targetNotes.length > 0
      ? config.targetNotes
      : ['До', 'Мі', 'Соль', 'До5'];
  return raw.map((r) => {
    const id = normalizeNoteId(r);
    const found = findNoteDef(id);
    return {
      noteId: id,
      freqs: found ? [found.freq] : [],
      durationId: defaultDur,
    };
  });
}

export function resolveTargetPattern(config: MusicSequencerConfig): RhythmBeatType[] {
  if (Array.isArray(config.targetPattern) && config.targetPattern.length > 0) {
    return config.targetPattern.map((b) =>
      b === 'strong' || b === 'weak' || b === 'sub' || b === 'rest' ? b : 'rest'
    );
  }
  const count = Math.max(2, Math.min(8, Number(config.beats || 4)));
  return Array.from({ length: count }, (_, idx) =>
    idx === 0 ? 'strong' : idx % 2 === 1 ? 'weak' : 'rest'
  );
}

export function buildNoteSequenceEvents(
  notes: Array<string | null>,
  targetStepSpecs: ResolvedMusicStep[],
  beatIntervalSec: number,
  kind: 'reference' | 'user'
): { events: ScheduledStepEvent[]; totalDurationSec: number } {
  let cursorSec = 0;
  const events: ScheduledStepEvent[] = [];

  notes.forEach((nId, idx) => {
    const spec = targetStepSpecs[idx];
    const durDef = NOTE_DURATION_DEFS[spec?.durationId || 'quarter'];
    const stepDur = durDef.beats * beatIntervalSec;
    const notePlayDur = Math.max(0.24, Math.min(1.8, stepDur * 0.94));

    let freqs: number[] = [];
    if (kind === 'reference' && spec && spec.freqs.length > 0 && nId === spec.noteId) {
      freqs = spec.freqs;
    } else if (nId) {
      const found = findNoteDef(nId);
      if (found) freqs = [found.freq];
    }

    events.push({
      slotIdx: idx,
      offsetSec: cursorSec,
      durationSec: notePlayDur,
      freqs,
    });
    cursorSec += stepDur;
  });

  return { events, totalDurationSec: cursorSec };
}

export function buildRhythmSequenceEvents(
  pattern: RhythmBeatType[],
  beatIntervalSec: number
): { events: ScheduledStepEvent[]; totalDurationSec: number } {
  let cursorSec = 0;
  const events: ScheduledStepEvent[] = pattern.map((beat, idx) => {
    const meta = RHYTHM_BEAT_META[beat];
    const stepSec = meta.beats * beatIntervalSec;
    const ev: ScheduledStepEvent = {
      slotIdx: idx,
      offsetSec: cursorSec,
      durationSec: stepSec,
      freqs: [],
      beatKind: beat,
    };
    cursorSec += stepSec;
    return ev;
  });

  return { events, totalDurationSec: cursorSec };
}
