import React from 'react';
import { Button } from '../../../components/ui/Button';
import { EngineRegistry } from '../../../engines/registry';
import { ENGINE_CONFIG_PRESETS } from '../presets/engineConfigPresets';
import { DynamicEngineConfigForm } from './DynamicEngineConfigForm';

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
        <label className="block font-bold mb-1">Інструкція для учня</label>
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
          <label className="block font-bold mb-1">Інтерактивний тренажер</label>
          <select
            value={engId}
            onChange={(e) => {
              const nextEngineId = e.target.value;
              const nextPreset = ENGINE_CONFIG_PRESETS[nextEngineId];
              const prevPreset = ENGINE_CONFIG_PRESETS[engId];
              const isUntouchedPreset =
                Object.keys(cfg).length === 0 ||
                (prevPreset && JSON.stringify(cfg) === JSON.stringify(prevPreset.config));
              if (nextPreset && isUntouchedPreset) {
                onUpdate({
                  engineId: nextEngineId,
                  instruction: nextPreset.instruction,
                  config: nextPreset.config,
                  engineConfig: nextPreset.config,
                });
              } else {
                onUpdate({ engineId: nextEngineId });
              }
            }}
            className="input-field py-1 text-xs w-full"
          >
            {allEngines.map((eng) => (
              <option key={eng.engineId} value={eng.engineId}>
                {eng.title}
              </option>
            ))}
            {!allEngines.some((e) => e.engineId === engId) && (
              <option value={engId}>
                {EngineRegistry.getEngine(engId)?.title || `Тренажер (${engId})`}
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
            onNotify('Застосовано стандартні налаштування тренажера.', 'info');
          }}
        >
          ⚡ Скинути на зразок
        </Button>
      </div>

      <DynamicEngineConfigForm
        engineId={engId}
        cfg={cfg}
        patchEngineConfig={patchEngineConfig}
      />

      <details className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]">
        <summary className="cursor-pointer text-[11px] font-bold text-[var(--text-muted)] select-none">
          ⚙️ Технічні налаштування тренажера (для досвідчених авторів)
        </summary>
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
          className="input-field mt-2 py-1.5 text-[11px] font-mono w-full leading-snug"
        />
      </details>
    </div>
  );
};
