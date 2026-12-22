import { describe, expect, it } from 'vitest';
import {
  buildGameInitCharactersPayload,
  parseSubjectMediaPack,
  resolveSubjectAudioTrack,
  resolveSubjectBackdropStyle,
  resolveSubjectCharacterAsset,
} from '../../subjectMediaPackResolver';
import { GAME_TO_HOST_TYPES } from '../../../core/contracts/canvasGame.contract';

describe('SubjectMediaPack contracts and resolver', () => {
  it('returns undefined gracefully when media pack is missing or empty', () => {
    expect(parseSubjectMediaPack(undefined)).toBeUndefined();
    expect(parseSubjectMediaPack(null)).toBeUndefined();
    expect(resolveSubjectCharacterAsset(undefined, 'rumb', 'happy')).toBeUndefined();
    expect(resolveSubjectAudioTrack(undefined, 'rain_custom')).toBeUndefined();
    expect(buildGameInitCharactersPayload(undefined)).toBeUndefined();
  });

  it('parses valid cast/audio/backdrop specs, falls back to idle mood, and blocks external URLs', () => {
    const pack = parseSubjectMediaPack({
      cast: [
        {
          id: 'rumb',
          name: 'Румб',
          role: 'Навігатор',
          moods: {
            idle: './assets/characters/rumb-idle.svg',
            happy: 'data:image/svg+xml,<svg></svg>',
            warn: 'https://evil.example.com/warn.svg',
          },
        },
      ],
      audio: [
        {
          id: 'island_waves',
          label: 'Хвилі Меридіана',
          kind: 'ambient',
          src: './assets/audio/island-waves.ogg',
          defaultVolume: 0.25,
        },
        {
          id: 'bad_remote',
          label: 'Зовнішній файл',
          kind: 'sfx',
          src: 'https://evil.example.com/click.mp3',
        },
      ],
      backdrop: {
        enabled: true,
        style: 'topographic',
        opacity: 0.14,
      },
    });

    expect(pack).toBeDefined();
    expect(resolveSubjectCharacterAsset(pack, 'rumb', 'happy')).toEqual({
      name: 'Румб',
      src: 'data:image/svg+xml,<svg></svg>',
      resolvedMood: 'happy',
    });
    // `think` is missing -> falls back to `idle`
    expect(resolveSubjectCharacterAsset(pack, 'rumb', 'think')).toEqual({
      name: 'Румб',
      src: './assets/characters/rumb-idle.svg',
      resolvedMood: 'idle',
    });
    // `warn` is external HTTPS -> blocked and falls back to `idle`
    expect(resolveSubjectCharacterAsset(pack, 'rumb', 'warn')).toEqual({
      name: 'Румб',
      src: './assets/characters/rumb-idle.svg',
      resolvedMood: 'idle',
    });

    expect(resolveSubjectAudioTrack(pack, 'island_waves')?.id).toBe('island_waves');
    expect(resolveSubjectAudioTrack(pack, 'bad_remote')).toBeUndefined();

    const initChars = buildGameInitCharactersPayload(pack);
    expect(initChars?.rumb.name).toBe('Румб');
    expect(initChars?.rumb.moods.warn).toBeUndefined();
    expect(initChars?.rumb.moods.idle).toBe('./assets/characters/rumb-idle.svg');
  });

  it('chooses calm default backdrop motifs per subject key and registers GAME_SFX in bridge', () => {
    expect(resolveSubjectBackdropStyle('math-meridian')).toBe('topographic');
    expect(resolveSubjectBackdropStyle('astronomy-5')).toBe('constellation');
    expect(resolveSubjectBackdropStyle('music-art')).toBe('waves');
    expect(resolveSubjectBackdropStyle('ukrainian-lit')).toBe('paper_grain');
    expect(resolveSubjectBackdropStyle('ukrainian-lit', 'topographic')).toBe('topographic');
    expect(GAME_TO_HOST_TYPES.has('GAME_SFX')).toBe(true);
  });
});
