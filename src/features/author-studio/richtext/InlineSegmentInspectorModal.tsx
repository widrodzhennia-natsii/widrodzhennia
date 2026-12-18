import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { DiagramBuilderForm } from '../DiagramBuilderForm';
import {
  buildWidgetRawFromSchema,
  extractWidgetSchemaValues,
  getWidgetParamSchema,
} from '../presets/inlineWidgetParamSchemas';
import {
  BRACKET_ROLE_LABELS,
  RichSegment,
  formatMathTag,
} from './inlineBlockDecomposer';
import { InlineWidgetFieldsForm } from './InlineWidgetFieldsForm';
import { InlineBracketTagForm } from './InlineBracketTagForm';

interface InlineSegmentInspectorModalProps {
  segment: RichSegment | null;
  onClose: () => void;
  onApply: (updatedRaw: string) => void;
}

const QUICK_MATH_SNIPPETS = [
  { label: 'a/b', code: '\\frac{a}{b}' },
  { label: '√x', code: '\\sqrt{x}' },
  { label: 'x²', code: 'x^2' },
  { label: '·', code: ' \\cdot ' },
  { label: '±', code: '\\pm' },
  { label: '°', code: '^\\circ' },
  { label: '≤', code: '\\le' },
  { label: '≥', code: '\\ge' },
];

export const InlineSegmentInspectorModal: React.FC<InlineSegmentInspectorModalProps> = ({
  segment,
  onClose,
  onApply,
}) => {
  const widgetSchema = useMemo(
    () => (segment?.kind === 'widget' ? getWidgetParamSchema(segment.widgetType) : undefined),
    [segment]
  );

  const [widgetValues, setWidgetValues] = useState<Record<string, string>>({});
  const [rawArgsFallback, setRawArgsFallback] = useState('');
  const [mathLatex, setMathLatex] = useState('');
  const [mathDisplayMode, setMathDisplayMode] = useState(false);
  const [bracketTag, setBracketTag] = useState('ortho');
  const [bracketBody, setBracketBody] = useState('');
  const [morphParts, setMorphParts] = useState<Array<{ kind: string; text: string }>>([]);

  useEffect(() => {
    if (!segment) return;
    if (segment.kind === 'widget') {
      if (widgetSchema) {
        setWidgetValues(extractWidgetSchemaValues(widgetSchema, segment.rawArgs));
      } else {
        setRawArgsFallback(segment.rawArgs);
      }
    } else if (segment.kind === 'math') {
      setMathLatex(segment.latex);
      setMathDisplayMode(segment.displayMode);
    } else if (segment.kind === 'bracket_tag') {
      setBracketTag(segment.tag);
      setBracketBody(segment.body);
      if (
        segment.tag === 'morpheme' ||
        segment.tag === 'morpheme_parts' ||
        segment.tag === 'morpheme_word'
      ) {
        const chunks = segment.body
          .split('|')
          .map((c) => c.trim())
          .filter(Boolean)
          .map((c) => {
            const idx = c.indexOf(':');
            return idx > 0
              ? { kind: c.slice(0, idx).trim().toLowerCase(), text: c.slice(idx + 1) }
              : { kind: 'root', text: c };
          });
        setMorphParts(chunks.length > 0 ? chunks : [{ kind: 'root', text: segment.body }]);
      }
    }
  }, [segment, widgetSchema]);

  if (!segment) return null;

  const isDiagram = segment.kind === 'widget' && widgetSchema?.editorKind === 'diagram';
  const modalTitle =
    segment.kind === 'widget'
      ? `${widgetSchema?.icon || '🧩'} Налаштування: ${widgetSchema?.title || segment.widgetType}`
      : segment.kind === 'math'
      ? '∑ Налаштування формули'
      : `🏷️ Редагування: ${BRACKET_ROLE_LABELS[bracketTag]?.label || bracketTag}`;

  const previewWidgetRaw =
    segment.kind === 'widget' && widgetSchema && !isDiagram
      ? buildWidgetRawFromSchema(segment.widgetType, widgetSchema, widgetValues)
      : segment.kind === 'widget'
      ? `{{${segment.widgetType}:${rawArgsFallback}}}`
      : '';

  return (
    <Modal
      isOpen={Boolean(segment)}
      onClose={onClose}
      title={modalTitle}
      maxWidthClass={isDiagram ? 'max-w-2xl' : 'max-w-xl'}
    >
      <div className="space-y-3 text-xs">
        {isDiagram && (
          <DiagramBuilderForm
            initialTitle={widgetValues.title || 'Структурна схема'}
            initialSourceText={(widgetValues.spec || '').split('|').join('\n')}
            submitLabel="✅ Зберегти зміни схеми"
            onInsertSnippet={(snippet) => {
              const finalSnippet =
                segment.kind === 'widget' && segment.widgetType === 'indented_diagram'
                  ? snippet.replace(/^\{\{flow_diagram:/, '{{indented_diagram:')
                  : snippet;
              onApply(finalSnippet);
              onClose();
            }}
          />
        )}

        {segment.kind === 'widget' && !isDiagram && widgetSchema && (
          <>
            <InlineWidgetFieldsForm
              fields={widgetSchema.fields}
              values={widgetValues}
              onChange={setWidgetValues}
            />
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-1">
              <div className="text-[11px] font-extrabold text-[var(--primary-dark)] uppercase">
                Живий вигляд схеми
              </div>
              <RichBlockText text={previewWidgetRaw} interactiveWidgets />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Скасувати
              </Button>
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => {
                  onApply(previewWidgetRaw);
                  onClose();
                }}
              >
                ✅ Застосувати параметри
              </Button>
            </div>
          </>
        )}

        {segment.kind === 'widget' && !isDiagram && !widgetSchema && (
          <>
            <div>
              <label className="block font-bold mb-1">Параметри вставки ({segment.widgetType})</label>
              <input
                type="text"
                value={rawArgsFallback}
                onChange={(e) => setRawArgsFallback(e.target.value)}
                className="input-field py-1.5 text-xs w-full font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Скасувати
              </Button>
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => {
                  onApply(
                    rawArgsFallback.trim()
                      ? `{{${segment.widgetType}:${rawArgsFallback.trim()}}}`
                      : `{{${segment.widgetType}}}`
                  );
                  onClose();
                }}
              >
                ✅ Зберегти
              </Button>
            </div>
          </>
        )}

        {segment.kind === 'math' && (
          <>
            <div className="flex flex-wrap gap-1">
              {QUICK_MATH_SNIPPETS.map((q) => (
                <Button
                  key={q.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setMathLatex((prev) => `${prev}${q.code}`)}
                >
                  + {q.label}
                </Button>
              ))}
            </div>
            <div>
              <label className="block font-bold mb-1">Математичний вираз</label>
              <input
                type="text"
                value={mathLatex}
                onChange={(e) => setMathLatex(e.target.value)}
                className="input-field py-1.5 text-xs w-full font-mono"
              />
            </div>
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={mathDisplayMode}
                onChange={(e) => setMathDisplayMode(e.target.checked)}
              />
              <span>Показувати по центру великою формулою</span>
            </label>
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]">
              <RichBlockText text={formatMathTag(mathLatex || 'x', mathDisplayMode)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Скасувати
              </Button>
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => {
                  onApply(formatMathTag(mathLatex, mathDisplayMode));
                  onClose();
                }}
              >
                ✅ Зберегти формулу
              </Button>
            </div>
          </>
        )}

        {segment.kind === 'bracket_tag' && (
          <InlineBracketTagForm
            bracketTag={bracketTag}
            bracketBody={bracketBody}
            morphParts={morphParts}
            onChangeBracketTag={setBracketTag}
            onChangeBracketBody={setBracketBody}
            onChangeMorphParts={setMorphParts}
            onClose={onClose}
            onApply={onApply}
          />
        )}
      </div>
    </Modal>
  );
};
