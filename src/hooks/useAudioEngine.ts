import { useState, useCallback, useEffect } from 'react';
import { soundEngine } from '../services/soundEngineService';
import { speechAudio } from '../core/audio/formant-synth';
import { musicalSynth } from '../core/audio/musical-synth';
import { useSettingsStore } from '../core/state/useSettingsStore';
import { applyGlobalAudioMute } from '../core/state/comfort/comfortDomBridge';

export function useAudioEngine() {
  const [isMuted, setIsMuted] = useState(soundEngine.getIsMuted());
  const [isAmbientPlaying, setIsAmbientPlaying] = useState(soundEngine.getIsAmbientPlaying());
  const volume = useSettingsStore((s) => s.volume);
  const setSettingsVolume = useSettingsStore((s) => s.setVolume);

  useEffect(() => {
    soundEngine.setVolume(volume);
    speechAudio.setVolume(volume);
    musicalSynth.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    const handleMuteSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ muted: boolean }>).detail;
      if (detail && typeof detail.muted === 'boolean') {
        setIsMuted(detail.muted);
        setIsAmbientPlaying(soundEngine.getIsAmbientPlaying());
      }
    };
    window.addEventListener('nush_audio_mute_sync', handleMuteSync);
    return () => window.removeEventListener('nush_audio_mute_sync', handleMuteSync);
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    applyGlobalAudioMute(nextMuted);
    setIsMuted(nextMuted);
    setIsAmbientPlaying(soundEngine.getIsAmbientPlaying());
  }, [isMuted]);

  const toggleAmbient = useCallback(() => {
    const active = soundEngine.toggleAmbient();
    setIsAmbientPlaying(active);
  }, []);

  const playClick = useCallback(() => soundEngine.playClick(), []);
  const playSuccess = useCallback(() => soundEngine.playSuccess(), []);
  const playError = useCallback(() => soundEngine.playError(), []);
  const playHintUnlocked = useCallback(() => soundEngine.playHintUnlocked(), []);
  const playTheoryFocus = useCallback(() => soundEngine.playTheoryFocus(), []);

  return {
    isMuted,
    isAmbientPlaying,
    volume,
    setVolume: setSettingsVolume,
    toggleMute,
    toggleAmbient,
    playClick,
    playSuccess,
    playError,
    playHintUnlocked,
    playTheoryFocus,
    speechAudio,
  };
}
