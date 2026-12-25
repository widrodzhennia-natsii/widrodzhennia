import React, { useMemo, useState } from 'react';
import { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import {
  GradeBandId,
  INLINE_TEXT_TAG_SPECS,
  PromptSubjectId,
  WIDGET_TAG_SPECS,
  getAllowedInlineTagsForContext,
  getAllowedWidgetsForContext,
} from '../author-studio/presets/promptTagRegistry';
import { PromptComposeOptions } from '../author-studio/presets/promptSpecComposer';

interface PromptInlineAndWidgetPickerProps {
  options: PromptComposeOptions;
  subjectDomain?: EducationDomainId;
  onUpdateOptions: (updater: (prev: PromptComposeOptions) => PromptComposeOptions) => void;
}

export const PromptInlineTagPicker: React.FC<PromptInlineAndWidgetPickerProps> = ({
  options,
  subjectDomain,
  onUpdateOptions,
}) => {
  const [showAllBaseInlines, setShowAllBaseInlines] = useState(
    Boolean(options.showAllBaseInlinesAndWidgets)
  );

  const contextInlines = useMemo(
    () =>
      getAllowedInlineTagsForContext(
        options.gradeBand as GradeBandId,
        options.subject as PromptSubjectId,
        subjectDomain
      ),
    [options.gradeBand, options.subject, subjectDomain]
  );

  const contextInlineIds = useMemo(
    () => new Set(contextInlines.map((t) => t.id)),
    [contextInlines]
  );

  const visibleInlines = showAllBaseInlines ? INLINE_TEXT_TAG_SPECS : contextInlines;
  const selectedInlineIds = options.selectedInlineTagIds || [];

  const toggleInline = (id: string) => {
    onUpdateOptions((prev) => {
      const current = prev.selectedInlineTagIds || [];
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      return {
        ...prev,
        selectedInlineTagIds: next.length > 0 ? next : undefined,
      };
    });
  };

  const toggleShowAllInlines = () => {
    const next = !showAllBaseInlines;
    setShowAllBaseInlines(next);
    if (next) {
      onUpdateOptions((p) => ({ ...p, showAllBaseInlinesAndWidgets: true }));
    }
  };

  const extraInlineCount = selectedInlineIds.filter((id) => !contextInlineIds.has(id)).length;

  return (
    <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[var(--text-muted)]">
          Інлайн-маркери <code className="code-inline">[[...]]</code>{' '}
          <span className="font-normal">
            ({selectedInlineIds.length > 0
              ? `обрано ${selectedInlineIds.length}${
                  extraInlineCount > 0 ? `, з них +${extraInlineCount} із загальної бази` : ''
                }`
              : `під предмет: ${contextInlines.length} із ${INLINE_TEXT_TAG_SPECS.length}`})
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleShowAllInlines}
            className="text-[11px] font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
          >
            {showAllBaseInlines
              ? 'Лише під предмет'
              : `+ Показати всю базу (${INLINE_TEXT_TAG_SPECS.length})`}
          </button>
          {selectedInlineIds.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onUpdateOptions((p) => ({ ...p, selectedInlineTagIds: undefined }))
              }
              className="text-[11px] font-bold text-[var(--text-muted)] hover:underline cursor-pointer"
            >
              Скинути
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto pr-1">
        {visibleInlines.map((tag) => {
          const active = selectedInlineIds.includes(tag.id);
          const isExtra = !contextInlineIds.has(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              title={`${tag.syntax} — ${tag.hint}${isExtra ? ' (додано з повної бази)' : ''}`}
              onClick={() => toggleInline(tag.id)}
              className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[10px] font-bold cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                  : isExtra
                  ? 'bg-[var(--surface)] border-dashed border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)]'
                  : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
              }`}
            >
              {active ? '✓ ' : '+ '}
              {tag.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const PromptWidgetTagPicker: React.FC<PromptInlineAndWidgetPickerProps> = ({
  options,
  subjectDomain,
  onUpdateOptions,
}) => {
  const [showAllBaseWidgets, setShowAllBaseWidgets] = useState(
    Boolean(options.showAllBaseInlinesAndWidgets)
  );

  const contextWidgets = useMemo(
    () =>
      getAllowedWidgetsForContext(
        options.gradeBand as GradeBandId,
        options.subject as PromptSubjectId,
        subjectDomain
      ),
    [options.gradeBand, options.subject, subjectDomain]
  );

  const contextWidgetIds = useMemo(
    () => new Set(contextWidgets.map((w) => w.id)),
    [contextWidgets]
  );

  const visibleWidgets = showAllBaseWidgets ? WIDGET_TAG_SPECS : contextWidgets;
  const selectedWidgetIds = options.selectedWidgetIds || [];

  const toggleWidget = (id: string) => {
    onUpdateOptions((prev) => {
      const current = prev.selectedWidgetIds || [];
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      return {
        ...prev,
        selectedWidgetIds: next.length > 0 ? next : undefined,
      };
    });
  };

  const toggleShowAllWidgets = () => {
    const next = !showAllBaseWidgets;
    setShowAllBaseWidgets(next);
    if (next) {
      onUpdateOptions((p) => ({ ...p, showAllBaseInlinesAndWidgets: true }));
    }
  };

  const extraWidgetCount = selectedWidgetIds.filter((id) => !contextWidgetIds.has(id)).length;

  return (
    <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[var(--text-muted)]">
          Схеми, інтерактивні інлайни й діаграми <code className="code-inline">{'{{...}}'}</code>{' '}
          <span className="font-normal">
            ({selectedWidgetIds.length > 0
              ? `обрано ${selectedWidgetIds.length}${
                  extraWidgetCount > 0 ? `, з них +${extraWidgetCount} із загальної бази` : ''
                }`
              : `під предмет: ${contextWidgets.length} із ${WIDGET_TAG_SPECS.length}`})
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleShowAllWidgets}
            className="text-[11px] font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
          >
            {showAllBaseWidgets
              ? 'Лише під предмет'
              : `+ Показати всю базу (${WIDGET_TAG_SPECS.length})`}
          </button>
          {selectedWidgetIds.length > 0 && (
            <button
              type="button"
              onClick={() => onUpdateOptions((p) => ({ ...p, selectedWidgetIds: undefined }))}
              className="text-[11px] font-bold text-[var(--text-muted)] hover:underline cursor-pointer"
            >
              Автовибір ({selectedWidgetIds.length})
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto pr-1">
        {visibleWidgets.map((w) => {
          const active = selectedWidgetIds.includes(w.id);
          const isExtra = !contextWidgetIds.has(w.id);
          return (
            <button
              key={w.id}
              type="button"
              title={`{{${w.id}:${w.signatureSummary}}} — ${w.notes}${
                isExtra ? ' (додано з повної бази)' : ''
              }`}
              onClick={() => toggleWidget(w.id)}
              className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[10px] font-bold cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                  : isExtra
                  ? 'bg-[var(--surface)] border-dashed border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]'
                  : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
              }`}
            >
              {active ? '✓ ' : '+ '}
              {w.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const PromptInlineAndWidgetPicker: React.FC<PromptInlineAndWidgetPickerProps> = (props) => (
  <div className="space-y-2.5">
    <PromptInlineTagPicker {...props} />
    <PromptWidgetTagPicker {...props} />
  </div>
);
