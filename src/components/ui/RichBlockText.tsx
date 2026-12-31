import React from 'react';
import { InlineWidgetRenderer, WidgetParamChangeEvent } from '../widgets/WidgetRegistry';
import { InlineTangleNumber, InlineScopeExprReadout } from '../widgets/ReactiveStage2Widgets';
import { VarMap, interpolateVarTemplate } from '../../core/vars/var-engine';
import { TextLensMode } from '../../features/story-player/TextLensSwitch';
import { useSessionStore } from '../../core/state/useSessionStore';
import { extractBracketOrthoVariants } from '../../services/pedagogy/curriculumContextBridge';
import {
  normalizeReadableText,
  sanitizeProseSegment,
  scanInlineTokens,
} from './richtext/inlineTokenScanner';
import { renderTextWithLens } from './richtext/textLensHighlighter';
import { MathFormulaRenderer } from './richtext/MathFormulaRenderer';
import { unwrapDoubleBracketMarkup } from '../../core/utils/doubleBracketMarkup';
import { formatLatexToPlainText } from '../../core/utils/formatMathAndNewlines';
import { createRevealCursor, segmentGraphemes } from './richtext/inlineReveal';

const HIDDEN_TAIL_CLASS = 'invisible select-none';

const TypingCaret: React.FC = () => (
  <span
    className="inline-block w-0 overflow-visible font-bold text-[var(--accent)] pointer-events-none"
    aria-hidden="true"
  >
    |
  </span>
);

interface RichBlockTextProps {
  text?: string;
  codeSnippet?: string;
  codeLanguage?: string;
  className?: string;
  vars?: VarMap;
  interactiveWidgets?: boolean;
  hideWidgetSliders?: boolean;
  resetSignal?: string;
  activeLens?: TextLensMode;
  inline?: boolean;
  /** Optional visible grapheme budget for flicker-free progressive typewriter reveal. */
  revealCharCount?: number;
  onWidgetParamChange?: (event: WidgetParamChangeEvent) => void;
}

export const RichBlockText: React.FC<RichBlockTextProps> = ({
  text = '',
  codeSnippet,
  codeLanguage,
  className = '',
  vars,
  interactiveWidgets = false,
  hideWidgetSliders = false,
  resetSignal = '',
  activeLens = 'all',
  inline = false,
  revealCharCount,
  onWidgetParamChange,
}) => {
  const openGlossary = useSessionStore((s) => s.openGlossary);
  const safeRawText = normalizeReadableText(text);
  const safeText = vars ? interpolateVarTemplate(safeRawText, vars) : safeRawText;
  const safeRawCode = normalizeReadableText(codeSnippet).trim();
  const safeCode = vars ? interpolateVarTemplate(safeRawCode, vars) : safeRawCode;

  const revealCursor = createRevealCursor(revealCharCount);

  const parts: Array<{ kind: 'text' | 'code' | 'math'; content: string; lang?: string }> = [];
  const pushProseWithBlockMath = (rawChunk: string) => {
    const prose = sanitizeProseSegment(rawChunk);
    if (!prose) return;
    const blockMathRegex = /\$\$([\s\S]+?)\$\$/g;
    let mLast = 0;
    let mMatch: RegExpExecArray | null;
    while ((mMatch = blockMathRegex.exec(prose)) !== null) {
      if (mMatch.index > mLast) {
        const before = prose.slice(mLast, mMatch.index).trim();
        if (before) parts.push({ kind: 'text', content: before });
      }
      const expr = mMatch[1].trim();
      if (expr) parts.push({ kind: 'math', content: expr });
      mLast = blockMathRegex.lastIndex;
    }
    if (mLast < prose.length) {
      const after = prose.slice(mLast).trim();
      if (after) parts.push({ kind: 'text', content: after });
    }
  };

  const fenceRegex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(safeText)) !== null) {
    if (match.index > lastIndex) {
      pushProseWithBlockMath(safeText.slice(lastIndex, match.index));
    }
    parts.push({
      kind: 'code',
      lang: match[1]?.trim() || undefined,
      content: match[2].replace(/\s+$/, ''),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < safeText.length) {
    pushProseWithBlockMath(safeText.slice(lastIndex));
  }

  if (safeCode) {
    parts.push({
      kind: 'code',
      lang: codeLanguage,
      content: safeCode,
    });
  }

  if (parts.length === 0) return null;

  const renderLeafText = (
    value: string,
    key: string,
    parentHidden: boolean,
    useLens: boolean
  ): React.ReactNode => {
    if (!revealCursor) {
      return useLens ? renderTextWithLens(value, activeLens, key) : value;
    }
    if (parentHidden) {
      return <span className={HIDDEN_TAIL_CLASS}>{value}</span>;
    }
    const seg = revealCursor.takeText(value);
    if (!seg.hidden) {
      return useLens ? renderTextWithLens(seg.visible, activeLens, key) : seg.visible;
    }
    return (
      <>
        {seg.visible &&
          (useLens ? renderTextWithLens(seg.visible, activeLens, `${key}_v`) : seg.visible)}
        {seg.showCaret && <TypingCaret />}
        <span className={HIDDEN_TAIL_CLASS}>
          {useLens ? renderTextWithLens(seg.hidden, activeLens, `${key}_h`) : seg.hidden}
        </span>
      </>
    );
  };

  const renderLineTokens = (
    line: string,
    keyPrefix: string,
    depth = 0,
    parentHidden = false
  ): React.ReactNode => {
    const tokens = scanInlineTokens(line);
    return tokens.map((tok, i) => {
      const key = `${keyPrefix}_${i}`;
      switch (tok.kind) {
        case 'code': {
          const started = !revealCursor || (!parentHidden && revealCursor.isReached());
          const caretBefore = !started && revealCursor && !parentHidden && revealCursor.placeBoundaryCaret();
          return (
            <React.Fragment key={key}>
              {caretBefore && <TypingCaret />}
              <code className={`code-inline${started ? '' : ` ${HIDDEN_TAIL_CLASS}`}`}>
                {renderLeafText(tok.value, `${key}_c`, !started, false)}
              </code>
            </React.Fragment>
          );
        }
        case 'bold': {
          const started = !revealCursor || (!parentHidden && revealCursor.isReached());
          return (
            <strong key={key} className={started ? undefined : HIDDEN_TAIL_CLASS}>
              {depth < 2
                ? renderLineTokens(tok.value, `${key}_b`, depth + 1, !started)
                : renderLeafText(tok.value, `${key}_b`, !started, false)}
            </strong>
          );
        }
        case 'italic': {
          const started = !revealCursor || (!parentHidden && revealCursor.isReached());
          return (
            <em key={key} className={started ? undefined : HIDDEN_TAIL_CLASS}>
              {depth < 2
                ? renderLineTokens(tok.value, `${key}_em`, depth + 1, !started)
                : renderLeafText(tok.value, `${key}_em`, !started, false)}
            </em>
          );
        }
        case 'syntax': {
          const started = !revealCursor || (!parentHidden && revealCursor.isReached());
          return (
            <span key={key} className={`sem-${tok.role}${started ? '' : ` ${HIDDEN_TAIL_CLASS}`}`}>
              {depth < 2 && tok.value.includes('[[')
                ? renderLineTokens(tok.value, `${key}_s`, depth + 1, !started)
                : renderLeafText(tok.value, `${key}_s`, !started, false)}
            </span>
          );
        }
        case 'ortho': {
          const cleanOrtho = tok.value.includes('[[') || tok.value.includes(']]')
            ? unwrapDoubleBracketMarkup(tok.value)
            : tok.value;
          const started = !revealCursor || (!parentHidden && revealCursor.isReached());
          return (
            <span
              key={key}
              className={`ortho-mark cursor-pointer ${
                activeLens === 'rules' ? 'lens-hl lens-hl-rules' : ''
              }${started ? '' : ` ${HIDDEN_TAIL_CLASS}`}`}
              title="Двічі натисніть, щоб відкрити слово у довіднику"
              onDoubleClick={
                started
                  ? (e) => {
                      e.stopPropagation();
                      openGlossary(extractBracketOrthoVariants(cleanOrtho).cleaned);
                    }
                  : undefined
              }
            >
              {renderLeafText(cleanOrtho, `${key}_o`, !started, false)}
            </span>
          );
        }
        case 'morpheme': {
          const weight = Math.max(
            1,
            tok.parts.reduce((acc, mp) => acc + segmentGraphemes(mp.text).length, 0)
          );
          const revealed = !revealCursor || (!parentHidden && revealCursor.revealAtomic(weight));
          const caretBefore =
            !revealed && revealCursor && !parentHidden && revealCursor.placeBoundaryCaret();
          return (
            <React.Fragment key={key}>
              {caretBefore && <TypingCaret />}
              <span
                className={`inline-flex items-end gap-0.5 align-baseline ${
                  activeLens === 'rules' ? 'lens-hl lens-hl-rules' : ''
                }${revealed ? '' : ` ${HIDDEN_TAIL_CLASS}`}`}
              >
                {tok.parts.map((mp, mIdx) => {
                  const cls =
                    mp.partKind === 'prefix' ||
                    mp.partKind === 'root' ||
                    mp.partKind === 'suffix' ||
                    mp.partKind === 'ending'
                      ? `morpheme-${mp.partKind}`
                      : 'morpheme-root';
                  return (
                    <span key={`${key}_m_${mIdx}`} className={`morpheme-chip ${cls}`}>
                      {mp.text}
                    </span>
                  );
                })}
              </span>
            </React.Fragment>
          );
        }
        case 'callout': {
          const started = !revealCursor || (!parentHidden && revealCursor.isReached());
          const hasSurroundingProse = tokens.some(
            (other, idx) =>
              idx !== i && (other.kind !== 'text' || other.value.trim().length > 0)
          );
          if (hasSurroundingProse && tok.role !== 'quote') {
            const inlineCls =
              tok.role === 'thesis'
                ? 'bg-[var(--sem-thesis-bg)] border-[var(--sem-thesis-border)] text-[var(--sem-thesis-text)]'
                : 'bg-[var(--sem-warn-bg)] border-[var(--sem-warn-border)] text-[var(--sem-warn-text)]';
            return (
              <span
                key={key}
                className={`inline px-1.5 py-0.5 mx-0.5 rounded-[4px] border font-bold ${inlineCls} ${
                  activeLens === 'facts' && tok.role === 'thesis'
                    ? 'ring-2 ring-[var(--accent)]'
                    : ''
                }${started ? '' : ` ${HIDDEN_TAIL_CLASS}`}`}
              >
                {depth < 2
                  ? renderLineTokens(tok.value, `${key}_c`, depth + 1, !started)
                  : renderLeafText(tok.value, `${key}_c`, !started, false)}
              </span>
            );
          }
          const calloutCls =
            tok.role === 'quote'
              ? 'sem-quote'
              : tok.role === 'thesis'
              ? 'sem-thesis'
              : 'sem-warn';
          const prefixIcon = tok.role === 'quote' ? '❝ ' : tok.role === 'thesis' ? '📌 ' : '⚠️ ';
          return (
            <span
              key={key}
              className={`block my-1.5 ${calloutCls} ${
                activeLens === 'facts' && tok.role === 'thesis' ? 'ring-2 ring-[var(--accent)]' : ''
              }${started ? '' : ` ${HIDDEN_TAIL_CLASS}`}`}
            >
              {prefixIcon}
              {depth < 2
                ? renderLineTokens(tok.value, `${key}_c`, depth + 1, !started)
                : renderLeafText(tok.value, `${key}_c`, !started, false)}
            </span>
          );
        }
        case 'math': {
          const weight = Math.max(1, formatLatexToPlainText(tok.value).length);
          const revealed = !revealCursor || (!parentHidden && revealCursor.revealAtomic(weight));
          const caretBefore =
            !revealed && revealCursor && !parentHidden && revealCursor.placeBoundaryCaret();
          return (
            <React.Fragment key={key}>
              {caretBefore && <TypingCaret />}
              <MathFormulaRenderer
                latex={tok.value}
                displayMode={tok.displayMode}
                className={revealed ? '' : HIDDEN_TAIL_CLASS}
              />
            </React.Fragment>
          );
        }
        case 'widget': {
          const isRevealing = Boolean(revealCursor);
          const revealed = !revealCursor || (!parentHidden && revealCursor.revealAtomic(1));
          const caretBefore =
            !revealed && revealCursor && !parentHidden && revealCursor.placeBoundaryCaret();
          const widgetNode =
            tok.widgetType === 'tangle' || tok.widgetType === 'scope_var' ? (
              <InlineTangleNumber rawArgs={tok.rawArgs} />
            ) : tok.widgetType === 'scope_expr' || tok.widgetType === 'calc' ? (
              <InlineScopeExprReadout rawArgs={tok.rawArgs} />
            ) : (
              <InlineWidgetRenderer
                widgetType={tok.widgetType}
                rawArgs={tok.rawArgs}
                interactive={isRevealing ? false : interactiveWidgets}
                hideSliders={hideWidgetSliders}
                resetSignal={resetSignal}
                instanceKey={key}
                onWidgetParamChange={onWidgetParamChange}
                renderRichText={(nestedText) => (
                  <RichBlockText
                    text={nestedText}
                    vars={vars}
                    interactiveWidgets={false}
                    resetSignal={resetSignal}
                    activeLens={activeLens}
                  />
                )}
              />
            );
          return (
            <React.Fragment key={key}>
              {caretBefore && <TypingCaret />}
              <span
                className={
                  isRevealing
                    ? revealed
                      ? 'pointer-events-none opacity-100 transition-opacity duration-200'
                      : 'pointer-events-none opacity-0 select-none'
                    : undefined
                }
              >
                {widgetNode}
              </span>
            </React.Fragment>
          );
        }
        default:
          return (
            <React.Fragment key={key}>
              {renderLeafText(tok.value, key, parentHidden, true)}
            </React.Fragment>
          );
      }
    });
  };

  const handleProseDoubleClick = () => {
    if (typeof window === 'undefined' || revealCursor) return;
    const selected = window.getSelection()?.toString().trim();
    if (selected && selected.length >= 2 && selected.length <= 42) {
      openGlossary(selected);
    }
  };

  if (inline) {
    return (
      <span className={className} onDoubleClick={handleProseDoubleClick}>
        {parts.map((part, idx) => {
          if (part.kind === 'math') {
            const weight = Math.max(1, formatLatexToPlainText(part.content).length);
            const revealed = !revealCursor || revealCursor.revealAtomic(weight);
            return (
              <MathFormulaRenderer
                key={`part_${idx}`}
                latex={part.content}
                displayMode={false}
                className={revealed ? '' : HIDDEN_TAIL_CLASS}
              />
            );
          }
          if (part.kind === 'code') {
            const started = !revealCursor || revealCursor.isReached();
            return (
              <code
                key={`part_${idx}`}
                className={`code-inline${started ? '' : ` ${HIDDEN_TAIL_CLASS}`}`}
              >
                {renderLeafText(part.content, `pi_c_${idx}`, !started, false)}
              </code>
            );
          }
          const singleLine = part.content.replace(/\r?\n\s*/g, ' ');
          return (
            <React.Fragment key={`part_${idx}`}>
              {renderLineTokens(singleLine, `pi_${idx}`)}
            </React.Fragment>
          );
        })}
      </span>
    );
  }

  return (
    <div className={`space-y-3 ${className}`} onDoubleClick={handleProseDoubleClick}>
      {parts.map((part, idx) => {
        if (part.kind === 'math') {
          const weight = Math.max(1, formatLatexToPlainText(part.content).length);
          const revealed = !revealCursor || revealCursor.revealAtomic(weight);
          const caretBefore = !revealed && revealCursor && revealCursor.placeBoundaryCaret();
          return (
            <div key={`part_${idx}`} className="py-1 text-center overflow-x-auto">
              {caretBefore && <TypingCaret />}
              <MathFormulaRenderer
                latex={part.content}
                displayMode
                className={revealed ? '' : HIDDEN_TAIL_CLASS}
              />
            </div>
          );
        }
        if (part.kind === 'code') {
          const started = !revealCursor || revealCursor.isReached();
          return (
            <div
              key={`part_${idx}`}
              className={`code-block-wrapper${started ? '' : ` ${HIDDEN_TAIL_CLASS}`}`}
            >
              <div className="code-block-header">
                <span>{part.lang ? part.lang.toUpperCase() : 'ПРИКЛАД / КОД'}</span>
              </div>
              <pre className="code-block-pre">
                <code>{renderLeafText(part.content, `pb_c_${idx}`, !started, false)}</code>
              </pre>
            </div>
          );
        }

        // Shield $$...$$ and multiline inline $...$ BEFORE splitting lines so YAML line wraps do not break math
        const shieldedMath: string[] = [];
        const protectedContent = part.content
          .replace(/\$\$[\s\S]+?\$\$/g, (m) => `\uE010${shieldedMath.push(m) - 1}\uE011`)
          .replace(/(?<!\\)\$([^$\n]*\n(?:(?!\n\s*\n)[^$])*?)(?<!\\)\$/g, (m, inner: string) => {
            const trimmedInner = inner.trim();
            if (!trimmedInner) return m;
            const looksCurrency = /^\d/.test(trimmedInner) && !/[\\^_=<>+\-*/(){}]/.test(trimmedInner);
            if (looksCurrency) return m;
            return `\uE010${shieldedMath.push(m.replace(/\r?\n\s*/g, ' ')) - 1}\uE011`;
          });
        const restoreMath = (s: string) =>
          s.replace(/\uE010(\d+)\uE011/g, (_m, i: string) => shieldedMath[Number(i)] || '');
        const lines = protectedContent.split(/\r?\n/).map(restoreMath);
        return (
          <div key={`part_${idx}`} className="space-y-1.5 leading-relaxed">
            {lines.map((line, lIdx) => {
              const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
              if (headingMatch) {
                return (
                  <h4 key={`l_${idx}_${lIdx}`} className="font-extrabold text-[var(--primary-dark)] pt-1">
                    {renderLineTokens(headingMatch[2], `p_${idx}_${lIdx}`)}
                  </h4>
                );
              }
              const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
              if (bulletMatch) {
                const bulletVisible = !revealCursor || revealCursor.isReached();
                return (
                  <div key={`l_${idx}_${lIdx}`} className="flex items-start gap-2 pl-1">
                    <span
                      className={`text-[var(--accent)] font-bold shrink-0${
                        bulletVisible ? '' : ` ${HIDDEN_TAIL_CLASS}`
                      }`}
                      aria-hidden="true"
                    >
                      •
                    </span>
                    <div className="flex-1 min-w-0 whitespace-pre-wrap">
                      {renderLineTokens(bulletMatch[1], `p_${idx}_${lIdx}`)}
                    </div>
                  </div>
                );
              }
              return (
                <div key={`l_${idx}_${lIdx}`} className="whitespace-pre-wrap">
                  {renderLineTokens(line, `p_${idx}_${lIdx}`)}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
