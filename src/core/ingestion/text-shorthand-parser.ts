import {
  ShorthandParseResult,
  humanizeShorthandTitle,
  isTechnicalMetadataLine,
  sanitizeShorthandId,
  unwrapYamlProseLine,
} from './shorthand/shorthandPatterns';
import {
  buildShorthandFallbackDescription,
  extractShorthandHeader,
} from './shorthand/shorthandHeaderParser';
import { parseShorthandBodyLines } from './shorthand/shorthandBlockClassifier';

export type { ShorthandParseResult };

export class TextShorthandParser {
  public static isTechnicalMetadataLine(rawLine: string): boolean {
    return isTechnicalMetadataLine(rawLine);
  }

  public static unwrapYamlProseLine(rawLine: string): { field?: string; text: string } {
    return unwrapYamlProseLine(rawLine);
  }

  public static sanitizeId(raw: string): string {
    return sanitizeShorthandId(raw);
  }

  /**
   * Translates raw shorthand text (.txt / .md) into structured Zod pipeline blocks
   * without leaking technical metadata lines (`id:`, `title:`, `lesson-03`) into student blocks.
   */
  public static parse(rawText: string, fallbackFileName: string = ''): ShorthandParseResult {
    const lines = rawText.split(/\r?\n/);
    const errors: Array<{ line: number; message: string }> = [];

    const header = extractShorthandHeader(lines);
    const body = parseShorthandBodyLines({
      lines,
      contentStartIdx: header.contentStartIdx,
      initialTitle: header.title,
      initialDescription: header.description,
      islandStageName: header.islandStageName,
    });

    const finalId = header.extractedId || TextShorthandParser.sanitizeId(fallbackFileName || 'lesson_episode');
    const finalTitle = body.title || humanizeShorthandTitle(fallbackFileName);
    const finalDesc = body.description || buildShorthandFallbackDescription(body.blocks);

    return {
      id: finalId,
      fileType: header.fileType,
      title: finalTitle,
      description: finalDesc,
      islandStageName: header.islandStageName || undefined,
      blocks: body.blocks,
      errors,
    };
  }

  /**
   * Splits a single multi-chapter manuscript text file into individual ordered lessons
   */
  public static parseMultiChapterBook(rawText: string, fallbackFileName: string = ''): ShorthandParseResult[] {
    const chapterDelimiterRegex =
      /^(?:===|---|###)\s*(?:розділ|урок|тема|chapter|lesson)\s*(\d+)?\s*[:=]?\s*(.*?)(?:===|---|###)?$/i;
    const lines = rawText.split(/\r?\n/);

    const chapterIndices: number[] = [];
    lines.forEach((line, idx) => {
      if (chapterDelimiterRegex.test(line.trim())) {
        chapterIndices.push(idx);
      }
    });

    if (chapterIndices.length <= 1) {
      return [this.parse(rawText, fallbackFileName)];
    }

    const results: ShorthandParseResult[] = [];
    for (let i = 0; i < chapterIndices.length; i++) {
      const startLine = chapterIndices[i];
      const endLine = i < chapterIndices.length - 1 ? chapterIndices[i + 1] : lines.length;
      const chapterChunk = lines.slice(startLine, endLine).join('\n');

      const headerLine = lines[startLine].trim();
      const match = headerLine.match(chapterDelimiterRegex);
      const chNum = match && match[1] ? match[1] : `${i + 1}`;
      const chName = match && match[2] ? match[2].trim() : `Епізод ${chNum}`;

      const parsedCh = this.parse(chapterChunk, `lesson_${chNum}`);
      const cleanId =
        parsedCh.id !== 'lesson_episode'
          ? parsedCh.id
          : `lesson_${chNum}_${TextShorthandParser.sanitizeId(chName)}`;

      results.push({
        ...parsedCh,
        id: cleanId,
        title: parsedCh.title && parsedCh.title !== 'Навчальний урок' ? parsedCh.title : `Епізод ${chNum}: ${chName}`,
        islandStageName: parsedCh.islandStageName || undefined,
      });
    }

    return results;
  }
}
