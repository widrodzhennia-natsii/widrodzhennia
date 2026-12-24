import {
  normalizeReadableText,
  sanitizeProseSegment,
  scanInlineTokens,
} from '../../../components/ui/richtext/inlineTokenScanner';
import { MORPHEME_ROLE_LABELS, SYNTAX_ROLE_LABELS } from './sanitizeRichHtml';
import { unrollWidgetToMarkdown } from './widgetMarkdownUnroller';

export function renderExportRichMarkdown(
  input: unknown,
  codeSnippet?: string,
  codeLanguage?: string,
  includeWidgetStoryboards = false
): string {
  const safeRawText = normalizeReadableText(input);
  const safeRawCode = normalizeReadableText(codeSnippet).trim();
  const parts: string[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const formatProseLine = (line: string): string => {
    const tokens = scanInlineTokens(line);
    return tokens
      .map((tok) => {
        switch (tok.kind) {
          case 'code':
            return `\`${tok.value}\``;
          case 'bold':
            return `**${tok.value}**`;
          case 'italic':
            return `*${tok.value}*`;
          case 'syntax': {
            const roleLabel = SYNTAX_ROLE_LABELS[tok.role] || tok.role;
            return `**${tok.value}** *(${roleLabel})*`;
          }
          case 'ortho':
            return `**${tok.value}**`;
          case 'morpheme':
            return tok.parts
              .map((mp) => {
                const role = MORPHEME_ROLE_LABELS[mp.partKind.toLowerCase()] || '';
                return role ? `${mp.text}[${role}]` : mp.text;
              })
              .join('-');
          case 'callout':
            return `\n> ${tok.role === 'quote' ? '❝' : tok.role === 'thesis' ? '📌' : '⚠️'} ${tok.value}\n`;
          case 'math':
            return tok.displayMode ? `\n$$${tok.value}$$\n` : `$${tok.value}$`;
          case 'widget':
            return unrollWidgetToMarkdown(
              tok.widgetType,
              tok.rawArgs,
              includeWidgetStoryboards,
              renderExportRichMarkdown
            );
          default:
            return tok.value;
        }
      })
      .join('');
  };

  while ((match = fenceRegex.exec(safeRawText)) !== null) {
    if (match.index > lastIndex) {
      const prose = sanitizeProseSegment(safeRawText.slice(lastIndex, match.index));
      if (prose) {
        parts.push(prose.split(/\r?\n/).map(formatProseLine).join('\n'));
      }
    }
    parts.push(`\`\`\`${match[1]?.trim() || ''}\n${match[2].replace(/\s+$/, '')}\n\`\`\``);
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < safeRawText.length) {
    const tail = sanitizeProseSegment(safeRawText.slice(lastIndex));
    if (tail) {
      parts.push(tail.split(/\r?\n/).map(formatProseLine).join('\n'));
    }
  }
  if (safeRawCode) {
    parts.push(`\`\`\`${codeLanguage || ''}\n${safeRawCode}\n\`\`\``);
  }

  return parts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}
