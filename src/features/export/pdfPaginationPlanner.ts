export interface MeasuredPdfBlock {
  top: number;
  bottom: number;
  priority: 'card' | 'item' | 'heading';
}

export interface PdfSliceRange {
  startY: number;
  endY: number;
}

export interface PlanPdfSlicesInput {
  totalHeightPx: number;
  pageContentHeightPx: number;
  forcedBreakYs?: number[];
  blocks?: MeasuredPdfBlock[];
}

/**
 * Computes exact A4 vertical slice boundaries (CSS pixels) so cards, quiz options,
 * formulas, diagrams, and text lines are never sliced across PDF page edges.
 */
export function planSafePdfPageSlices({
  totalHeightPx,
  pageContentHeightPx,
  forcedBreakYs = [],
  blocks = [],
}: PlanPdfSlicesInput): PdfSliceRange[] {
  const safeTotal = Math.max(1, Math.ceil(totalHeightPx));
  const safePageH = Math.max(120, Math.floor(pageContentHeightPx));
  const minUsefulPx = Math.max(48, Math.floor(safePageH * 0.14));

  const sortedForced = Array.from(
    new Set(
      forcedBreakYs
        .map((y) => Math.floor(y))
        .filter((y) => y > 0 && y < safeTotal)
    )
  ).sort((a, b) => a - b);

  const normalizedBlocks = blocks
    .filter((b) => Number.isFinite(b.top) && Number.isFinite(b.bottom) && b.bottom > b.top)
    .map((b) => ({
      top: Math.max(0, b.top),
      bottom: Math.min(safeTotal, b.bottom),
      priority: b.priority,
    }))
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom);

  const cards = normalizedBlocks.filter((b) => b.priority === 'card');
  const items = normalizedBlocks.filter((b) => b.priority === 'item');
  const headings = normalizedBlocks.filter((b) => b.priority === 'heading');

  const slices: PdfSliceRange[] = [];
  let currentY = 0;

  while (currentY < safeTotal - 1) {
    const idealEnd = Math.min(safeTotal, currentY + safePageH);
    if (idealEnd >= safeTotal - 1) {
      slices.push({ startY: currentY, endY: safeTotal });
      break;
    }

    // 1. Respect explicit chapter/appendix page breaks inside this page window
    const forced = sortedForced.find((y) => y > currentY + minUsefulPx && y <= idealEnd);
    if (forced !== undefined) {
      slices.push({ startY: currentY, endY: forced });
      currentY = forced;
      continue;
    }

    let candidateY = idealEnd;

    // 2. Avoid splitting indivisible cards when they fit comfortably on one page
    const straddlingCards = cards.filter((b) => b.top < candidateY && b.bottom > candidateY);
    let resolvedByCard = false;

    for (const card of straddlingCards) {
      const cardHeight = card.bottom - card.top;
      if (cardHeight <= safePageH * 0.94 && card.top > currentY + minUsefulPx) {
        candidateY = Math.floor(card.top) - 4;
        resolvedByCard = true;
        break;
      }
    }

    // 3. If a giant card spans >1 page (or started near top of page), split cleanly between inner items
    if (!resolvedByCard) {
      const straddlingItems = items.filter((b) => b.top < candidateY && b.bottom > candidateY);
      const safeItem = straddlingItems.find(
        (it) => it.top > currentY + minUsefulPx && it.bottom - it.top <= safePageH * 0.88
      );
      if (safeItem) {
        candidateY = Math.floor(safeItem.top) - 3;
      } else {
        // Fallback to any straddling heading or item even if tall
        const straddlingHeading = headings.find(
          (h) => h.top < candidateY && h.bottom > candidateY && h.top > currentY + minUsefulPx
        );
        if (straddlingHeading) {
          candidateY = Math.floor(straddlingHeading.top) - 4;
        }
      }
    }

    // 4. Prevent orphaned section/chapter headings sitting right above a page cut
    for (const h of headings) {
      if (
        h.top > currentY + minUsefulPx &&
        h.bottom <= candidateY &&
        candidateY - h.bottom < 48
      ) {
        candidateY = Math.floor(h.top) - 4;
        break;
      }
    }

    const nextY = Math.min(safeTotal, Math.max(currentY + minUsefulPx, candidateY));
    slices.push({ startY: currentY, endY: nextY });
    currentY = nextY;
  }

  return slices;
}

/**
 * Groups consecutive PDF pages into bounded CSS-height capture batches so html2canvas
 * never hits browser max-canvas-height limits on large multi-chapter books.
 */
export function groupPdfSlicesIntoRenderBatches(
  slices: PdfSliceRange[],
  maxBatchHeightPx = 4200
): Array<{ startY: number; endY: number; slices: PdfSliceRange[] }> {
  if (slices.length === 0) return [];
  const batches: Array<{ startY: number; endY: number; slices: PdfSliceRange[] }> = [];
  let currentBatch: PdfSliceRange[] = [];
  let batchStart = slices[0].startY;

  for (const sl of slices) {
    if (currentBatch.length > 0 && sl.endY - batchStart > maxBatchHeightPx) {
      batches.push({
        startY: batchStart,
        endY: currentBatch[currentBatch.length - 1].endY,
        slices: currentBatch,
      });
      currentBatch = [sl];
      batchStart = sl.startY;
    } else {
      currentBatch.push(sl);
    }
  }

  if (currentBatch.length > 0) {
    batches.push({
      startY: batchStart,
      endY: currentBatch[currentBatch.length - 1].endY,
      slices: currentBatch,
    });
  }

  return batches;
}

export interface PdfRenderProfile {
  renderScale: number;
  maxBatchHeightPx: number;
  jpegQuality: number;
  yieldMs: number;
  /** Maximum top-level `.export-step` items mounted simultaneously in one DOM pass for giant chapters. */
  maxStepsPerSubChunk: number;
  isConstrainedRuntime: boolean;
}

/**
 * Selects conservative canvas dimensions and yield intervals on Linux WebKitGTK (Tauri AppImage
 * with software Cairo rendering) and mobile Android WebViews to avoid OOM/SIGKILL crashes.
 */
export function resolvePdfRenderProfile(
  runtime: 'tauri' | 'neutralino' | 'android' | 'web',
  userAgent = '',
  totalEstimatedSections = 1
): PdfRenderProfile {
  const isLinuxWebKit =
    (runtime === 'tauri' || runtime === 'neutralino') && /Linux/i.test(userAgent);
  const isMobile = runtime === 'android' || /Android|iPhone|iPad|Mobile/i.test(userAgent);
  const isLargeBook = totalEstimatedSections >= 8;

  if (isLinuxWebKit || isMobile) {
    return {
      renderScale: isLargeBook ? 1.25 : 1.5,
      maxBatchHeightPx: 1800,
      jpegQuality: 0.84,
      yieldMs: 28,
      maxStepsPerSubChunk: 6,
      isConstrainedRuntime: true,
    };
  }

  return {
    renderScale: isLargeBook ? 1.5 : 2,
    maxBatchHeightPx: 2600,
    jpegQuality: 0.88,
    yieldMs: 12,
    maxStepsPerSubChunk: 10,
    isConstrainedRuntime: false,
  };
}

export interface PdfHtmlSection {
  html: string;
  forceBreakBefore: boolean;
  label?: string;
}

/**
 * Splits a standalone export document body into independent sections (cover/TOC, each chapter,
 * answer appendix) so html2canvas only clones and paints one small DOM subtree at a time.
 */
export function splitExportBodyIntoSections(bodyHtml: string): PdfHtmlSection[] {
  const trimmed = bodyHtml.trim();
  if (!trimmed) return [];

  if (typeof DOMParser === 'undefined') {
    return [{ html: trimmed, forceBreakBefore: false }];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<body>${trimmed}</body>`, 'text/html');
  const children = Array.from(doc.body.children) as HTMLElement[];

  if (children.length <= 1) {
    return [{ html: trimmed, forceBreakBefore: false }];
  }

  const sections: PdfHtmlSection[] = [];
  let pendingFrontMatterHtml: string[] = [];

  const flushFrontMatter = () => {
    if (pendingFrontMatterHtml.length > 0) {
      sections.push({
        html: pendingFrontMatterHtml.join('\n'),
        forceBreakBefore: false,
        label: 'Обкладинка та зміст',
      });
      pendingFrontMatterHtml = [];
    }
  };

  for (const el of children) {
    const isChapter = el.classList.contains('export-chapter');
    const isAppendix = el.classList.contains('export-answer-appendix');
    const forceBreakBefore =
      el.classList.contains('export-chapter--break') || isAppendix;

    if (!isChapter && !isAppendix) {
      pendingFrontMatterHtml.push(el.outerHTML);
      continue;
    }

    flushFrontMatter();

    const headingText = el.querySelector('h2, h3, h1')?.textContent?.trim();
    sections.push({
      html: el.outerHTML,
      forceBreakBefore: sections.length > 0 && forceBreakBefore,
      label: headingText || (isAppendix ? 'Ключ відповідей' : undefined),
    });
  }

  flushFrontMatter();

  return sections.length > 0 ? sections : [{ html: trimmed, forceBreakBefore: false }];
}

/**
 * Breaks an oversized chapter element into smaller DOM chunks grouped by `.export-step`
 * so html2canvas never traverses or clones dozens of SVG-heavy steps in one pass.
 */
export function splitOversizedSectionHtml(
  sectionHtml: string,
  maxStepsPerChunk = 8
): PdfHtmlSection[] {
  if (typeof DOMParser === 'undefined' || maxStepsPerChunk <= 0) {
    return [{ html: sectionHtml, forceBreakBefore: false }];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<body>${sectionHtml}</body>`, 'text/html');
  const root = doc.body.firstElementChild as HTMLElement | null;
  if (!root || !root.classList.contains('export-chapter')) {
    return [{ html: sectionHtml, forceBreakBefore: false }];
  }

  const directChildren = Array.from(root.children) as HTMLElement[];
  const stepChildren = directChildren.filter((el) => el.classList.contains('export-step'));
  if (stepChildren.length <= maxStepsPerChunk) {
    return [{ html: sectionHtml, forceBreakBefore: false }];
  }

  const chunks: PdfHtmlSection[] = [];
  const openTagName = root.tagName.toLowerCase();
  const cls = root.className.replace(/\bexport-chapter--break\b/g, '').trim();
  const wrapChunk = (innerHtml: string) =>
    `<${openTagName} class="${cls}">${innerHtml}</${openTagName}>`;

  let bucket: string[] = [];
  let stepsInBucket = 0;

  for (const child of directChildren) {
    const isStep = child.classList.contains('export-step');
    if (isStep && stepsInBucket >= maxStepsPerChunk && bucket.length > 0) {
      chunks.push({ html: wrapChunk(bucket.join('\n')), forceBreakBefore: false });
      bucket = [];
      stepsInBucket = 0;
    }
    bucket.push(child.outerHTML);
    if (isStep) stepsInBucket += 1;
  }

  if (bucket.length > 0) {
    chunks.push({ html: wrapChunk(bucket.join('\n')), forceBreakBefore: false });
  }

  return chunks.length > 0 ? chunks : [{ html: sectionHtml, forceBreakBefore: false }];
}

