import { BW_PRINT_PALETTE, type ExportThemePalette } from '../exportThemeStyles';
import { renderRegisteredWidgetSvg } from './engineSchematicSnapshotters';

export type { StepVisualSnapshot, WidgetStoryboardFrame, SvgWidgetSnapshotter } from './types';
export {
  escapeXml,
  finiteNum,
  resolveCssVarsInSvgMarkup,
  captureLiveLessonSnapshots,
} from './sharedSvgPrimitives';
export { buildStandaloneBlueprintSvg } from './blueprintSnapshotter';
export { buildStandaloneEngineSchematicSvg } from './engineSchematicSnapshotters';
export { buildWidgetStoryboardFrames } from './storyboardSnapshotters';

/**
 * Generates deterministic standalone theme-aware SVG schematics for inline widgets
 * so whole-book, EPUB, and offscreen exports preserve exact contrast in both light and dark themes.
 */
export function buildStandaloneWidgetSvg(
  widgetType: string,
  rawArgs: string,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): string {
  return renderRegisteredWidgetSvg(widgetType, rawArgs, palette);
}
