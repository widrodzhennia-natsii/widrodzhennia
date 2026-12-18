import React, { useMemo, useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { ViewportPopover } from '../../../components/ui/ViewportPopover';
import { REGISTERED_WIDGET_TYPES } from '../../../components/widgets/WidgetRegistry';
import {
  EducationDomainId,
  resolveSubjectTagBuckets,
} from '../../../core/curriculum/educationSubjectCatalog';
import {
  INLINE_TEXT_TAG_SPECS,
  WIDGET_TAG_SPECS,
  normalizePromptSubject,
} from '../presets/promptTagRegistry';
import { getWidgetParamSchema } from '../presets/inlineWidgetParamSchemas';

interface InlineInsertPopoverProps {
  contextMode: 'rich_text' | 'cloze' | 'text_marking';
  availableMarkingTools?: string[];
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
  onInsertSnippet: (snippet: string, openInspector?: boolean) => void;
}

const WIDGET_SPEC_MAP = new Map(WIDGET_TAG_SPECS.map((w) => [w.id, w]));

export const InlineInsertPopover: React.FC<InlineInsertPopoverProps> = ({
  contextMode,
  availableMarkingTools = [],
  subjectCategory,
  subjectDomain,
  onInsertSnippet,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<'quick' | 'widgets'>(
    contextMode === 'rich_text' ? 'widgets' : 'quick'
  );
  const triggerRef = useRef<HTMLSpanElement | null>(null);

  const normalizedSubject = normalizePromptSubject(subjectCategory);
  const subjectBuckets = useMemo(
    () =>
      resolveSubjectTagBuckets(
        normalizedSubject === 'all' && subjectCategory ? subjectCategory : normalizedSubject,
        subjectDomain
      ),
    [normalizedSubject, subjectCategory, subjectDomain]
  );

  const sortedWidgets = useMemo(() => {
    const score = (subjects: string[] | undefined) => {
      if (!subjects || subjectBuckets.includes('all')) return 50;
      for (let i = 0; i < subjectBuckets.length; i++) {
        if (subjects.includes(subjectBuckets[i])) return i;
      }
      return 99;
    };
    return [...REGISTERED_WIDGET_TYPES].sort((a, b) => {
      const sA = score(WIDGET_SPEC_MAP.get(a)?.subjects);
      const sB = score(WIDGET_SPEC_MAP.get(b)?.subjects);
      return sA - sB;
    });
  }, [subjectBuckets]);

  const contextTags = useMemo(() => {
    if (contextMode === 'cloze') {
      return INLINE_TEXT_TAG_SPECS.filter((t) => t.context === 'cloze' || t.id === 'ortho');
    }
    if (contextMode === 'text_marking') {
      const toolSet = new Set(availableMarkingTools);
      return INLINE_TEXT_TAG_SPECS.filter(
        (t) =>
          t.context === 'text_marking' ||
          toolSet.has(t.id) ||
          ['subj', 'pred', 'attr', 'obj', 'adv', 'ortho'].includes(t.id)
      );
    }
    return INLINE_TEXT_TAG_SPECS.filter(
      (t) => t.context === 'rich_text' || t.context === 'reactive_scope'
    );
  }, [contextMode, availableMarkingTools]);

  return (
    <>
      <span ref={triggerRef} className="inline-block">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsOpen((v) => !v)}
        >
          + Вставити схему / тег
        </Button>
      </span>

      <ViewportPopover
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        triggerRef={triggerRef}
        preferredWidth={360}
        preferredMaxHeight={400}
        align="end"
        ariaLabel="Вставити схему або позначку"
        className="p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)] shadow-lg space-y-2.5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-extrabold text-[var(--primary-dark)]">
            ✨ Що додати у текст?
          </span>
          <div className="flex flex-wrap gap-1">
            <Button
              type="button"
              size="sm"
              variant={tab === 'quick' ? 'primary' : 'outline'}
              onClick={() => setTab('quick')}
            >
              Позначки й формули
            </Button>
            {contextMode !== 'text_marking' && (
              <Button
                type="button"
                size="sm"
                variant={tab === 'widgets' ? 'primary' : 'outline'}
                onClick={() => setTab('widgets')}
              >
                Наочні схеми
              </Button>
            )}
          </div>
        </div>

        {tab === 'quick' ? (
          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {contextMode !== 'text_marking' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => {
                  onInsertSnippet('$x^2 + y^2 = r^2$', true);
                  setIsOpen(false);
                }}
              >
                ∑ Додати формулу (редактор формули)
              </Button>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {contextTags.map((tag) => (
                <Button
                  key={tag.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  title={tag.hint}
                  onClick={() => {
                    onInsertSnippet(tag.snippet, true);
                    setIsOpen(false);
                  }}
                >
                  + {tag.label}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pr-1">
            {sortedWidgets.map((wType) => {
              const spec = WIDGET_SPEC_MAP.get(wType);
              const schema = getWidgetParamSchema(wType);
              return (
                <button
                  key={wType}
                  type="button"
                  onClick={() => {
                    onInsertSnippet(
                      spec?.snippet || `{{${wType}}}`,
                      true
                    );
                    setIsOpen(false);
                  }}
                  className="text-left px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] hover:border-[var(--accent)] cursor-pointer transition-colors"
                >
                  <div className="font-bold text-[var(--text)] truncate">
                    {schema?.icon || '🧩'} {schema?.title || spec?.label || wType}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </ViewportPopover>
    </>
  );
};
