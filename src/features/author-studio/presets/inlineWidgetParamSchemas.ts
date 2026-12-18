import { parseWidgetArgString } from '../../../components/widgets/widget.types';
import { formatWidgetTag } from '../richtext/inlineBlockDecomposer';
import {
  STEM_AND_REACTIVE_WIDGET_SCHEMAS,
  type WidgetParamField,
  type WidgetParamSchema,
} from './inlineWidgetSchemasPartA';
import { HUMANITIES_AND_SUBJECT_WIDGET_SCHEMAS } from './inlineWidgetSchemasPartB';

export type { WidgetParamField, WidgetParamSchema };

export const INLINE_WIDGET_PARAM_SCHEMAS: Record<string, WidgetParamSchema> = {
  ...STEM_AND_REACTIVE_WIDGET_SCHEMAS,
  ...HUMANITIES_AND_SUBJECT_WIDGET_SCHEMAS,
};

const WIDGET_ALIASES: Record<string, string> = {
  scope_var: 'tangle',
  calc: 'scope_expr',
};

export function getWidgetParamSchema(widgetType: string): WidgetParamSchema | undefined {
  const canonical = WIDGET_ALIASES[widgetType] || widgetType;
  return INLINE_WIDGET_PARAM_SCHEMAS[canonical];
}

export function extractWidgetSchemaValues(
  schema: WidgetParamSchema,
  rawArgs: string
): Record<string, string> {
  const parsed = parseWidgetArgString(rawArgs);
  const result: Record<string, string> = {};

  for (const field of schema.fields) {
    let resolved: string | undefined;
    const candidateKeys = [field.key, ...(field.aliases || [])];
    for (const k of candidateKeys) {
      if (parsed.params[k] !== undefined && parsed.params[k] !== '') {
        resolved = parsed.params[k];
        break;
      }
    }
    if (resolved === undefined && field.posIdx !== undefined && parsed.positional[field.posIdx] !== undefined) {
      resolved = parsed.positional[field.posIdx];
    }
    result[field.key] = resolved !== undefined ? resolved : String(field.defaultValue);
  }

  return result;
}

export function buildWidgetRawFromSchema(
  widgetType: string,
  schema: WidgetParamSchema,
  values: Record<string, string>
): string {
  const entries: Array<[string, string | number | boolean | undefined]> = [];

  for (const field of schema.fields) {
    const val = values[field.key];
    if (val === undefined) continue;
    const trimmed = String(val).trim();
    if (field.optional && trimmed === '') continue;

    if (field.type === 'number' || field.type === 'boolean_num') {
      const n = Number(trimmed);
      entries.push([field.key, Number.isFinite(n) ? n : field.defaultValue]);
    } else if (field.type === 'diagram') {
      const pipeSpec = String(val)
        .split(/\r?\n/)
        .map((l) => l.trimEnd())
        .filter((l) => l.trim().length > 0)
        .join('|');
      entries.push([field.key, pipeSpec || String(field.defaultValue)]);
    } else {
      entries.push([field.key, trimmed]);
    }
  }

  return formatWidgetTag(widgetType, entries);
}

export function summarizeWidgetSegment(widgetType: string, rawArgs: string): {
  icon: string;
  title: string;
  summary: string;
} {
  const schema = getWidgetParamSchema(widgetType);
  if (!schema) {
    return {
      icon: '🧩',
      title: widgetType,
      summary: rawArgs.length > 36 ? `${rawArgs.slice(0, 33)}…` : rawArgs || 'без параметрів',
    };
  }
  const vals = extractWidgetSchemaValues(schema, rawArgs);
  return {
    icon: schema.icon,
    title: schema.title,
    summary: schema.summarize(vals),
  };
}
