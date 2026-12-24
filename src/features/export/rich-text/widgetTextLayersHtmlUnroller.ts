import { strArg, type ParsedWidgetArgs } from '../../../components/widgets/widget.types';
import type { ExportThemePalette } from '../exportThemeStyles';
import { escapeHtml, MORPHEME_ROLE_LABELS } from './sanitizeRichHtml';

export type RichHtmlRecurseFn = (
  input: unknown,
  codeSnippet?: string,
  codeLanguage?: string,
  palette?: ExportThemePalette,
  includeWidgetStoryboards?: boolean
) => string;

function renderMorphemeWindowHtml(
  parts: Array<{ partKind: string; text: string }>,
  title = 'Морфемний розбір (фокусні частини)'
): string {
  if (parts.length === 0) return '';
  return `
    <div class="export-layer-group">
      <div class="export-layer-title">🔤 ${escapeHtml(title)}</div>
      <div class="export-morpheme-row">
        ${parts
          .map((mp) => {
            const roleLabel = MORPHEME_ROLE_LABELS[mp.partKind.toLowerCase()] || 'морфема';
            return `
              <div class="export-morpheme-cell">
                <span class="export-morpheme-role">${escapeHtml(roleLabel)}</span>
                <strong class="export-morpheme-val">${escapeHtml(mp.text)}</strong>
              </div>`;
          })
          .join('')}
      </div>
    </div>`;
}

export function unrollTextLayerWidgetToHtml(
  widgetType: string,
  args: ParsedWidgetArgs,
  svgDiagram: string,
  palette: ExportThemePalette,
  includeWidgetStoryboards: boolean,
  renderRichHtml: RichHtmlRecurseFn
): string | null {
  if (widgetType === 'morpheme_builder') {
    const rawParts = strArg(args, ['parts'], 'prefix:при|root:кордон|suffix:н|ending:ий', 0);
    const parts = rawParts
      .split('|')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => {
        const idx = p.indexOf(':');
        if (idx > 0) {
          return { partKind: p.slice(0, idx).trim(), text: p.slice(idx + 1).trim() };
        }
        return { partKind: 'root', text: p };
      });
    return renderMorphemeWindowHtml(parts, strArg(args, ['title'], 'Морфемний розбір слова'));
  }

  if (widgetType === 'before_after') {
    const title = strArg(args, ['title'], 'Порівняння станів: До та Після');
    const beforeLabel = strArg(args, ['beforeLabel', 'beforeTitle'], 'До', 0);
    const afterLabel = strArg(args, ['afterLabel', 'afterTitle'], 'Після', 1);
    const beforeText = strArg(args, ['beforeText', 'before'], '', 2);
    const afterText = strArg(args, ['afterText', 'after'], '', 3);
    const beforeMeta = strArg(args, ['beforeMeta'], '');
    const afterMeta = strArg(args, ['afterMeta'], '');

    return `
      <div class="export-layer-group">
        <div class="export-layer-title">⇆ ${escapeHtml(title)}</div>
        <div class="export-layer-windows">
          <div class="export-layer-window export-layer-window--before">
            <div class="export-layer-badge">${escapeHtml(beforeLabel)}</div>
            ${beforeMeta ? `<div class="export-layer-submeta">${escapeHtml(beforeMeta)}</div>` : ''}
            <div class="export-layer-body">${renderRichHtml(beforeText, undefined, undefined, palette, includeWidgetStoryboards)}</div>
          </div>
          <div class="export-layer-window export-layer-window--after">
            <div class="export-layer-badge">${escapeHtml(afterLabel)}</div>
            ${afterMeta ? `<div class="export-layer-submeta">${escapeHtml(afterMeta)}</div>` : ''}
            <div class="export-layer-body">${renderRichHtml(afterText, undefined, undefined, palette, includeWidgetStoryboards)}</div>
          </div>
        </div>
      </div>`;
  }

  if (widgetType === 'hotspot_diagram') {
    const title = strArg(args, ['title', 'label'], 'Інтерактивна схема з мітками', 0);
    const rawPoints = strArg(args, ['points'], '');
    const points = rawPoints
      .split('|')
      .map((chunk) => {
        const firstComma = chunk.indexOf(',');
        const secondComma = chunk.indexOf(',', firstComma + 1);
        if (firstComma === -1 || secondComma === -1) {
          const clean = chunk.trim();
          return clean ? { title: clean, desc: '' } : null;
        }
        const rest = chunk.slice(secondComma + 1).trim();
        const colonIdx = rest.indexOf(':');
        return {
          title: colonIdx >= 0 ? rest.slice(0, colonIdx).trim() : rest,
          desc: colonIdx >= 0 ? rest.slice(colonIdx + 1).trim() : '',
        };
      })
      .filter((p): p is { title: string; desc: string } => p !== null);

    return `
      <div class="export-layer-group">
        <div class="export-layer-title">📍 ${escapeHtml(title)} (розгорнуті фокус-точки)</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-layer-windows">
          ${points
            .map(
              (pt, idx) => `
            <div class="export-layer-window">
              <div class="export-layer-badge">Точка ${idx + 1}: ${escapeHtml(pt.title)}</div>
              ${pt.desc ? `<div class="export-layer-body">${renderRichHtml(pt.desc, undefined, undefined, palette, includeWidgetStoryboards)}</div>` : ''}
            </div>`
            )
            .join('')}
        </div>
      </div>`;
  }

  if (widgetType === 'deep_dive') {
    const title = strArg(args, ['title', 't'], 'Детальніше про поняття', 0);
    const body = strArg(args, ['body', 'text'], '', 1);
    return `
      <div class="export-layer-window export-layer-window--callout">
        <div class="export-layer-badge">🔍 Для допитливих: ${escapeHtml(title)}</div>
        <div class="export-layer-body">${renderRichHtml(body, undefined, undefined, palette, includeWidgetStoryboards)}</div>
      </div>`;
  }

  if (widgetType === 'arg_map' || widgetType === 'mindmap') {
    const title = strArg(
      args,
      ['title'],
      widgetType === 'arg_map' ? 'Карта аргументів' : 'Інтелект-карта'
    );
    const root = strArg(args, ['thesis', 'root', 'claim', 'center'], 'Ключова теза', 0);
    const rows: Array<{ label: string; items: string[] }> = [];
    if (args.params.evidence || args.params.counter || args.params.conclusion || args.params.args) {
      const ev = strArg(args, ['evidence', 'args', 'proofs'], '');
      if (ev)
        rows.push({
          label: strArg(args, ['evidenceLabel'], 'Аргументи та докази'),
          items: ev.split('|').map((s) => s.trim()).filter(Boolean),
        });
      const ct = strArg(args, ['counter', 'counterargument'], '');
      if (ct)
        rows.push({
          label: strArg(args, ['counterLabel'], 'Контраргумент / обмеження'),
          items: ct.split('|').map((s) => s.trim()).filter(Boolean),
        });
      const cc = strArg(args, ['conclusion', 'summary'], '');
      if (cc)
        rows.push({
          label: strArg(args, ['conclusionLabel'], 'Висновок'),
          items: cc.split('|').map((s) => s.trim()).filter(Boolean),
        });
    } else {
      const rawB = strArg(args, ['branches', 'nodes'], '', 1);
      rawB
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((chunk) => {
          const ci = chunk.indexOf(':');
          if (ci > 0) {
            rows.push({
              label: chunk.slice(0, ci).trim(),
              items: chunk.slice(ci + 1).split(',').map((x) => x.trim()).filter(Boolean),
            });
          } else {
            rows.push({ label: chunk, items: [] });
          }
        });
    }

    return `
      <div class="export-layer-group">
        <div class="export-layer-title">🧭 ${escapeHtml(title)} — ${escapeHtml(root)}</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-layer-windows">
          ${rows
            .map(
              (r, idx) => `
            <div class="export-layer-window">
              <div class="export-layer-badge">${idx + 1}. ${escapeHtml(r.label)}</div>
              ${
                r.items.length > 0
                  ? `<ul>${r.items.map((it) => `<li>${renderRichHtml(it, undefined, undefined, palette, includeWidgetStoryboards)}</li>`).join('')}</ul>`
                  : ''
              }
            </div>`
            )
            .join('')}
        </div>
      </div>`;
  }

  if (widgetType === 'tangle' || widgetType === 'scope_var') {
    const varName = strArg(args, ['var', 'name', 'key'], 'x', 0);
    const val = strArg(args, ['value', 'val', 'default'], strArg(args, ['min'], '1'), 1);
    const unit = strArg(args, ['unit'], '');
    const label = strArg(args, ['label'], '');
    return `<span class="export-inline-pill">${label ? `${escapeHtml(label)}: ` : `${escapeHtml(varName)} = `}<strong>${escapeHtml(val)}${unit ? ` ${escapeHtml(unit)}` : ''}</strong></span>`;
  }

  if (widgetType === 'scope_expr' || widgetType === 'calc') {
    const expr = strArg(args, ['expr', 'formula'], '', 0);
    const label = strArg(args, ['label'], '');
    const unit = strArg(args, ['unit'], '');
    return `<span class="export-inline-pill">${label ? `${escapeHtml(label)} = ` : ''}<code>${escapeHtml(expr)}</code>${unit ? ` ${escapeHtml(unit)}` : ''}</span>`;
  }

  if (widgetType === 'formula') {
    const expr = strArg(args, ['expr', 'f'], 'S = v · t', 0);
    const legend = strArg(args, ['vars', 'legend'], '', 1);
    return `<div class="export-formula-box"><div><strong>${escapeHtml(expr)}</strong></div>${
      legend ? `<div class="export-meta-line">${escapeHtml(legend)}</div>` : ''
    }</div>`;
  }

  if (widgetType === 'algorithm_trace') {
    const initVars = strArg(args, ['vars', 'init'], '');
    const rows = strArg(args, ['steps'], '', 0)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((entry) => {
        const ci = entry.indexOf(':');
        return ci > 0 ? { op: entry.slice(0, ci).trim(), state: entry.slice(ci + 1).trim() } : { op: entry, state: '' };
      });
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">💻 Трасування алгоритму</div>
        ${initVars ? `<div class="export-layer-submeta">Початкові змінні: <code>${escapeHtml(initVars)}</code></div>` : ''}
        <table class="export-table">
          <thead><tr><th>#</th><th>Команда</th><th>Стан змінних</th></tr></thead>
          <tbody>
            ${rows
              .map(
                (r, idx) =>
                  `<tr><td>${idx + 1}</td><td><code>${escapeHtml(r.op)}</code></td><td><code>${escapeHtml(r.state)}</code></td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  }

  return null;
}
