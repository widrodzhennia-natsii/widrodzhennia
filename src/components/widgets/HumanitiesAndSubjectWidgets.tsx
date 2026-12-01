import { WidgetDefinition } from './widget.types';
import { HISTORY_AND_LOGIC_WIDGETS } from './humanities/HistoryAndLogicWidgets';
import { VENN_WIDGETS } from './humanities/VennDiagramWidget';
import { INFORMATICS_AND_PROTOCOL_WIDGETS } from './humanities/InformaticsAndProtocolWidgets';
import { SCIENCE_INLINE_WIDGETS } from './humanities/ScienceInlineWidgets';
import { LANGUAGE_AND_ARTS_INLINE_WIDGETS } from './humanities/LanguageAndArtsInlineWidgets';

export const HUMANITIES_AND_SUBJECT_WIDGETS: Record<string, WidgetDefinition> = {
  ...HISTORY_AND_LOGIC_WIDGETS,
  ...VENN_WIDGETS,
  ...INFORMATICS_AND_PROTOCOL_WIDGETS,
  ...SCIENCE_INLINE_WIDGETS,
  ...LANGUAGE_AND_ARTS_INLINE_WIDGETS,
};
