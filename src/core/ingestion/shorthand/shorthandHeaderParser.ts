import { StoryBlockZod } from '../../contracts/blocks.schema';
import { sanitizeShorthandId } from './shorthandPatterns';

export interface ShorthandHeaderData {
  extractedId: string | null;
  fileType: 'lesson' | 'world_map' | 'manifest';
  title: string;
  description: string;
  islandStageName: string;
  contentStartIdx: number;
}

export function extractShorthandHeader(lines: string[]): ShorthandHeaderData {
  let extractedId: string | null = null;
  let fileType: 'lesson' | 'world_map' | 'manifest' = 'lesson';
  let title = '';
  let description = '';
  let islandStageName = '';

  let contentStartIdx = 0;
  while (contentStartIdx < lines.length && lines[contentStartIdx].trim() === '') {
    contentStartIdx++;
  }

  if (contentStartIdx < lines.length && lines[contentStartIdx].trim() === '---') {
    let fmEndIdx = -1;
    for (let i = contentStartIdx + 1; i < lines.length; i++) {
      if (lines[i].trim() === '---') {
        fmEndIdx = i;
        break;
      }
    }
    if (fmEndIdx > contentStartIdx) {
      const fmLines = lines.slice(contentStartIdx + 1, fmEndIdx);
      contentStartIdx = fmEndIdx + 1;
      fmLines.forEach((fLine) => {
        const colonIdx = fLine.indexOf(':');
        if (colonIdx !== -1) {
          const key = fLine.slice(0, colonIdx).trim().toLowerCase();
          const val = fLine.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, '');

          if (key === 'id' || key === 'айді' || key === 'код') {
            extractedId = sanitizeShorthandId(val);
          }
          if (key === 'type' || key === 'тип') {
            if (val.includes('map') || val.includes('мапа') || val.includes('карта')) fileType = 'world_map';
            else if (val.includes('manifest') || val.includes('маніфест')) fileType = 'manifest';
            else fileType = 'lesson';
          }
          if (key === 'title' || key === 'назва' || key === 'тема' || key === 'topic') title = val;
          if (key === 'description' || key === 'опис') description = val;
          if (key === 'stage' || key === 'локація' || key === 'islandstagename') islandStageName = val;
        }
      });
    }
  }

  for (let i = contentStartIdx; i < Math.min(lines.length, contentStartIdx + 35); i++) {
    const line = lines[i].trim();

    if (!extractedId) {
      const idMatch =
        line.match(/^(?:#\s*)?(?:id|айді|код)\s*[:=]\s*["']?([^"'\s\]]+)["']?/i) ||
        line.match(/^\[(?:id|айді|код)\s*:\s*([^\]]+)\]/i);
      if (idMatch) {
        extractedId = sanitizeShorthandId(idMatch[1]);
      }
    }

    if (fileType === 'lesson') {
      const typeMatch =
        line.match(/^(?:#\s*)?(?:type|тип)\s*[:=]\s*["']?([^"'\s\]]+)["']?/i) ||
        line.match(/^\[(?:type|тип)\s*:\s*([^\]]+)\]/i);
      if (typeMatch) {
        const tVal = typeMatch[1].toLowerCase();
        if (tVal.includes('map') || tVal.includes('мапа') || tVal.includes('карта')) fileType = 'world_map';
        else if (tVal.includes('manifest') || tVal.includes('маніфест')) fileType = 'manifest';
      } else if (line.toUpperCase() === '[МАПА]' || line.toUpperCase() === '[КАРТА]' || line.toUpperCase() === '[WORLD_MAP]') {
        fileType = 'world_map';
      } else if (line.toUpperCase() === '[МАНІФЕСТ]' || line.toUpperCase() === '[MANIFEST]') {
        fileType = 'manifest';
      }
    }

    if (!title) {
      const titleMatch =
        line.match(/^(?:#\s*)?(?:title|назва|тема|урок|topic)\s*[:=]\s*["']?([^"'\r\n]+)["']?/i) ||
        line.match(/^\[(?:назва|тема|урок)\s*:\s*([^\]]+)\]/i);
      if (titleMatch) {
        title = titleMatch[1].trim().replace(/^["']|["']$/g, '');
      }
    }

    if (!description) {
      const descMatch =
        line.match(/^(?:#+\s*)?(?:description|опис)\s*[:=]\s*["']?([^"'\r\n]+)["']?/i) ||
        line.match(/^\[(?:опис)\s*:\s*([^\]]+)\]/i);
      if (descMatch) {
        description = descMatch[1].trim().replace(/^["']|["']$/g, '');
      }
    }

    if (!islandStageName) {
      const stageMatch =
        line.match(/^(?:#+\s*)?(?:stage|локація)\s*[:=]\s*["']?([^"'\r\n]+)["']?/i) ||
        line.match(/^\[(?:локація)\s*:\s*([^\]]+)\]/i);
      if (stageMatch) {
        islandStageName = stageMatch[1].trim().replace(/^["']|["']$/g, '');
      }
    }
  }

  return { extractedId, fileType, title, description, islandStageName, contentStartIdx };
}

export function buildShorthandFallbackDescription(blocks: StoryBlockZod[]): string {
  const factBlock = blocks.find((b) => b.type === 'block_anchor_fact' || b.type === 'block_theory_rule');
  const rawSummary =
    (factBlock && 'contentSummary' in factBlock && (factBlock as any).contentSummary) ||
    (factBlock && 'ruleSummary' in factBlock && (factBlock as any).ruleSummary) ||
    '';
  const cleanedSummary = String(rawSummary)
    .replace(/\{\{(?:[^{}]|\{\{[^{}]*\}\})*\}\}/g, '')
    .replace(/\[\[([a-zA-Z_][a-zA-Z0-9_]*):((?:(?!\]\]).)+)\]\]/g, (_m, _t, b: string) => b.trim())
    .replace(/\[\[((?:(?!\]\]).)+)\]\]/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return cleanedSummary || `Навчальний урок (${blocks.length} етапів).`;
}
