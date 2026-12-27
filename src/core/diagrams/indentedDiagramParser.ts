// Повна реалізація текстового парсера діаграм із відступами та дужками (`->`)
// Детальний план: fix_tech_patch/future_plans/STAGE_5_AUTHOR_STUDIO_AND_TEAM_COOP.md

export interface ParsedDiagramNode {
  id: string;
  label: string;
  note?: string;
  depth: number;
  parentId?: string;
  x: number;
  y: number;
  boxW: number;
  boxH: number;
  labelLines: string[];
  noteLines: string[];
}

export interface ParsedDiagramEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface ParsedDiagramGraph {
  nodes: ParsedDiagramNode[];
  edges: ParsedDiagramEdge[];
  width: number;
  height: number;
  isWrappedChain?: boolean;
}

export function wrapDiagramText(text: string, maxChars: number): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word.length <= maxChars) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
      continue;
    }

    if (current) {
      lines.push(current);
      current = '';
    }
    let idx = 0;
    while (idx < word.length) {
      const hasMore = idx + maxChars - 1 < word.length;
      if (hasMore) {
        lines.push(`${word.slice(idx, idx + maxChars - 1)}-`);
        idx += maxChars - 1;
      } else {
        current = word.slice(idx);
        break;
      }
    }
  }

  if (current) lines.push(current);
  return lines;
}

const extractLabelAndNote = (raw: string): { label: string; note?: string } => {
  const trimmed = raw.trim().replace(/^[-*•]\s*/, '');
  // Match trailing (...) or [...] annotation
  const parenMatch = trimmed.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (parenMatch && parenMatch[1].trim().length > 0) {
    return { label: parenMatch[1].trim(), note: parenMatch[2].trim() };
  }
  const bracketMatch = trimmed.match(/^(.*?)\s*\[([^\[\]]+)\]\s*$/);
  if (bracketMatch && bracketMatch[1].trim().length > 0) {
    return { label: bracketMatch[1].trim(), note: bracketMatch[2].trim() };
  }
  return { label: trimmed };
};

const computeNodeBox = (
  label: string,
  note?: string
): { boxW: number; boxH: number; labelLines: string[]; noteLines: string[] } => {
  const labelLines = wrapDiagramText(label, 18);
  const noteLines = note ? wrapDiagramText(note, 22) : [];
  const longestLabel = labelLines.reduce((m, l) => Math.max(m, l.length), 0);
  const longestNote = noteLines.reduce((m, l) => Math.max(m, l.length), 0);
  const estWidth = Math.max(longestLabel * 7.2 + 24, longestNote * 5.9 + 24, 134);
  const boxW = Math.round(Math.min(188, estWidth));
  const labelH = Math.max(1, labelLines.length) * 14.5;
  const noteH = noteLines.length > 0 ? noteLines.length * 12 + 4 : 0;
  const boxH = Math.round(Math.max(46, labelH + noteH + 16));
  return { boxW, boxH, labelLines, noteLines };
};

/**
 * Parses lightweight text syntax (indentation + `->` / `=>` chains + `(note)` / `[note]` annotations)
 * into positioned graph nodes & edges for responsive SVG diagrams.
 */
export function parseIndentedDiagram(sourceText: string): ParsedDiagramGraph {
  const normalized = (sourceText || '')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n');

  // Support single-line `;` or `|` separators when pasted inside inline widget strings
  const rawLines = normalized.includes('\n')
    ? normalized.split('\n')
    : normalized.split('|');

  const lines = rawLines.filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    return { nodes: [], edges: [], width: 420, height: 140 };
  }

  const rawNodes: Array<{
    id: string;
    label: string;
    note?: string;
    depth: number;
    parentId?: string;
  }> = [];
  const edges: ParsedDiagramEdge[] = [];
  const nodeByKey = new Map<string, string>();

  // Stack of { depth, id } for indented parent resolution
  const indentStack: Array<{ indent: number; id: string; depth: number }> = [];
  let seq = 1;

  const ensureChainNode = (
    rawPart: string,
    depth: number,
    explicitParentId?: string
  ): string => {
    const { label, note } = extractLabelAndNote(rawPart);
    const lookupKey = label.toLowerCase();
    const existingId = nodeByKey.get(lookupKey);
    if (existingId && !explicitParentId) {
      return existingId;
    }
    const id = existingId && explicitParentId ? existingId : `dnode_${seq++}`;
    if (!existingId) {
      nodeByKey.set(lookupKey, id);
      rawNodes.push({ id, label, note, depth, parentId: explicitParentId });
    }
    return id;
  };

  for (const rawLine of lines) {
    const indentMatch = rawLine.match(/^(\s*)/);
    const rawIndent = indentMatch ? indentMatch[1].replace(/\t/g, '  ').length : 0;
    const cleanLine = rawLine.trim();
    if (!cleanLine) continue;

    // Pop stack until strictly smaller indentation
    while (indentStack.length > 0 && indentStack[indentStack.length - 1].indent >= rawIndent) {
      indentStack.pop();
    }
    const parentEntry = indentStack[indentStack.length - 1];
    const baseDepth = parentEntry ? parentEntry.depth + 1 : 0;

    // Split on `->` or `=>` or `→`
    const chainParts = cleanLine
      .split(/\s*(?:->|=>|→)\s*/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (chainParts.length > 1) {
      let prevId = parentEntry?.id;
      chainParts.forEach((part, idx) => {
        const currentDepth = baseDepth + idx;
        const id = ensureChainNode(part, currentDepth, idx === 0 ? prevId : undefined);
        if (prevId && prevId !== id) {
          const edgeKey = `${prevId}->${id}`;
          if (!edges.some((e) => `${e.from}->${e.to}` === edgeKey)) {
            edges.push({ id: `edge_${edges.length + 1}`, from: prevId, to: id });
          }
        }
        if (idx === 0 && !parentEntry) {
          indentStack.push({ indent: rawIndent, id, depth: currentDepth });
        }
        prevId = id;
      });
    } else {
      const { label, note } = extractLabelAndNote(cleanLine);
      const id = `dnode_${seq++}`;
      nodeByKey.set(label.toLowerCase(), id);
      rawNodes.push({
        id,
        label,
        note,
        depth: baseDepth,
        parentId: parentEntry?.id,
      });
      if (parentEntry) {
        edges.push({ id: `edge_${edges.length + 1}`, from: parentEntry.id, to: id });
      }
      indentStack.push({ indent: rawIndent, id, depth: baseDepth });
    }
  }

  // Group nodes by depth column
  const byDepth = new Map<number, typeof rawNodes>();
  let maxDepth = 0;
  for (const node of rawNodes) {
    maxDepth = Math.max(maxDepth, node.depth);
    const list = byDepth.get(node.depth) || [];
    list.push(node);
    byDepth.set(node.depth, list);
  }

  let maxRows = 1;
  byDepth.forEach((list) => {
    maxRows = Math.max(maxRows, list.length);
  });

  const nodeMetrics = new Map<string, ReturnType<typeof computeNodeBox>>();
  let maxBoxW = 134;
  let maxBoxH = 46;
  for (const n of rawNodes) {
    const metrics = computeNodeBox(n.label, n.note);
    nodeMetrics.set(n.id, metrics);
    maxBoxW = Math.max(maxBoxW, metrics.boxW);
    maxBoxH = Math.max(maxBoxH, metrics.boxH);
  }

  const gapX = 34;
  const gapY = 26;
  const padX = 24;
  const padY = 20;

  // Wrap long linear chains (4+ sequential items, no branching) into compact snake rows
  // so they fill frame space naturally with large, readable text instead of becoming tiny horizontal strips.
  const isLinearChain = maxRows === 1 && rawNodes.length >= 4 && edges.length === rawNodes.length - 1;
  if (isLinearChain) {
    const colsPerRow = rawNodes.length === 4 ? 2 : 3;
    const totalRows = Math.ceil(rawNodes.length / colsPerRow);
    const colSpacing = maxBoxW + gapX;
    const rowSpacing = maxBoxH + gapY + 8;

    const width = Math.max(360, padX * 2 + colsPerRow * maxBoxW + (colsPerRow - 1) * gapX);
    const height = Math.max(150, padY * 2 + totalRows * maxBoxH + (totalRows - 1) * (gapY + 8));

    const positioned: ParsedDiagramNode[] = rawNodes.map((n, idx) => {
      const row = Math.floor(idx / colsPerRow);
      const colInRow = idx % colsPerRow;
      // Snake order keeps consecutive arrows short with zero crossings
      const visualCol = row % 2 === 0 ? colInRow : colsPerRow - 1 - colInRow;
      const metrics = nodeMetrics.get(n.id)!;
      return {
        ...n,
        ...metrics,
        x: Math.round(padX + visualCol * colSpacing + maxBoxW / 2),
        y: Math.round(padY + row * rowSpacing + maxBoxH / 2),
      };
    });

    return { nodes: positioned, edges, width, height, isWrappedChain: true };
  }

  const colSpacing = maxBoxW + gapX + 10;
  const rowSpacing = maxBoxH + gapY;

  const width = Math.max(360, padX * 2 + (maxDepth + 1) * maxBoxW + maxDepth * (gapX + 10));
  const height = Math.max(140, padY * 2 + maxRows * maxBoxH + (maxRows - 1) * gapY);

  const positioned: ParsedDiagramNode[] = [];
  byDepth.forEach((list, depth) => {
    const colTotalH = list.length * maxBoxH + (list.length - 1) * gapY;
    const startY = (height - colTotalH) / 2 + maxBoxH / 2;
    list.forEach((n, idx) => {
      const metrics = nodeMetrics.get(n.id)!;
      positioned.push({
        ...n,
        ...metrics,
        x: Math.round(padX + depth * colSpacing + maxBoxW / 2),
        y: Math.round(startY + idx * rowSpacing),
      });
    });
  });

  return { nodes: positioned, edges, width, height, isWrappedChain: false };
}
