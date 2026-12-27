import {
  CanvasGameAccessTier,
  CanvasGamePassport,
  CanvasGameThemePolicy,
} from '../contracts/canvasGame.contract';
import { SandboxPaletteMode } from '../contracts/campaign.contract';
import { TextShorthandParser } from './text-shorthand-parser';
import { safeLoadYaml } from '../../services/yaml/yamlSyntaxSanitizer';

function toKebabId(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\.(html|htm|json|yaml|yml)$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizePalette(raw: unknown): SandboxPaletteMode {
  const s = String(raw || '').trim().toLowerCase();
  return s === 'game_native' || s === 'native_game' ? 'game_native' : 'combine_theme';
}

function normalizeThemePolicy(raw: unknown): CanvasGameThemePolicy {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'combine_theme' || s === 'system_only') return 'combine_theme';
  if (s === 'game_native' || s === 'native_only') return 'game_native';
  return 'user_toggle';
}

function normalizeAccessTier(raw: unknown): CanvasGameAccessTier {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'lesson_unlock' || s === 'invest_exclusive') return s;
  return 'free_card';
}

function normalizePassportObject(
  raw: Record<string, any>,
  fallbackFileName: string
): CanvasGamePassport | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const baseName = fallbackFileName.split('/').pop() || fallbackFileName;
  const rawId = raw.engineId || raw.id || baseName;
  const engineId = toKebabId(String(rawId || 'custom-canvas-game')) || 'custom-canvas-game';
  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim()
      : typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim()
      : baseName.replace(/\.(html|htm)$/i, '');

  const gradeBands = Array.isArray(raw.gradeBands)
    ? raw.gradeBands.map((g: unknown) => String(g).trim()).filter(Boolean)
    : undefined;

  return {
    engineId,
    title,
    subject: typeof raw.subject === 'string' ? raw.subject.trim() : undefined,
    gradeBands,
    engineRole:
      raw.engineRole === 'canvas_game' || raw.engineRole === 'practice_verify'
        ? raw.engineRole
        : 'sandbox_game',
    sandboxPalette: normalizePalette(raw.sandboxPalette ?? raw.paletteMode),
    themePolicy: normalizeThemePolicy(raw.themePolicy),
    supportsCompactCard: raw.supportsCompactCard !== false,
    accessTier: normalizeAccessTier(raw.accessTier),
    unlockCostInvestment:
      raw.unlockCostInvestment !== undefined && Number.isFinite(Number(raw.unlockCostInvestment))
        ? Math.max(0, Number(raw.unlockCostInvestment))
        : 0,
    entryFile:
      typeof raw.entryFile === 'string' && raw.entryFile.trim()
        ? raw.entryFile.trim().replace(/^\.\//, '')
        : baseName,
    description: typeof raw.description === 'string' ? raw.description.trim() : undefined,
    defaultConfig:
      raw.defaultConfig && typeof raw.defaultConfig === 'object' && !Array.isArray(raw.defaultConfig)
        ? (raw.defaultConfig as Record<string, unknown>)
        : undefined,
  };
}

function tryParseStructuredBlock(text: string): Record<string, any> | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  const yamlParsed = safeLoadYaml(trimmed);
  return yamlParsed && typeof yamlParsed === 'object' && !Array.isArray(yamlParsed)
    ? (yamlParsed as Record<string, any>)
    : null;
}

/**
 * Extracts a CanvasGamePassport from standalone HTML via:
 * 1) `<script type="application/json" id="game-passport">...</script>`
 * 2) `<!-- GAME_PASSPORT ... -->`
 * 3) `/* GAME_PASSPORT ... *\/`
 * Returns `null` if no passport marker is found.
 */
export function extractPassportFromHtml(
  htmlContent: string,
  fileName: string
): CanvasGamePassport | null {
  if (!htmlContent || typeof htmlContent !== 'string') return null;

  const scriptRe =
    /<script[^>]*id\s*=\s*["']game-passport["'][^>]*>([\s\S]*?)<\/script>/i;
  const scriptMatch = scriptRe.exec(htmlContent);
  if (scriptMatch) {
    const obj = tryParseStructuredBlock(scriptMatch[1]);
    if (obj) return normalizePassportObject(obj, fileName);
  }

  const htmlCommentRe = /<!--\s*GAME_PASSPORT\s*[:\-]?\s*([\s\S]*?)-->/i;
  const htmlCommentMatch = htmlCommentRe.exec(htmlContent);
  if (htmlCommentMatch) {
    const obj = tryParseStructuredBlock(htmlCommentMatch[1]);
    if (obj) return normalizePassportObject(obj, fileName);
  }

  const jsCommentRe = /\/\*\s*GAME_PASSPORT\s*[:\-]?\s*([\s\S]*?)\*\//i;
  const jsCommentMatch = jsCommentRe.exec(htmlContent);
  if (jsCommentMatch) {
    const obj = tryParseStructuredBlock(jsCommentMatch[1]);
    if (obj) return normalizePassportObject(obj, fileName);
  }

  return null;
}

/**
 * Parses a standalone `game.json` or `game.yaml` passport descriptor.
 */
export function parsePassportDescriptor(
  textContent: string,
  fileName: string
): CanvasGamePassport | null {
  const obj = tryParseStructuredBlock(textContent);
  if (!obj) return null;
  return normalizePassportObject(obj, fileName);
}

/**
 * Checks whether an HTML string looks like an importable Canvas/interactive game
 * (either has a passport marker or contains a `<canvas>` / `postMessage` bridge hook).
 */
export function looksLikeCanvasGameHtml(htmlContent: string, relativePath = ''): boolean {
  const lowerPath = relativePath.toLowerCase();
  if (lowerPath.includes('/games/') || lowerPath.startsWith('games/')) return true;
  if (!htmlContent || typeof htmlContent !== 'string') return false;
  if (/game-passport|GAME_PASSPORT|COMBINE_INIT|GAME_SUBMIT/i.test(htmlContent)) return true;
  return /<canvas[\s>]/i.test(htmlContent);
}

/**
 * Extracts a passport if present, or synthesizes a clean editable draft passport from the HTML title/filename.
 */
export function extractOrSynthesizeGamePassport(
  htmlContent: string,
  relativePath: string
): CanvasGamePassport {
  const parsed = extractPassportFromHtml(htmlContent, relativePath);
  if (parsed) return parsed;

  const baseName = relativePath.split('/').pop() || relativePath;
  const folderParts = relativePath.replace(/\\/g, '/').split('/');
  const parentName =
    folderParts.length >= 2 && baseName.toLowerCase() === 'index.html'
      ? folderParts[folderParts.length - 2]
      : baseName;

  const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(htmlContent || '');
  const rawTitle = titleMatch ? titleMatch[1].trim() : '';
  const engineId =
    toKebabId(parentName) ||
    TextShorthandParser.sanitizeId(parentName) ||
    'custom-canvas-game';

  return {
    engineId,
    title: rawTitle || parentName.replace(/\.(html|htm)$/i, ''),
    engineRole: 'sandbox_game',
    sandboxPalette: 'combine_theme',
    themePolicy: 'user_toggle',
    supportsCompactCard: true,
    accessTier: 'free_card',
    unlockCostInvestment: 0,
    entryFile: relativePath.replace(/^\.\//, ''),
  };
}

export interface CanvasGameTelemetryInspection {
  hasGameSubmit: boolean;
  hasRoundsLog: boolean;
  hasGameWrong: boolean;
  warning?: string;
}

export function inspectCanvasGameTelemetry(htmlContent: string): CanvasGameTelemetryInspection {
  const src = typeof htmlContent === 'string' ? htmlContent : '';
  const hasGameSubmit = /GAME_SUBMIT/.test(src);
  const hasRoundsLog = /roundsLog/.test(src);
  const hasGameWrong = /GAME_WRONG/.test(src);

  let warning: string | undefined;
  if (!hasGameSubmit || !hasRoundsLog) {
    warning = 'Гра не містить `roundsLog` — у журнал потрапить лише підсумковий бал.';
  } else if (!hasGameWrong) {
    warning = 'Гра не містить `GAME_WRONG` — помилкові спроби не фіксуватимуться детально.';
  }

  return {
    hasGameSubmit,
    hasRoundsLog,
    hasGameWrong,
    warning,
  };
}
