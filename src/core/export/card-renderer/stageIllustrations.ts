import { MicroFrame } from '../../contracts/microFeed.contract';
import { drawRoundedRect } from './primitives';
import type { CanvasThemePalette } from './types';

export function drawBirdCafeComicStage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette
): void {
  const cafeX = x + 18;
  const cafeY = y + h * 0.22;
  const cafeW = Math.min(w * 0.44, 200);
  const cafeH = h * 0.62;

  ctx.beginPath();
  ctx.moveTo(cafeX, cafeY);
  ctx.lineTo(cafeX + cafeW, cafeY);
  ctx.lineTo(cafeX + cafeW - 10, cafeY + 28);
  ctx.lineTo(cafeX + 10, cafeY + 28);
  ctx.closePath();
  ctx.fillStyle = theme.hlBg;
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRect(ctx, cafeX + 12, cafeY + 28, cafeW - 24, cafeH - 28, 8);
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  ctx.font = `800 13px ${theme.fontFamily}`;
  ctx.fillStyle = theme.text;
  ctx.fillText('КАФЕ', cafeX + cafeW * 0.36, cafeY + 20);

  const birdX = cafeX + cafeW * 0.68;
  const birdY = cafeY + cafeH * 0.44;
  ctx.beginPath();
  ctx.ellipse(birdX, birdY, 20, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = theme.hlBg;
  ctx.fill();
  ctx.strokeStyle = theme.okBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(birdX + 14, birdY - 12, 9, 0, Math.PI * 2);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(birdX + 23, birdY - 13);
  ctx.lineTo(birdX + 32, birdY - 10);
  ctx.lineTo(birdX + 23, birdY - 7);
  ctx.closePath();
  ctx.fillStyle = theme.accent;
  ctx.fill();

  const signX = cafeX + cafeW + 14;
  const signW = Math.max(90, x + w - signX - 18);
  drawRoundedRect(ctx, signX, cafeY - 6, signW, cafeH + 10, 10);
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  ctx.font = `800 14px ${theme.fontFamily}`;
  ctx.fillStyle = theme.accent;
  ctx.fillText('Префікс «С-»', signX + 12, cafeY + 22);
  ctx.font = `700 13px ${theme.fontFamily}`;
  ctx.fillStyle = theme.text;
  ctx.fillText('Сизий ПТаХ', signX + 12, cafeY + 46);
  ctx.font = `800 15px ${theme.fontFamily}`;
  ctx.fillStyle = theme.okBorder;
  ctx.fillText('К · П · Т · Ф · Х', signX + 12, cafeY + 72);
  ctx.font = `600 11px ${theme.fontFamily}`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText('усі інші — префікс З-', signX + 12, cafeY + 94);
}

export function drawOlgaScrollIllustration(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette
): void {
  const gap = 14;
  const cardW = (w - 44 - gap) / 2;
  const cardY = y + h * 0.2;
  const cardH = h * 0.6;

  drawRoundedRect(ctx, x + 22, cardY, cardW, cardH, 12);
  ctx.fillStyle = theme.hlBg;
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = `800 15px ${theme.fontFamily}`;
  ctx.fillStyle = theme.primaryDark;
  ctx.fillText('УРОКИ', x + 36, cardY + cardH * 0.42);
  ctx.font = `600 12px ${theme.fontFamily}`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText('точна міра данини', x + 36, cardY + cardH * 0.64);

  ctx.beginPath();
  ctx.arc(x + 22 + cardW - 18, cardY + 20, 8, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  const rightX = x + 22 + cardW + gap;
  drawRoundedRect(ctx, rightX, cardY, cardW, cardH, 12);
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fill();
  ctx.strokeStyle = theme.okBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = `800 15px ${theme.fontFamily}`;
  ctx.fillStyle = theme.okBorder;
  ctx.fillText('ПОГОСТИ', rightX + 14, cardY + cardH * 0.42);
  ctx.font = `600 12px ${theme.fontFamily}`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText('пункти збору і торгу', rightX + 14, cardY + cardH * 0.64);
}

export function drawLeafSunIllustration(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette
): void {
  const sunX = x + w * 0.18;
  const sunY = y + h * 0.34;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fillStyle = theme.hlBg;
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.font = `800 12px ${theme.fontFamily}`;
  ctx.fillStyle = theme.text;
  ctx.fillText('Сонце', sunX - 18, sunY + 4);

  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(sunX + 26, sunY + 6);
  ctx.lineTo(x + w * 0.36, y + h * 0.46);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  const lx = x + w * 0.38;
  const ly = y + h * 0.52;
  const lw = w * 0.28;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.bezierCurveTo(lx + lw * 0.25, ly - 44, lx + lw * 0.85, ly - 44, lx + lw, ly);
  ctx.bezierCurveTo(lx + lw * 0.85, ly + 44, lx + lw * 0.25, ly + 44, lx, ly);
  ctx.closePath();
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fill();
  ctx.strokeStyle = theme.okBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.font = `800 13px ${theme.fontFamily}`;
  ctx.fillStyle = theme.primaryDark;
  ctx.fillText('Листок', lx + lw * 0.24, ly + 4);

  const outX = x + w * 0.72;
  const outW = w * 0.24;
  drawRoundedRect(ctx, outX, y + h * 0.28, outW, 38, 8);
  ctx.fillStyle = theme.hlBg;
  ctx.fill();
  ctx.strokeStyle = theme.okBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = `800 12px ${theme.fontFamily}`;
  ctx.fillStyle = theme.okBorder;
  ctx.fillText('O₂ + цукор', outX + 10, y + h * 0.28 + 23);

  ctx.font = `700 12px ${theme.fontFamily}`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText('H₂O + CO₂ → Енергія', x + 20, y + h * 0.84);
}

export function drawSkiPressureIllustration(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette
): void {
  const midX = x + w * 0.5;
  const snowY = y + h * 0.62;

  ctx.fillStyle = theme.surfaceAlt;
  ctx.fillRect(x + 20, snowY, w * 0.4 - 20, 28);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(x + w * 0.2 - 10, snowY - 38, 20, 48);
  ctx.font = `800 12px ${theme.fontFamily}`;
  ctx.fillStyle = theme.accent;
  ctx.fillText('Мала S → тиск ↑', x + 22, snowY + 48);

  ctx.fillStyle = theme.surfaceAlt;
  ctx.fillRect(midX + 16, snowY + 4, w * 0.44 - 16, 24);
  ctx.fillStyle = theme.okBorder;
  ctx.fillRect(midX + w * 0.22 - 8, snowY - 40, 16, 40);
  ctx.fillStyle = theme.primaryDark;
  drawRoundedRect(ctx, midX + 22, snowY - 2, w * 0.38, 8, 4);
  ctx.fill();
  ctx.font = `800 12px ${theme.fontFamily}`;
  ctx.fillStyle = theme.okBorder;
  ctx.fillText('Широка S → тиск ↓', midX + 20, snowY + 48);
}

export function drawCompactBirdCafeVisual(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette
): void {
  const cafeX = x + 14;
  const cafeY = y + Math.max(18, h * 0.16);
  const cafeW = Math.min(w * 0.42, 180);
  const cafeH = h - (cafeY - y) - 12;

  ctx.beginPath();
  ctx.moveTo(cafeX, cafeY);
  ctx.lineTo(cafeX + cafeW, cafeY);
  ctx.lineTo(cafeX + cafeW - 8, cafeY + 22);
  ctx.lineTo(cafeX + 8, cafeY + 22);
  ctx.closePath();
  ctx.fillStyle = theme.hlBg;
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRect(ctx, cafeX + 10, cafeY + 22, cafeW - 20, Math.max(28, cafeH - 22), 7);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  ctx.font = `800 12px ${theme.fontFamily}`;
  ctx.fillStyle = theme.text;
  ctx.fillText('КАФЕ', cafeX + cafeW * 0.34, cafeY + 16);

  const birdX = cafeX + cafeW * 0.65;
  const birdY = cafeY + 22 + Math.max(18, (cafeH - 22) * 0.48);
  ctx.beginPath();
  ctx.ellipse(birdX, birdY, 16, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = theme.hlBg;
  ctx.fill();
  ctx.strokeStyle = theme.okBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(birdX + 12, birdY - 9, 7, 0, Math.PI * 2);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(birdX + 19, birdY - 10);
  ctx.lineTo(birdX + 26, birdY - 7);
  ctx.lineTo(birdX + 19, birdY - 4);
  ctx.closePath();
  ctx.fillStyle = theme.accent;
  ctx.fill();

  const signX = cafeX + cafeW + 12;
  const signW = Math.max(90, x + w - signX - 14);
  drawRoundedRect(ctx, signX, y + 10, signW, h - 20, 10);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  ctx.font = `800 13px ${theme.fontFamily}`;
  ctx.fillStyle = theme.accent;
  ctx.fillText('Префікс «С-»', signX + 12, y + 32);
  ctx.font = `700 12px ${theme.fontFamily}`;
  ctx.fillStyle = theme.text;
  ctx.fillText('Сизий ПТаХ', signX + 12, y + 52);
  ctx.font = `800 14px ${theme.fontFamily}`;
  ctx.fillStyle = theme.okBorder;
  ctx.fillText('К · П · Т · Ф · Х', signX + 12, y + 74);
  ctx.font = `600 11px ${theme.fontFamily}`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText('усі інші — префікс З-', signX + 12, Math.min(y + h - 14, y + 94));
}

export function drawCompactFractionPieVisual(
  ctx: CanvasRenderingContext2D,
  frame: MicroFrame,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette
): void {
  const fData =
    frame.interaction.kind === 'touch_micro' ? frame.interaction.fractionData : undefined;
  const den = Math.max(2, Math.min(12, fData?.den ?? 4));
  const targetNum = Math.max(1, Math.min(den, fData?.targetNum ?? 3));
  const cx = x + w * 0.34;
  const cy = y + h * 0.54;
  const r = Math.min(w * 0.22, h * 0.36);
  for (let i = 0; i < den; i++) {
    const a0 = -Math.PI / 2 + (i * Math.PI * 2) / den;
    const a1 = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / den;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i < targetNum ? theme.accent : theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  const fx = x + w * 0.68;
  ctx.font = `800 22px ${theme.fontFamily}`;
  ctx.fillStyle = theme.accent;
  ctx.fillText(String(targetNum), fx, cy - 8);
  ctx.beginPath();
  ctx.moveTo(fx - 8, cy);
  ctx.lineTo(fx + 22, cy);
  ctx.strokeStyle = theme.text;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = theme.text;
  ctx.fillText(String(den), fx, cy + 24);
}
