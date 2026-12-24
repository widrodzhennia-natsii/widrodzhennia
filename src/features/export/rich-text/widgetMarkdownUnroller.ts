import { parseWidgetArgString, strArg } from '../../../components/widgets/widget.types';
import { BW_PRINT_PALETTE } from '../exportThemeStyles';
import { buildWidgetStoryboardFrames } from '../snapshotters';
import { MORPHEME_ROLE_LABELS } from './sanitizeRichHtml';

export type RichMarkdownRecurseFn = (
  input: unknown,
  codeSnippet?: string,
  codeLanguage?: string,
  includeWidgetStoryboards?: boolean
) => string;

export function unrollWidgetToMarkdown(
  widgetType: string,
  rawArgs: string,
  includeWidgetStoryboards: boolean,
  renderRichMarkdown: RichMarkdownRecurseFn
): string {
  const args = parseWidgetArgString(rawArgs);

  if (includeWidgetStoryboards) {
    const frames = buildWidgetStoryboardFrames(widgetType, rawArgs, BW_PRINT_PALETTE);
    if (frames.length >= 2) {
      return `\n> **🎞️ Розкадровка станів моделі:**\n${frames
        .map(
          (f) =>
            `> - **${f.title}**${f.badge ? ` _(${f.badge})_` : ''}${f.note ? `: ${f.note}` : ''}`
        )
        .join('\n')}\n`;
    }
  }

  if (widgetType === 'morpheme_builder') {
    const rawParts = strArg(args, ['parts'], '', 0);
    const mapped = rawParts
      .split('|')
      .map((p) => {
        const ci = p.indexOf(':');
        if (ci > 0) {
          const role = MORPHEME_ROLE_LABELS[p.slice(0, ci).trim().toLowerCase()] || p.slice(0, ci).trim();
          return `${p.slice(ci + 1).trim()} [${role}]`;
        }
        return p.trim();
      })
      .filter(Boolean);
    return `**${mapped.join(' — ')}**`;
  }

  if (widgetType === 'before_after') {
    const title = strArg(args, ['title'], 'Порівняння: До і Після');
    const beforeLabel = strArg(args, ['beforeLabel', 'beforeTitle'], 'До', 0);
    const afterLabel = strArg(args, ['afterLabel', 'afterTitle'], 'Після', 1);
    const beforeText = strArg(args, ['beforeText', 'before'], '', 2);
    const afterText = strArg(args, ['afterText', 'after'], '', 3);
    return [
      `\n> **${title}**`,
      `> - **${beforeLabel}:** ${renderRichMarkdown(beforeText, undefined, undefined, includeWidgetStoryboards).replace(/\n/g, ' ')}`,
      `> - **${afterLabel}:** ${renderRichMarkdown(afterText, undefined, undefined, includeWidgetStoryboards).replace(/\n/g, ' ')}\n`,
    ].join('\n');
  }

  if (widgetType === 'hotspot_diagram') {
    const title = strArg(args, ['title', 'label'], 'Схема з активними точками', 0);
    const points = strArg(args, ['points'], '')
      .split('|')
      .map((chunk, idx) => {
        const sc = chunk.indexOf(',', chunk.indexOf(',') + 1);
        const rest = (sc >= 0 ? chunk.slice(sc + 1) : chunk).trim();
        return rest ? `> ${idx + 1}. ${rest}` : '';
      })
      .filter(Boolean);
    return `\n> **📍 ${title}**\n${points.join('\n')}\n`;
  }

  if (widgetType === 'deep_dive') {
    const title = strArg(args, ['title', 't'], 'Для допитливих', 0);
    const body = strArg(args, ['body', 'text'], '', 1);
    return `\n> **🔍 Для допитливих — ${title}:** ${renderRichMarkdown(body, undefined, undefined, includeWidgetStoryboards).replace(/\n+/g, ' ')}\n`;
  }

  if (widgetType === 'arg_map' || widgetType === 'mindmap') {
    const title = strArg(args, ['title'], 'Опорна схема');
    const root = strArg(args, ['thesis', 'root', 'claim', 'center'], 'Ключова теза', 0);
    const branches = strArg(args, ['branches', 'nodes', 'evidence'], '', 1)
      .split('|')
      .map((b) => b.trim())
      .filter(Boolean)
      .map((b) => `> - ${b}`);
    return `\n> **🧭 ${title} (${root})**\n${branches.join('\n')}\n`;
  }

  if (widgetType === 'tangle' || widgetType === 'scope_var') {
    const varName = strArg(args, ['var', 'name', 'key'], 'x', 0);
    const val = strArg(args, ['value', 'val', 'default'], strArg(args, ['min'], '1'), 1);
    const unit = strArg(args, ['unit'], '');
    const label = strArg(args, ['label'], '');
    return `**${label ? `${label}: ` : `${varName} = `}${val}${unit ? ` ${unit}` : ''}**`;
  }

  if (widgetType === 'formula') {
    const expr = strArg(args, ['expr', 'f'], '', 0);
    const legend = strArg(args, ['vars', 'legend'], '', 1);
    return `\n\`${expr}\`${legend ? ` (${legend})` : ''}\n`;
  }

  const genericPairs = [
    ...args.positional,
    ...Object.entries(args.params)
      .filter(([k]) => !['kind', 'theme', 'varW', 'varH', 'varA', 'varB', 'varDeg', 'varNum', 'varDen'].includes(k))
      .map(([, v]) => v),
  ]
    .filter(Boolean)
    .join(' · ');

  return genericPairs ? ` _[Схема: ${genericPairs}]_ ` : '';
}
