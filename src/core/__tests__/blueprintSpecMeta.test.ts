import { describe, it, expect } from 'vitest';
import {
  formatBlueprintSpec,
  isInternalBlueprintMetaKey,
} from '../../features/story-player/diagrams/blueprintSpecMeta';

describe('blueprintSpecMeta', () => {
  it('filters out internal schema and discriminator keys from UI display', () => {
    expect(isInternalBlueprintMetaKey('type')).toBe(true);
    expect(isInternalBlueprintMetaKey('kind')).toBe(true);
    expect(isInternalBlueprintMetaKey('shape')).toBe(true);
    expect(isInternalBlueprintMetaKey('mode')).toBe(true);
    expect(isInternalBlueprintMetaKey('widthMm')).toBe(false);
    expect(isInternalBlueprintMetaKey('beamThicknessCm')).toBe(false);
  });

  it('translates millimeter geometry keys into clean Ukrainian labels with мм units', () => {
    expect(formatBlueprintSpec('widthMm', 80)).toEqual({
      label: 'Ширина',
      value: '80 мм',
      unit: 'мм',
    });
    expect(formatBlueprintSpec('heightMm', 60)).toEqual({
      label: 'Висота',
      value: '60 мм',
      unit: 'мм',
    });
    expect(formatBlueprintSpec('depthMm', 50)).toEqual({
      label: 'Глибина',
      value: '50 мм',
      unit: 'мм',
    });
  });

  it('never leaks raw English camelCase labels on unmapped engineering keys', () => {
    const spec = formatBlueprintSpec('leftAllowanceMm', 4);
    expect(spec.label).toBe('Ліва припуск');
    expect(spec.value).toBe('4 мм');
    expect(spec.label).not.toMatch(/[a-zA-Z]/);

    const unknownSpec = formatBlueprintSpec('mysteryProp', 12);
    expect(unknownSpec.label).toBe('Параметр');
    expect(unknownSpec.label).not.toMatch(/[a-zA-Z]/);
  });
});
