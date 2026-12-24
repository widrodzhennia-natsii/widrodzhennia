import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import { saveExportFileAcrossRuntimes } from '../../core/runtime/platformBridge';
import {
  MeasuredPdfBlock,
  groupPdfSlicesIntoRenderBatches,
  planSafePdfPageSlices,
} from './pdfPaginationPlanner';
import { sanitizeExportCss, sanitizeExportHtml } from '../../utils/sanitizeExportHtml';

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

function parseRgbColorToTuple(rgbString: string, fallback: [number, number, number]): [number, number, number] {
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

async function waitForEmbeddedImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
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

function renderPdfFooterDataUrl(
  pageNumber: number,
  totalPages: number,
  widthPx: number,
  textColor: string,
  bgColor: string,
  fontFamily: string
): string {
  const heightPx = 34;
  const c = document.createElement('canvas');
  c.width = widthPx;
  c.height = heightPx;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.fillStyle = textColor;
    ctx.globalAlpha = 0.72;
    ctx.font = `600 18px ${fontFamily}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Сторінка ${pageNumber} з ${totalPages}`, widthPx - 8, heightPx / 2);
  }
  return c.toDataURL('image/png');
}

/**
 * Generates a real downloadable multi-page A4 PDF binary directly in browser / Tauri / Neutralino / Android
 * with DOM-aware non-splitting pagination, active-theme or B&W styling, Ukrainian Cyrillic, SVG diagrams, and snapshots.
 */
export async function exportHtmlToPdfDownload(
  standaloneHtml: string,
  filename: string
): Promise<Uint8Array> {
  if (typeof document === 'undefined') {
    throw new Error('PDF rendering requires a browser DOM environment.');
  }

  const { css, bodyHtml, isActiveTheme } = extractStyleAndBodyFromHtml(standaloneHtml);
  const containerWidthPx = 794; // A4 width at 96 DPI

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-12000px';
  host.style.top = '0';
  host.style.width = `${containerWidthPx}px`;
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';

  const sanitizedCss = sanitizeExportCss(
    css
      .replace(/:root\s*\{/g, '.pdf-export-root {')
      .replace(/\bbody\s*\{/g, '.pdf-export-root {')
      .replace(/@page\s*\{[\s\S]*?\}/g, '')
      .replace(/@media print\s*\{[\s\S]*$/g, '')
  );
  const safeBodyHtml = sanitizeExportHtml(bodyHtml);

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
      padding: 20px 28px 28px !important;
      box-sizing: border-box !important;
    }
    .pdf-export-root img { max-width: 100%; height: auto; }
  </style><div class="pdf-export-viewport"><div class="pdf-export-root">${safeBodyHtml}</div></div>`;

  document.body.appendChild(host);

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready.catch(() => {});
    }

    const viewportEl = (host.querySelector('.pdf-export-viewport') as HTMLElement) || host;
    const rootEl = (host.querySelector('.pdf-export-root') as HTMLElement) || host;

    await waitForEmbeddedImages(rootEl);
    await new Promise((resolve) => window.setTimeout(resolve, 60));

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

    // 1 mm in CSS pixels given containerWidthPx mapped to printableWidthMm
    const cssPxPerMm = containerWidthPx / printableWidthMm;
    const pageContentHeightPx = Math.floor(printableHeightMm * cssPxPerMm);

    const { totalHeightPx, forcedBreakYs, blocks } = measurePdfLayoutGeometry(rootEl);
    const slices = planSafePdfPageSlices({
      totalHeightPx,
      pageContentHeightPx,
      forcedBreakYs,
      blocks,
    });

    const batches = groupPdfSlicesIntoRenderBatches(slices, 4000);
    const renderScale = 2;
    let pageIdx = 0;

    for (const batch of batches) {
      const batchHeightCss = Math.max(1, Math.ceil(batch.endY - batch.startY));
      viewportEl.style.height = `${batchHeightCss}px`;
      rootEl.style.marginTop = `${-batch.startY}px`;

      await new Promise((resolve) => window.setTimeout(resolve, 16));

      const batchCanvas = await html2canvas(viewportEl, {
        scale: renderScale,
        useCORS: true,
        backgroundColor: pageBgColor,
        logging: false,
        width: containerWidthPx,
        height: batchHeightCss,
        windowWidth: containerWidthPx,
      });

      const actualScale = batchCanvas.width / containerWidthPx;

      for (const slice of batch.slices) {
        const localTopPx = Math.max(0, Math.round((slice.startY - batch.startY) * actualScale));
        const localBottomPx = Math.min(
          batchCanvas.height,
          Math.round((slice.endY - batch.startY) * actualScale)
        );
        const sliceCanvasH = Math.max(2, localBottomPx - localTopPx);

        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = batchCanvas.width;
        pageCanvas.height = sliceCanvasH;
        const ctx = pageCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = pageBgColor;
          ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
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

        const imgData = pageCanvas.toDataURL('image/jpeg', 0.93);
        const renderedHeightMm = (sliceCanvasH / pageCanvas.width) * printableWidthMm;

        if (pageIdx > 0) {
          pdf.addPage();
        }
        // Fill full A4 page with active/B&W background so margins look native
        pdf.setFillColor(bgTuple[0], bgTuple[1], bgTuple[2]);
        pdf.rect(0, 0, pageWidthMm, pageHeightMm, 'F');

        pdf.addImage(
          imgData,
          'JPEG',
          marginSideMm,
          marginTopMm,
          printableWidthMm,
          Math.min(printableHeightMm, renderedHeightMm)
        );

        const footerUrl = renderPdfFooterDataUrl(
          pageIdx + 1,
          slices.length,
          batchCanvas.width,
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
          4.6
        );

        pageIdx += 1;
      }
    }

    const arrayBuffer = pdf.output('arraybuffer');
    const bytes = new Uint8Array(arrayBuffer);
    const finalName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
    await saveExportFileAcrossRuntimes(finalName, bytes, 'application/pdf');
    return bytes;
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
