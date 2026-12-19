import {
  InlineToken,
  normalizeReadableText,
  sanitizeProseSegment,
  scanInlineTokens,
} from '../../components/ui/richtext/inlineTokenScanner';
import { numArg, parseWidgetArgString, strArg } from '../../components/widgets/widget.types';
import { normalizeEscapedNewlines } from '../../core/utils/formatMathAndNewlines';
import {
  buildStandaloneWidgetSvg,
  buildWidgetStoryboardFrames,
} from './exportSvgSnapshotters';
import { BW_PRINT_PALETTE, ExportThemePalette } from './exportThemeStyles';

export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const MORPHEME_ROLE_LABELS: Record<string, string> = {
  prefix: 'префікс',
  root: 'корінь',
  suffix: 'суфікс',
  ending: 'закінчення',
  stem: 'основа',
  postfix: 'постфікс',
};

const SYNTAX_ROLE_LABELS: Record<string, string> = {
  subj: 'підмет',
  pred: 'присудок',
  attr: 'означення',
  obj: 'додаток',
  adv: 'обставина',
};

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

function unrollWidgetToHtml(
  widgetType: string,
  rawArgs: string,
  palette: ExportThemePalette = BW_PRINT_PALETTE,
  includeWidgetStoryboards = false
): string {
  const args = parseWidgetArgString(rawArgs);
  const svgDiagram = buildStandaloneWidgetSvg(widgetType, rawArgs, palette);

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
            <div class="export-layer-body">${renderExportRichHtml(beforeText, undefined, undefined, palette, includeWidgetStoryboards)}</div>
          </div>
          <div class="export-layer-window export-layer-window--after">
            <div class="export-layer-badge">${escapeHtml(afterLabel)}</div>
            ${afterMeta ? `<div class="export-layer-submeta">${escapeHtml(afterMeta)}</div>` : ''}
            <div class="export-layer-body">${renderExportRichHtml(afterText, undefined, undefined, palette, includeWidgetStoryboards)}</div>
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
              ${pt.desc ? `<div class="export-layer-body">${renderExportRichHtml(pt.desc, undefined, undefined, palette, includeWidgetStoryboards)}</div>` : ''}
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
        <div class="export-layer-body">${renderExportRichHtml(body, undefined, undefined, palette, includeWidgetStoryboards)}</div>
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
                  ? `<ul>${r.items.map((it) => `<li>${renderExportRichHtml(it, undefined, undefined, palette, includeWidgetStoryboards)}</li>`).join('')}</ul>`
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

  if (widgetType === 'binary_bits') {
    const bitsStr = args.params.bits;
    const val = bitsStr ? parseInt(bitsStr, 2) || 0 : numArg(args, {}, ['value', 'val', 'n'], 10, 0);
    const clamped = Math.max(0, Math.min(255, Math.round(val)));
    const bits = Array.from({ length: 8 }).map((_, idx) => (clamped >> (7 - idx)) & 1);
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">🔢 8-бітний регістр: ${clamped}₁₀ = ${bits.join('')}₂</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-morpheme-row">
          ${bits
            .map(
              (b, idx) => `
            <div class="export-morpheme-cell">
              <span class="export-morpheme-role">${1 << (7 - idx)}</span>
              <strong class="export-morpheme-val">${b}</strong>
            </div>`
            )
            .join('')}
        </div>
      </div>`;
  }

  if (
    widgetType === 'protocol_steps' ||
    widgetType === 'flow' ||
    widgetType === 'flow_diagram' ||
    widgetType === 'indented_diagram'
  ) {
    const title = strArg(args, ['title', 'label', 't'], 'Схема / Послідовність', 0);
    const raw =
      strArg(args, ['steps', 'items', 'spec', 'src', 'text'], '', 1) ||
      strArg(args, ['steps', 'items', 'spec', 'src', 'text'], '', 0);
    const items = raw
      .split(/\||->|\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">📐 ${escapeHtml(title)}</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-layer-windows">
          ${items
            .map(
              (it, idx) => `
            <div class="export-layer-window">
              <div class="export-layer-badge">Крок ${idx + 1}</div>
              <div class="export-layer-body">${renderExportRichHtml(it, undefined, undefined, palette, includeWidgetStoryboards)}</div>
            </div>`
            )
            .join('')}
        </div>
      </div>`;
  }

  if (widgetType === 'tree') {
    const root = strArg(args, ['root'], 'Поняття', 0);
    const children = strArg(args, ['children', 'nodes'], '', 1)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">🌳 Ієрархія: ${escapeHtml(root)}</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-layer-windows">
          ${children
            .map(
              (ch, idx) => `
            <div class="export-layer-window">
              <div class="export-layer-badge">Гілка ${idx + 1}</div>
              <div>${renderExportRichHtml(ch, undefined, undefined, palette, includeWidgetStoryboards)}</div>
            </div>`
            )
            .join('')}
        </div>
      </div>`;
  }

  if (widgetType === 'cycle_diagram') {
    const title = strArg(args, ['title'], 'Замкнутий цикл');
    const nodes = strArg(args, ['nodes', 'items'], '', 0)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">🔄 ${escapeHtml(title)}</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-layer-windows">
          ${nodes
            .map(
              (n, idx) => `
            <div class="export-layer-window">
              <div class="export-layer-badge">Етап ${idx + 1}</div>
              <div>${escapeHtml(n)}</div>
            </div>`
            )
            .join('')}
        </div>
      </div>`;
  }

  if (widgetType === 'atom_shell') {
    const element = strArg(args, ['element', 'el'], 'Карбон (C)', 0);
    const protons = numArg(args, {}, ['protons', 'p'], 6, 1);
    const shells = strArg(args, ['electrons', 'shells'], '2|4')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">⚛️ Модель атома: ${escapeHtml(element)} (протонів: +${protons})</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-layer-windows">
          ${shells
            .map(
              (cnt, idx) => `
            <div class="export-layer-window">
              <div class="export-layer-badge">Енергетичний рівень ${idx + 1}</div>
              <div>Електронів: <strong>${escapeHtml(cnt)}</strong></div>
            </div>`
            )
            .join('')}
        </div>
      </div>`;
  }

  if (widgetType === 'venn') {
    const a = strArg(args, ['a'], 'Множина A', 0);
    const b = strArg(args, ['b'], 'Множина B', 1);
    const both = strArg(args, ['both', 'intersection'], 'Спільне', 2);
    const c = args.params.c;
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">◎ Діаграма Ейлера-Венна</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-layer-windows">
          <div class="export-layer-window"><div class="export-layer-badge">Множина A</div><div>${escapeHtml(a)}</div></div>
          <div class="export-layer-window"><div class="export-layer-badge">Спільне (A ∩ B)</div><div>${escapeHtml(both)}</div></div>
          <div class="export-layer-window"><div class="export-layer-badge">Множина B</div><div>${escapeHtml(b)}</div></div>
          ${c ? `<div class="export-layer-window"><div class="export-layer-badge">Множина C</div><div>${escapeHtml(c)}</div></div>` : ''}
        </div>
      </div>`;
  }

  if (widgetType === 'timeline') {
    const events = strArg(args, ['events', 'items'], '', 0)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">⏳ Хронологічна стрічка</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-layer-windows">
          ${events
            .map((ev, idx) => {
              const ci = ev.indexOf(':');
              const datePart = ci > 0 ? ev.slice(0, ci).trim() : `Подія ${idx + 1}`;
              const labelPart = ci > 0 ? ev.slice(ci + 1).trim() : ev;
              return `
                <div class="export-layer-window">
                  <div class="export-layer-badge">${escapeHtml(datePart)}</div>
                  <div>${escapeHtml(labelPart)}</div>
                </div>`;
            })
            .join('')}
        </div>
      </div>`;
  }

  if (widgetType === 'music_rhythm') {
    const pattern = strArg(args, ['pattern'], '2|1|0|1', 0).split('|').filter(Boolean);
    const bpm = numArg(args, {}, ['bpm', 'tempo'], 96, 1);
    const beatNames: Record<string, string> = {
      '2': 'Сильна доля (♩ ТУК)',
      '1': 'Слабка доля (♩ ТА)',
      '3': 'Восьма (♪ 1/8)',
      '0': 'Пауза (𝄽)',
    };
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">🎵 Музичний ритм</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-layer-submeta">Темп: <strong>${bpm} BPM</strong></div>
        <div class="export-morpheme-row">
          ${pattern
            .map(
              (p, idx) => `
            <div class="export-morpheme-cell">
              <span class="export-morpheme-role">Доля ${idx + 1}</span>
              <strong class="export-morpheme-val">${escapeHtml(beatNames[p.trim()] || p)}</strong>
            </div>`
            )
            .join('')}
        </div>
        <div class="export-interactive-note">🖱️ Озвучування такту доступне у застосунку</div>
      </div>`;
  }

  if (widgetType === 'perspective_guide') {
    const hPct = numArg(args, {}, ['horizon', 'h'], 40, 0);
    const vPct = numArg(args, {}, ['vanishing', 'f', 'v'], 50, 1);
    return `
      <div class="export-layer-window">
        <div class="export-layer-badge">🎨 Схема лінійної перспективи</div>
        ${svgDiagram ? `<div class="export-svg-box">${svgDiagram}</div>` : ''}
        <div class="export-chip-list">
          <span class="export-chip-item">Лінія горизонту: <strong>${hPct}%</strong></span>
          <span class="export-chip-item">Точка сходу F: <strong>${vPct}%</strong></span>
        </div>
      </div>`;
  }

  if (includeWidgetStoryboards) {
    const storyboardFrames = buildWidgetStoryboardFrames(widgetType, rawArgs, palette);
    if (storyboardFrames.length >= 2) {
      return `
        <div class="export-layer-group">
          <div class="export-layer-title">🎞️ Розкадровка станів моделі</div>
          <div class="export-storyboard-grid">
            ${storyboardFrames
              .map(
                (frame) => `
              <div class="export-storyboard-card">
                <div class="export-storyboard-head">
                  <span class="export-storyboard-title">${escapeHtml(frame.title)}</span>
                  ${frame.badge ? `<span class="export-storyboard-badge">${escapeHtml(frame.badge)}</span>` : ''}
                </div>
                <div class="export-storyboard-svg">${frame.svgMarkup}</div>
                ${frame.note ? `<div class="export-storyboard-note">${escapeHtml(frame.note)}</div>` : ''}
              </div>`
              )
              .join('')}
          </div>
          <div class="export-interactive-note">🖱️ Інтерактивне керування параметрами доступне у застосунку</div>
        </div>`;
    }
  }

  if (svgDiagram) {
    return `
      <div class="export-layer-group">
        <div class="export-layer-title">📊 Візуальна схема</div>
        <div class="export-svg-box">${svgDiagram}</div>
        <div class="export-interactive-note">🖱️ Інтерактивне налаштування параметрів доступне у застосунку</div>
      </div>`;
  }

  const genericItems = [
    ...args.positional,
    ...Object.entries(args.params)
      .filter(([k]) => !['kind', 'theme', 'varW', 'varH', 'varA', 'varB', 'varDeg', 'varNum', 'varDen'].includes(k))
      .map(([, v]) => v),
  ].filter(Boolean);

  return genericItems.length > 0
    ? `<div class="export-layer-window"><div class="export-layer-badge">📊 Схема</div><div class="export-chip-list">${genericItems
        .map((item) => `<span class="export-chip-item">${escapeHtml(item)}</span>`)
        .join('')}</div></div>`
    : '';
}

function unrollWidgetToMarkdown(
  widgetType: string,
  rawArgs: string,
  includeWidgetStoryboards = false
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
      `> - **${beforeLabel}:** ${renderExportRichMarkdown(beforeText).replace(/\n/g, ' ')}`,
      `> - **${afterLabel}:** ${renderExportRichMarkdown(afterText).replace(/\n/g, ' ')}\n`,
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
    return `\n> **🔍 Для допитливих — ${title}:** ${renderExportRichMarkdown(body).replace(/\n+/g, ' ')}\n`;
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

const LATEX_SYMBOL_MAP: Record<string, string> = {
  '\\cdot': '·',
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\mp': '∓',
  '\\le': '≤',
  '\\leq': '≤',
  '\\ge': '≥',
  '\\geq': '≥',
  '\\neq': '≠',
  '\\ne': '≠',
  '\\approx': '≈',
  '\\equiv': '≡',
  '\\infty': '∞',
  '\\circ': '°',
  '\\degree': '°',
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\delta': 'δ',
  '\\Delta': 'Δ',
  '\\theta': 'θ',
  '\\lambda': 'λ',
  '\\mu': 'μ',
  '\\pi': 'π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\phi': 'φ',
  '\\omega': 'ω',
  '\\Omega': 'Ω',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\int': '∫',
  '\\rightarrow': '→',
  '\\to': '→',
  '\\leftarrow': '←',
  '\\leftrightarrow': '↔',
  '\\Rightarrow': '⇒',
  '\\in': '∈',
  '\\notin': '∉',
  '\\subset': '⊂',
  '\\cup': '∪',
  '\\cap': '∩',
  '\\angle': '∠',
  '\\triangle': '△',
  '\\perp': '⊥',
  '\\parallel': '∥',
  '\\%': '%',
};

export function formatLatexMathToExportHtml(rawLatex: string): string {
  let expr = escapeHtml(normalizeEscapedNewlines(String(rawLatex || '')).trim());
  if (!expr) return '';

  // Remove \left and \right sizing directives and \text{...} wrapper
  expr = expr
    .replace(/\\begin\{(?:aligned|align\*?|gathered|gather\*?|cases|array|matrix|pmatrix|bmatrix)\}(?:\{[^}]*\})?/g, '')
    .replace(/\\end\{(?:aligned|align\*?|gathered|gather\*?|cases|array|matrix|pmatrix|bmatrix)\}/g, '')
    .replace(/\\\\(?:\[[^\]]*\])?/g, '<br />')
    .replace(/\r?\n/g, '<br />')
    .replace(/\\(?:left|right)\s*/g, '')
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^{}]*)\}/g, '$1')
    .replace(/\\mathbf\{([^{}]*)\}/g, '<strong>$1</strong>');

  // Degree notation: 90^\circ or 90^{\circ} -> 90°
  expr = expr.replace(/\^\{\\circ\}|\^\\circ/g, '°');

  // Common LaTeX symbols
  for (const [cmd, sym] of Object.entries(LATEX_SYMBOL_MAP)) {
    const escapedCmd = cmd.replace(/\\/g, '\\\\');
    expr = expr.replace(new RegExp(`${escapedCmd}(?![a-zA-Z])`, 'g'), sym);
  }

  // Simple nested-free \frac{a}{b} -> inline typographic fraction
  for (let pass = 0; pass < 3; pass += 1) {
    expr = expr.replace(
      /\\(?:d?frac|tfrac)\{([^{}]+)\}\{([^{}]+)\}/g,
      '<span class="export-frac"><span class="export-frac-num">$1</span><span class="export-frac-den">$2</span></span>'
    );
    expr = expr.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
  }

  // Braced and single-char superscripts / subscripts
  expr = expr
    .replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>')
    .replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>')
    .replace(/\^([a-zA-Z0-9])/g, '<sup>$1</sup>')
    .replace(/_([a-zA-Z0-9])/g, '<sub>$1</sub>');

  return expr.replace(/\\([a-zA-Z]+)/g, '$1');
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
            return unrollWidgetToMarkdown(tok.widgetType, tok.rawArgs, includeWidgetStoryboards);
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
