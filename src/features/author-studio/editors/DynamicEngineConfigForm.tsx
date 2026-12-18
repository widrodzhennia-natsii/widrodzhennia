import React from 'react';
import {
  ENGINE_PARAM_ROLE_LABELS,
  EngineParamRole,
  EngineParamSchema,
  getEngineParameterSchema,
  isEngineParamVisible,
} from '../presets/engineParameterSchemas';
import { DynamicEngineComplexField } from './DynamicEngineListEditors';

interface DynamicEngineConfigFormProps {
  engineId: string;
  cfg: Record<string, any>;
  patchEngineConfig: (patch: Record<string, any>) => void;
}

const ROLE_ORDER: EngineParamRole[] = [
  'mode_behavior',
  'initial_state',
  'target_goal',
  'difficulty_tolerance',
  'visual_labels',
];

const COMPLEX_TYPES = new Set([
  'point',
  'number_array',
  'string_array',
  'pair_list',
  'step_list',
  'grid_cells',
]);

export const DynamicEngineConfigForm: React.FC<DynamicEngineConfigFormProps> = ({
  engineId,
  cfg,
  patchEngineConfig,
}) => {
  const schema = getEngineParameterSchema(engineId);
  if (!schema) {
    return (
      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs text-[var(--text-muted)]">
        Цей тренажер використовує базові налаштування або JSON нижче.
      </div>
    );
  }

  const visibleParams = schema.params.filter((p) => isEngineParamVisible(p, cfg));

  const renderFieldControl = (param: EngineParamSchema) => {
    const rawVal = cfg[param.key] !== undefined ? cfg[param.key] : param.defaultValue;

    if (param.controlType === 'select' && param.options) {
      return (
        <select
          value={rawVal !== undefined ? String(rawVal) : ''}
          onChange={(e) => {
            const matchedOpt = param.options?.find((o) => String(o.value) === e.target.value);
            patchEngineConfig({
              [param.key]: matchedOpt ? matchedOpt.value : e.target.value,
            });
          }}
          className="input-field py-1.5 text-xs w-full"
        >
          {param.options.map((opt) => (
            <option key={String(opt.value)} value={String(opt.value)}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    }

    if (param.controlType === 'boolean') {
      return (
        <label className="flex items-center gap-2 text-xs font-bold cursor-pointer py-1">
          <input
            type="checkbox"
            checked={Boolean(rawVal)}
            onChange={(e) => patchEngineConfig({ [param.key]: e.target.checked })}
          />
          <span>Увімкнути</span>
        </label>
      );
    }

    if (param.controlType === 'number') {
      const isTemplateVar = typeof rawVal === 'string' && rawVal.includes('{{');
      if (isTemplateVar) {
        return (
          <input
            type="text"
            value={rawVal}
            onChange={(e) => patchEngineConfig({ [param.key]: e.target.value })}
            className="input-field py-1.5 text-xs w-full font-mono"
            placeholder="Число або {{var}}"
          />
        );
      }
      return (
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={param.min}
            max={param.max}
            step={param.step ?? 'any'}
            value={rawVal === undefined || rawVal === null ? '' : rawVal}
            onChange={(e) => {
              const v = e.target.value;
              patchEngineConfig({
                [param.key]: v === '' ? undefined : Number(v),
              });
            }}
            className="input-field py-1.5 text-xs w-full tabular-nums"
          />
          {param.unit && (
            <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">
              {param.unit}
            </span>
          )}
        </div>
      );
    }

    if (param.controlType === 'textarea') {
      return (
        <textarea
          rows={3}
          value={rawVal === undefined || rawVal === null ? '' : String(rawVal)}
          onChange={(e) => patchEngineConfig({ [param.key]: e.target.value })}
          className="input-field py-1.5 text-xs w-full font-mono leading-snug"
        />
      );
    }

    if (COMPLEX_TYPES.has(param.controlType)) {
      return (
        <DynamicEngineComplexField
          param={param}
          value={rawVal}
          onChange={(nextVal) => patchEngineConfig({ [param.key]: nextVal })}
        />
      );
    }

    return (
      <input
        type="text"
        value={rawVal === undefined || rawVal === null ? '' : String(rawVal)}
        onChange={(e) => patchEngineConfig({ [param.key]: e.target.value })}
        className="input-field py-1.5 text-xs w-full"
      />
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[11px] text-[var(--hl-text)] font-bold">
        💡 {schema.summaryHint}
      </div>

      {ROLE_ORDER.map((roleKey) => {
        const groupParams = visibleParams.filter((p) => p.role === roleKey);
        if (groupParams.length === 0) return null;
        const roleMeta = ENGINE_PARAM_ROLE_LABELS[roleKey];
        const isCollapsible = roleKey === 'visual_labels' || roleKey === 'difficulty_tolerance';

        const content = (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1.5">
            {groupParams.map((param) => {
              const spanFull =
                param.controlType === 'textarea' ||
                param.controlType === 'pair_list' ||
                param.controlType === 'step_list' ||
                param.controlType === 'grid_cells' ||
                param.controlType === 'string_array';
              return (
                <div
                  key={param.key}
                  className={spanFull ? 'sm:col-span-2 space-y-1' : 'space-y-1'}
                >
                  <label className="block text-[11px] font-extrabold text-[var(--primary-dark)]">
                    {param.label}
                  </label>
                  {renderFieldControl(param)}
                  <p className="text-[10px] text-[var(--text-muted)] leading-snug">
                    {param.hint}
                  </p>
                </div>
              );
            })}
          </div>
        );

        if (isCollapsible) {
          return (
            <details
              key={roleKey}
              className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]"
            >
              <summary className="cursor-pointer text-xs font-extrabold text-[var(--primary-dark)] select-none">
                {roleMeta.icon} {roleMeta.title} ({groupParams.length})
              </summary>
              {content}
            </details>
          );
        }

        return (
          <div
            key={roleKey}
            className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]"
          >
            <div className="text-xs font-extrabold text-[var(--primary-dark)]">
              {roleMeta.icon} {roleMeta.title}
            </div>
            {content}
          </div>
        );
      })}
    </div>
  );
};
