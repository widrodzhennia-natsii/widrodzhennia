import React from 'react';

interface BlueprintSvgDefsProps {
  gridPatternId: string;
  hatchPatternId: string;
  arrowStartId: string;
  arrowEndId: string;
  hatchStrokeOpacity?: number;
}

export const BlueprintSvgDefs: React.FC<BlueprintSvgDefsProps> = ({
  gridPatternId,
  hatchPatternId,
  arrowStartId,
  arrowEndId,
  hatchStrokeOpacity = 0.48,
}) => (
  <defs>
    <pattern id={gridPatternId} width="20" height="20" patternUnits="userSpaceOnUse">
      <path
        d="M 20 0 L 0 0 0 20"
        fill="none"
        stroke="var(--border)"
        strokeWidth="0.7"
        strokeOpacity="0.6"
      />
    </pattern>
    <pattern
      id={hatchPatternId}
      width="8"
      height="8"
      patternTransform="rotate(45 0 0)"
      patternUnits="userSpaceOnUse"
    >
      <line
        x1="0"
        y1="0"
        x2="0"
        y2="8"
        stroke="var(--text-muted)"
        strokeWidth="1.5"
        strokeOpacity={hatchStrokeOpacity}
      />
    </pattern>
    <marker
      id={arrowStartId}
      viewBox="0 0 10 10"
      refX="2"
      refY="5"
      markerWidth="6"
      markerHeight="6"
      orient="auto"
    >
      <path d="M 9 1.5 L 1 5 L 9 8.5 z" fill="var(--text)" />
    </marker>
    <marker
      id={arrowEndId}
      viewBox="0 0 10 10"
      refX="8"
      refY="5"
      markerWidth="6"
      markerHeight="6"
      orient="auto"
    >
      <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="var(--text)" />
    </marker>
  </defs>
);
