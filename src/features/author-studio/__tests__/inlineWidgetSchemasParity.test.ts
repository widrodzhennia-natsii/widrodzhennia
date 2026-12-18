import { describe, expect, it } from 'vitest';
import { REGISTERED_WIDGET_TYPES } from '../../../components/widgets/WidgetRegistry';
import {
  buildWidgetRawFromSchema,
  extractWidgetSchemaValues,
  getWidgetParamSchema,
  INLINE_WIDGET_PARAM_SCHEMAS,
} from '../presets/inlineWidgetParamSchemas';
import { decomposeRichText } from '../richtext/inlineBlockDecomposer';

describe('inlineWidgetParamSchemas (Stage 3.3 parity across all 37 widgets + reactive)', () => {
  it('provides a complete declarative parameter schema for EVERY registered widget in WIDGET_REGISTRY', () => {
    const missing = REGISTERED_WIDGET_TYPES.filter((type) => !INLINE_WIDGET_PARAM_SCHEMAS[type]);
    expect(missing).toEqual([]);
    expect(REGISTERED_WIDGET_TYPES.length).toBeGreaterThanOrEqual(37);
  });

  it('also covers reactive inline widgets tangle/scope_var and scope_expr/calc', () => {
    expect(getWidgetParamSchema('tangle')).toBeDefined();
    expect(getWidgetParamSchema('scope_var')).toBeDefined();
    expect(getWidgetParamSchema('scope_expr')).toBeDefined();
    expect(getWidgetParamSchema('calc')).toBeDefined();
  });

  it('extracts positional or aliased widget args and rebuilds valid widget tags cleanly', () => {
    const schema = getWidgetParamSchema('rect_geo')!;
    const vals = extractWidgetSchemaValues(schema, 'a=9;b=5;unit="дм"');
    expect(vals.w).toBe('9');
    expect(vals.h).toBe('5');
    expect(vals.unit).toBe('дм');

    const rebuilt = buildWidgetRawFromSchema('rect_geo', schema, { ...vals, w: '12' });
    expect(rebuilt).toBe('{{rect_geo:w=12;h=5;unit="дм"}}');

    const reparsed = decomposeRichText(rebuilt);
    expect(reparsed).toHaveLength(1);
    expect(reparsed[0]).toMatchObject({ kind: 'widget', widgetType: 'rect_geo' });
  });
});
