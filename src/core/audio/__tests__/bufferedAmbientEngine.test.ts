import { describe, expect, it } from 'vitest';
import {
  AMBIENT_PRESETS,
  applySeamlessLoopCrossfade,
  bufferedAmbientEngine,
} from '../bufferedAmbientEngine';

describe('bufferedAmbientEngine', () => {
  it('exposes the 4 calm built-in presets with positive durations', () => {
    const ids = AMBIENT_PRESETS.map((p) => p.id);
    expect(ids).toEqual(['rain', 'ocean', 'warm_evening', 'soft_focus']);
    for (const preset of AMBIENT_PRESETS) {
      expect(preset.label.length).toBeGreaterThan(2);
      expect(preset.durationSec).toBeGreaterThanOrEqual(15);
      expect(preset.durationSec).toBeLessThanOrEqual(45);
    }
  });

  it('clamps volume, toggles mute and ducking cleanly without requiring AudioContext', () => {
    bufferedAmbientEngine.setVolume(2.5);
    expect(bufferedAmbientEngine.getSnapshot().volume).toBe(1);

    bufferedAmbientEngine.setVolume(-0.4);
    expect(bufferedAmbientEngine.getSnapshot().volume).toBe(0);

    bufferedAmbientEngine.setVolume(0.32);
    bufferedAmbientEngine.setMuted(true);
    expect(bufferedAmbientEngine.getSnapshot().isMuted).toBe(true);

    bufferedAmbientEngine.setDucking(true);
    expect(bufferedAmbientEngine.getSnapshot().isDucked).toBe(true);

    bufferedAmbientEngine.setDucking(false);
    bufferedAmbientEngine.setMuted(false);
    expect(bufferedAmbientEngine.getSnapshot().isMuted).toBe(false);
    expect(bufferedAmbientEngine.getSnapshot().isDucked).toBe(false);
  });

  it('rejects external network URLs in playCustomUrl', async () => {
    expect(await bufferedAmbientEngine.playCustomUrl('evil', 'https://example.com/loop.ogg')).toBe(
      false
    );
    expect(await bufferedAmbientEngine.playCustomUrl('evil2', '//example.com/loop.opus')).toBe(
      false
    );
  });

  it('blends loop boundary smoothly with raised-cosine crossfade', () => {
    const sampleRate = 100;
    const data = new Float32Array(200);
    // Head starts at 0, tail ends at 1
    for (let i = 0; i < 100; i += 1) data[i] = 0;
    for (let i = 100; i < 200; i += 1) data[i] = 1;

    applySeamlessLoopCrossfade(data, sampleRate, 0.2); // 20 samples
    // At i=0, crossfade weight favors tail (1.0) so start matches end
    expect(data[0]).toBeCloseTo(1, 5);
    // Halfway through fade should be ~0.5
    expect(data[10]).toBeCloseTo(0.5, 2);
  });
});
