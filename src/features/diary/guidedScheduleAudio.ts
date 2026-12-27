import { musicalSynth } from '../../core/audio/musical-synth';
import { systemSpeechService } from '../../core/audio/systemSpeechService';
import { db } from '../../core/storage/db';

export type GuidedSoundMode = 'synth' | 'voice' | 'custom' | 'combo' | 'silent';
export type GuidedAlertEvent = 'lesson_end' | 'break_start' | 'break_end';

export const CUSTOM_ALERT_AUDIO_ID = 'guided_schedule_custom_alert_v1';
export const MAX_CUSTOM_ALERT_BYTES = 4 * 1024 * 1024; // 4 MB
export const DEFAULT_BREAK_END_PHRASE = 'Нові пригоди чекають!';

const ALLOWED_AUDIO_EXT = new Set(['mp3', 'wav', 'ogg', 'm4a', 'webm', 'aac']);

const DEFAULT_EVENT_PHRASES: Record<GuidedAlertEvent, string> = {
  lesson_end: 'Час уроку вийшов. Пора трохи перепочити й порухатись!',
  break_start: 'Почалася перерва. Встань, потягнись і відведи погляд від екрана.',
  break_end: DEFAULT_BREAK_END_PHRASE,
};

let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let comboTimerId: number | null = null;

function cleanupActiveAudio(): void {
  if (comboTimerId !== null && typeof window !== 'undefined') {
    window.clearTimeout(comboTimerId);
    comboTimerId = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // ignore cleanup errors
    }
    activeAudioEl = null;
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore revoke errors
    }
    activeObjectUrl = null;
  }
}

export function stopGuidedAlerts(): void {
  cleanupActiveAudio();
  try {
    systemSpeechService.stop();
  } catch {
    // ignore
  }
}

export function playSynthAlertMelody(event: GuidedAlertEvent, volume = 0.7): void {
  if (volume <= 0.01) return;
  try {
    const prevMuted = musicalSynth.getIsMuted();
    const prevVol = musicalSynth.getVolume();
    musicalSynth.setMuted(false);
    musicalSynth.setVolume(Math.min(1, Math.max(0.05, volume)));

    const sequences: Record<GuidedAlertEvent, Array<{ freq: number; offset: number; dur: number }>> = {
      lesson_end: [
        { freq: 659.25, offset: 0.0, dur: 0.45 }, // E5
        { freq: 523.25, offset: 0.22, dur: 0.5 }, // C5
        { freq: 392.0, offset: 0.44, dur: 0.55 }, // G4
        { freq: 523.25, offset: 0.68, dur: 0.8 }, // C5
      ],
      break_start: [
        { freq: 523.25, offset: 0.0, dur: 0.5 }, // C5
        { freq: 659.25, offset: 0.24, dur: 0.55 }, // E5
        { freq: 783.99, offset: 0.48, dur: 0.85 }, // G5
      ],
      break_end: [
        { freq: 392.0, offset: 0.0, dur: 0.35 }, // G4
        { freq: 523.25, offset: 0.16, dur: 0.38 }, // C5
        { freq: 659.25, offset: 0.32, dur: 0.4 }, // E5
        { freq: 783.99, offset: 0.48, dur: 0.85 }, // G5
      ],
    };

    const notes = sequences[event];
    for (const n of notes) {
      musicalSynth.scheduleSequenceNote(n.freq, n.offset, n.dur, { gainScale: 0.85 });
    }

    // Restore synthesizer settings after the short cue finishes
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        try {
          musicalSynth.setVolume(prevVol);
          musicalSynth.setMuted(prevMuted);
        } catch {
          // ignore
        }
      }, 1700);
    }
  } catch {
    // Web Audio may be unavailable in non-browser/restricted environments
  }
}

export async function saveCustomAlertAudio(file: File): Promise<{ fileName: string; sizeBytes: number }> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const mimeOk = file.type.startsWith('audio/') || ALLOWED_AUDIO_EXT.has(ext);
  if (!mimeOk) {
    throw new Error('Оберіть аудіофайл у форматі MP3, WAV, OGG, M4A або WebM.');
  }
  if (file.size === 0) {
    throw new Error('Обраний аудіофайл порожній.');
  }
  if (file.size > MAX_CUSTOM_ALERT_BYTES) {
    throw new Error(
      `Файл занадто великий (${(file.size / (1024 * 1024)).toFixed(1)} МБ). Максимум — 4 МБ.`
    );
  }
  await db.audiobookCache.put({
    id: CUSTOM_ALERT_AUDIO_ID,
    trackId: 'guided_alert',
    title: file.name,
    mimeType: file.type || `audio/${ext || 'mpeg'}`,
    sizeBytes: file.size,
    blob: file,
    isUserFile: true,
    updatedAt: Date.now(),
  });
  return { fileName: file.name, sizeBytes: file.size };
}

export async function clearCustomAlertAudio(): Promise<void> {
  try {
    await db.audiobookCache.delete(CUSTOM_ALERT_AUDIO_ID);
  } catch {
    // ignore
  }
}

export async function hasCustomAlertAudio(): Promise<string | null> {
  try {
    const rec = await db.audiobookCache.get(CUSTOM_ALERT_AUDIO_ID);
    return rec?.title || null;
  } catch {
    return null;
  }
}

async function playCustomAlertBlob(volume: number): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return false;
  try {
    const rec = await db.audiobookCache.get(CUSTOM_ALERT_AUDIO_ID);
    if (!rec?.blob || rec.blob.size === 0) return false;
    cleanupActiveAudio();
    const url = URL.createObjectURL(rec.blob);
    const audio = new Audio(url);
    audio.volume = Math.min(1, Math.max(0, volume));
    activeAudioEl = audio;
    activeObjectUrl = url;
    audio.onended = () => cleanupActiveAudio();
    audio.onerror = () => cleanupActiveAudio();
    await audio.play();
    return true;
  } catch {
    cleanupActiveAudio();
    return false;
  }
}

export async function playGuidedAlert(
  event: GuidedAlertEvent,
  options: {
    mode: GuidedSoundMode;
    volume?: number;
    breakEndPhrase?: string;
    customPhrase?: string;
  }
): Promise<void> {
  const mode = options.mode || 'synth';
  const volume = Math.min(1, Math.max(0, options.volume ?? 0.7));
  if (mode === 'silent' || volume <= 0.01) return;

  stopGuidedAlerts();

  const phrase =
    options.customPhrase?.trim() ||
    (event === 'break_end'
      ? options.breakEndPhrase?.trim() || DEFAULT_BREAK_END_PHRASE
      : DEFAULT_EVENT_PHRASES[event]);

  if (mode === 'synth') {
    playSynthAlertMelody(event, volume);
    return;
  }

  if (mode === 'custom') {
    const played = await playCustomAlertBlob(volume);
    if (!played) {
      playSynthAlertMelody(event, volume);
    }
    return;
  }

  if (mode === 'voice') {
    await systemSpeechService.speak(phrase, {
      sourceId: `guided_alert_${event}`,
      rate: 0.96,
      pitch: 1.02,
      lang: 'uk-UA',
    });
    return;
  }

  // combo: warm chime followed by spoken phrase
  playSynthAlertMelody(event, volume);
  if (typeof window !== 'undefined') {
    comboTimerId = window.setTimeout(() => {
      comboTimerId = null;
      void systemSpeechService.speak(phrase, {
        sourceId: `guided_alert_${event}`,
        rate: 0.96,
        pitch: 1.02,
        lang: 'uk-UA',
      });
    }, 900);
  }
}
