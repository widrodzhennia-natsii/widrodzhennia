import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  enhanceCanvasGameHtmlForViewport,
  ExternalCanvasGameHost,
} from '../ExternalCanvasGameHost';
import type { CanvasGamePassport } from '../../../core/contracts/canvasGame.contract';

const SAMPLE_PASSPORT: CanvasGamePassport = {
  engineId: 'sample-scales',
  title: 'Терези середнього',
  subject: 'math-meridian',
  gradeBands: ['5-6'],
  engineRole: 'sandbox_game',
  sandboxPalette: 'game_native',
  themePolicy: 'user_toggle',
  supportsCompactCard: true,
  accessTier: 'free_card',
  entryFile: 'index.html',
  description: 'Тестова гра',
};

describe('ExternalCanvasGameHost viewport scaling and fullscreen controls', () => {
  it('injects viewport-fit responsive styles cleanly before </head> and stays idempotent', () => {
    const rawHtml =
      '<!doctype html><html><head><title>Game</title></head><body><main class="game"></main></body></html>';
    const enhanced = enhanceCanvasGameHtmlForViewport(rawHtml);

    expect(enhanced).toContain('id="combine-viewport-fit"');
    expect(enhanced).toContain('100dvh');
    expect(enhanced.indexOf('combine-viewport-fit')).toBeLessThan(
      enhanced.indexOf('</head>')
    );
    expect(enhanceCanvasGameHtmlForViewport(enhanced)).toBe(enhanced);
  });

  it('renders a fullscreen expand trigger and sandboxed iframe without allow-same-origin', () => {
    const html = renderToStaticMarkup(
      React.createElement(ExternalCanvasGameHost, {
        htmlContent: '<html><head></head><body><main class="game"></main></body></html>',
        passport: SAMPLE_PASSPORT,
        config: {},
        paletteMode: 'combine_theme',
      })
    );

    expect(html).toContain('Терези середнього');
    expect(html).toContain('На весь екран');
    expect(html).toContain('sandbox="allow-scripts"');
    expect(html).not.toContain('allow-same-origin');
    expect(html).toContain('combine-viewport-fit');
  });
});
