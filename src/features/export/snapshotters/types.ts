import type { ExportThemePalette } from '../exportThemeStyles';
import type { ParsedWidgetArgs } from '../../../components/widgets/widget.types';

export interface StepVisualSnapshot {
  kind: 'canvas' | 'svg';
  dataUrl?: string;
  svgMarkup?: string;
  caption?: string;
}

export interface WidgetStoryboardFrame {
  title: string;
  badge?: string;
  svgMarkup: string;
  note?: string;
}

export type SvgWidgetSnapshotter = (
  widgetType: string,
  args: ParsedWidgetArgs,
  palette: ExportThemePalette
) => string;
