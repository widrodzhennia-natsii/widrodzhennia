/**
 * Isolated Web Worker JS runner with strict execution timeout (default 1000ms)
 * to neutralize infinite loops and isolate network/DOM globals.
 */

export interface CodeExecutionResult {
  ok: boolean;
  logs: string[];
  snapshots: Array<{ label: string; vars: Record<string, unknown> }>;
  error?: string;
  timedOut?: boolean;
  durationMs: number;
}

export const BLOCKED_WORKER_GLOBALS = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'importScripts',
  'caches',
  'indexedDB',
  'EventSource',
  'BroadcastChannel',
] as const;

const WORKER_BOOTSTRAP = `
self.onmessage = function(ev) {
  var code = String(ev.data && ev.data.code || '');
  var logs = [];
  var snapshots = [];

  // Disable network, storage, and cross-context APIs on self and globalThis
  var blocked = ['fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'caches', 'indexedDB', 'EventSource', 'BroadcastChannel'];
  var scopes = [typeof self !== 'undefined' ? self : null, typeof globalThis !== 'undefined' ? globalThis : null];
  for (var s = 0; s < scopes.length; s++) {
    var scope = scopes[s];
    if (!scope) continue;
    for (var k = 0; k < blocked.length; k++) {
      var key = blocked[k];
      try {
        Object.defineProperty(scope, key, { value: undefined, writable: false, configurable: false });
      } catch (e1) {
        try { scope[key] = undefined; } catch (e2) {}
      }
    }
  }

  var sandboxConsole = {
    log: function() {
      var parts = [];
      for (var i = 0; i < arguments.length; i++) {
        var val = arguments[i];
        try {
          parts.push(typeof val === 'object' ? JSON.stringify(val) : String(val));
        } catch (e) {
          parts.push(String(val));
        }
      }
      logs.push(parts.join(' '));
    }
  };

  var trace = function(label, varsObj) {
    try {
      snapshots.push({
        label: String(label || ('Крок ' + (snapshots.length + 1))),
        vars: JSON.parse(JSON.stringify(varsObj || {}))
      });
    } catch (e) {}
  };

  var t0 = Date.now();
  try {
    var fn = new Function(
      'console',
      'trace',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'importScripts',
      'caches',
      'indexedDB',
      'EventSource',
      'BroadcastChannel',
      '"use strict";\\n' + code
    );
    fn(sandboxConsole, trace, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined);
    self.postMessage({
      ok: true,
      logs: logs,
      snapshots: snapshots,
      durationMs: Date.now() - t0
    });
  } catch (err) {
    self.postMessage({
      ok: false,
      logs: logs,
      snapshots: snapshots,
      error: err && err.message ? String(err.message) : String(err),
      durationMs: Date.now() - t0
    });
  }
};
`;

export function runCodeInSafeWorker(
  code: string,
  timeoutMs = 1000
): Promise<CodeExecutionResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined') {
      resolve({
        ok: false,
        logs: [],
        snapshots: [],
        error: 'Web Worker недоступний у цьому середовищі.',
        durationMs: 0,
      });
      return;
    }

    const blob = new Blob([WORKER_BOOTSTRAP], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    let settled = false;

    const cleanup = () => {
      URL.revokeObjectURL(url);
    };

    const timer = globalThis.setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      cleanup();
      resolve({
        ok: false,
        logs: [],
        snapshots: [],
        timedOut: true,
        error: `Виконання зупинено за таймаутом (${timeoutMs} мс) — перевірте цикл на завершення.`,
        durationMs: Date.now() - start,
      });
    }, timeoutMs);

    worker.onmessage = (ev: MessageEvent) => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(timer);
      worker.terminate();
      cleanup();
      const data = ev.data || {};
      resolve({
        ok: Boolean(data.ok),
        logs: Array.isArray(data.logs) ? data.logs : [],
        snapshots: Array.isArray(data.snapshots) ? data.snapshots : [],
        error: data.error,
        durationMs: Number(data.durationMs) || 0,
      });
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(timer);
      worker.terminate();
      cleanup();
      resolve({
        ok: false,
        logs: [],
        snapshots: [],
        error: err?.message || 'Помилка виконання у пісочниці.',
        durationMs: Date.now() - start,
      });
    };

    worker.postMessage({ code });
  });
}
