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
  onWidgetParamChange,
}) => {
  const openGlossary = useSessionStore((s) => s.openGlossary);
  const safeRawText = normalizeReadableText(text);
  const safeText = vars ? interpolateVarTemplate(safeRawText, vars) : safeRawText;
  const safeRawCode = normalizeReadableText(codeSnippet).trim();
  const safeCode = vars ? interpolateVarTemplate(safeRawCode, vars) : safeRawCode;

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

  const renderLineTokens = (line: string, keyPrefix: string, depth = 0): React.ReactNode => {
    const tokens = scanInlineTokens(line);
    return tokens.map((tok, i) => {
      const key = `${keyPrefix}_${i}`;
      switch (tok.kind) {
        case 'code':
          return (
            <code key={key} className="code-inline">
              {tok.value}
            </code>
          );
        case 'bold':
          return (
            <strong key={key}>
              {depth < 2 ? renderLineTokens(tok.value, `${key}_b`, depth + 1) : tok.value}
            </strong>
          );
        case 'italic':
          return (
            <em key={key}>
              {depth < 2 ? renderLineTokens(tok.value, `${key}_em`, depth + 1) : tok.value}
            </em>
          );
        case 'syntax':
          return (
            <span key={key} className={`sem-${tok.role}`}>
              {depth < 2 && tok.value.includes('[[')
                ? renderLineTokens(tok.value, `${key}_s`, depth + 1)
                : tok.value}
            </span>
          );
        case 'ortho': {
          const cleanOrtho = tok.value.includes('[[') || tok.value.includes(']]')
            ? unwrapDoubleBracketMarkup(tok.value)
            : tok.value;
          return (
            <span
              key={key}
              className={`ortho-mark cursor-pointer ${activeLens === 'rules' ? 'lens-hl lens-hl-rules' : ''}`}
              title="Двічі натисніть, щоб відкрити слово у довіднику"
              onDoubleClick={(e) => {
                e.stopPropagation();
                openGlossary(extractBracketOrthoVariants(cleanOrtho).cleaned);
              }}
            >
              {cleanOrtho}
            </span>
          );
        }
        case 'morpheme':
          return (
            <span
              key={key}
              className={`inline-flex items-end gap-0.5 align-baseline ${
                activeLens === 'rules' ? 'lens-hl lens-hl-rules' : ''
              }`}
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
          );
        case 'callout': {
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
                }`}
              >
                {depth < 2 ? renderLineTokens(tok.value, `${key}_c`, depth + 1) : tok.value}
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
              }`}
            >
              {prefixIcon}
              {depth < 2 ? renderLineTokens(tok.value, `${key}_c`, depth + 1) : tok.value}
            </span>
          );
        }
        case 'math':
          return (
            <MathFormulaRenderer
              key={key}
              latex={tok.value}
              displayMode={tok.displayMode}
            />
          );
        case 'widget':
          if (tok.widgetType === 'tangle' || tok.widgetType === 'scope_var') {
            return <InlineTangleNumber key={key} rawArgs={tok.rawArgs} />;
          }
          if (tok.widgetType === 'scope_expr' || tok.widgetType === 'calc') {
            return <InlineScopeExprReadout key={key} rawArgs={tok.rawArgs} />;
          }
          return (
            <InlineWidgetRenderer
              key={key}
              widgetType={tok.widgetType}
              rawArgs={tok.rawArgs}
              interactive={interactiveWidgets}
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
        default:
          return (
            <React.Fragment key={key}>
              {renderTextWithLens(tok.value, activeLens, key)}
            </React.Fragment>
          );
      }
    });
  };

  const handleProseDoubleClick = () => {
    if (typeof window === 'undefined') return;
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
            return <MathFormulaRenderer key={`part_${idx}`} latex={part.content} displayMode={false} />;
          }
          if (part.kind === 'code') {
            return (
              <code key={`part_${idx}`} className="code-inline">
                {part.content}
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
          return (
            <div key={`part_${idx}`} className="py-1 text-center overflow-x-auto">
              <MathFormulaRenderer latex={part.content} displayMode />
            </div>
          );
        }
        if (part.kind === 'code') {
          return (
            <div key={`part_${idx}`} className="code-block-wrapper">
              <div className="code-block-header">
                <span>{part.lang ? part.lang.toUpperCase() : 'ПРИКЛАД / КОД'}</span>
              </div>
              <pre className="code-block-pre">
                <code>{part.content}</code>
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
                return (
                  <div key={`l_${idx}_${lIdx}`} className="flex items-start gap-2 pl-1">
                    <span className="text-[var(--accent)] font-bold shrink-0" aria-hidden="true">•</span>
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
