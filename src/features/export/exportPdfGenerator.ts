import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import {
  detectAppRuntime,
  saveExportFileAcrossRuntimes,
} from '../../core/runtime/platformBridge';
import {
  MeasuredPdfBlock,
  PdfHtmlSection,
  groupPdfSlicesIntoRenderBatches,
  planSafePdfPageSlices,
  resolvePdfRenderProfile,
  splitExportBodyIntoSections,
  splitOversizedSectionHtml,
} from './pdfPaginationPlanner';
import { sanitizeExportCss, sanitizeExportHtml } from '../../utils/sanitizeExportHtml';

export interface PdfExportProgressInfo {
  currentSection: number;
  totalSections: number;
  pagesRendered: number;
  label?: string;
}

export interface PdfExportOptions {
  onProgress?: (info: PdfExportProgressInfo) => void;
}

function extractStyleAndBodyFromHtml(html: string): {
  css: string;
  bodyHtml: string;
  isActiveTheme: boolean;
} {
  const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const isActiveTheme = /data-export-theme=["']active["']/i.test(html);
  return {
    css: styleMatch ? styleMatch[1] : '',
    bodyHtml: bodyMatch ? bodyMatch[1] : html,
    isActiveTheme,
  };
}

function parseRgbColorToTuple(
  rgbString: string,
  fallback: [number, number, number]
): [number, number, number] {
  const m = rgbString.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (m) {
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  }
  const hex = rgbString.trim().match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return fallback;
}

function releaseCanvasBuffer(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // Ignore detached canvas cleanup errors
  }
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function waitForEmbeddedImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  if (imgs.length === 0) return;
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        window.setTimeout(done, 1500);
      });
    })
  );
}

function measurePdfLayoutGeometry(rootEl: HTMLElement): {
  totalHeightPx: number;
  forcedBreakYs: number[];
  blocks: MeasuredPdfBlock[];
} {
  const rootRect = rootEl.getBoundingClientRect();
  const rootTop = rootRect.top;
  const totalHeightPx = Math.max(rootEl.scrollHeight, Math.ceil(rootRect.height));

  const forcedSelectors = '.export-chapter--break, .export-answer-appendix';
  const forcedBreakYs = Array.from(rootEl.querySelectorAll<HTMLElement>(forcedSelectors))
    .map((el) => Math.round(el.getBoundingClientRect().top - rootTop))
    .filter((y) => y > 32);

  const blocks: MeasuredPdfBlock[] = [];
  const pushElements = (selector: string, priority: MeasuredPdfBlock['priority']) => {
    rootEl.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      const r = el.getBoundingClientRect();
      const top = r.top - rootTop;
      const bottom = r.bottom - rootTop;
      if (bottom > top + 2) {
        blocks.push({ top, bottom, priority });
      }
    });
  };

  pushElements(
    '.export-doc-header, .export-toc, .export-step, .export-layer-group, .export-layer-window, .export-svg-box, .export-storyboard-card, .export-option-card, .export-canvas-frame, .export-formula-box, .export-code-block, .export-student-appendix, .export-callout, tr',
    'card'
  );
  pushElements('p, li, .export-math-block, .export-table', 'item');
  pushElements('h1, h2, h3, h4, .export-step-tag, .export-layer-title', 'heading');

  return { totalHeightPx, forcedBreakYs, blocks };
}

function stampPdfFooter(
  footerCanvas: HTMLCanvasElement,
  pageNumber: number,
  totalPages: number,
  widthPx: number,
  textColor: string,
  bgColor: string,
  fontFamily: string
): string {
  const heightPx = 34;
  if (footerCanvas.width !== widthPx || footerCanvas.height !== heightPx) {
    footerCanvas.width = widthPx;
    footerCanvas.height = heightPx;
  }
  const ctx = footerCanvas.getContext('2d');
  if (ctx) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.fillStyle = textColor;
    ctx.globalAlpha = 0.72;
    ctx.font = `600 18px ${fontFamily}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Сторінка ${pageNumber} з ${totalPages}`, widthPx - 8, heightPx / 2);
  }
  return footerCanvas.toDataURL('image/png');
}

async function captureBatchWithFallback(
  viewportEl: HTMLElement,
  containerWidthPx: number,
  batchHeightCss: number,
  renderScale: number,
  pageBgColor: string
): Promise<HTMLCanvasElement> {
  try {
    return await html2canvas(viewportEl, {
      scale: renderScale,
      useCORS: false,
      allowTaint: false,
      backgroundColor: pageBgColor,
      logging: false,
      width: containerWidthPx,
      height: batchHeightCss,
      windowWidth: containerWidthPx,
      imageTimeout: 4000,
    });
  } catch (firstErr) {
    if (renderScale <= 1) {
      throw firstErr;
    }
    await waitMs(40);
    return html2canvas(viewportEl, {
      scale: 1,
      useCORS: false,
      allowTaint: false,
      backgroundColor: pageBgColor,
      logging: false,
      width: containerWidthPx,
      height: batchHeightCss,
      windowWidth: containerWidthPx,
      imageTimeout: 4000,
    });
  }
}

/**
 * Generates a downloadable multi-page A4 PDF directly in Web / Tauri (Linux, Windows, macOS) /
 * Neutralino / Android. Renders strictly one chapter (or step sub-chunk) at a time and eagerly
 * releases offscreen Cairo/Canvas backing stores to avoid OOM crashes on large multi-chapter books.
 */
export async function exportHtmlToPdfDownload(
  standaloneHtml: string,
  filename: string,
  options?: PdfExportOptions
): Promise<Uint8Array> {
  if (typeof document === 'undefined') {
    throw new Error('PDF rendering requires a browser DOM environment.');
  }

  const { css, bodyHtml, isActiveTheme } = extractStyleAndBodyFromHtml(standaloneHtml);
  const containerWidthPx = 794; // A4 width at 96 DPI

  const sanitizedCss = sanitizeExportCss(
    css
      .replace(/:root\s*\{/g, '.pdf-export-root {')
      .replace(/\bbody\s*\{/g, '.pdf-export-root {')
      .replace(/@page\s*\{[\s\S]*?\}/g, '')
      .replace(/@media print\s*\{[\s\S]*$/g, '')
  );

  const rawSections = splitExportBodyIntoSections(bodyHtml);
  const runtime = detectAppRuntime();
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const profile = resolvePdfRenderProfile(runtime, userAgent, rawSections.length);

  // Expand oversized chapters into step-bounded sub-chunks so html2canvas stays lightweight
  const renderQueue: PdfHtmlSection[] = [];
  for (const sec of rawSections) {
    const subChunks = splitOversizedSectionHtml(sec.html, profile.maxStepsPerSubChunk);
    subChunks.forEach((chunk, idx) => {
      renderQueue.push({
        html: chunk.html,
        forceBreakBefore: idx === 0 && sec.forceBreakBefore,
        label: sec.label,
      });
    });
  }

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-9999px';
  host.style.top = '0';
  host.style.width = `${containerWidthPx}px`;
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';

  host.innerHTML = `<style>
    ${sanitizedCss}
    .pdf-export-viewport {
      width: ${containerWidthPx}px !important;
      overflow: hidden !important;
      position: relative !important;
    }
    .pdf-export-root {
      width: ${containerWidthPx}px !important;
      max-width: ${containerWidthPx}px !important;
      margin: 0 !important;
      padding: 18px 28px 22px !important;
      box-sizing: border-box !important;
    }
    .pdf-export-root .export-chapter--break {
      break-before: auto !important;
      page-break-before: auto !important;
      margin-top: 0 !important;
    }
    .pdf-export-root img { max-width: 100%; height: auto; }
  </style><div class="pdf-export-viewport"><div class="pdf-export-root"></div></div>`;

  document.body.appendChild(host);

  const reusablePageCanvas = document.createElement('canvas');
  const reusableFooterCanvas = document.createElement('canvas');

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready.catch(() => {});
    }

    const viewportEl = (host.querySelector('.pdf-export-viewport') as HTMLElement) || host;
    const rootEl = (host.querySelector('.pdf-export-root') as HTMLElement) || host;

    const rootComputed = window.getComputedStyle(rootEl);
    const pageBgColor = isActiveTheme
      ? rootComputed.backgroundColor || '#ffffff'
      : '#ffffff';
    const pageTextColor = rootComputed.color || '#0f172a';
    const pageFontFamily = rootComputed.fontFamily || "'Noto Sans', sans-serif";
    const bgTuple = parseRgbColorToTuple(pageBgColor, [255, 255, 255]);
    viewportEl.style.background = pageBgColor;

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const marginSideMm = 9;
    const marginTopMm = 9;
    const footerReserveMm = 6;
    const marginBottomMm = 8 + footerReserveMm;
    const printableWidthMm = pageWidthMm - marginSideMm * 2;
    const printableHeightMm = pageHeightMm - marginTopMm - marginBottomMm;
    const cssPxPerMm = containerWidthPx / printableWidthMm;
    const pageContentHeightPx = Math.floor(printableHeightMm * cssPxPerMm);

    let pagesRendered = 0;

    for (let sIdx = 0; sIdx < renderQueue.length; sIdx++) {
      const section = renderQueue[sIdx];
      options?.onProgress?.({
        currentSection: sIdx + 1,
        totalSections: renderQueue.length,
        pagesRendered,
        label: section.label,
      });

      rootEl.style.marginTop = '0px';
      viewportEl.style.height = 'auto';
      rootEl.innerHTML = sanitizeExportHtml(section.html);

      await waitForEmbeddedImages(rootEl);
      await waitMs(profile.yieldMs);

      const { totalHeightPx, forcedBreakYs, blocks } = measurePdfLayoutGeometry(rootEl);
      if (totalHeightPx <= 2) {
        rootEl.replaceChildren();
        continue;
      }

      const slices = planSafePdfPageSlices({
        totalHeightPx,
        pageContentHeightPx,
        forcedBreakYs,
        blocks,
      });

      const batches = groupPdfSlicesIntoRenderBatches(slices, profile.maxBatchHeightPx);

      for (const batch of batches) {
        const batchHeightCss = Math.max(1, Math.ceil(batch.endY - batch.startY));
        viewportEl.style.height = `${batchHeightCss}px`;
        rootEl.style.marginTop = `${-batch.startY}px`;

        await waitMs(profile.isConstrainedRuntime ? 16 : 8);

        let batchCanvas: HTMLCanvasElement | null = null;
        try {
          batchCanvas = await captureBatchWithFallback(
            viewportEl,
            containerWidthPx,
            batchHeightCss,
            profile.renderScale,
            pageBgColor
          );

          const actualScale = batchCanvas.width / containerWidthPx;

          for (const slice of batch.slices) {
            const localTopPx = Math.max(0, Math.round((slice.startY - batch.startY) * actualScale));
            const localBottomPx = Math.min(
              batchCanvas.height,
              Math.round((slice.endY - batch.startY) * actualScale)
            );
            const sliceCanvasH = Math.max(2, localBottomPx - localTopPx);

            if (
              reusablePageCanvas.width !== batchCanvas.width ||
              reusablePageCanvas.height !== sliceCanvasH
            ) {
              reusablePageCanvas.width = batchCanvas.width;
              reusablePageCanvas.height = sliceCanvasH;
            }
            const ctx = reusablePageCanvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = pageBgColor;
              ctx.fillRect(0, 0, reusablePageCanvas.width, sliceCanvasH);
              ctx.drawImage(
                batchCanvas,
                0,
                localTopPx,
                batchCanvas.width,
                sliceCanvasH,
                0,
                0,
                batchCanvas.width,
                sliceCanvasH
              );
            }

            const imgData = reusablePageCanvas.toDataURL('image/jpeg', profile.jpegQuality);
            const renderedHeightMm = (sliceCanvasH / reusablePageCanvas.width) * printableWidthMm;

            if (pagesRendered > 0) {
              pdf.addPage();
            }
            pdf.setFillColor(bgTuple[0], bgTuple[1], bgTuple[2]);
            pdf.rect(0, 0, pageWidthMm, pageHeightMm, 'F');

            pdf.addImage(
              imgData,
              'JPEG',
              marginSideMm,
              marginTopMm,
              printableWidthMm,
              Math.min(printableHeightMm, renderedHeightMm),
              undefined,
              'FAST'
            );

            pagesRendered += 1;
          }
        } finally {
          releaseCanvasBuffer(batchCanvas);
          batchCanvas = null;
        }
      }

      // Immediately release section DOM, SVG trees, and decoded images before moving on
      rootEl.replaceChildren();
      viewportEl.style.height = '1px';
      await waitMs(profile.yieldMs);
    }

    // Stamp page numbers across all rendered pages using a single reused footer canvas
    const totalPages = Math.max(1, pagesRendered);
    const footerWidthPx = Math.round(containerWidthPx * Math.min(1.5, profile.renderScale));
    for (let p = 1; p <= totalPages; p++) {
      pdf.setPage(p);
      const footerUrl = stampPdfFooter(
        reusableFooterCanvas,
        p,
        totalPages,
        footerWidthPx,
        pageTextColor,
        pageBgColor,
        pageFontFamily
      );
      pdf.addImage(
        footerUrl,
        'PNG',
        marginSideMm,
        pageHeightMm - footerReserveMm - 2.5,
        printableWidthMm,
        4.6,
        undefined,
        'FAST'
      );
    }

    const arrayBuffer = pdf.output('arraybuffer');
    const bytes = new Uint8Array(arrayBuffer);
    const finalName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
    await saveExportFileAcrossRuntimes(finalName, bytes, 'application/pdf');
    return bytes;
  } finally {
    releaseCanvasBuffer(reusablePageCanvas);
    releaseCanvasBuffer(reusableFooterCanvas);
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
