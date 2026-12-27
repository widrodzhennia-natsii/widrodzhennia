import React from 'react';
import { SvgHatchDefs, useWidgetHatchIds } from '../SvgHatchDefs';
import { WidgetDefinition, strArg } from '../widget.types';
import { stripInlineMarkup } from '../../../core/utils/stripInlineMarkup';

const wrapSvgWords = (text: string, maxChars: number): string[] => {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return ['—'];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushWord = (word: string) => {
    if (word.length <= maxChars) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
      return;
    }

    if (current) {
      lines.push(current);
      current = '';
    }
    let idx = 0;
    while (idx < word.length) {
      const chunk = word.slice(idx, idx + maxChars - 1);
      const hasMore = idx + maxChars - 1 < word.length;
      if (hasMore) {
        lines.push(`${chunk}-`);
      } else {
        current = word.slice(idx);
      }
      idx += maxChars - 1;
    }
  };

  words.forEach(pushWord);
  if (current) lines.push(current);
  return lines;
};

interface VennCalloutBoxProps {
  cx: number;
  cy: number;
  width: number;
  lines: string[];
  stroke: string;
  strokeDasharray?: string;
  textFill?: string;
  anchorX: number;
  anchorY: number;
  edgeSide: 'left' | 'right' | 'top' | 'bottom';
  prefixSymbol?: string;
}

export const VennCalloutBox: React.FC<VennCalloutBoxProps> = ({
  cx,
  cy,
  width,
  lines,
  stroke,
  strokeDasharray,
  textFill = 'var(--text)',
  anchorX,
  anchorY,
  edgeSide,
  prefixSymbol,
}) => {
  const lineH = 14.5;
  const boxH = lines.length * lineH + 10;
  const x = cx - width / 2;
  const y = cy - boxH / 2;
  const lineStartX =
    edgeSide === 'left' ? x + width : edgeSide === 'right' ? x : cx;
  const lineStartY =
    edgeSide === 'top' ? y + boxH : edgeSide === 'bottom' ? y : cy;

  return (
    <g>
      <line
        x1={lineStartX}
        y1={lineStartY}
        x2={anchorX}
        y2={anchorY}
        stroke="var(--surface)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <line
        x1={lineStartX}
        y1={lineStartY}
        x2={anchorX}
        y2={anchorY}
        stroke={stroke}
        strokeWidth="1.6"
        strokeDasharray={strokeDasharray}
        strokeLinecap="round"
      />
      <circle
        cx={anchorX}
        cy={anchorY}
        r="3.8"
        fill={stroke}
        stroke="var(--surface)"
        strokeWidth="1.6"
      />

      <rect
        x={x}
        y={y}
        width={width}
        height={boxH}
        rx="6"
        fill="var(--surface)"
        fillOpacity="0.96"
        stroke={stroke}
        strokeWidth="1.5"
        strokeDasharray={strokeDasharray}
      />
      {lines.map((lineText, idx) => {
        const textY = y + 16 + idx * lineH;
        const displayLine =
          idx === 0 && prefixSymbol ? `${prefixSymbol} ${lineText}` : lineText;
        return (
          <text
            key={idx}
            x={cx}
            y={textY}
            textAnchor="middle"
            fontSize="11.2"
            fontWeight="800"
            fill={textFill}
          >
            {displayLine}
          </text>
        );
      })}
    </g>
  );
};

export const VennSvg: React.FC<{ a: string; b: string; both: string; c?: string }> = ({
  a,
  b,
  both,
  c,
}) => {
  const ids = useWidgetHatchIds();
  const cleanA = stripInlineMarkup(a);
  const cleanB = stripInlineMarkup(b);
  const cleanBoth = stripInlineMarkup(both);
  const cleanC = c ? stripInlineMarkup(c) : '';
  const aLines = wrapSvgWords(cleanA, 12);
  const bLines = wrapSvgWords(cleanB, 12);

  if (cleanC && cleanC.trim()) {
    const bothLines = wrapSvgWords(cleanBoth, 28);
    const cLines = wrapSvgWords(cleanC, 32);

    const topBoxH = bothLines.length * 14.5 + 10;
    const bothCy = 6 + topBoxH / 2;
    const cy = 6 + topBoxH + 54;
    const cBoxH = cLines.length * 14.5 + 10;
    const cCy = cy + 72 + 14 + cBoxH / 2;
    const svgHeight = cy + 72 + 14 + cBoxH + 6;

    const bothW = Math.min(
      260,
      Math.max(96, Math.max(...bothLines.map((l) => l.length + 2)) * 7.1 + 22)
    );
    const cW = Math.min(
      300,
      Math.max(96, Math.max(...cLines.map((l) => l.length)) * 7.1 + 22)
    );

    return (
      <svg
        viewBox={`0 0 360 ${svgHeight}`}
        className="block mx-auto w-full max-w-[520px] h-auto"
        role="img"
        aria-label="Діаграма Ейлера-Венна"
      >
        <SvgHatchDefs ids={ids} />
        <circle
          cx="154"
          cy={cy}
          r="41"
          fill={`url(#${ids.diagA})`}
          fillOpacity="0.58"
          stroke="var(--accent)"
          strokeWidth="2"
        />
        <circle
          cx="206"
          cy={cy}
          r="41"
          fill={`url(#${ids.diagB})`}
          fillOpacity="0.58"
          stroke="var(--ok-border)"
          strokeWidth="2"
          strokeDasharray="5 2"
        />
        <circle
          cx="180"
          cy={cy + 31}
          r="41"
          fill={`url(#${ids.dots})`}
          fillOpacity="0.5"
          stroke="var(--text)"
          strokeWidth="1.6"
          strokeDasharray="2 2"
        />

        <VennCalloutBox
          cx={53}
          cy={cy - 4}
          width={102}
          lines={aLines}
          stroke="var(--accent)"
          anchorX={132}
          anchorY={cy - 4}
          edgeSide="left"
        />
        <VennCalloutBox
          cx={307}
          cy={cy - 4}
          width={102}
          lines={bLines}
          stroke="var(--ok-border)"
          strokeDasharray="4 2"
          anchorX={228}
          anchorY={cy - 4}
          edgeSide="right"
        />
        <VennCalloutBox
          cx={180}
          cy={bothCy}
          width={bothW}
          lines={bothLines}
          stroke="var(--primary-dark)"
          textFill="var(--primary-dark)"
          anchorX={180}
          anchorY={cy - 10}
          edgeSide="top"
          prefixSymbol="∩"
        />
        <VennCalloutBox
          cx={180}
          cy={cCy}
          width={cW}
          lines={cLines}
          stroke="var(--text)"
          strokeDasharray="2 2"
          anchorX={180}
          anchorY={cy + 52}
          edgeSide="bottom"
        />
      </svg>
    );
  }

  const bothLines = wrapSvgWords(cleanBoth, 36);
  const bothBoxH = bothLines.length * 14.5 + 10;
  const cy = 60;
  const bothCy = 124 + bothBoxH / 2;
  const svgHeight = 124 + bothBoxH + 6;
  const bothW = Math.min(
    344,
    Math.max(104, Math.max(...bothLines.map((l) => l.length + 2)) * 7.1 + 24)
  );

  return (
    <svg
      viewBox={`0 0 360 ${svgHeight}`}
      className="block mx-auto w-full max-w-[520px] h-auto"
      role="img"
      aria-label="Діаграма Ейлера-Венна"
    >
      <SvgHatchDefs ids={ids} />
      <circle
        cx="154"
        cy={cy}
        r="44"
        fill={`url(#${ids.diagA})`}
        fillOpacity="0.58"
        stroke="var(--accent)"
        strokeWidth="2"
      />
      <circle
        cx="206"
        cy={cy}
        r="44"
        fill={`url(#${ids.diagB})`}
        fillOpacity="0.58"
        stroke="var(--ok-border)"
        strokeWidth="2"
        strokeDasharray="5 2"
      />

      <VennCalloutBox
        cx={53}
        cy={cy}
        width={102}
        lines={aLines}
        stroke="var(--accent)"
        anchorX={132}
        anchorY={cy}
        edgeSide="left"
      />
      <VennCalloutBox
        cx={307}
        cy={cy}
        width={102}
        lines={bLines}
        stroke="var(--ok-border)"
        strokeDasharray="4 2"
        anchorX={228}
        anchorY={cy}
        edgeSide="right"
      />
      <VennCalloutBox
        cx={180}
        cy={bothCy}
        width={bothW}
        lines={bothLines}
        stroke="var(--primary-dark)"
        textFill="var(--primary-dark)"
        anchorX={180}
        anchorY={cy}
        edgeSide="bottom"
        prefixSymbol="∩"
      />
    </svg>
  );
};

export const VENN_WIDGETS: Record<string, WidgetDefinition> = {
  venn: {
    type: 'venn',
    label: 'Діаграма Ейлера-Венна',
    category: 'humanities',
    render: (args) => (
      <VennSvg
        a={strArg(args, ['a'], 'Множина A', 0)}
        b={strArg(args, ['b'], 'Множина B', 1)}
        both={strArg(args, ['both', 'intersection'], 'A ∩ B', 2)}
        c={args.params.c}
      />
    ),
  },
};
