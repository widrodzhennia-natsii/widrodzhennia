import React, { useEffect, useState } from 'react';
import type { SubjectBackdropStyle } from '../../core/contracts/subjectMediaPack.contract';
import { resolveSubjectBackdropStyle } from '../../services/subjectMediaPackResolver';

interface SubjectStaticBackdropProps {
  subjectKey?: string;
  style?: SubjectBackdropStyle;
  opacity?: number;
  className?: string;
}

const BACKDROP_DATA_URL_CACHE = new Map<string, string>();
const MAX_CACHE_ENTRIES = 24;

function isCalmAccessibilityMode(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  if (window.matchMedia?.('(prefers-contrast: more)').matches) return true;
  const html = document.documentElement;
  const theme = (html.getAttribute('data-theme') || '').toLowerCase();
  const className = (html.className || '').toLowerCase();
  if (
    theme.includes('mono') ||
    theme.includes('contrast') ||
    theme.includes('irlen') ||
    className.includes('mono') ||
    className.includes('high-contrast') ||
    className.includes('irlen')
  ) {
    return true;
  }
  return false;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function renderOneShotBackdropDataUrl(
  subjectKey: string,
  motif: SubjectBackdropStyle,
  accentColor: string,
  borderColor: string
): string | null {
  if (typeof document === 'undefined') return null;
  const width = 960;
  const height = 220;
  const cacheKey = `${subjectKey}|${motif}|${accentColor}|${borderColor}`;
  const cached = BACKDROP_DATA_URL_CACHE.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rand = createPrng(hashSeed(cacheKey));
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (motif === 'topographic') {
    // Gentle contour arcs inspired by atlases & coordinate planes
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.25;
    for (let ring = 0; ring < 6; ring += 1) {
      const cx = width * (0.72 + (rand() - 0.5) * 0.16);
      const cy = height * (0.48 + (rand() - 0.5) * 0.2);
      const rx = 90 + ring * 54;
      const ry = 42 + ring * 22;
      ctx.globalAlpha = Math.max(0.18, 0.72 - ring * 0.08);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, -0.18, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = borderColor;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1;
    for (let x = 40; x < width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  } else if (motif === 'constellation') {
    // Quiet star-node graph rendered once with zero animation
    const pts: Array<{ x: number; y: number; r: number }> = [];
    for (let i = 0; i < 18; i += 1) {
      pts.push({
        x: width * (0.35 + rand() * 0.62),
        y: height * (0.12 + rand() * 0.76),
        r: 1.8 + rand() * 2.2,
      });
    }
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.4;
    for (let i = 0; i < pts.length; i += 1) {
      for (let j = i + 1; j < pts.length; j += 1) {
        const dx = pts[i].x - pts[j].x;
        const dy = pts[i].y - pts[j].y;
        if (dx * dx + dy * dy < 145 * 145) {
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[j].x, pts[j].y);
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.68;
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (motif === 'waves') {
    ctx.strokeStyle = accentColor;
    for (let row = 0; row < 5; row += 1) {
      const baseY = 38 + row * 38;
      const amp = 10 + row * 2;
      const freq = 0.008 + row * 0.0012;
      const phase = rand() * Math.PI * 2;
      ctx.globalAlpha = Math.max(0.2, 0.55 - row * 0.06);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 24) {
        const y = baseY + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    // Soft editorial paper grain / subtle diagonal hatch lines
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.35;
    for (let x = -height; x < width + height; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, height);
      ctx.lineTo(x + height * 0.85, 0);
      ctx.stroke();
    }
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(width * 0.88, height * 0.25, 110, 0, Math.PI * 2);
    ctx.fill();
  }

  let dataUrl: string | null = null;
  try {
    dataUrl = canvas.toDataURL('image/png');
  } catch {
    return null;
  }

  if (BACKDROP_DATA_URL_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = BACKDROP_DATA_URL_CACHE.keys().next().value;
    if (oldestKey) BACKDROP_DATA_URL_CACHE.delete(oldestKey);
  }
  BACKDROP_DATA_URL_CACHE.set(cacheKey, dataUrl);
  return dataUrl;
}

/**
 * Optional one-shot Canvas decorative backdrop for subject hubs/covers.
 * Draws once (or on theme change), caches to a dataURL, runs ZERO animation loops
 * (0% CPU at rest), is non-interactive (`pointer-events-none`), and automatically
 * hides itself in monochrome, high-contrast, Irlen, and reduced-motion modes.
 */
export const SubjectStaticBackdrop: React.FC<SubjectStaticBackdropProps> = ({
  subjectKey = 'general',
  style,
  opacity = 0.14,
  className = '',
}) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [themeRevision, setThemeRevision] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof MutationObserver === 'undefined') return;
    const bump = () => setThemeRevision((r) => r + 1);
    const observer = new MutationObserver(bump);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class', 'style'],
    });
    const mqReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const mqContrast = window.matchMedia?.('(prefers-contrast: more)');
    mqReduced?.addEventListener?.('change', bump);
    mqContrast?.addEventListener?.('change', bump);
    return () => {
      observer.disconnect();
      mqReduced?.removeEventListener?.('change', bump);
      mqContrast?.removeEventListener?.('change', bump);
    };
  }, []);

  useEffect(() => {
    if (isCalmAccessibilityMode()) {
      setDataUrl(null);
      return;
    }
    const cs = window.getComputedStyle(document.documentElement);
    const accent = cs.getPropertyValue('--accent').trim() || '#25827b';
    const border = cs.getPropertyValue('--border').trim() || '#94a3b8';
    const resolvedStyle = resolveSubjectBackdropStyle(subjectKey, style);
    setDataUrl(renderOneShotBackdropDataUrl(subjectKey, resolvedStyle, accent, border));
  }, [subjectKey, style, themeRevision]);

  if (!dataUrl) return null;

  const clampedOpacity = Math.max(0.02, Math.min(0.35, opacity));

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-0 bg-no-repeat bg-cover bg-right ${className}`}
      style={{
        backgroundImage: `url(${dataUrl})`,
        opacity: clampedOpacity,
      }}
    />
  );
};
