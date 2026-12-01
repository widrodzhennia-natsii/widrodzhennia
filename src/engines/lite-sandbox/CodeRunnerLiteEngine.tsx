import React, { useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { CodeExecutionResult, runCodeInSafeWorker } from './workerRunner';

interface CodePreset {
  id: string;
  label: string;
  instruction: string;
  starterCode: string;
  expectedOutput: string;
}

const DEFAULT_CODE_PRESETS: CodePreset[] = [
  {
    id: 'sum_loop',
    label: 'Цикл суми (1..5)',
    instruction: 'Допишіть цикл так, щоб у консоль вивелась сума чисел від 1 до 5 (очікується: 15).',
    starterCode: `let sum = 0;\nfor (let i = 1; i <= 5; i++) {\n  sum += i;\n  trace('Ітерація ' + i, { i, sum });\n}\nconsole.log(sum);`,
    expectedOutput: '15',
  },
  {
    id: 'percent_budget',
    label: 'Фінансова функція',
    instruction: 'Обчисліть кінцеву ціну товару 800 грн зі знижкою 25% та виведіть її (очікується: 600).',
    starterCode: `const price = 800;\nconst discountPct = 25;\nconst finalPrice = price * (1 - discountPct / 100);\ntrace('Розрахунок', { price, discountPct, finalPrice });\nconsole.log(finalPrice);`,
    expectedOutput: '600',
  },
];

export const CodeRunnerLiteEngine: React.FC<EngineProps> = ({
  config,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const hasCustomConfig = Boolean(config?.starterCode);
  const [presetIdx, setPresetIdx] = useState(0);

  const activePreset = useMemo<CodePreset>(() => {
    if (hasCustomConfig) {
      return {
        id: 'custom',
        label: config.title || 'Пісочниця коду',
        instruction:
          config.instruction ||
          'Запустіть або відредагуйте код та перевірте вивід у консолі.',
        starterCode: String(config.starterCode),
        expectedOutput:
          config.expectedOutput !== undefined ? String(config.expectedOutput) : '',
      };
    }
    return DEFAULT_CODE_PRESETS[presetIdx] || DEFAULT_CODE_PRESETS[0];
  }, [hasCustomConfig, config, presetIdx]);

  const [code, setCode] = useState(activePreset.starterCode);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CodeExecutionResult | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const switchPreset = (idx: number) => {
    const next = DEFAULT_CODE_PRESETS[idx] || DEFAULT_CODE_PRESETS[0];
    setPresetIdx(idx);
    setCode(next.starterCode);
    setResult(null);
    setStatusMsg(null);
  };

  const handleRun = async (verifyAfterRun = false) => {
    if (running) return;
    setRunning(true);
    setStatusMsg(null);
    const exec = await runCodeInSafeWorker(code, Number(config?.timeoutMs) || 1000);
    setResult(exec);
    setRunning(false);

    if (!exec.ok) {
      setStatusMsg({
        ok: false,
        text: exec.error || 'Помилка виконання скрипту.',
      });
      return;
    }

    if (verifyAfterRun) {
      const expected = activePreset.expectedOutput.trim();
      const actualJoined = exec.logs.join('\n').trim();
      if (!expected || actualJoined === expected || exec.logs[exec.logs.length - 1]?.trim() === expected) {
        setStatusMsg({
          ok: true,
          text: `✅ Вивід збігається (${actualJoined || 'успішно'}) за ${exec.durationMs} мс!`,
        });
        onSubmitAnswer?.({ output: actualJoined, durationMs: exec.durationMs });
      } else {
        setStatusMsg({
          ok: false,
          text: `Отримано вивід «${actualJoined || '(порожньо)'}», а очікувалося «${expected}».`,
        });
      }
    }
  };

  return (
    <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-extrabold text-[var(--primary-dark)]">
            💻 Ізольована пісочниця алгоритмів (Web Worker · 1000 мс)
          </h4>
          <p className="text-xs font-semibold text-[var(--text)] mt-0.5">
            {activePreset.instruction}
          </p>
        </div>
        {!hasCustomConfig && (
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_CODE_PRESETS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => switchPreset(idx)}
                className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                  presetIdx === idx
                    ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)]'
                    : 'bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <label className="block text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
          Код (JavaScript · console.log + trace(label, {'{'}vars{'}'})):
        </label>
        <textarea
          rows={7}
          value={code}
          disabled={isReadOnly}
          onChange={(e) => {
            setCode(e.target.value);
            setStatusMsg(null);
          }}
          spellCheck={false}
          className="input-field w-full font-mono text-xs leading-relaxed"
        />
      </div>

      {!isReadOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setCode(activePreset.starterCode);
              setResult(null);
              setStatusMsg(null);
            }}
          >
            ↺ Скинути код
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={running}
            onClick={() => handleRun(false)}
          >
            {running ? 'Виконується...' : '▶ Запустити'}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={running}
            onClick={() => handleRun(true)}
            className="ml-auto"
          >
            Перевірити результат →
          </Button>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          aria-live="polite"
          className={`status-panel text-xs ${
            statusMsg.ok ? 'status-panel--success' : 'status-panel--warning'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {result && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase text-[var(--text-muted)]">
              Консоль виводу ({result.durationMs} мс)
            </div>
            <pre className="font-mono text-xs text-[var(--text)] whitespace-pre-wrap min-h-[56px]">
              {result.logs.length > 0 ? result.logs.join('\n') : '(порожній вивід)'}
            </pre>
          </div>
          <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase text-[var(--text-muted)]">
              Трасування змінних (`trace`)
            </div>
            {result.snapshots.length > 0 ? (
              <ul className="space-y-1 max-h-36 overflow-y-auto text-[11px] font-mono">
                {result.snapshots.map((snap, idx) => (
                  <li key={idx} className="text-[var(--text)]">
                    <span className="font-bold text-[var(--primary-dark)]">{snap.label}:</span>{' '}
                    {JSON.stringify(snap.vars)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)]">
                Викликайте trace('мітка', {'{ x, sum }'}) у циклі для перегляду кроків.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
