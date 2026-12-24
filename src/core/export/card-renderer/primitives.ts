import {
  MicroComicEmote,
  MicroFrame,
  MicroRecordedAction,
} from '../../contracts/microFeed.contract';
import { stripInlineMarkup } from '../../utils/stripInlineMarkup';
import type { CanvasThemePalette, MicroCardExportTimeline } from './types';

export const EMOTE_GLYPHS: Record<MicroComicEmote, string> = {
  idea: '💡',
  sweat: '💧',
  question: '❓',
  joy: '✨',
};

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = stripInlineMarkup(String(text || ''))
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) {
    const last = lines[maxLines - 1];
    if (!last.endsWith('…')) {
      lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, -1)}…` : `${last}…`;
    }
  }
  return lines;
}

export function resolveCanvasIllustrationKind(
  frame: MicroFrame
): 'bird_cafe' | 'fraction_pie' | 'olga_scroll' | 'leaf_sun' | 'ski_pressure' | null {
  if (frame.illustrationKind) return frame.illustrationKind;
  if (frame.id.includes('cafe_ptah')) return 'bird_cafe';
  if (frame.id.includes('math_fractions')) return 'fraction_pie';
  if (frame.id.includes('physics_pressure')) return 'ski_pressure';
  if (frame.id.includes('bio_chlorophyll')) return 'leaf_sun';
  if (frame.id.includes('olga')) return 'olga_scroll';
  return null;
}

export function parseInlineWidgetMarkup(markup?: string): {
  type: string;
  params: Record<string, string>;
} | null {
  if (!markup) return null;
  const m = markup.match(/\{\{\s*([a-z0-9_]+)\s*(?::([^}]+))?\}\}/i);
  if (!m) return null;
  const type = m[1].toLowerCase();
  const params: Record<string, string> = {};
  const raw = (m[2] || '').trim();
  if (raw) {
    raw.split(/[;|,]/).forEach((part) => {
      const eq = part.indexOf('=');
      if (eq > 0) {
        const k = part.slice(0, eq).trim().toLowerCase();
        const v = part.slice(eq + 1).trim();
        if (k) params[k] = v;
      }
    });
  }
  return { type, params };
}

export function extractBaseWidgetNumericParams(frame: MicroFrame): Record<string, number> {
  const out: Record<string, number> = {};
  const parsed = parseInlineWidgetMarkup(frame.inlineWidgetMarkup);
  if (parsed) {
    for (const [k, rawVal] of Object.entries(parsed.params)) {
      const num = Number(rawVal);
      if (Number.isFinite(num)) out[k] = num;
    }
    if (parsed.type === 'perspective_guide') {
      out.horizon = Number.isFinite(Number(parsed.params.horizon ?? parsed.params.h))
        ? Number(parsed.params.horizon ?? parsed.params.h)
        : 40;
      out.vanishing = Number.isFinite(
        Number(parsed.params.vanishing ?? parsed.params.f ?? parsed.params.v)
      )
        ? Number(parsed.params.vanishing ?? parsed.params.f ?? parsed.params.v)
        : 50;
    } else if (parsed.type === 'angle') {
      out.deg = Number.isFinite(Number(parsed.params.deg ?? parsed.params.angle ?? parsed.params.a))
        ? Number(parsed.params.deg ?? parsed.params.angle ?? parsed.params.a)
        : 60;
    } else if (parsed.type === 'fraction') {
      out.den = Number.isFinite(Number(parsed.params.den ?? parsed.params.d))
        ? Number(parsed.params.den ?? parsed.params.d)
        : 4;
      out.num = Number.isFinite(Number(parsed.params.num ?? parsed.params.n))
        ? Number(parsed.params.num ?? parsed.params.n)
        : 3;
    } else if (parsed.type === 'scale_gauge') {
      out.value = Number.isFinite(Number(parsed.params.value ?? parsed.params.val))
        ? Number(parsed.params.value ?? parsed.params.val)
        : 20;
    } else if (parsed.type === 'binary_bits') {
      out.value = parsed.params.bits
        ? parseInt(parsed.params.bits, 2) || 0
        : Number.isFinite(Number(parsed.params.value ?? parsed.params.val ?? parsed.params.n))
        ? Number(parsed.params.value ?? parsed.params.val ?? parsed.params.n)
        : 10;
    } else if (parsed.type === 'music_rhythm') {
      out.bpm = Number.isFinite(Number(parsed.params.bpm ?? parsed.params.tempo))
        ? Number(parsed.params.bpm ?? parsed.params.tempo)
        : 96;
    }
  }
  if (frame.interaction.kind === 'touch_micro') {
    if (frame.interaction.fractionData) {
      out.shaded = frame.interaction.fractionData.initialNum ?? 0;
    }
    if (frame.interaction.axisData) {
      out.axisValue = frame.interaction.axisData.start ?? frame.interaction.axisData.min;
    }
  }
  return out;
}

export function drawTouchRipple(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  progress: number,
  theme: CanvasThemePalette
): void {
  const p = Math.max(0, Math.min(1, progress));
  if (p > 0.85) return;
  const radius = 10 + p * 26;
  ctx.save();
  ctx.globalAlpha = Math.max(0.1, 0.85 * (1 - p / 0.85));
  ctx.beginPath();
  ctx.arc(rx, ry, radius, 0, Math.PI * 2);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(rx, ry, 7, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.restore();
}

export function getCumulativeRecordedActions(
  timeline: MicroCardExportTimeline,
  activeSegmentIndex: number
): MicroRecordedAction[] {
  const out: MicroRecordedAction[] = [];
  for (const seg of timeline.segments) {
    if (seg.index <= activeSegmentIndex && seg.recordedAction) {
      out.push(seg.recordedAction);
    }
  }
  return out;
}

export function formatCleanFormula(raw: string): string {
  return raw
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\%/g, '%')
    .replace(/\\/g, '')
    .trim();
}
