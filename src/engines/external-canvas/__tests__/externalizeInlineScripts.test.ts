import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  externalizeInlineScripts,
  revokeBlobUrls,
} from '../externalizeInlineScripts';
import { enhanceCanvasGameHtmlForViewport } from '../ExternalCanvasGameHost';
import { GAME_SANDBOX_CSP_META } from '../../../core/ingestion/canvasGameSanitizer';

const ROOT = process.cwd();

function createMockBlobFactory() {
  const blobs: Array<{ text: string; type: string; url: string }> = [];
  const createObjectUrl = vi.fn((blob: Blob) => {
    const url = `blob:mock-origin/${blobs.length + 1}`;
    blobs.push({ text: '', type: blob.type, url });
    return url;
  });
  const capturedBlobs: Blob[] = [];
  const wrappedCreate = vi.fn((blob: Blob) => {
    capturedBlobs.push(blob);
    return createObjectUrl(blob);
  });
  const readAll = () => Promise.all(capturedBlobs.map((b) => b.text()));
  return { createObjectUrl: wrappedCreate, capturedBlobs, readAll };
}

describe('externalizeInlineScripts', () => {
  it('converts executable JS inline scripts to blob URLs in order while keeping non-JS scripts inline', async () => {
    const mock = createMockBlobFactory();
    const html = `<!doctype html>
<html>
  <head>
    <script type="application/json" id="game-passport">{"engineId":"demo","title":"Демо"}</script>
    <script type="application/ld+json">{"@type":"LearningResource"}</script>
    <script type="importmap">{"imports":{"a":"./a.js"}}</script>
    <script type="text/template" id="tpl"><div>Hello</div></script>
    <script src="./already-external.js" defer></script>
    <script>   </script>
  </head>
  <body>
    <!-- <script>window.__commentedOut = true;</script> -->
    <script id="model">window.MODEL = { step: 1 };</script>
    <script type="text/javascript" defer>window.STEP = 2;</script>
    <script type="application/javascript; charset=utf-8">window.STEP = 3;</script>
    <script type="module" crossorigin="anonymous" data-game="1">export const ok = true;</script>
    <script type="">window.STEP = 4;</script>
  </body>
</html>`;

    const result = externalizeInlineScripts(html, { createObjectUrl: mock.createObjectUrl });
    const texts = await mock.readAll();

    expect(result.blobUrls).toEqual([
      'blob:mock-origin/1',
      'blob:mock-origin/2',
      'blob:mock-origin/3',
      'blob:mock-origin/4',
      'blob:mock-origin/5',
    ]);
    expect(texts).toEqual([
      'window.MODEL = { step: 1 };',
      'window.STEP = 2;',
      'window.STEP = 3;',
      'export const ok = true;',
      'window.STEP = 4;',
    ]);
    expect(mock.capturedBlobs.every((b) => b.type === 'text/javascript')).toBe(true);

    // Non-JS, external, empty, and commented scripts stay untouched
    expect(result.html).toContain(
      '<script type="application/json" id="game-passport">{"engineId":"demo","title":"Демо"}</script>'
    );
    expect(result.html).toContain('<script type="application/ld+json">{"@type":"LearningResource"}</script>');
    expect(result.html).toContain('<script type="importmap">{"imports":{"a":"./a.js"}}</script>');
    expect(result.html).toContain('<script type="text/template" id="tpl"><div>Hello</div></script>');
    expect(result.html).toContain('<script src="./already-external.js" defer></script>');
    expect(result.html).toContain('<script>   </script>');
    expect(result.html).toContain('<!-- <script>window.__commentedOut = true;</script> -->');

    // Attributes preserved in exact execution order
    expect(result.html).toContain('<script id="model" src="blob:mock-origin/1"></script>');
    expect(result.html).toContain('<script type="text/javascript" defer src="blob:mock-origin/2"></script>');
    expect(result.html).toContain(
      '<script type="application/javascript; charset=utf-8" src="blob:mock-origin/3"></script>'
    );
    expect(result.html).toContain(
      '<script type="module" crossorigin="anonymous" data-game="1" src="blob:mock-origin/4"></script>'
    );
    expect(result.html).toContain('<script type="" src="blob:mock-origin/5"></script>');

    // Verify execution order inside serialized HTML
    const idx1 = result.html.indexOf('blob:mock-origin/1');
    const idx2 = result.html.indexOf('blob:mock-origin/2');
    const idx3 = result.html.indexOf('blob:mock-origin/3');
    const idx4 = result.html.indexOf('blob:mock-origin/4');
    const idx5 = result.html.indexOf('blob:mock-origin/5');
    expect(idx1).toBeLessThan(idx2);
    expect(idx2).toBeLessThan(idx3);
    expect(idx3).toBeLessThan(idx4);
    expect(idx4).toBeLessThan(idx5);
  });

  it('handles </script> literals inside JS strings, template literals, comments, regexes, and division', async () => {
    const mock = createMockBlobFactory();
    const jsBody = `
      const ratio = 10 / 2;
      const a = "</script>";
      const b = '</script>';
      const c = \`prefix ${'${1 + 2}'} </script> suffix\`;
      // comment mentioning </script>
      /* block comment
         with </script> inside */
      const re = /<\\/script>/i;
      const escaped = "<\\/script>";
      const after = ratio + 42;
    `;
    const html = `<html><body><script>${jsBody}</script><p>Tail</p></body></html>`;

    const result = externalizeInlineScripts(html, { createObjectUrl: mock.createObjectUrl });
    const [extracted] = await mock.readAll();

    expect(result.blobUrls).toHaveLength(1);
    expect(extracted).toBe(jsBody);
    expect(result.html).toBe(
      '<html><body><script src="blob:mock-origin/1"></script><p>Tail</p></body></html>'
    );
  });

  it('handles division followed by later script cleanly and never swallows trailing markup', async () => {
    const mock = createMockBlobFactory();
    const html = `<html><body><script>const x = a / b;\nconst y = c / d;</script><div id="ok">OK</div><script>const z = 1;</script></body></html>`;

    const result = externalizeInlineScripts(html, { createObjectUrl: mock.createObjectUrl });
    const texts = await mock.readAll();

    expect(result.blobUrls).toHaveLength(2);
    expect(texts).toEqual(['const x = a / b;\nconst y = c / d;', 'const z = 1;']);
    expect(result.html).toContain('<div id="ok">OK</div>');
  });

  it('revokes every created blob URL cleanly and ignores revoke errors', () => {
    const revoke = vi.fn((url: string) => {
      if (url === 'blob:bad') throw new Error('already revoked');
    });
    expect(() => revokeBlobUrls(['blob:1', 'blob:bad', 'blob:2'], revoke)).not.toThrow();
    expect(revoke).toHaveBeenCalledTimes(3);
    expect(revoke).toHaveBeenNthCalledWith(1, 'blob:1');
    expect(revoke).toHaveBeenNthCalledWith(2, 'blob:bad');
    expect(revoke).toHaveBeenNthCalledWith(3, 'blob:2');
  });

  it('returns original HTML unchanged when URL.createObjectURL is unavailable (SSR safety)', () => {
    const prevCreate = URL.createObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      const html = '<html><body><script>window.x = 1;</script></body></html>';
      const result = externalizeInlineScripts(html);
      expect(result.html).toBe(html);
      expect(result.blobUrls).toEqual([]);
    } finally {
      Object.defineProperty(URL, 'createObjectURL', {
        value: prevCreate,
        configurable: true,
        writable: true,
      });
    }
  });

  it('cleans up already-created blob URLs if createObjectUrl throws midway', () => {
    const prevRevoke = URL.revokeObjectURL;
    const revokeSpy = vi.fn();
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeSpy,
      configurable: true,
      writable: true,
    });
    let calls = 0;
    try {
      const html = '<html><body><script>1;</script><script>2;</script></body></html>';
      expect(() =>
        externalizeInlineScripts(html, {
          createObjectUrl: () => {
            calls++;
            if (calls === 2) throw new Error('quota exceeded');
            return 'blob:first';
          },
        })
      ).toThrow('quota exceeded');
      expect(revokeSpy).toHaveBeenCalledWith('blob:first');
    } finally {
      Object.defineProperty(URL, 'revokeObjectURL', {
        value: prevRevoke,
        configurable: true,
        writable: true,
      });
    }
  });

  it('keeps CSP aligned with blob: scripts and externalizes all 3 bundled games cleanly', async () => {
    expect(GAME_SANDBOX_CSP_META).toContain('script-src blob:');
    expect(GAME_SANDBOX_CSP_META).not.toMatch(/script-src[^;]*unsafe-inline/i);

    const tauriConf = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'src-tauri', 'tauri.conf.json'), 'utf8')
    );
    const tauriCsp: string = tauriConf.app.security.csp;
    const tauriScriptSrc = /script-src\s+([^;]+)/i.exec(tauriCsp)?.[1] ?? '';
    expect(tauriScriptSrc).toContain("'self'");
    expect(tauriScriptSrc).toContain('blob:');
    expect(tauriScriptSrc).not.toContain('unsafe-inline');

    const games = ['fraction-brew', 'rumb-great-escape', 'sorting-mayhem-rumb'];
    for (const gameId of games) {
      const filePath = path.join(
        ROOT,
        'content/grades/grade-05/subjects/math/games',
        gameId,
        'index.html'
      );
      const rawHtml = fs.readFileSync(filePath, 'utf8');
      const enhanced = enhanceCanvasGameHtmlForViewport(rawHtml);
      const mock = createMockBlobFactory();
      const result = externalizeInlineScripts(enhanced, {
        createObjectUrl: mock.createObjectUrl,
      });
      const texts = await mock.readAll();

      // game-passport JSON stays inline and parses cleanly
      const passportMatch =
        /<script\s+type="application\/json"\s+id="game-passport">([\s\S]*?)<\/script>/i.exec(
          result.html
        );
      expect(passportMatch, `${gameId} passport`).not.toBeNull();
      expect(() => JSON.parse(passportMatch![1])).not.toThrow();

      // All executable scripts were externalized: guard, legacy-stage-fit, (model), game scripts
      expect(result.blobUrls.length).toBeGreaterThanOrEqual(gameId === 'sorting-mayhem-rumb' ? 4 : 4);
      expect(texts.some((t) => t.includes('GAME_READY'))).toBe(true);
      expect(texts.some((t) => t.includes('COMBINE_INIT'))).toBe(true);
      expect(texts.some((t) => t.includes('COMBINE_THEME'))).toBe(true);

      if (gameId === 'fraction-brew' || gameId === 'rumb-great-escape') {
        expect(result.html).toMatch(/<script\s+id="model"\s+src="blob:mock-origin\/\d+"><\/script>/);
      }

      if (gameId === 'sorting-mayhem-rumb') {
        expect(texts.some((t) => t.includes('window.localStorage.getItem'))).toBe(true);
      }
    }
  });
});
