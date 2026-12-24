import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  COMPACT_KEYPAD_PROFILES,
  clampMaxLength,
  mapFieldKindToKeypadProfile,
  normalizeKeypadProfile,
  sanitizeBridgeInputValue,
} from '../keypadProfiles';
import {
  GAME_TO_HOST_TYPES,
  HOST_TO_GAME_TYPES,
} from '../../../core/contracts/canvasGame.contract';
import { useComfortStore } from '../../../core/state/useComfortStore';
import { CompactBridgeKeypadDock } from '../../../engines/external-canvas/CompactBridgeKeypadDock';
import { MathKeypadPanel } from '../MathKeypadPanel';
import { MathExpressionInput } from '../MathExpressionInput';

describe('Stage 3 (P1): compact KeypadProfile & bridge protocol', () => {
  it('defines all 5 compact KeypadProfiles without extraneous algebra keys', () => {
    const profileIds = Object.keys(COMPACT_KEYPAD_PROFILES);
    expect(profileIds).toEqual(['int', 'decimal', 'signed', 'fraction', 'pair']);

    const collectLabels = (id: keyof typeof COMPACT_KEYPAD_PROFILES) =>
      COMPACT_KEYPAD_PROFILES[id].keys.map((k) => k.label);

    expect(collectLabels('int')).not.toContain(',');
    expect(collectLabels('int')).not.toContain('−');
    expect(collectLabels('int')).toContain('⌫');
    expect(collectLabels('int')).toContain('C');
    expect(collectLabels('int')).toContain('✓');

    expect(collectLabels('decimal')).toContain(',');
    expect(collectLabels('decimal')).not.toContain('−');

    expect(collectLabels('signed')).toContain('−');
    expect(collectLabels('signed')).toContain(',');

    expect(collectLabels('fraction')).toContain('/');
    expect(collectLabels('fraction')).toContain('ціла частина');

    expect(collectLabels('pair')).toContain(';');
    expect(collectLabels('pair')).toContain(',');
    expect(collectLabels('pair')).toContain('−');

    for (const id of profileIds as Array<keyof typeof COMPACT_KEYPAD_PROFILES>) {
      const labels = collectLabels(id);
      expect(labels).not.toContain('√');
      expect(labels).not.toContain('π');
      expect(labels).not.toContain('xⁿ');
    }
  });

  it('sanitizes bridge inputs per profile and enforces maxLength limits', () => {
    expect(sanitizeBridgeInputValue('12abc-3,4', 'int', 10)).toBe('1234');
    expect(sanitizeBridgeInputValue('12б5', 'decimal', 10)).toBe('12,5');
    expect(sanitizeBridgeInputValue('-3ю75xyz', 'signed', 10)).toBe('-3,75');
    expect(sanitizeBridgeInputValue('2 3/4abc', 'fraction', 10)).toBe('2 3/4');
    expect(sanitizeBridgeInputValue('-3; 5,5$', 'pair', 12)).toBe('-3; 5,5');

    // Enforce maxLength trimming
    expect(sanitizeBridgeInputValue('1234567890', 'int', 4)).toBe('1234');
    expect(clampMaxLength(200, 32)).toBe(64);
    expect(clampMaxLength(-5, 32)).toBe(32);
    expect(normalizeKeypadProfile('unknown')).toBe('decimal');
    expect(mapFieldKindToKeypadProfile('fraction')).toBe('fraction');
    expect(mapFieldKindToKeypadProfile('number')).toBe('signed');
  });

  it('includes input bridge message types in canvasGame contracts', () => {
    expect(GAME_TO_HOST_TYPES.has('GAME_REQUEST_INPUT')).toBe(true);
    expect(GAME_TO_HOST_TYPES.has('GAME_CLOSE_INPUT')).toBe(true);
    expect(HOST_TO_GAME_TYPES.has('COMBINE_INPUT_VALUE')).toBe(true);
  });

  it('supports keypadMode preference (auto / always_internal / system_only) in comfort store and MathExpressionInput', () => {
    const store = useComfortStore.getState();
    const initialMode = store.keypadMode;

    try {
      store.setKeypadMode('always_internal');
      expect(useComfortStore.getState().keypadMode).toBe('always_internal');

      store.setKeypadMode('system_only');
      expect(useComfortStore.getState().keypadMode).toBe('system_only');

      const alwaysHtml = renderToStaticMarkup(
        React.createElement(MathExpressionInput, {
          value: '12',
          onChange: () => {},
          keypadProfile: 'int',
          keypadMode: 'always_internal',
        })
      );
      expect(alwaysHtml).toContain('inputMode="none"');

      const systemHtml = renderToStaticMarkup(
        React.createElement(MathExpressionInput, {
          value: '12',
          onChange: () => {},
          keypadMode: 'system_only',
        })
      );
      expect(systemHtml).toContain('inputMode="text"');
    } finally {
      store.setKeypadMode(initialMode);
    }
  });

  it('renders CompactBridgeKeypadDock and compact MathKeypadPanel cleanly for every profile', () => {
    const dockHtml = renderToStaticMarkup(
      React.createElement(CompactBridgeKeypadDock, {
        request: {
          fieldId: 'exactInput',
          kind: 'fraction',
          value: '2 1/4',
          label: 'Мішаний дріб',
          unit: 'л',
          maxLength: 12,
        },
        onChangeValue: () => {},
        onClose: () => {},
      })
    );
    expect(dockHtml).toContain('data-keypad-bridge-dock="fraction"');
    expect(dockHtml).toContain('Мішаний дріб');
    expect(dockHtml).toContain('2 1/4');
    expect(dockHtml).toContain('ціла частина');

    const panelHtml = renderToStaticMarkup(
      React.createElement(MathKeypadPanel, {
        activeTab: 'num',
        onChangeTab: () => {},
        onInsert: () => {},
        onBackspace: () => {},
        onClear: () => {},
        onMoveCursor: () => {},
        onSubmitOrDone: () => {},
        onSwitchToSystemKeyboard: () => {},
        onClose: () => {},
        keypadProfile: 'pair',
      })
    );
    expect(panelHtml).toContain('data-keypad-profile="pair"');
    expect(panelHtml).toContain(';');
  });

  it('wires GAME_REQUEST_INPUT, COMBINE_INPUT_VALUE, and GAME_CLOSE_INPUT in math-meridian reference games', () => {
    const percentShopHtml = readFileSync(
      resolve(process.cwd(), 'content/grades/grade-05/subjects/math-meridian/games/percent-shop/index.html'),
      'utf8'
    );
    const rumbHtml = readFileSync(
      resolve(process.cwd(), 'content/grades/grade-05/subjects/math-meridian/games/rumb-great-escape/index.html'),
      'utf8'
    );

    for (const html of [percentShopHtml, rumbHtml]) {
      expect(html).toContain('GAME_REQUEST_INPUT');
      expect(html).toContain('COMBINE_INPUT_VALUE');
      expect(html).toContain('GAME_CLOSE_INPUT');
      expect(html).toContain('inp.readOnly = locked');
    }
  });
});
