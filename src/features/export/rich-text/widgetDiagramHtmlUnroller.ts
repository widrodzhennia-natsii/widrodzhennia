import { numArg, strArg, type ParsedWidgetArgs } from '../../../components/widgets/widget.types';
import type { ExportThemePalette } from '../exportThemeStyles';
import { buildWidgetStoryboardFrames } from '../snapshotters';
import { escapeHtml } from './sanitizeRichHtml';
import type { RichHtmlRecurseFn } from './widgetTextLayersHtmlUnroller';

export function unrollDiagramOrGenericWidgetToHtml(
  widgetType: string,
  rawArgs: string,
  args: ParsedWidgetArgs,
  svgDiagram: string,
  palette: ExportThemePalette,
  includeWidgetStoryboards: boolean,
  renderRichHtml: RichHtmlRecurseFn
): string {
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
              <div class="export-layer-body">${renderRichHtml(it, undefined, undefined, palette, includeWidgetStoryboards)}</div>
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
              <div>${renderRichHtml(ch, undefined, undefined, palette, includeWidgetStoryboards)}</div>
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
