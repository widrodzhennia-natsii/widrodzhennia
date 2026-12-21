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
    expect(html).toContain('combine-sandbox-csp');
    expect(html).toContain('combine-offline-guard');
  });

  it('strips external network schemes (http, https, ws, wss, ftp, file, //) and active payloads in HTML5 games while keeping local inline SVG and JS math intact', async () => {
    const { isSafeOfflineAssetUrl, sanitizeOfflineHtmlGame } = await import(
      '../../../core/ingestion/canvasGameSanitizer'
    );
    const { ContentResolver } = await import('../../../core/ingestion/content-resolver');

    const maliciousHtml = `<!doctype html>
<html>
  <head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="stylesheet" href="http://cdn.example.test/style.css" />
    <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'></svg>" />
    <script src="https://evil.example.test/tracker.js"></script>
    <base href="https://evil.example.test/" />
    <meta http-equiv="refresh" content="0;url=https://evil.example.test/" />
    <style>
      @import url("https://evil.example.test/font.css");
      .bg { background-image: url("https://evil.example.test/pixel.png"); }
      .ok { mask-image: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'></svg>"); }
    </style>
  </head>
  <body>
    <a href="https://evil.example.test/phish" target="_blank">Link 1</a>
    <a href="http://evil.example.test/phish">Link 2</a>
    <a href="//evil.example.test/proto">Link 3</a>
    <a href="ftp://files.example.test/a.zip">Link 4</a>
    <a href="ws://socket.example.test">Link 5</a>
    <a href="&#104;&#116;&#116;&#112;&#115;://encoded.example.test">Link 6</a>
    <a href="javascript:alert(1)">Link 7</a>
    <img src="https://evil.example.test/beacon.gif" />
    <img src="data:image/png;base64,iVBORw0KGgo=" />
    <iframe src="https://evil.example.test/frame.html"></iframe>
    <form action="https://evil.example.test/collect"></form>
    <script>
      // Safe comment with // must remain intact, and division a / b must stay valid
      const ratio = 10 / 2;
    </script>
  </body>
</html>`;

    const sanitized = sanitizeOfflineHtmlGame(maliciousHtml);
    expect(sanitized).toContain('id="combine-sandbox-csp"');
    expect(sanitized).toContain('id="combine-offline-guard"');
    expect(sanitized).toContain('data:image/png;base64,iVBORw0KGgo=');
    expect(sanitized).toContain("http://www.w3.org/2000/svg");
    expect(sanitized).toContain('const ratio = 10 / 2;');
    expect(sanitized).not.toContain('fonts.googleapis.com');
    expect(sanitized).not.toContain('evil.example.test');
    expect(sanitized).not.toContain('encoded.example.test');
    expect(sanitized).not.toContain('files.example.test');
    expect(sanitized).not.toContain('socket.example.test');
    expect(sanitized).not.toContain('<iframe');
    expect(sanitized).not.toContain('<base');
    expect(sanitized).not.toContain('http-equiv="refresh"');
    expect(sanitized).not.toContain('target="_blank"');
    expect(sanitized).toContain('href="#blocked-external-link"');
    expect(sanitized).toContain('action="#blocked-form-action"');

    // Verify enhanced wrapper remains strictly idempotent
    const enhanced = enhanceCanvasGameHtmlForViewport(maliciousHtml);
    expect(enhanceCanvasGameHtmlForViewport(enhanced)).toBe(enhanced);

    // Verify ContentResolver + isSafeOfflineAssetUrl reject all external network schemes
    expect(isSafeOfflineAssetUrl('https://example.com/a.png')).toBe(false);
    expect(isSafeOfflineAssetUrl('http://example.com/a.png')).toBe(false);
    expect(isSafeOfflineAssetUrl('HTTP://example.com/a.png')).toBe(false);
    expect(isSafeOfflineAssetUrl('//example.com/a.png')).toBe(false);
    expect(isSafeOfflineAssetUrl('ws://example.com/sock')).toBe(false);
    expect(isSafeOfflineAssetUrl('wss://example.com/sock')).toBe(false);
    expect(isSafeOfflineAssetUrl('ftp://example.com/f.png')).toBe(false);
    expect(isSafeOfflineAssetUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeOfflineAssetUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfflineAssetUrl('data:text/html,<script>alert(1)</script>')).toBe(false);

    expect(isSafeOfflineAssetUrl('./assets/avatar.png')).toBe(true);
    expect(isSafeOfflineAssetUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeOfflineAssetUrl('blob:null/1234-5678')).toBe(true);

    expect(await ContentResolver.resolveAssetUrl('https://example.com/avatar.png')).toBe('');
    expect(await ContentResolver.resolveAssetUrl('http://example.com/avatar.png')).toBe('');
    expect(await ContentResolver.resolveAssetUrl('//example.com/avatar.png')).toBe('');
    expect(await ContentResolver.resolveAssetUrl('wss://example.com/ws')).toBe('');
    expect(await ContentResolver.resolveAssetUrl('data:text/html,<h1>x</h1>')).toBe('');
  });
});
