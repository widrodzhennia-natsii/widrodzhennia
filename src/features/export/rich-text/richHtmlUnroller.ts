import {
  InlineToken,
  normalizeReadableText,
  sanitizeProseSegment,
  scanInlineTokens,
} from '../../../components/ui/richtext/inlineTokenScanner';
import { parseWidgetArgString } from '../../../components/widgets/widget.types';
import { BW_PRINT_PALETTE, ExportThemePalette } from '../exportThemeStyles';
import { buildStandaloneWidgetSvg } from '../snapshotters';
import {
  escapeHtml,
  formatLatexMathToExportHtml,
  MORPHEME_ROLE_LABELS,
  SYNTAX_ROLE_LABELS,
} from './sanitizeRichHtml';
import { unrollTextLayerWidgetToHtml } from './widgetTextLayersHtmlUnroller';
import { unrollDiagramOrGenericWidgetToHtml } from './widgetDiagramHtmlUnroller';

function unrollWidgetToHtml(
  widgetType: string,
  rawArgs: string,
  palette: ExportThemePalette = BW_PRINT_PALETTE,
  includeWidgetStoryboards = false
): string {
  const args = parseWidgetArgString(rawArgs);
  const svgDiagram = buildStandaloneWidgetSvg(widgetType, rawArgs, palette);

  const textLayerHtml = unrollTextLayerWidgetToHtml(
    widgetType,
    args,
    svgDiagram,
    palette,
    includeWidgetStoryboards,
    renderExportRichHtml
  );
  if (textLayerHtml !== null) return textLayerHtml;

  return unrollDiagramOrGenericWidgetToHtml(
    widgetType,
    rawArgs,
    args,
    svgDiagram,
    palette,
    includeWidgetStoryboards,
    renderExportRichHtml
  );
}

function renderSingleTokenToHtml(
  tok: InlineToken,
  depth: number,
  palette: ExportThemePalette,
  includeWidgetStoryboards: boolean
): { html: string; isBlock: boolean } {
  switch (tok.kind) {
    case 'code':
      return {
        html: `<code class="export-code-inline">${escapeHtml(tok.value)}</code>`,
        isBlock: false,
      };
    case 'bold':
      return {
        html: `<strong>${
          depth < 2
            ? renderInlineTokensToHtml(tok.value, depth + 1, palette, includeWidgetStoryboards)
            : escapeHtml(tok.value)
        }</strong>`,
        isBlock: false,
      };
    case 'italic':
      return {
        html: `<em>${
          depth < 2
            ? renderInlineTokensToHtml(tok.value, depth + 1, palette, includeWidgetStoryboards)
            : escapeHtml(tok.value)
        }</em>`,
        isBlock: false,
      };
    case 'syntax': {
      const roleLabel = SYNTAX_ROLE_LABELS[tok.role] || tok.role;
      return {
        html: `<span class="export-sem export-sem--${escapeHtml(tok.role)}">${escapeHtml(
          tok.value
        )}<sup class="export-sem-tag">(${escapeHtml(roleLabel)})</sup></span>`,
        isBlock: false,
      };
    }
    case 'ortho':
      return { html: `<span class="export-ortho">${escapeHtml(tok.value)}</span>`, isBlock: false };
    case 'morpheme':
      return {
        html: `<span class="export-morpheme-inline">${tok.parts
          .map((mp) => {
            const role = MORPHEME_ROLE_LABELS[mp.partKind.toLowerCase()] || '';
            return `<span class="export-morpheme-chip">${escapeHtml(mp.text)}${
              role ? `<sub>${escapeHtml(role)}</sub>` : ''
            }</span>`;
          })
          .join('')}</span>`,
        isBlock: false,
      };
    case 'callout': {
      const icon = tok.role === 'quote' ? '❝ ' : tok.role === 'thesis' ? '📌 ' : '⚠️ ';
      const inner =
        depth < 2
          ? renderInlineTokensToHtml(tok.value, depth + 1, palette, includeWidgetStoryboards)
          : escapeHtml(tok.value);
      if (depth > 0) {
        return {
          html: `<span class="export-callout export-callout--${escapeHtml(tok.role)}">${icon}${inner}</span>`,
          isBlock: false,
        };
      }
      return {
        html: `<div class="export-callout export-callout--${escapeHtml(tok.role)}">${icon}${inner}</div>`,
        isBlock: true,
      };
    }
    case 'math': {
      const formattedMath = formatLatexMathToExportHtml(tok.value);
      if (tok.displayMode && depth === 0) {
        return { html: `<div class="export-math-block">${formattedMath}</div>`, isBlock: true };
      }
      return { html: `<span class="export-math-inline">${formattedMath}</span>`, isBlock: false };
    }
    case 'widget': {
      const widgetHtml = unrollWidgetToHtml(
        tok.widgetType,
        tok.rawArgs,
        palette,
        includeWidgetStoryboards
      );
      const trimmed = widgetHtml.trim();
      const startsWithBlock = /^<(div|figure|section|table|ul|ol|blockquote)\b/i.test(trimmed);
      if (startsWithBlock && depth > 0) {
        return {
          html: `<span class="export-widget-inline-wrap">${trimmed}</span>`,
          isBlock: false,
        };
      }
      return { html: widgetHtml, isBlock: startsWithBlock };
    }
    default:
      return { html: escapeHtml(tok.value), isBlock: false };
  }
}

function renderInlineTokensToHtml(
  line: string,
  depth = 0,
  palette: ExportThemePalette = BW_PRINT_PALETTE,
  includeWidgetStoryboards = false
): string {
  const tokens = scanInlineTokens(line);
  return tokens
    .map((tok) => renderSingleTokenToHtml(tok, depth, palette, includeWidgetStoryboards).html)
    .join('');
}

function renderProseLineBlocksToHtml(
  line: string,
  palette: ExportThemePalette,
  includeWidgetStoryboards: boolean
): string[] {
  const tokens = scanInlineTokens(line);
  const blocks: string[] = [];
  let inlineBuf = '';

  const flushInline = () => {
    if (inlineBuf.trim()) {
      blocks.push(`<p>${inlineBuf}</p>`);
    }
    inlineBuf = '';
  };

  for (const tok of tokens) {
    const rendered = renderSingleTokenToHtml(tok, 0, palette, includeWidgetStoryboards);
    if (rendered.isBlock) {
      flushInline();
      if (rendered.html.trim()) {
        blocks.push(rendered.html);
      }
    } else {
      inlineBuf += rendered.html;
    }
  }
  flushInline();
  return blocks;
}

export function renderExportRichHtml(
  input: unknown,
  codeSnippet?: string,
  codeLanguage?: string,
  palette: ExportThemePalette = BW_PRINT_PALETTE,
  includeWidgetStoryboards = false
): string {
  const safeRawText = normalizeReadableText(input);
  const safeRawCode = normalizeReadableText(codeSnippet).trim();
  const parts: Array<{ kind: 'text' | 'code'; content: string; lang?: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(safeRawText)) !== null) {
    if (match.index > lastIndex) {
      const prose = sanitizeProseSegment(safeRawText.slice(lastIndex, match.index));
      if (prose) parts.push({ kind: 'text', content: prose });
    }
    parts.push({ kind: 'code', lang: match[1]?.trim() || undefined, content: match[2].replace(/\s+$/, '') });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < safeRawText.length) {
    const tail = sanitizeProseSegment(safeRawText.slice(lastIndex));
    if (tail) parts.push({ kind: 'text', content: tail });
  }
  if (safeRawCode) {
    parts.push({ kind: 'code', lang: codeLanguage, content: safeRawCode });
  }

  return parts
    .map((part) => {
      if (part.kind === 'code') {
        return `<div class="export-code-block">${
          part.lang ? `<div class="export-code-lang">${escapeHtml(part.lang.toUpperCase())}</div>` : ''
        }<pre><code>${escapeHtml(part.content)}</code></pre></div>`;
      }

      const lines = part.content.split(/\r?\n/);
      const out: string[] = [];
      let inList = false;

      for (const line of lines) {
        const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
        const bulletMatch = line.match(/^[-*•]\s+(.+)$/);

        if (bulletMatch) {
          if (!inList) {
            out.push('<ul>');
            inList = true;
          }
          out.push(
            `<li>${renderInlineTokensToHtml(
              bulletMatch[1],
              0,
              palette,
              includeWidgetStoryboards
            )}</li>`
          );
          continue;
        }

        if (inList) {
          out.push('</ul>');
          inList = false;
        }

        if (headingMatch) {
          out.push(
            `<h4>${renderInlineTokensToHtml(
              headingMatch[2],
              1,
              palette,
              includeWidgetStoryboards
            )}</h4>`
          );
        } else if (line.trim()) {
          out.push(...renderProseLineBlocksToHtml(line, palette, includeWidgetStoryboards));
        }
      }
      if (inList) out.push('</ul>');
      return out.join('\n');
    })
    .join('\n');
}
