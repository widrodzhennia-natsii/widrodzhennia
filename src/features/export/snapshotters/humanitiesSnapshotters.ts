import { numArg, strArg, type ParsedWidgetArgs } from '../../../components/widgets/widget.types';
import { parseIndentedDiagram } from '../../../core/diagrams/indentedDiagramParser';
import type { ExportThemePalette } from '../exportThemeStyles';
import { escapeXml } from './sharedSvgPrimitives';

export function renderHumanitiesAndFlowSvg(
  widgetType: string,
  args: ParsedWidgetArgs,
  p: ExportThemePalette
): string | null {
  if (widgetType === 'music_rhythm') {
    const pattern = strArg(args, ['pattern'], '2|1|0|1', 0)
      .split('|')
      .map((n) => Math.max(0, Math.min(3, Number(n) || 0)))
      .slice(0, 8);
    const bpm = Math.max(40, Math.min(180, numArg(args, {}, ['bpm', 'tempo'], 96, 1)));
    const barW = 280;
    const cellW = barW / Math.max(1, pattern.length);
    const beats = pattern
      .map((level, idx) => {
        const x = 18 + idx * cellW;
        const cx = x + cellW / 2;
        const h = level === 2 ? 34 : level === 1 ? 22 : level === 3 ? 14 : 5;
        const label = level === 2 ? 'ТУК (♩)' : level === 3 ? '♪ 1/8' : level === 1 ? 'ТА (♩)' : 'пауза';
        const fill = level === 2 ? p.hlBg : level > 0 ? p.okBg : p.border;
        return `${idx > 0 ? `<line x1="${x.toFixed(1)}" y1="14" x2="${x.toFixed(1)}" y2="70" stroke="${p.border}" stroke-dasharray="3 3" />` : ''}
          <rect x="${(cx - 10).toFixed(1)}" y="${62 - h}" width="20" height="${h}" rx="4" fill="${fill}" stroke="${level > 0 ? p.accent : p.border}" stroke-width="1.3" />
          <text x="${cx.toFixed(1)}" y="84" text-anchor="middle" font-size="8.5" font-weight="800" fill="${p.text}">${escapeXml(label)}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 320 96" width="310" xmlns="http://www.w3.org/2000/svg">
      <text x="160" y="10" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">Темп: ${bpm} BPM · Долей: ${pattern.length}</text>
      <rect x="18" y="14" width="${barW}" height="56" rx="8" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.5" />
      ${beats}
    </svg>`;
  }

  if (widgetType === 'binary_bits') {
    const bitsStr = args.params.bits;
    const raw = bitsStr ? parseInt(bitsStr, 2) || 0 : numArg(args, {}, ['value', 'val', 'n'], 10, 0);
    const clamped = Math.max(0, Math.min(255, Math.round(raw)));
    const bits = Array.from({ length: 8 }).map((_, idx) => (clamped >> (7 - idx)) & 1);
    const cells = bits
      .map((b, idx) => {
        const x = 14 + idx * 37;
        const weight = 1 << (7 - idx);
        return `<rect x="${x}" y="26" width="33" height="42" rx="5" fill="${b === 1 ? p.hlBg : p.surfaceAlt}" stroke="${b === 1 ? p.accent : p.border}" stroke-width="1.6" />
          <text x="${x + 16.5}" y="47" text-anchor="middle" font-size="13.5" font-weight="800" fill="${b === 1 ? p.hlText : p.textMuted}">${b}</text>
          <text x="${x + 16.5}" y="61" text-anchor="middle" font-size="8.5" font-weight="700" fill="${p.textMuted}">${weight}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 320 78" width="310" xmlns="http://www.w3.org/2000/svg">
      <text x="160" y="16" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.primaryDark}">${clamped}₁₀ = ${bits.join('')}₂</text>
      ${cells}
    </svg>`;
  }

  if (widgetType === 'timeline') {
    const events = strArg(args, ['events', 'items'], '1556:Січ|1648:Гетьманщина|1991:Незалежність', 0)
      .split('|')
      .map((e) => e.trim())
      .filter(Boolean)
      .slice(0, 5)
      .map((entry) => {
        const ci = entry.indexOf(':');
        return ci > 0
          ? { date: entry.slice(0, ci).trim(), label: entry.slice(ci + 1).trim() }
          : { date: '', label: entry };
      });
    const count = Math.max(1, events.length);
    const padX = count === 1 ? 210 : 78;
    const stepX = count > 1 ? (420 - padX * 2) / (count - 1) : 0;
    const nodesMarkup = events
      .map((ev, idx) => {
        const cx = count === 1 ? 210 : padX + idx * stepX;
        const topLabel = idx % 2 === 0;
        const anchor = count > 2 && idx === 0 ? 'start' : count > 2 && idx === count - 1 ? 'end' : 'middle';
        const tx = anchor === 'start' ? Math.max(12, cx - 32) : anchor === 'end' ? Math.min(404, cx + 32) : cx;
        return `<circle cx="${cx.toFixed(1)}" cy="60" r="6" fill="${p.accent}" stroke="${p.surface}" stroke-width="2" />
          ${ev.date ? `<text x="${tx.toFixed(1)}" y="${topLabel ? 30 : 94}" text-anchor="${anchor}" font-size="10.5" font-weight="800" fill="${p.primaryDark}">${escapeXml(ev.date)}</text>` : ''}
          <text x="${tx.toFixed(1)}" y="${topLabel ? 44 : 80}" text-anchor="${anchor}" font-size="9.5" font-weight="700" fill="${p.text}">${escapeXml(ev.label.slice(0, 22))}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 420 122" width="400" xmlns="http://www.w3.org/2000/svg">
      <line x1="14" y1="60" x2="402" y2="60" stroke="${p.borderHover}" stroke-width="3" stroke-linecap="round" />
      <polygon points="410,60 400,55 400,65" fill="${p.accent}" />
      ${nodesMarkup}
    </svg>`;
  }

  if (widgetType === 'tree') {
    const root = strArg(args, ['root'], 'Поняття', 0);
    const children = strArg(args, ['children', 'nodes'], 'Гілка 1|Гілка 2|Гілка 3', 1)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    const count = Math.max(1, children.length);
    const spacing = 380 / count;
    const branchesMarkup = children
      .map((ch, idx) => {
        const cx = 10 + spacing * idx + spacing / 2;
        const bw = Math.min(98, spacing - 8);
        return `<line x1="200" y1="40" x2="${cx.toFixed(1)}" y2="76" stroke="${p.borderHover}" stroke-width="1.8" />
          <rect x="${(cx - bw / 2).toFixed(1)}" y="76" width="${bw.toFixed(1)}" height="32" rx="7" fill="${p.surfaceAlt}" stroke="${p.borderHover}" stroke-width="1.5" />
          <text x="${cx.toFixed(1)}" y="96" text-anchor="middle" font-size="9.5" font-weight="700" fill="${p.text}">${escapeXml(ch.slice(0, 16))}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 400 122" width="380" xmlns="http://www.w3.org/2000/svg">
      <rect x="110" y="10" width="180" height="30" rx="8" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="2" />
      <text x="200" y="29" text-anchor="middle" font-size="11.5" font-weight="800" fill="${p.hlText}">${escapeXml(root.slice(0, 26))}</text>
      ${branchesMarkup}
    </svg>`;
  }

  if (widgetType === 'cycle_diagram') {
    const title = strArg(args, ['title'], '');
    const nodes = strArg(args, ['nodes', 'items'], 'Етап 1|Етап 2|Етап 3|Етап 4', 0)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
    const coords = [
      { x: 160, y: 24 },
      { x: 256, y: 68 },
      { x: 160, y: 112 },
      { x: 64, y: 68 },
    ];
    const nodesMarkup = nodes
      .map((n, idx) => {
        const c = coords[idx % coords.length];
        return `<rect x="${c.x - 48}" y="${c.y - 13}" width="96" height="26" rx="13" fill="${p.surface}" stroke="${p.accent}" stroke-width="1.6" />
          <text x="${c.x}" y="${c.y + 4}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.text}">${escapeXml(n.slice(0, 16))}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 320 136" width="310" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="160" cy="68" rx="92" ry="42" fill="none" stroke="${p.accent}" stroke-width="2" stroke-dasharray="5 3" />
      ${nodesMarkup}
      ${title ? `<text x="160" y="72" text-anchor="middle" font-size="10" font-weight="800" fill="${p.textMuted}">${escapeXml(title.slice(0, 20))}</text>` : ''}
    </svg>`;
  }

  if (widgetType === 'flow_diagram' || widgetType === 'indented_diagram') {
    const spec = strArg(args, ['spec', 'src', 'text', 'steps'], 'Умова -> Аналіз -> Формула -> Перевірка', 0);
    const graph = parseIndentedDiagram(spec);
    if (graph.nodes.length > 0) {
      const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
      const edgesMarkup = graph.edges
        .map((edge) => {
          const from = nodeMap.get(edge.from);
          const to = nodeMap.get(edge.to);
          if (!from || !to) return '';
          const sameRow = Math.abs(from.y - to.y) < 16;
          const sameCol = Math.abs(from.x - to.x) < 16;
          if (sameRow && to.x < from.x) {
            const x1 = from.x - from.boxW / 2;
            const x2 = to.x + to.boxW / 2;
            return `<line x1="${x1}" y1="${from.y}" x2="${x2}" y2="${to.y}" stroke="${p.accent}" stroke-width="2" />
              <polygon points="${x2},${to.y} ${x2 + 7},${to.y - 4} ${x2 + 7},${to.y + 4}" fill="${p.accent}" />`;
          }
          if (sameCol && to.y > from.y) {
            const y1 = from.y + from.boxH / 2;
            const y2 = to.y - to.boxH / 2;
            return `<line x1="${from.x}" y1="${y1}" x2="${to.x}" y2="${y2}" stroke="${p.accent}" stroke-width="2" />
              <polygon points="${to.x},${y2} ${to.x - 4},${y2 - 7} ${to.x + 4},${y2 - 7}" fill="${p.accent}" />`;
          }
          const x1 = from.x + from.boxW / 2;
          const y1 = from.y;
          const x2 = to.x - to.boxW / 2;
          const y2 = to.y;
          return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.accent}" stroke-width="2" />
            <polygon points="${x2},${y2} ${x2 - 7},${y2 - 4} ${x2 - 7},${y2 + 4}" fill="${p.accent}" />`;
        })
        .join('');
      const nodesMarkup = graph.nodes
        .map((node) => {
          const isRoot = node.depth === 0;
          const fill = isRoot ? p.hlBg : p.surfaceAlt;
          const stroke = isRoot ? p.accent : p.borderHover;
          const lbl = escapeXml(node.label.slice(0, 24));
          const note = node.note ? escapeXml(node.note.slice(0, 22)) : '';
          return `<rect x="${node.x - node.boxW / 2}" y="${node.y - node.boxH / 2}" width="${node.boxW}" height="${node.boxH}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />
            <text x="${node.x}" y="${node.note ? node.y - 2 : node.y + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="${p.text}">${lbl}</text>
            ${note ? `<text x="${node.x}" y="${node.y + 13}" text-anchor="middle" font-size="8.5" font-weight="600" fill="${p.textMuted}">${note}</text>` : ''}`;
        })
        .join('');
      return `<svg viewBox="0 0 ${graph.width} ${graph.height}" width="${Math.min(540, graph.width)}" xmlns="http://www.w3.org/2000/svg">
        ${edgesMarkup}${nodesMarkup}
      </svg>`;
    }
  }

  if (widgetType === 'flow' || widgetType === 'protocol_steps') {
    const raw =
      strArg(args, ['steps', 'items', 'spec', 'src', 'text'], '', 1) ||
      strArg(args, ['steps', 'items', 'spec', 'src', 'text'], '', 0);
    const items = raw
      .split(/\||->|\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (items.length > 0) {
      const boxW = 104;
      const gap = 22;
      const cols = Math.min(4, items.length);
      const rows = Math.ceil(items.length / cols);
      const svgW = Math.max(260, cols * boxW + (cols - 1) * gap + 24);
      const svgH = rows * 56 + (rows - 1) * 18 + 20;
      const boxes = items
        .map((item, idx) => {
          const row = Math.floor(idx / cols);
          const col = idx % cols;
          const x = 12 + col * (boxW + gap);
          const y = 12 + row * 74;
          const arrow =
            idx < items.length - 1 && col < cols - 1
              ? `<line x1="${x + boxW + 2}" y1="${y + 24}" x2="${x + boxW + gap - 5}" y2="${y + 24}" stroke="${p.accent}" stroke-width="2" />
                 <polygon points="${x + boxW + gap - 1},${y + 24} ${x + boxW + gap - 8},${y + 20} ${x + boxW + gap - 8},${y + 28}" fill="${p.accent}" />`
              : '';
          const prefix = widgetType === 'protocol_steps' ? `${idx + 1}. ` : '';
          const text = escapeXml(`${prefix}${item}`.slice(0, 17));
          return `<rect x="${x}" y="${y}" width="${boxW}" height="48" rx="8" fill="${idx === 0 ? p.hlBg : p.surfaceAlt}" stroke="${idx === 0 ? p.accent : p.borderHover}" stroke-width="1.6" />
            <text x="${x + boxW / 2}" y="${y + 28}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.text}">${text}</text>
            ${arrow}`;
        })
        .join('');
      return `<svg viewBox="0 0 ${svgW} ${svgH}" width="${Math.min(480, svgW)}" xmlns="http://www.w3.org/2000/svg">${boxes}</svg>`;
    }
  }

  if (widgetType === 'arg_map' || widgetType === 'mindmap') {
    const root = strArg(args, ['thesis', 'root', 'claim', 'center'], 'Ключова теза', 0);
    const branchLabels: string[] = [];
    if (args.params.evidence) branchLabels.push(strArg(args, ['evidenceLabel'], 'Аргументи'));
    if (args.params.counter) branchLabels.push(strArg(args, ['counterLabel'], 'Контраргумент'));
    if (args.params.conclusion) branchLabels.push(strArg(args, ['conclusionLabel'], 'Висновок'));
    if (branchLabels.length === 0) {
      strArg(args, ['branches', 'nodes'], 'Гілка 1|Гілка 2', 1)
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((b) => branchLabels.push(b.split(':')[0].trim()));
    }
    const items = branchLabels.slice(0, 4);
    const count = Math.max(1, items.length);
    const spacing = 380 / count;
    const branchesSvg = items
      .map((lbl, idx) => {
        const cx = 10 + spacing * idx + spacing / 2;
        const bw = Math.min(104, spacing - 8);
        return `<path d="M 200 42 Q 200 58 ${cx.toFixed(1)} 76" fill="none" stroke="${p.accent}" stroke-width="1.8" />
          <rect x="${(cx - bw / 2).toFixed(1)}" y="76" width="${bw.toFixed(1)}" height="32" rx="7" fill="${p.surfaceAlt}" stroke="${p.borderHover}" stroke-width="1.5" />
          <text x="${cx.toFixed(1)}" y="96" text-anchor="middle" font-size="9.5" font-weight="700" fill="${p.text}">${escapeXml(lbl.slice(0, 16))}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 400 120" width="380" xmlns="http://www.w3.org/2000/svg">
      <rect x="85" y="10" width="230" height="32" rx="9" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="2" />
      <text x="200" y="30" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.hlText}">${escapeXml(root.slice(0, 30))}</text>
      ${branchesSvg}
    </svg>`;
  }

  if (widgetType === 'hotspot_diagram') {
    const themeKind = strArg(args, ['kind', 'theme'], 'cell');
    const rawPoints = strArg(args, ['points'], '105,72,Ядро|176,84,Блок');
    const points = rawPoints
      .split('|')
      .map((chunk) => {
        const c1 = chunk.indexOf(',');
        const c2 = chunk.indexOf(',', c1 + 1);
        if (c1 === -1 || c2 === -1) return null;
        return {
          x: Math.max(16, Math.min(244, Number(chunk.slice(0, c1).trim()) || 130)),
          y: Math.max(16, Math.min(134, Number(chunk.slice(c1 + 1, c2).trim()) || 75)),
        };
      })
      .filter((pt): pt is { x: number; y: number } => pt !== null);
    const baseArt =
      themeKind === 'circuit'
        ? `<rect x="42" y="28" width="176" height="94" rx="10" fill="none" stroke="${p.textMuted}" stroke-width="2.5" />
           <rect x="26" y="55" width="32" height="40" rx="4" fill="${p.surface}" stroke="${p.text}" stroke-width="2" />
           <rect x="108" y="18" width="44" height="20" rx="3" fill="${p.hlBg}" stroke="${p.hlBorder}" stroke-width="2" />
           <circle cx="218" cy="75" r="16" fill="${p.okBg}" stroke="${p.okBorder}" stroke-width="2" />`
        : `<ellipse cx="130" cy="75" rx="102" ry="56" fill="${p.surface}" stroke="${p.textMuted}" stroke-width="2.5" />
           <circle cx="105" cy="72" r="24" fill="${p.hlBg}" stroke="${p.hlBorder}" stroke-width="2" />
           <ellipse cx="176" cy="84" rx="22" ry="12" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="2" />`;
    const pins = points
      .map(
        (pt, idx) =>
          `<circle cx="${pt.x}" cy="${pt.y}" r="10.5" fill="${idx === 0 ? p.accent : p.surface}" stroke="${idx === 0 ? p.accent : p.text}" stroke-width="2" />
           <text x="${pt.x}" y="${pt.y + 3.5}" text-anchor="middle" font-size="10" font-weight="900" fill="${idx === 0 ? p.accentText : p.text}">${idx + 1}</text>`
      )
      .join('');
    return `<svg viewBox="0 0 260 150" width="275" xmlns="http://www.w3.org/2000/svg">${baseArt}${pins}</svg>`;
  }

  return null;
}
