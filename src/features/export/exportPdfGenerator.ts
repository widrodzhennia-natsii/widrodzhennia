import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import { saveExportFileAcrossRuntimes } from '../../core/runtime/platformBridge';

function extractBodyAndCssFromStandaloneHtml(html: string): { css: string; bodyHtml: string } {
  const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const css = styleMatch ? styleMatch[1] : '';
  const bodyHtml = bodyMatch ? bodyMatch[1] : html;
  return { css, bodyHtml };
}

/**
 * Generates a real downloadable multi-page A4 PDF binary directly in browser / Tauri / Neutralino / Android
 * with full Ukrainian Cyrillic, tables, SVG diagrams, and embedded sandbox canvas snapshots.
 */
export async function exportHtmlToPdfDownload(
  standaloneHtml: string,
  filename: string
): Promise<Uint8Array> {
  if (typeof document === 'undefined') {
    throw new Error('PDF rendering requires a browser DOM environment.');
  }

  const { css, bodyHtml } = extractBodyAndCssFromStandaloneHtml(standaloneHtml);
  const containerWidthPx = 794; // A4 width at 96 DPI

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = `${containerWidthPx}px`;
  host.style.background = '#ffffff';
  host.style.color = '#1e293b';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';

  const sanitizedCss = css
    .replace(/\bbody\s*\{/g, '.pdf-export-root {')
    .replace(/@page\s*\{[\s\S]*?\}/g, '')
    .replace(/@media print\s*\{[\s\S]*?\}/g, '');

  host.innerHTML = `<style>
    ${sanitizedCss}
    .pdf-export-root {
      width: ${containerWidthPx}px !important;
      max-width: ${containerWidthPx}px !important;
      margin: 0 !important;
      padding: 26px 32px 36px !important;
      background: #ffffff !important;
      color: #1e293b !important;
      box-sizing: border-box !important;
    }
    .pdf-export-root img { max-width: 100%; height: auto; }
  </style><div class="pdf-export-root">${bodyHtml}</div>`;

  document.body.appendChild(host);

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready.catch(() => {});
    }

    const rootEl = (host.querySelector('.pdf-export-root') as HTMLElement) || host;

    // Wait briefly so data-URI images and SVG frames paint cleanly
    await new Promise((resolve) => window.setTimeout(resolve, 80));

    const canvas = await html2canvas(rootEl, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: containerWidthPx,
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const marginMm = 10;
    const printableWidthMm = pageWidthMm - marginMm * 2;
    const printableHeightMm = pageHeightMm - marginMm * 2;

    const pxPerMm = canvas.width / printableWidthMm;
    const sliceHeightPx = Math.max(200, Math.floor(printableHeightMm * pxPerMm));

    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < canvas.height) {
      const currentSliceHeightPx = Math.min(sliceHeightPx, canvas.height - offsetY);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = currentSliceHeightPx;
      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          offsetY,
          canvas.width,
          currentSliceHeightPx,
          0,
          0,
          canvas.width,
          currentSliceHeightPx
        );
      }

      const imgData = pageCanvas.toDataURL('image/jpeg', 0.92);
      const renderedHeightMm = (currentSliceHeightPx / canvas.width) * printableWidthMm;

      if (pageIndex > 0) {
        pdf.addPage();
      }
      pdf.addImage(imgData, 'JPEG', marginMm, marginMm, printableWidthMm, renderedHeightMm);

      offsetY += currentSliceHeightPx;
      pageIndex += 1;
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
