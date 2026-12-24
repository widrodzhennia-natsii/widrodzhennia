import { strToU8, zipSync, Zippable } from 'fflate';
import { saveExportFileAcrossRuntimes } from '../../core/runtime/platformBridge';
import {
  ExportBookInput,
  ExportLessonEntry,
  LessonBookExportOptions,
  buildBookChapterFragments,
  buildLessonBodyFragment,
  resolvePaletteFromExportOptions,
} from './lessonBookExporter';
import { escapeHtml } from './exportRichTextUnroller';
import { buildExportDocumentCss } from './exportThemeStyles';
import {
  type SolutionNotebookExportInput,
  buildSolutionNotebookChapterFragments,
} from './solutionNotebookExporter';

interface ExtractedEpubImage {
  id: string;
  href: string;
  mediaType: string;
  bytes: Uint8Array;
}

interface EpubChapterDoc {
  id: string;
  href: string;
  title: string;
  xhtml: string;
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '');
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(clean, 'base64'));
  }
  return new Uint8Array(0);
}

/**
 * Extracts inline base64 data-URI images into real EPUB ZIP assets and rewrites
 * HTML fragments into strict valid XHTML5 (safe void tags, XML entities, SVG namespace).
 */
function sanitizeFragmentForXhtml(
  rawHtml: string,
  extractedImages: ExtractedEpubImage[],
  imageCounterRef: { count: number }
): string {
  // 0. Strip XML-disallowed ASCII control characters
  let html = rawHtml.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

  // 1. Replace embedded base64 images with relative OEBPS/images/fig_N.* references
  html = html.replace(
    /src=(["'])data:image\/(png|jpeg|jpg|webp|gif);base64,([^"']+)\1/gi,
    (_m, _q, rawExt: string, b64: string) => {
      imageCounterRef.count += 1;
      const ext = rawExt.toLowerCase() === 'jpg' ? 'jpeg' : rawExt.toLowerCase();
      const fileExt = ext === 'jpeg' ? 'jpg' : ext;
      const href = `images/fig_${imageCounterRef.count}.${fileExt}`;
      extractedImages.push({
        id: `img_${imageCounterRef.count}`,
        href,
        mediaType: `image/${ext}`,
        bytes: decodeBase64ToBytes(b64),
      });
      return `src="../${href}"`;
    }
  );

  // 2. Ensure <svg> blocks declare XHTML SVG namespace
  html = html.replace(/<svg\b(?![^>]*xmlns=)/gi, '<svg xmlns="http://www.w3.org/2000/svg"');

  // 3. Self-close HTML void elements so strict XML/EPUB readers never fail
  html = html.replace(/<(br|hr|img|meta|link|wbr|col|source|input)(\b[^>]*?)(?<!\/)>/gi, '<$1$2 />');

  // 4. Normalize HTML named entities not predefined in XML
  const entityMap: Record<string, string> = {
    '&nbsp;': '&#160;',
    '&mdash;': '&#8212;',
    '&ndash;': '&#8211;',
    '&laquo;': '&#171;',
    '&raquo;': '&#187;',
    '&copy;': '&#169;',
    '&reg;': '&#174;',
    '&trade;': '&#8482;',
    '&deg;': '&#176;',
    '&middot;': '&#183;',
    '&times;': '&#215;',
    '&divide;': '&#247;',
    '&plusmn;': '&#177;',
    '&minus;': '&#8722;',
    '&hellip;': '&#8230;',
    '&bull;': '&#8226;',
    '&lsquo;': '&#8216;',
    '&rsquo;': '&#8217;',
    '&ldquo;': '&#8220;',
    '&rdquo;': '&#8221;',
    '&rarr;': '&#8594;',
    '&larr;': '&#8592;',
    '&harr;': '&#8596;',
    '&uarr;': '&#8593;',
    '&darr;': '&#8595;',
    '&le;': '&#8804;',
    '&ge;': '&#8805;',
    '&ne;': '&#8800;',
    '&approx;': '&#8776;',
    '&sect;': '&#167;',
    '&para;': '&#182;',
    '&alpha;': '&#945;',
    '&beta;': '&#946;',
    '&gamma;': '&#947;',
    '&delta;': '&#948;',
    '&pi;': '&#960;',
    '&omega;': '&#969;',
    '&Omega;': '&#937;',
    '&sum;': '&#8721;',
    '&infin;': '&#8734;',
  };
  for (const [ent, num] of Object.entries(entityMap)) {
    html = html.split(ent).join(num);
  }

  // 5. Escape any stray bare `&` that is not a valid XML entity reference
  html = html.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');

  return html;
}

function wrapChapterXhtml(title: string, bodyContent: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="uk" lang="uk">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" type="text/css" href="../styles/book.css" />
</head>
<body>
${bodyContent}
</body>
</html>`;
}

function buildNavXhtml(bookTitle: string, chapters: EpubChapterDoc[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="uk" lang="uk">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(bookTitle)} — Зміст</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css" />
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Зміст</h1>
    <ol>
      ${chapters
        .map((ch) => `<li><a href="${escapeHtml(ch.href)}">${escapeHtml(ch.title)}</a></li>`)
        .join('\n      ')}
    </ol>
  </nav>
</body>
</html>`;
}

function buildTocNcx(uid: string, bookTitle: string, chapters: EpubChapterDoc[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeHtml(uid)}" />
    <meta name="dtb:depth" content="1" />
    <meta name="dtb:totalPageCount" content="0" />
    <meta name="dtb:maxPageNumber" content="0" />
  </head>
  <docTitle><text>${escapeHtml(bookTitle)}</text></docTitle>
  <navMap>
    ${chapters
      .map(
        (ch, idx) => `<navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}">
      <navLabel><text>${escapeHtml(ch.title)}</text></navLabel>
      <content src="${escapeHtml(ch.href)}" />
    </navPoint>`
      )
      .join('\n    ')}
  </navMap>
</ncx>`;
}

function buildContentOpf(params: {
  uid: string;
  title: string;
  author: string;
  description?: string;
  chapters: EpubChapterDoc[];
  images: ExtractedEpubImage[];
}): string {
  const modifiedIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const manifestChapters = params.chapters
    .map(
      (ch) =>
        `    <item id="${escapeHtml(ch.id)}" href="${escapeHtml(ch.href)}" media-type="application/xhtml+xml" />`
    )
    .join('\n');
  const manifestImages = params.images
    .map(
      (img) =>
        `    <item id="${escapeHtml(img.id)}" href="${escapeHtml(img.href)}" media-type="${escapeHtml(img.mediaType)}" />`
    )
    .join('\n');
  const spineRefs = params.chapters
    .map((ch) => `    <itemref idref="${escapeHtml(ch.id)}" />`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId" xml:lang="uk">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/">
    <dc:identifier id="BookId">${escapeHtml(params.uid)}</dc:identifier>
    <dc:title>${escapeHtml(params.title)}</dc:title>
    <dc:language>uk</dc:language>
    <dc:creator>${escapeHtml(params.author)}</dc:creator>
    ${params.description ? `<dc:description>${escapeHtml(params.description)}</dc:description>` : ''}
    <meta property="dcterms:modified">${modifiedIso}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml" />
    <item id="css" href="styles/book.css" media-type="text/css" />
${manifestChapters}
${manifestImages}
  </manifest>
  <spine toc="ncx">
${spineRefs}
  </spine>
</package>`;
}

function packEpubArchive(params: {
  uid: string;
  title: string;
  author: string;
  description?: string;
  css: string;
  chapters: EpubChapterDoc[];
  images: ExtractedEpubImage[];
}): Uint8Array {
  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`;

  // EPUB spec requires `mimetype` as the very first, uncompressed entry
  const files: Zippable = {
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8(containerXml),
    'OEBPS/styles/book.css': strToU8(params.css),
    'OEBPS/nav.xhtml': strToU8(buildNavXhtml(params.title, params.chapters)),
    'OEBPS/toc.ncx': strToU8(buildTocNcx(params.uid, params.title, params.chapters)),
    'OEBPS/content.opf': strToU8(buildContentOpf(params)),
  };

  for (const ch of params.chapters) {
    files[`OEBPS/${ch.href}`] = strToU8(ch.xhtml);
  }
  for (const img of params.images) {
    files[`OEBPS/${img.href}`] = img.bytes;
  }

  return zipSync(files, { level: 6 });
}

export function buildLessonEpubBytes(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions
): Uint8Array {
  const palette = resolvePaletteFromExportOptions(options);
  const css = buildExportDocumentCss(palette, true);
  const { headerHtml, stepsHtml, studentAppendixHtml, answersHtml } = buildLessonBodyFragment(
    lesson,
    options
  );

  const images: ExtractedEpubImage[] = [];
  const imgCounter = { count: 0 };

  const mainXhtmlBody = sanitizeFragmentForXhtml(
    `${headerHtml}\n${stepsHtml}\n${studentAppendixHtml}`,
    images,
    imgCounter
  );
  const chapters: EpubChapterDoc[] = [
    {
      id: 'chapter_1',
      href: 'chapters/chapter_1.xhtml',
      title: lesson.title,
      xhtml: wrapChapterXhtml(lesson.title, mainXhtmlBody),
    },
  ];

  if (answersHtml) {
    const ansBody = sanitizeFragmentForXhtml(answersHtml, images, imgCounter);
    chapters.push({
      id: 'answers',
      href: 'chapters/answers.xhtml',
      title: 'Ключ відповідей для самоперевірки',
      xhtml: wrapChapterXhtml('Ключ відповідей для самоперевірки', ansBody),
    });
  }

  return packEpubArchive({
    uid: `urn:study-space:lesson:${lesson.lessonId}`,
    title: lesson.title,
    author: 'Навчальний простір · Інтерактивний підручник',
    description: lesson.description,
    css,
    chapters,
    images,
  });
}

export function buildBookEpubBytes(
  book: ExportBookInput,
  options: LessonBookExportOptions
): Uint8Array {
  const palette = resolvePaletteFromExportOptions(options);
  const css = buildExportDocumentCss(palette, true);
  const { coverHeaderHtml, chapters: renderedChapters, answersHtml } = buildBookChapterFragments(
    book,
    options
  );

  const images: ExtractedEpubImage[] = [];
  const imgCounter = { count: 0 };
  const epubChapters: EpubChapterDoc[] = [];

  renderedChapters.forEach((ch, idx) => {
    const combinedRaw = idx === 0 ? `${coverHeaderHtml}\n${ch.bodyHtml}` : ch.bodyHtml;
    const xhtmlBody = sanitizeFragmentForXhtml(combinedRaw, images, imgCounter);
    epubChapters.push({
      id: `chapter_${idx + 1}`,
      href: `chapters/chapter_${idx + 1}.xhtml`,
      title: ch.title,
      xhtml: wrapChapterXhtml(ch.title, xhtmlBody),
    });
  });

  if (answersHtml) {
    const ansBody = sanitizeFragmentForXhtml(answersHtml, images, imgCounter);
    epubChapters.push({
      id: 'answers',
      href: 'chapters/answers.xhtml',
      title: 'Ключ відповідей для самоперевірки',
      xhtml: wrapChapterXhtml('Ключ відповідей для самоперевірки', ansBody),
    });
  }

  return packEpubArchive({
    uid: `urn:study-space:book:${Date.now()}`,
    title: book.bookTitle,
    author: book.authorLabel || 'Навчальний простір · Навчальний курс',
    description: book.description,
    css,
    chapters: epubChapters,
    images,
  });
}

export async function downloadLessonEpubFile(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions,
  filename: string
): Promise<Uint8Array> {
  const bytes = buildLessonEpubBytes(lesson, options);
  const finalName = filename.endsWith('.epub') ? filename : `${filename}.epub`;
  await saveExportFileAcrossRuntimes(finalName, bytes, 'application/epub+zip');
  return bytes;
}

export async function downloadBookEpubFile(
  book: ExportBookInput,
  options: LessonBookExportOptions,
  filename: string
): Promise<Uint8Array> {
  const bytes = buildBookEpubBytes(book, options);
  const finalName = filename.endsWith('.epub') ? filename : `${filename}.epub`;
  await saveExportFileAcrossRuntimes(finalName, bytes, 'application/epub+zip');
  return bytes;
}

export function buildSolutionNotebookEpubBytes(
  input: SolutionNotebookExportInput,
  options: LessonBookExportOptions
): Uint8Array {
  const palette = resolvePaletteFromExportOptions(options);
  const css = buildExportDocumentCss(palette, true);
  const { docTitle, description, coverHeaderHtml, chapters } =
    buildSolutionNotebookChapterFragments(input, options);

  const images: ExtractedEpubImage[] = [];
  const imgCounter = { count: 0 };
  const epubChapters: EpubChapterDoc[] = chapters.map((ch, idx) => {
    const raw = idx === 0 ? `${coverHeaderHtml}\n${ch.bodyHtml}` : ch.bodyHtml;
    const xhtmlBody = sanitizeFragmentForXhtml(raw, images, imgCounter);
    return {
      id: ch.id,
      href: `chapters/${ch.id}.xhtml`,
      title: ch.title,
      xhtml: wrapChapterXhtml(ch.title, xhtmlBody),
    };
  });

  return packEpubArchive({
    uid: `urn:study-space:solution-notebook:${input.style}:${Date.now()}`,
    title: docTitle,
    author: 'Навчальний простір · Мій зошит розв’язків',
    description,
    css,
    chapters: epubChapters,
    images,
  });
}

export async function downloadSolutionNotebookEpubFile(
  input: SolutionNotebookExportInput,
  options: LessonBookExportOptions,
  filename: string
): Promise<Uint8Array> {
  const bytes = buildSolutionNotebookEpubBytes(input, options);
  const finalName = filename.endsWith('.epub') ? filename : `${filename}.epub`;
  await saveExportFileAcrossRuntimes(finalName, bytes, 'application/epub+zip');
  return bytes;
}
