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

const WORKER_BOOTSTRAP = `
self.onmessage = function(ev) {
  var code = String(ev.data && ev.data.code || '');
  var logs = [];
  var snapshots = [];

  // Disable network and external script primitives inside worker sandbox
  try { self.fetch = undefined; } catch (e) {}
  try { self.XMLHttpRequest = undefined; } catch (e) {}
  try { self.WebSocket = undefined; } catch (e) {}
  try { self.importScripts = undefined; } catch (e) {}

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
    var fn = new Function('console', 'trace', '"use strict";\\n' + code);
    fn(sandboxConsole, trace);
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

    const timer = window.setTimeout(() => {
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
      window.clearTimeout(timer);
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
      window.clearTimeout(timer);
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
