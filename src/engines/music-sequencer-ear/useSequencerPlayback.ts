import { useState, useEffect, useRef, useCallback } from 'react';
import { soundEngine } from '../../services/soundEngineService';
import { musicalSynth } from '../../core/audio/musical-synth';
import {
  ActiveInstrumentTimbreId,
  MusicNoteDef,
  RhythmBeatType,
} from '../../core/audio/musicTheory';
import {
  ResolvedMusicStep,
  ScheduledStepEvent,
  buildNoteSequenceEvents,
  buildRhythmSequenceEvents,
} from './musicTheoryAndPresets';

interface UseSequencerPlaybackParams {
  storeKey: string;
  mode: 'ear_melody' | 'rhythm_grid';
  availableNotes: MusicNoteDef[];
  targetStepSpecs: ResolvedMusicStep[];
  baseNoteDurationSec: number;
  beatIntervalSec: number;
  timbre: ActiveInstrumentTimbreId;
  metronomeOn: boolean;
}

export function useSequencerPlayback({
  storeKey,
  mode,
  availableNotes,
  targetStepSpecs,
  baseNoteDurationSec,
  beatIntervalSec,
  timbre,
  metronomeOn,
}: UseSequencerPlaybackParams) {
  const [auditioningNoteId, setAuditioningNoteId] = useState<string | null>(null);
  const [playingSlotIdx, setPlayingSlotIdx] = useState<number | null>(null);
  const [playingKind, setPlayingKind] = useState<'none' | 'reference' | 'user' | 'compare'>('none');

  const lookaheadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafHighlightRef = useRef<number | null>(null);
  const auditionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncSynthSettings = useCallback(() => {
    musicalSynth.setVolume(soundEngine.getVolume());
    musicalSynth.setMuted(soundEngine.getIsMuted());
  }, []);

  const clearPlaybackTimers = useCallback(() => {
    if (lookaheadTimerRef.current) {
      clearInterval(lookaheadTimerRef.current);
      lookaheadTimerRef.current = null;
    }
    if (rafHighlightRef.current !== null) {
      cancelAnimationFrame(rafHighlightRef.current);
      rafHighlightRef.current = null;
    }
    if (auditionTimerRef.current) {
      clearTimeout(auditionTimerRef.current);
      auditionTimerRef.current = null;
    }
    musicalSynth.stopAll();
    setPlayingSlotIdx(null);
    setPlayingKind('none');
    setAuditioningNoteId(null);
  }, []);

  useEffect(() => {
    clearPlaybackTimers();
  }, [storeKey, clearPlaybackTimers]);

  useEffect(() => {
    return () => {
      clearPlaybackTimers();
    };
  }, [clearPlaybackTimers]);

  const runLookaheadSchedule = useCallback(
    (events: ScheduledStepEvent[], kind: 'reference' | 'user', totalDurationSec: number) => {
      clearPlaybackTimers();
      syncSynthSettings();
      musicalSynth.warmupScale(
        availableNotes.map((n) => n.freq),
        baseNoteDurationSec,
        timbre
      );

      const audioOrigin = musicalSynth.getAudioTime();
      setPlayingKind(kind);

      if (audioOrigin === null) {
        return;
      }

      const startAudioTime = audioOrigin + 0.035;
      const startPerfMs = performance.now() + 35;
      let nextIdx = 0;

      let nextMetronomeBeat = 0;
      const totalBeats = Math.ceil(totalDurationSec / beatIntervalSec);

      const pumpSchedule = () => {
        const nowAudio = musicalSynth.getAudioTime();
        if (nowAudio === null) return;
        const horizonAudio = nowAudio + 0.14;

        while (nextIdx < events.length) {
          const ev = events[nextIdx];
          const evAudioTime = startAudioTime + ev.offsetSec;
          if (evAudioTime > horizonAudio) break;

          if (ev.beatKind && ev.beatKind !== 'rest') {
            musicalSynth.schedulePercussion(ev.beatKind, 0, {
              absoluteAudioTime: evAudioTime,
            });
          }
          if (ev.freqs.length > 0) {
            const gainScale = ev.freqs.length > 1 ? 0.72 : 0.92;
            ev.freqs.forEach((f) => {
              musicalSynth.scheduleSequenceNote(f, 0, ev.durationSec, {
                absoluteAudioTime: evAudioTime,
                timbre,
                gainScale,
              });
            });
          }
          nextIdx += 1;
        }

        if (metronomeOn) {
          while (nextMetronomeBeat < totalBeats) {
            const metTime = startAudioTime + nextMetronomeBeat * beatIntervalSec;
            if (metTime > horizonAudio) break;
            musicalSynth.schedulePercussion('sub', 0, {
              absoluteAudioTime: metTime,
              gainScale: nextMetronomeBeat % 4 === 0 ? 0.52 : 0.32,
            });
            nextMetronomeBeat += 1;
          }
        }
      };

      pumpSchedule();
      lookaheadTimerRef.current = setInterval(pumpSchedule, 25);

      const trackVisual = () => {
        const elapsedSec = (performance.now() - startPerfMs) / 1000;
        if (elapsedSec >= totalDurationSec + 0.14) {
          if (lookaheadTimerRef.current) {
            clearInterval(lookaheadTimerRef.current);
            lookaheadTimerRef.current = null;
          }
          rafHighlightRef.current = null;
          setPlayingSlotIdx(null);
          setPlayingKind('none');
          return;
        }

        let active: number | null = null;
        for (let i = events.length - 1; i >= 0; i -= 1) {
          if (elapsedSec >= events[i].offsetSec - 0.015) {
            active = events[i].slotIdx;
            break;
          }
        }
        setPlayingSlotIdx(active);
        rafHighlightRef.current = requestAnimationFrame(trackVisual);
      };

      rafHighlightRef.current = requestAnimationFrame(trackVisual);
    },
    [
      availableNotes,
      baseNoteDurationSec,
      beatIntervalSec,
      clearPlaybackTimers,
      metronomeOn,
      syncSynthSettings,
      timbre,
    ]
  );

  const playSingleNote = useCallback(
    (freq: number, durOverride?: number) => {
      syncSynthSettings();
      const targetDur = Math.max(0.55, durOverride ?? baseNoteDurationSec);
      musicalSynth.warmupScale(
        availableNotes.map((n) => n.freq),
        targetDur,
        timbre
      );
      musicalSynth.playAuditionNote(freq, targetDur, timbre);
    },
    [availableNotes, baseNoteDurationSec, syncSynthSettings, timbre]
  );

  const playPercussion = useCallback(
    (kind: RhythmBeatType) => {
      if (kind === 'rest') return;
      syncSynthSettings();
      musicalSynth.schedulePercussion(kind, 0);
    },
    [syncSynthSettings]
  );

  const playNoteSequence = useCallback(
    (notes: Array<string | null>, kind: 'reference' | 'user') => {
      if (!notes.some(Boolean)) return;
      const { events, totalDurationSec } = buildNoteSequenceEvents(
        notes,
        targetStepSpecs,
        beatIntervalSec,
        kind
      );
      runLookaheadSchedule(events, kind, totalDurationSec);
    },
    [beatIntervalSec, runLookaheadSchedule, targetStepSpecs]
  );

  const playRhythmSequence = useCallback(
    (pattern: RhythmBeatType[], kind: 'reference' | 'user') => {
      const { events, totalDurationSec } = buildRhythmSequenceEvents(pattern, beatIntervalSec);
      runLookaheadSchedule(events, kind, totalDurationSec);
    },
    [beatIntervalSec, runLookaheadSchedule]
  );

  const handleAuditionNote = useCallback(
    (note: MusicNoteDef) => {
      playSingleNote(note.freq);
      setAuditioningNoteId(note.id);
      if (auditionTimerRef.current) clearTimeout(auditionTimerRef.current);
      auditionTimerRef.current = setTimeout(() => {
        setAuditioningNoteId(null);
      }, 280);
    },
    [playSingleNote]
  );

  useEffect(() => {
    if (mode !== 'ear_melody') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const key = e.key.toUpperCase();
      const matched = availableNotes.find((n) => n.keyHint === key);
      if (matched) {
        handleAuditionNote(matched);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [availableNotes, handleAuditionNote, mode]);

  return {
    auditioningNoteId,
    playingSlotIdx,
    playingKind,
    clearPlaybackTimers,
    runLookaheadSchedule,
    playSingleNote,
    playPercussion,
    playNoteSequence,
    playRhythmSequence,
    handleAuditionNote,
  };
}
