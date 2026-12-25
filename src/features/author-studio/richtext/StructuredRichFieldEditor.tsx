import React, { useMemo, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import type { FocusRegisterFn } from '../editors/InteractiveSandboxEditorForm';
import { summarizeWidgetSegment } from '../presets/inlineWidgetParamSchemas';
import {
  BRACKET_ROLE_LABELS,
  RichSegment,
  decomposeRichText,
  describeBracketSegment,
  formatBracketTag,
  serializeRichSegments,
} from './inlineBlockDecomposer';
import { InlineInsertPopover } from './InlineInsertPopover';
import { InlineSegmentInspectorModal } from './InlineSegmentInspectorModal';

interface StructuredRichFieldEditorProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  contextMode?: 'rich_text' | 'cloze' | 'text_marking';
  rows?: number;
  placeholder?: string;
  availableMarkingTools?: string[];
  registerFocus?: FocusRegisterFn;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
  gradeId?: string;
}

interface SelectionDraft {
  segIdx: number;
  start: number;
  end: number;
  selectedText: string;
}

export const StructuredRichFieldEditor: React.FC<StructuredRichFieldEditorProps> = ({
  label,
  value,
  onChange,
  contextMode = 'rich_text',
  rows = 3,
  placeholder,
  availableMarkingTools = [],
  registerFocus,
  subjectCategory,
  subjectDomain,
}) => {
  const [rawMode, setRawMode] = useState(false);
  const [inspectingIdx, setInspectingIdx] = useState<number | null>(null);
  const [selection, setSelection] = useState<SelectionDraft | null>(null);

  const segments = useMemo(() => decomposeRichText(value), [value]);

  const commitSegments = (nextSegs: RichSegment[]) => {
    onChange(serializeRichSegments(nextSegs));
  };

  const updateSegmentText = (idx: number, nextRaw: string) => {
    const nextSegs = segments.map((s, i) => (i === idx ? { ...s, raw: nextRaw } : s));
    commitSegments(nextSegs);
  };

  const removeSegment = (idx: number) => {
    const nextSegs = segments.filter((_, i) => i !== idx);
    commitSegments(nextSegs);
    if (inspectingIdx === idx) setInspectingIdx(null);
  };

  const applySelectionTag = (tag: string) => {
    if (!selection) return;
    const seg = segments[selection.segIdx];
    if (!seg || seg.kind !== 'text') return;

    const before = seg.raw.slice(0, selection.start);
    const chosen = seg.raw.slice(selection.start, selection.end);
    const after = seg.raw.slice(selection.end);
    if (!chosen.trim()) return;

    const formatted =
      tag === '__bold__'
        ? `**${chosen}**`
        : tag === '__math__'
        ? `$${chosen}$`
        : tag === 'morpheme_parts'
        ? `[[morpheme_parts:root:${chosen.trim()}]]`
        : formatBracketTag(tag, chosen.trim());

    const nextSegs = segments.map((s, i) =>
      i === selection.segIdx ? { ...s, raw: `${before}${formatted}${after}` } : s
    );
    commitSegments(nextSegs);
    setSelection(null);
  };

  const insertSnippet = (snippet: string, openInspector = false) => {
    const sep = value && !value.endsWith(' ') && !value.endsWith('\n') ? ' ' : '';
    const nextValue = `${value}${sep}${snippet}`;
    onChange(nextValue);
    if (openInspector) {
      const nextSegs = decomposeRichText(nextValue);
      const lastNonText = [...nextSegs]
        .reverse()
        .findIndex((s) => s.kind !== 'text');
      if (lastNonText >= 0) {
        setInspectingIdx(nextSegs.length - 1 - lastNonText);
      }
    }
  };

  const captureTextareaSelection = (
    segIdx: number,
    el: HTMLTextAreaElement
  ) => {
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (end > start) {
      const selectedText = el.value.slice(start, end);
      if (selectedText.trim().length > 0 && selectedText.length <= 80) {
        setSelection({ segIdx, start, end, selectedText });
        return;
      }
    }
    if (selection?.segIdx === segIdx) {
      setSelection(null);
    }
  };

  const markingQuickRoles = useMemo(() => {
    const defaults = ['subj', 'pred', 'attr', 'obj', 'adv', 'ortho'];
    const pool = availableMarkingTools.length > 0 ? availableMarkingTools : defaults;
    return pool.slice(0, 6);
  }, [availableMarkingTools]);

  return (
    <div className="space-y-1.5 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
        <label className="font-bold text-[var(--text)]">{label}</label>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <InlineInsertPopover
            contextMode={contextMode}
            availableMarkingTools={availableMarkingTools}
            subjectCategory={subjectCategory}
            subjectDomain={subjectDomain}
            onInsertSnippet={insertSnippet}
          />
          <Button
            type="button"
            variant={rawMode ? 'accent' : 'outline'}
            size="sm"
            onClick={() => {
              setSelection(null);
              setRawMode((v) => !v);
            }}
          >
            {rawMode ? '👁️ Конструктор' : '</> Код'}
          </Button>
        </div>
      </div>

      {rawMode ? (
        <textarea
          rows={Math.max(rows, 3)}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...(registerFocus ? registerFocus(onChange) : {})}
          placeholder={placeholder}
          className="input-field text-xs w-full font-mono"
        />
      ) : (
        <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2 min-w-0 max-w-full">
          {segments.map((seg, idx) => {
            if (seg.kind === 'text') {
              const approxRows = Math.max(
                segments.length === 1 ? rows : 1,
                Math.min(6, seg.raw.split('\n').length)
              );
              return (
                <div key={seg.id} className="space-y-1">
                  <textarea
                    rows={approxRows}
                    value={seg.raw}
                    onChange={(e) => updateSegmentText(idx, e.target.value)}
                    onSelect={(e) => captureTextareaSelection(idx, e.currentTarget)}
                    onMouseUp={(e) => captureTextareaSelection(idx, e.currentTarget)}
                    onKeyUp={(e) => captureTextareaSelection(idx, e.currentTarget)}
                    {...(registerFocus && idx === 0 ? registerFocus(onChange) : {})}
                    placeholder={idx === 0 ? placeholder : 'Продовження тексту…'}
                    className="input-field text-xs w-full leading-relaxed"
                  />

                  {selection?.segIdx === idx && (
                    <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[11px]">
                      <span className="font-bold text-[var(--hl-text)] truncate max-w-[160px]">
                        Виділено «{selection.selectedText.trim()}»:
                      </span>
                      {contextMode === 'cloze' ? (
                        <Button
                          type="button"
                          variant="accent"
                          size="sm"
                          onClick={() => applySelectionTag('gap')}
                        >
                          🧩 Зробити пропуском
                        </Button>
                      ) : contextMode === 'text_marking' ? (
                        <>
                          {markingQuickRoles.map((roleId) => (
                            <Button
                              key={roleId}
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => applySelectionTag(roleId)}
                            >
                              {BRACKET_ROLE_LABELS[roleId]?.icon || '🏷️'}{' '}
                              {BRACKET_ROLE_LABELS[roleId]?.label || roleId}
                            </Button>
                          ))}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => applySelectionTag('morpheme_parts')}
                          >
                            🔤 Морфеми
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => applySelectionTag('ortho')}
                          >
                            🔍 Орфограма
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => applySelectionTag('subj')}
                          >
                            ─── Підмет
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => applySelectionTag('__bold__')}
                          >
                            B Жирний
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => applySelectionTag('__math__')}
                          >
                            ∑ Формула
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            }

            const cardMeta =
              seg.kind === 'widget'
                ? summarizeWidgetSegment(seg.widgetType, seg.rawArgs)
                : seg.kind === 'math'
                ? {
                    icon: '∑',
                    title: seg.displayMode ? 'Формула (велика)' : 'Формула в тексті',
                    summary: seg.latex,
                  }
                : describeBracketSegment(seg.tag, seg.body);

            return (
              <div
                key={seg.id}
                className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] min-w-0 max-w-full"
              >
                <div className="flex-prose-safe flex items-center gap-2">
                  <span className="text-base shrink-0" aria-hidden="true">
                    {cardMeta.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="font-extrabold text-[var(--hl-text)] leading-tight">
                      {cardMeta.title}
                    </div>
                    <div className="text-[11px] text-[var(--text)] truncate">
                      {cardMeta.summary}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1 min-w-0 max-w-full">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setInspectingIdx(idx)}
                  >
                    ✏️ Налаштувати
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => removeSegment(idx)}
                    title="Прибрати вставку"
                  >
                    🗑️
                  </Button>
                </div>
              </div>
            );
          })}

          {segments.some((s) => s.kind !== 'text') && (
            <p className="text-[11px] text-[var(--text-muted)]">
              💡 Натисніть «✏️ Налаштувати» на будь-якій плашці, щоб змінити її параметри без коду.
            </p>
          )}
        </div>
      )}

      <InlineSegmentInspectorModal
        segment={inspectingIdx !== null ? segments[inspectingIdx] ?? null : null}
        onClose={() => setInspectingIdx(null)}
        onApply={(updatedRaw) => {
          if (inspectingIdx === null) return;
          const nextSegs = segments.map((s, i) =>
            i === inspectingIdx ? { ...s, raw: updatedRaw } : s
          );
          commitSegments(nextSegs);
        }}
      />
    </div>
  );
};
