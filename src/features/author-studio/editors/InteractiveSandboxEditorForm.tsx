import React from 'react';
import { Button } from '../../../components/ui/Button';
import { EngineRegistry } from '../../../engines/registry';
import { ENGINE_CONFIG_PRESETS } from '../presets/engineConfigPresets';
import { SandboxQuickConfigPanels } from './SandboxQuickConfigPanels';

export type FocusRegisterFn = (apply: (val: string) => void) => {
  onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
};

interface InteractiveSandboxEditorFormProps {
  block: Record<string, any>;
  onUpdate: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

export const InteractiveSandboxEditorForm: React.FC<InteractiveSandboxEditorFormProps> = ({
  block,
  onUpdate,
  registerFocus,
  onNotify,
}) => {
  const allEngines = EngineRegistry.getAllEngines().filter(
    (e) => e.engineId !== 'khortytsia-cannon' && e.engineId !== 'measurement-scales'
  );
  const cfg = {
    ...(block.engineConfig || {}),
    ...(block.config || {}),
  };
  const patchEngineConfig = (patch: Record<string, any>) => {
    const nextCfg = { ...cfg, ...patch };
    onUpdate({
      config: nextCfg,
      engineConfig: nextCfg,
    });
  };
  const engId = block.engineId || 'balance-physics';

  return (
    <div className="space-y-2.5">
      <div>
        <label className="block font-bold mb-1">Інструкція</label>
        <input
          type="text"
          value={block.instruction || ''}
          onChange={(e) => onUpdate({ instruction: e.target.value })}
          {...registerFocus((v) => onUpdate({ instruction: v }))}
          className="input-field py-1 text-xs w-full"
        />
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[180px]">
          <label className="block font-bold mb-1">Інтерактивний рушій</label>
          <select
            value={engId}
            onChange={(e) => onUpdate({ engineId: e.target.value })}
            className="input-field py-1 text-xs w-full"
          >
            {allEngines.map((eng) => (
              <option key={eng.engineId} value={eng.engineId}>
                {eng.title} ({eng.engineId})
              </option>
            ))}
            {!allEngines.some((e) => e.engineId === engId) && (
              <option value={engId}>
                {EngineRegistry.getEngine(engId)?.title || `Симулятор (${engId})`}
              </option>
            )}
          </select>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const preset = ENGINE_CONFIG_PRESETS[engId];
            if (!preset) return;
            onUpdate({
              instruction: preset.instruction,
              config: preset.config,
              engineConfig: preset.config,
            });
            onNotify('Застосовано шаблон параметрів рушія.', 'info');
          }}
        >
          ⚡ Шаблон конфігу
        </Button>
      </div>

      <SandboxQuickConfigPanels
        engineId={engId}
        cfg={cfg}
        patchEngineConfig={patchEngineConfig}
      />

      <div>
        <label className="block font-bold mb-1">JSON-конфігурація (engineConfig)</label>
        <textarea
          rows={4}
          value={JSON.stringify(cfg, null, 2)}
          onChange={(e) => {
            try {
              const parsed = JSON.parse(e.target.value);
              if (parsed && typeof parsed === 'object') {
                onUpdate({
                  config: parsed,
                  engineConfig: parsed,
                });
              }
            } catch {
              // Wait until valid JSON while typing
            }
          }}
          className="input-field py-1.5 text-[11px] font-mono w-full leading-snug"
        />
      </div>
    </div>
  );
};
