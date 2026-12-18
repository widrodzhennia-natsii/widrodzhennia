import { ENGINE_SCHEMAS_HUMANITIES } from './engineSchemasHumanities';
import { ENGINE_SCHEMAS_MATH } from './engineSchemasMath';
import { ENGINE_SCHEMAS_SCIENCE_TECH } from './engineSchemasScienceTech';
import { EngineParamSchema, EngineSchemaDefinition } from './engineSchemaTypes';

export type {
  EngineParamControlType,
  EngineParamOption,
  EngineParamRole,
  EngineParamSchema,
  EngineSchemaDefinition,
} from './engineSchemaTypes';
export { ENGINE_PARAM_ROLE_LABELS } from './engineSchemaTypes';

const ENGINE_SCHEMA_ALIAS_MAP: Record<string, string> = {
  'measurement-scales': 'number-line-scales',
  'khortytsia-cannon': 'ballistic-trajectory',
};

export const ENGINE_PARAMETER_SCHEMAS: Record<string, EngineSchemaDefinition> = {
  ...ENGINE_SCHEMAS_MATH,
  ...ENGINE_SCHEMAS_SCIENCE_TECH,
  ...ENGINE_SCHEMAS_HUMANITIES,
};

export function resolveCanonicalEngineId(engineId: string): string {
  return ENGINE_SCHEMA_ALIAS_MAP[engineId] || engineId;
}

export function getEngineParameterSchema(engineId: string): EngineSchemaDefinition | undefined {
  const canonicalId = resolveCanonicalEngineId(engineId);
  return ENGINE_PARAMETER_SCHEMAS[canonicalId];
}

export function isEngineParamVisible(
  param: EngineParamSchema,
  cfg: Record<string, any>
): boolean {
  if (param.visibleWhenModes && param.visibleWhenModes.length > 0) {
    const activeMode = cfg.mode ?? 'all';
    if (!param.visibleWhenModes.includes(String(activeMode))) {
      return false;
    }
  }
  if (param.visibleWhen) {
    const actual = cfg[param.visibleWhen.key];
    if (actual !== param.visibleWhen.equals) {
      return false;
    }
  }
  return true;
}

/**
 * Компактний перелік керованих параметрів для AI-промт-білдера (Етап 5).
 */
export function formatEngineParamsForPrompt(
  engineId: string,
  selectedKeys?: string[],
  maxItems = 6
): string {
  const schema = getEngineParameterSchema(engineId);
  if (!schema) return '';
  const filtered =
    selectedKeys && selectedKeys.length > 0
      ? schema.params.filter((p) => selectedKeys.includes(p.key))
      : schema.params;
  return filtered
    .slice(0, maxItems)
    .map((p) => `${p.key} (${p.label}${p.unit ? `, ${p.unit}` : ''})`)
    .join(', ');
}
