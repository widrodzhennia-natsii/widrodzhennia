import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  mapLegacyBaseFontScale,
  loadComfortState,
} from '../comfort/comfortStorage';
import { applyGlobalAudioMute } from '../comfort/comfortDomBridge';
import { soundEngine } from '../../../services/soundEngineService';
import { STORAGE_KEYS } from '../../storage/storageRegistry';

describe('FontScale migration & global audio mute sync', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    vi.restoreAllMocks();
  });

  it('maps legacy baseFontScale values to unified FontScale presets', () => {
    expect(mapLegacyBaseFontScale(0.95)).toBe(0.95);
    expect(mapLegacyBaseFontScale(1.1)).toBe(1.15);
    expect(mapLegacyBaseFontScale(1.2)).toBe(1.15);
    expect(mapLegacyBaseFontScale(1)).toBeNull();
    expect(mapLegacyBaseFontScale(undefined)).toBeNull();
  });

  it('migrates legacy baseFontScale once when comfort fontScale is still default (1)', () => {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      STORAGE_KEYS.UI_SETTINGS,
      JSON.stringify({ baseFontScale: 1.2 })
    );
    const firstLoad = loadComfortState();
    expect(firstLoad.fontScale).toBe(1.15);

    // Subsequent loads after explicit reset to 1 must keep 1 (idempotent one-time migration)
    localStorage.setItem(
      'nush_comfort_v1',
      JSON.stringify({ ...firstLoad, fontScale: 1 })
    );
    const secondLoad = loadComfortState();
    expect(secondLoad.fontScale).toBe(1);
  });

  it('dispatches nush_audio_mute_sync and updates soundEngine on applyGlobalAudioMute', () => {
    const events: boolean[] = [];
    const listener = (ev: Event) => {
      const detail = (ev as CustomEvent<{ muted: boolean }>).detail;
      events.push(detail.muted);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('nush_audio_mute_sync', listener);
    }

    applyGlobalAudioMute(true);
    expect(soundEngine.getIsMuted()).toBe(true);

    applyGlobalAudioMute(false);
    expect(soundEngine.getIsMuted()).toBe(false);

    if (typeof window !== 'undefined') {
      window.removeEventListener('nush_audio_mute_sync', listener);
      expect(events).toEqual([true, false]);
    }
  });
});
