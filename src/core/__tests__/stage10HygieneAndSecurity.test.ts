import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  BLOCKED_WORKER_GLOBALS,
  runCodeInSafeWorker,
} from '../../engines/lite-sandbox/workerRunner';
import {
  isSafeExportUrl,
  sanitizeExportCss,
  sanitizeExportHtml,
  sanitizeSvgMarkup,
} from '../../utils/sanitizeExportHtml';

const ROOT = process.cwd();

describe('Stage 10: Engineering Hygiene, Security & Strict TypeScript', () => {
  describe('Export HTML / CSS / SVG sanitization defense-in-depth', () => {
    it('strips dangerous script, iframe, foreignObject, inline event handlers, and javascript: URLs', () => {
      const dirtyHtml = `
        <section onclick="alert(1)" data-step="1">
          <h3>Заголовок</h3>
          <script>window.__pwned = true;</script>
          <iframe src="https://evil.example/payload"></iframe>
          <a href="javascript:alert('xss')" onmouseover=alert(2)>Натисни</a>
          <img src="./local/chart.png" onerror="fetch('https://evil.example')" alt="Графік" />
        </section>
      `;

      const clean = sanitizeExportHtml(dirtyHtml);
      expect(clean).not.toMatch(/<script\b/i);
      expect(clean).not.toMatch(/<iframe\b/i);
      expect(clean).not.toMatch(/\bonclick\b/i);
      expect(clean).not.toMatch(/\bonmouseover\b/i);
      expect(clean).not.toMatch(/\bonerror\b/i);
      expect(clean).not.toMatch(/javascript:/i);
      expect(clean).toContain('Заголовок');
      expect(clean).toContain('src="./local/chart.png"');
    });

    it('sanitizes SVG markup while keeping valid vector geometry', () => {
      const dirtySvg = `
        <svg viewBox="0 0 100 100" onload="alert(1)">
          <foreignObject><body onload="alert(2)"><script>x()</script></body></foreignObject>
          <a xlink:href="javascript:alert(3)"><circle cx="50" cy="50" r="20" fill="#2563eb" /></a>
          <script>bad()</script>
        </svg>
      `;

      const cleanSvg = sanitizeSvgMarkup(dirtySvg);
      expect(cleanSvg).toContain('<svg');
      expect(cleanSvg).toContain('<circle');
      expect(cleanSvg).not.toMatch(/<script\b/i);
      expect(cleanSvg).not.toMatch(/<foreignobject\b/i);
      expect(cleanSvg).not.toMatch(/\bonload\b/i);
      expect(cleanSvg).not.toMatch(/javascript:/i);
    });

    it('strips CSS expressions, @import rules, style tag breakouts, and dangerous url()', () => {
      const dirtyCss = `
        @import url("https://evil.example/font.css");
        .card { width: expression(alert(1)); background: url('javascript:alert(2)'); }
        </style><script>alert(3)</script>
      `;
      const cleanCss = sanitizeExportCss(dirtyCss);
      expect(cleanCss).not.toMatch(/@import/i);
      expect(cleanCss).not.toMatch(/expression\s*\(/i);
      expect(cleanCss).not.toMatch(/javascript:/i);
      expect(cleanCss).not.toMatch(/<\/style/i);
    });

    it('validates offline/safe URLs accurately', () => {
      expect(isSafeExportUrl('./assets/figure.png')).toBe(true);
      expect(isSafeExportUrl('#step-2')).toBe(true);
      expect(isSafeExportUrl('blob:https://app.local/1234')).toBe(true);
      expect(isSafeExportUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
      expect(isSafeExportUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeExportUrl('JaVaScRiPt:alert(1)')).toBe(false);
      expect(isSafeExportUrl('vbscript:msgbox(1)')).toBe(false);
      expect(isSafeExportUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    });
  });

  describe('Sandbox Web Worker isolation', () => {
    it('blocks network, storage, and cross-context globals in BLOCKED_WORKER_GLOBALS', () => {
      expect(BLOCKED_WORKER_GLOBALS).toEqual([
        'fetch',
        'XMLHttpRequest',
        'WebSocket',
        'importScripts',
        'caches',
        'indexedDB',
        'EventSource',
        'BroadcastChannel',
      ]);
    });

    it('handles environments without Worker cleanly and isolates Worker execution when available', async () => {
      const prevWorker = globalThis.Worker;
      try {
        // Without Worker
        Object.defineProperty(globalThis, 'Worker', { value: undefined, configurable: true });
        const noWorkerRes = await runCodeInSafeWorker('console.log(1);');
        expect(noWorkerRes.ok).toBe(false);
        expect(noWorkerRes.error).toContain('Web Worker');

        // Mock Worker capturing posted payload and bootstrap source
        let postedCode = '';
        class MockWorker {
          onmessage: ((ev: MessageEvent) => void) | null = null;
          onerror: ((ev: ErrorEvent) => void) | null = null;
          constructor(_url: string | URL) {}
          postMessage(payload: { code: string }) {
            postedCode = payload.code;
            queueMicrotask(() => {
              this.onmessage?.({
                data: { ok: true, logs: ['42'], snapshots: [], durationMs: 2 },
              } as MessageEvent);
            });
          }
          terminate() {}
        }

        const createObjUrlSpy = vi.fn(() => 'blob:mock-worker');
        const revokeObjUrlSpy = vi.fn();
        const prevCreateUrl = URL.createObjectURL;
        const prevRevokeUrl = URL.revokeObjectURL;
        URL.createObjectURL = createObjUrlSpy;
        URL.revokeObjectURL = revokeObjUrlSpy;

        Object.defineProperty(globalThis, 'Worker', { value: MockWorker, configurable: true });
        try {
          const res = await runCodeInSafeWorker('console.log(42);', 500);
          expect(res.ok).toBe(true);
          expect(res.logs).toEqual(['42']);
          expect(postedCode).toBe('console.log(42);');
          expect(createObjUrlSpy).toHaveBeenCalledTimes(1);
          expect(revokeObjUrlSpy).toHaveBeenCalledWith('blob:mock-worker');
        } finally {
          URL.createObjectURL = prevCreateUrl;
          URL.revokeObjectURL = prevRevokeUrl;
        }
      } finally {
        Object.defineProperty(globalThis, 'Worker', { value: prevWorker, configurable: true });
      }
    });
  });

  describe('Repository & PWA engineering hygiene invariants', () => {
    it('keeps package-lock.json as sole canonical lockfile and clean runtime dependencies', () => {
      expect(fs.existsSync(path.join(ROOT, 'bun.lock'))).toBe(false);
      expect(fs.existsSync(path.join(ROOT, 'package-lock.json'))).toBe(true);

      const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
      const deps = Object.keys(pkg.dependencies || {});
      for (const devPkg of [
        'vite',
        '@vitejs/plugin-react',
        '@tailwindcss/vite',
        'vite-plugin-pwa',
        '@tauri-apps/cli',
        '@neutralinojs/neu',
        'express',
        'dotenv',
      ]) {
        expect(deps).not.toContain(devPkg);
      }
      expect(deps.some((d) => d.startsWith('@types/'))).toBe(false);
    });

    it('enforces CSP without unsafe-inline script-src and loads external theme-bootstrap.js', () => {
      const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
      const cspScriptMatch = /script-src\s+([^;"]+)/i.exec(html);
      expect(cspScriptMatch).not.toBeNull();
      expect(cspScriptMatch?.[1]).toContain("'self'");
      expect(cspScriptMatch?.[1]).not.toContain('unsafe-inline');
      expect(html).toContain('./theme-bootstrap.js');
      expect(fs.existsSync(path.join(ROOT, 'public', 'theme-bootstrap.js'))).toBe(true);
    });

    it('separates lightweight Workbox shell precache from media/YAML runtime caching', () => {
      const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
      expect(viteCfg).toContain('**/*.{js,css,html,woff2,svg}');
      expect(viteCfg).toContain('runtimeCaching');
      expect(viteCfg).toContain('nush-local-audio-cache');
      expect(viteCfg).toContain('nush-curriculum-packs-cache');
      expect(viteCfg).toContain('nush-media-images-cache');
    });

    it('keeps non-test explicit any usages strictly below 80', () => {
      const re = /(?::\s*any\b|\bas\s+any\b|<any>|any\[\])/g;
      let count = 0;
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name !== '__tests__' && entry.name !== 'node_modules') walk(p);
          } else if (
            (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
            !entry.name.includes('.test.') &&
            !entry.name.endsWith('.d.ts')
          ) {
            const matches = fs.readFileSync(p, 'utf8').match(re);
            if (matches) count += matches.length;
          }
        }
      };
      walk(path.join(ROOT, 'src'));
      expect(count).toBeLessThan(80);
    });
  });
});
