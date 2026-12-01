import React from 'react';
import { Blueprint } from '../../../core/contracts/blueprint.schema';
import { BlueprintSvgDefs } from './BlueprintSvgDefs';
import { resolveBlueprintBoxColors, toFiniteNumber } from './blueprintSpecMeta';

interface GateElevationSvgProps {
  blueprint?: Blueprint | Record<string, any>;
  geo: Record<string, any>;
  gridPatternId: string;
  hatchPatternId: string;
  arrowStartId: string;
  arrowEndId: string;
  isMasked: (key: string) => boolean;
  isUnlocked: (key: string) => boolean;
}

export const GateElevationSvg: React.FC<GateElevationSvgProps> = ({
  blueprint,
  geo,
  gridPatternId,
  hatchPatternId,
  arrowStartId,
  arrowEndId,
  isMasked,
  isUnlocked,
}) => {
  const beamW = toFiniteNumber(geo.beamThicknessCm) ?? 30;
  const leftDoorW = toFiniteNumber(geo.doorLeftWidthCm) ?? 160;
  const rightDoorW = toFiniteNumber(geo.doorRightWidthCm) ?? leftDoorW;
  const fallbackSpanCm =
    blueprint?.totalSpanMeters !== undefined ? Math.round(Number(blueprint.totalSpanMeters) * 100) : 480;
  const totalW =
    toFiniteNumber(geo.totalWidthCm) ??
    toFiniteNumber(geo.totalWidth) ??
    Math.max(fallbackSpanCm, leftDoorW + rightDoorW + beamW * 2);
  const archH = toFiniteNumber(geo.archHeightCm) ?? toFiniteNumber(geo.heightCm) ?? 540;

  const innerContentW = leftDoorW + rightDoorW + beamW * 2;
  const centerGapW = Math.max(0, totalW - innerContentW);

  const drawX0 = 64;
  const drawW = 436;
  const groundY = 264;
  const topArchY = 64;
  const gateH = groundY - topArchY;

  const scaleX = drawW / Math.max(totalW, 1);
  const pxBeam = Math.max(20, beamW * scaleX);
  const pxRemaining = drawW - pxBeam * 2;
  const doorAndGapRaw = leftDoorW + rightDoorW + centerGapW;
  const pxLeftDoor = doorAndGapRaw > 0 ? (leftDoorW / doorAndGapRaw) * pxRemaining : pxRemaining / 2;
  const pxRightDoor = doorAndGapRaw > 0 ? (rightDoorW / doorAndGapRaw) * pxRemaining : pxRemaining / 2;
  const pxGap = Math.max(0, pxRemaining - pxLeftDoor - pxRightDoor);

  const xLeftBeam = drawX0;
  const xLeftDoor = xLeftBeam + pxBeam;
  const xGap = xLeftDoor + pxLeftDoor;
  const xRightDoor = xGap + pxGap;
  const xRightBeam = xRightDoor + pxRightDoor;
  const xEnd = drawX0 + drawW;

  const doorTopY = topArchY + 46;
  const doorH = groundY - doorTopY;
  const lintelH = 22;

  const totalColors = resolveBlueprintBoxColors(isMasked, isUnlocked, 'totalWidthCm');
  const archColors = resolveBlueprintBoxColors(isMasked, isUnlocked, 'archHeightCm');

  const totalWidthDisplay = isMasked('totalWidthCm')
    ? 'Повна ширина: ? см'
    : isUnlocked('totalWidthCm')
    ? `Повна ширина: ${totalW} см ✓`
    : `Повна ширина: ${totalW} см`;

  const archHeightDisplay = isMasked('archHeightCm')
    ? '? см'
    : isUnlocked('archHeightCm')
    ? `${archH} см ✓`
    : `${archH} см`;

  const leftDoorText = isMasked('doorLeftWidthCm') ? '? см' : `${leftDoorW} см`;
  const rightDoorText = isMasked('doorRightWidthCm') ? '? см' : `${rightDoorW} см`;
  const beamText = isMasked('beamThicknessCm') ? '?' : `${beamW}`;
  const gapText = isMasked('centerGapCm') || isMasked('clearanceCm') ? '? см' : `${centerGapW} см`;

  return (
    <svg
      viewBox="0 0 640 340"
      className="w-full h-auto block select-none"
      role="img"
      aria-label={`Технічне креслення: ${blueprint?.title || 'Захисна брама'}`}
    >
      <BlueprintSvgDefs
        gridPatternId={gridPatternId}
        hatchPatternId={hatchPatternId}
        arrowStartId={arrowStartId}
        arrowEndId={arrowEndId}
      />

      {/* Drafting sheet background & grid */}
      <rect
        x="1"
        y="1"
        width="638"
        height="338"
        rx="8"
        fill="var(--surface)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <rect x="10" y="10" width="620" height="320" rx="4" fill={`url(#${gridPatternId})`} />

      {/* Top Overall Width Dimension Line */}
      <line x1={drawX0} y1={topArchY - 6} x2={drawX0} y2={22} stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="3 2" />
      <line x1={xEnd} y1={topArchY - 6} x2={xEnd} y2={22} stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="3 2" />
      <line
        x1={drawX0 + 2}
        y1={32}
        x2={xEnd - 2}
        y2={32}
        stroke="var(--text)"
        strokeWidth="1.8"
        markerStart={`url(#${arrowStartId})`}
        markerEnd={`url(#${arrowEndId})`}
      />
      <rect x={drawX0 + drawW / 2 - 102} y={19} width="204" height="23" rx="4" fill="var(--surface)" />
      <rect
        x={drawX0 + drawW / 2 - 102}
        y={19}
        width="204"
        height="23"
        rx="4"
        fill={totalColors.fill}
        stroke={totalColors.stroke}
        strokeWidth="1.4"
      />
      <text
        x={drawX0 + drawW / 2}
        y={34}
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="800"
        fill={totalColors.textFill}
        fontFamily="var(--font-family-mono)"
      >
        {totalWidthDisplay}
      </text>

      {/* Ground Datum Line */}
      <line x1={drawX0 - 24} y1={groundY} x2={xEnd + 24} y2={groundY} stroke="var(--text)" strokeWidth="2.2" />
      <text
        x={drawX0 - 22}
        y={groundY - 6}
        fontSize="9.5"
        fontWeight="700"
        fill="var(--text-muted)"
        fontFamily="var(--font-family-mono)"
      >
        0.00
      </text>

      {/* Left & Right Structural Timber Pillars */}
      <rect x={xLeftBeam} y={topArchY + 26} width={pxBeam} height={gateH - 26} fill={`url(#${hatchPatternId})`} stroke="var(--text)" strokeWidth="2" />
      <rect x={xRightBeam} y={topArchY + 26} width={pxBeam} height={gateH - 26} fill={`url(#${hatchPatternId})`} stroke="var(--text)" strokeWidth="2" />

      {/* Upper Arch Crown & Horizontal Lintel Beam */}
      <path
        d={`M ${xLeftBeam} ${topArchY + 26} Q ${drawX0 + drawW / 2} ${topArchY - 12} ${xEnd} ${topArchY + 26} L ${xEnd} ${doorTopY} L ${xLeftBeam} ${doorTopY} Z`}
        fill="var(--surface-alt)"
        stroke="var(--text)"
        strokeWidth="2"
      />
      <rect x={xLeftBeam + pxBeam} y={doorTopY - lintelH} width={pxRemaining} height={lintelH} fill={`url(#${hatchPatternId})`} stroke="var(--text)" strokeWidth="1.6" />
      <path
        d={`M ${xLeftDoor} ${doorTopY - lintelH} Q ${drawX0 + drawW / 2} ${topArchY + 2} ${xRightBeam} ${doorTopY - lintelH}`}
        fill="none"
        stroke="var(--text-muted)"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />

      {/* Left Door Leaf */}
      <g>
        <rect x={xLeftDoor} y={doorTopY} width={pxLeftDoor} height={doorH} fill="var(--surface-alt)" stroke="var(--text)" strokeWidth="2" />
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line key={`lp-${ratio}`} x1={xLeftDoor + pxLeftDoor * ratio} y1={doorTopY} x2={xLeftDoor + pxLeftDoor * ratio} y2={groundY} stroke="var(--border-hover)" strokeWidth="1" />
        ))}
        <line x1={xLeftDoor + 4} y1={doorTopY + 18} x2={xLeftDoor + pxLeftDoor - 4} y2={groundY - 18} stroke="var(--text)" strokeWidth="1.8" strokeOpacity="0.45" />
        <rect x={xLeftDoor} y={doorTopY + 14} width={pxLeftDoor} height="8" fill="var(--surface)" stroke="var(--text)" strokeWidth="1.2" />
        <rect x={xLeftDoor} y={groundY - 22} width={pxLeftDoor} height="8" fill="var(--surface)" stroke="var(--text)" strokeWidth="1.2" />
        <rect x={xLeftDoor + pxLeftDoor / 2 - 42} y={doorTopY + doorH / 2 - 11} width="84" height="20" rx="4" fill="var(--surface)" stroke="var(--border)" strokeWidth="1" />
        <text x={xLeftDoor + pxLeftDoor / 2} y={doorTopY + doorH / 2 + 3} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--text)">
          {pxLeftDoor >= 85 ? 'Ліва стулка' : 'Ліва'}
        </text>
      </g>

      {/* Central Arch Gap / Clearance Zone */}
      {pxGap > 4 && (
        <g>
          <rect x={xGap} y={doorTopY} width={pxGap} height={doorH} fill="var(--bg)" stroke="var(--border-hover)" strokeWidth="1.4" strokeDasharray="5 3" />
          <line x1={xGap + pxGap / 2} y1={doorTopY + 8} x2={xGap + pxGap / 2} y2={groundY - 8} stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="6 3 2 3" />
          <text x={xGap + pxGap / 2} y={doorTopY + doorH / 2 - 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--text-muted)">
            Просвіт
          </text>
          <text x={xGap + pxGap / 2} y={doorTopY + doorH / 2 + 11} textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--text)" fontFamily="var(--font-family-mono)">
            {gapText}
          </text>
        </g>
      )}

      {/* Right Door Leaf */}
      <g>
        <rect x={xRightDoor} y={doorTopY} width={pxRightDoor} height={doorH} fill="var(--surface-alt)" stroke="var(--text)" strokeWidth="2" />
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line key={`rp-${ratio}`} x1={xRightDoor + pxRightDoor * ratio} y1={doorTopY} x2={xRightDoor + pxRightDoor * ratio} y2={groundY} stroke="var(--border-hover)" strokeWidth="1" />
        ))}
        <line x1={xRightDoor + pxRightDoor - 4} y1={doorTopY + 18} x2={xRightDoor + 4} y2={groundY - 18} stroke="var(--text)" strokeWidth="1.8" strokeOpacity="0.45" />
        <rect x={xRightDoor} y={doorTopY + 14} width={pxRightDoor} height="8" fill="var(--surface)" stroke="var(--text)" strokeWidth="1.2" />
        <rect x={xRightDoor} y={groundY - 22} width={pxRightDoor} height="8" fill="var(--surface)" stroke="var(--text)" strokeWidth="1.2" />
        <rect x={xRightDoor + pxRightDoor / 2 - 45} y={doorTopY + doorH / 2 - 11} width="90" height="20" rx="4" fill="var(--surface)" stroke="var(--border)" strokeWidth="1" />
        <text x={xRightDoor + pxRightDoor / 2} y={doorTopY + doorH / 2 + 3} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--text)">
          {pxRightDoor >= 85 ? 'Права стулка' : 'Права'}
        </text>
      </g>

      {/* Bottom Segmented Dimension Chain */}
      {[
        { x1: xLeftBeam, x2: xLeftDoor, label: beamText, sub: 'балка' },
        { x1: xLeftDoor, x2: xGap, label: leftDoorText, sub: '' },
        ...(pxGap > 4 ? [{ x1: xGap, x2: xRightDoor, label: gapText, sub: '' }] : []),
        { x1: xRightDoor, x2: xRightBeam, label: rightDoorText, sub: '' },
        { x1: xRightBeam, x2: xEnd, label: beamText, sub: 'балка' },
      ].map((seg, i) => {
        const mid = (seg.x1 + seg.x2) / 2;
        return (
          <g key={i}>
            <line x1={seg.x1} y1={groundY + 2} x2={seg.x1} y2={groundY + 34} stroke="var(--text-muted)" strokeWidth="1" />
            <line x1={seg.x2} y1={groundY + 2} x2={seg.x2} y2={groundY + 34} stroke="var(--text-muted)" strokeWidth="1" />
            <line
              x1={seg.x1 + 2}
              y1={groundY + 24}
              x2={seg.x2 - 2}
              y2={groundY + 24}
              stroke="var(--text)"
              strokeWidth="1.3"
              markerStart={`url(#${arrowStartId})`}
              markerEnd={`url(#${arrowEndId})`}
            />
            <text x={mid} y={groundY + 42} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--text)" fontFamily="var(--font-family-mono)">
              {seg.label}
            </text>
            {seg.sub && (
              <text x={mid} y={groundY + 54} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--text-muted)">
                {seg.sub}
              </text>
            )}
          </g>
        );
      })}

      {/* Right Vertical Dimension Line: Arch Height */}
      <line x1={drawX0 + drawW / 2} y1={topArchY + 6} x2={578} y2={topArchY + 6} stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="3 2" />
      <line x1={xEnd} y1={groundY} x2={578} y2={groundY} stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="3 2" />
      <line
        x1={566}
        y1={topArchY + 8}
        x2={566}
        y2={groundY - 2}
        stroke="var(--text)"
        strokeWidth="1.8"
        markerStart={`url(#${arrowStartId})`}
        markerEnd={`url(#${arrowEndId})`}
      />
      <rect x={518} y={(topArchY + groundY) / 2 - 20} width="102" height="40" rx="4" fill="var(--surface)" />
      <rect
        x={518}
        y={(topArchY + groundY) / 2 - 20}
        width="102"
        height="40"
        rx="4"
        fill={archColors.fill}
        stroke={archColors.stroke}
        strokeWidth="1.3"
      />
      <text x={569} y={(topArchY + groundY) / 2 - 4} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={archColors.subFill}>
        Висота арки
      </text>
      <text x={569} y={(topArchY + groundY) / 2 + 12} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={archColors.textFill} fontFamily="var(--font-family-mono)">
        {archHeightDisplay}
      </text>
    </svg>
  );
};
