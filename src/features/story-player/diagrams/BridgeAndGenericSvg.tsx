import React from 'react';
import { Blueprint } from '../../../core/contracts/blueprint.schema';
import { BlueprintSvgDefs } from './BlueprintSvgDefs';
import { resolveBlueprintBoxColors, toFiniteNumber } from './blueprintSpecMeta';

interface BlueprintSceneSvgProps {
  blueprint?: Blueprint | Record<string, any>;
  geo: Record<string, any>;
  gridPatternId: string;
  hatchPatternId: string;
  arrowStartId: string;
  arrowEndId: string;
  isMasked: (key: string) => boolean;
  isUnlocked: (key: string) => boolean;
}

export const BridgeElevationSvg: React.FC<BlueprintSceneSvgProps> = ({
  blueprint,
  geo,
  gridPatternId,
  hatchPatternId,
  arrowStartId,
  arrowEndId,
  isMasked,
  isUnlocked,
}) => {
  const spanM = toFiniteNumber(geo.spanMeters) ?? blueprint?.totalSpanMeters ?? 12;
  const heightM = toFiniteNumber(geo.heightMeters) ?? toFiniteNumber(geo.height) ?? 4.5;
  const pillars = toFiniteNumber(geo.pillars) ?? 2;

  const spanColors = resolveBlueprintBoxColors(isMasked, isUnlocked, 'spanMeters');
  const heightColors = resolveBlueprintBoxColors(isMasked, isUnlocked, 'heightMeters');

  return (
    <svg
      viewBox="0 0 640 240"
      className="w-full h-auto block select-none"
      role="img"
      aria-label={`Схема мосту: проліт ${spanM} м`}
    >
      <BlueprintSvgDefs
        gridPatternId={gridPatternId}
        hatchPatternId={hatchPatternId}
        arrowStartId={arrowStartId}
        arrowEndId={arrowEndId}
      />

      <rect x="1" y="1" width="638" height="238" rx="8" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.2" />
      <rect x="10" y="10" width="620" height="220" rx="4" fill={`url(#${gridPatternId})`} />

      <line x1="70" y1="36" x2="510" y2="36" stroke="var(--text)" strokeWidth="1.8" markerStart={`url(#${arrowStartId})`} markerEnd={`url(#${arrowEndId})`} />
      <rect x="208" y="24" width="164" height="22" rx="4" fill="var(--surface)" />
      <rect x="208" y="24" width="164" height="22" rx="4" fill={spanColors.fill} stroke={spanColors.stroke} strokeWidth="1.2" />
      <text x="290" y="39" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={spanColors.textFill} fontFamily="var(--font-family-mono)">
        {isMasked('spanMeters') ? 'Проліт: ? м' : `Проліт: ${spanM} м`}
      </text>

      <rect x="54" y="84" width="472" height="18" fill={`url(#${hatchPatternId})`} stroke="var(--text)" strokeWidth="2" />
      <path d="M 95 190 Q 290 98 485 190" fill="none" stroke="var(--text)" strokeWidth="3" />
      <rect x="75" y="102" width="32" height="90" fill={`url(#${hatchPatternId})`} stroke="var(--text)" strokeWidth="2" />
      <rect x="473" y="102" width="32" height="90" fill={`url(#${hatchPatternId})`} stroke="var(--text)" strokeWidth="2" />
      {pillars >= 3 && (
        <rect x="274" y="102" width="32" height="90" fill={`url(#${hatchPatternId})`} stroke="var(--text)" strokeWidth="2" />
      )}

      <line x1="36" y1="192" x2="544" y2="192" stroke="var(--text)" strokeWidth="2" />

      <line x1="560" y1="84" x2="560" y2="192" stroke="var(--text)" strokeWidth="1.8" markerStart={`url(#${arrowStartId})`} markerEnd={`url(#${arrowEndId})`} />
      <rect x="524" y="122" width="88" height="36" rx="4" fill="var(--surface)" />
      <rect x="524" y="122" width="88" height="36" rx="4" fill={heightColors.fill} stroke={heightColors.stroke} strokeWidth="1.2" />
      <text x="568" y="136" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={heightColors.subFill}>Висота</text>
      <text x="568" y="150" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={heightColors.textFill} fontFamily="var(--font-family-mono)">
        {isMasked('heightMeters') ? '? м' : `${heightM} м`}
      </text>
    </svg>
  );
};

export const GenericSchematicSvg: React.FC<BlueprintSceneSvgProps> = ({
  blueprint,
  geo,
  gridPatternId,
  hatchPatternId,
  arrowStartId,
  arrowEndId,
  isMasked,
  isUnlocked,
}) => {
  const dims = (blueprint as Blueprint | undefined)?.dimensions;
  const w =
    toFiniteNumber(dims?.width) ??
    toFiniteNumber(dims?.length) ??
    toFiniteNumber(geo.widthMm) ??
    toFiniteNumber(geo.lengthMm) ??
    toFiniteNumber(geo.width) ??
    toFiniteNumber(geo.widthCm) ??
    toFiniteNumber(geo.totalWidthCm) ??
    (blueprint?.totalSpanMeters ? Math.round(blueprint.totalSpanMeters * 100) : 100);
  const h =
    toFiniteNumber(dims?.height) ??
    toFiniteNumber(geo.heightMm) ??
    toFiniteNumber(geo.height) ??
    toFiniteNumber(geo.heightCm) ??
    toFiniteNumber(geo.archHeightCm) ??
    60;
  const depth =
    toFiniteNumber(dims?.depth) ??
    toFiniteNumber(geo.depthMm) ??
    toFiniteNumber(geo.depthCm) ??
    toFiniteNumber(geo.depth);
  const hasMm =
    geo.widthMm !== undefined ||
    geo.heightMm !== undefined ||
    geo.lengthMm !== undefined ||
    geo.depthMm !== undefined;
  const hasCm =
    geo.totalWidthCm !== undefined ||
    geo.archHeightCm !== undefined ||
    geo.widthCm !== undefined ||
    geo.heightCm !== undefined ||
    geo.depthCm !== undefined;
  const unitLabel = hasMm ? 'мм' : hasCm ? 'см' : blueprint?.totalSpanMeters ? 'м' : 'од.';
  const wKey =
    geo.widthMm !== undefined
      ? 'widthMm'
      : geo.totalWidthCm !== undefined
      ? 'totalWidthCm'
      : geo.widthCm !== undefined
      ? 'widthCm'
      : 'width';
  const hKey =
    geo.heightMm !== undefined
      ? 'heightMm'
      : geo.archHeightCm !== undefined
      ? 'archHeightCm'
      : geo.heightCm !== undefined
      ? 'heightCm'
      : 'height';
  const dKey =
    geo.depthMm !== undefined
      ? 'depthMm'
      : geo.depthCm !== undefined
      ? 'depthCm'
      : 'depth';
  const dUnitLabel =
    geo.depthMm !== undefined ? 'мм' : geo.depthCm !== undefined ? 'см' : unitLabel;
  const wColors = resolveBlueprintBoxColors(isMasked, isUnlocked, wKey);
  const hColors = resolveBlueprintBoxColors(isMasked, isUnlocked, hKey);
  const dColors = resolveBlueprintBoxColors(isMasked, isUnlocked, dKey);
  const svgH = depth !== null ? 252 : 230;
  const outerH = svgH - 2;
  const gridH = svgH - 22;

  return (
    <svg
      viewBox={`0 0 640 ${svgH}`}
      className="w-full h-auto block select-none"
      role="img"
      aria-label={`Схема конструкції: ${blueprint?.title || 'Об’єкт'}`}
    >
      <BlueprintSvgDefs
        gridPatternId={gridPatternId}
        hatchPatternId={hatchPatternId}
        arrowStartId={arrowStartId}
        arrowEndId={arrowEndId}
        hatchStrokeOpacity={0.4}
      />

      <rect x="1" y="1" width="638" height={outerH} rx="8" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.2" />
      <rect x="10" y="10" width="620" height={gridH} rx="4" fill={`url(#${gridPatternId})`} />

      <line x1="90" y1="36" x2="490" y2="36" stroke="var(--text)" strokeWidth="1.8" markerStart={`url(#${arrowStartId})`} markerEnd={`url(#${arrowEndId})`} />
      <rect x="215" y="24" width="150" height="22" rx="4" fill="var(--surface)" />
      <rect x="215" y="24" width="150" height="22" rx="4" fill={wColors.fill} stroke={wColors.stroke} strokeWidth="1.2" />
      <text x="290" y="39" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={wColors.textFill} fontFamily="var(--font-family-mono)">
        {isMasked(wKey) ? `Ширина: ? ${unitLabel}` : `Ширина: ${w} ${unitLabel}`}
      </text>

      {depth !== null && (
        <g>
          <polygon
            points="90,64 114,48 514,48 490,64"
            fill="var(--surface-alt)"
            stroke="var(--text)"
            strokeWidth="1.4"
            strokeLinejoin="round"
            opacity="0.85"
          />
          <polygon
            points="490,64 514,48 514,176 490,192"
            fill={`url(#${hatchPatternId})`}
            stroke="var(--text)"
            strokeWidth="1.4"
            strokeLinejoin="round"
            opacity="0.85"
          />
        </g>
      )}

      <rect x="90" y="64" width="400" height="128" fill="var(--surface-alt)" stroke="var(--text)" strokeWidth="2" />
      <rect x="106" y="80" width="368" height="96" fill={`url(#${hatchPatternId})`} stroke="var(--border-hover)" strokeWidth="1.2" strokeDasharray="5 3" />
      <line x1="290" y1="54" x2="290" y2="202" stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="6 3 2 3" />
      <rect x="170" y="114" width="240" height="28" rx="4" fill="var(--surface)" stroke="var(--border)" strokeWidth="1" />
      <text x="290" y="132" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text)">
        {blueprint?.title || 'Схема об’єкта'}
      </text>

      <line x1={depth !== null ? 556 : 540} y1="64" x2={depth !== null ? 556 : 540} y2="192" stroke="var(--text)" strokeWidth="1.8" markerStart={`url(#${arrowStartId})`} markerEnd={`url(#${arrowEndId})`} />
      <rect x={depth !== null ? 514 : 498} y="110" width="98" height="36" rx="4" fill="var(--surface)" />
      <rect x={depth !== null ? 514 : 498} y="110" width="98" height="36" rx="4" fill={hColors.fill} stroke={hColors.stroke} strokeWidth="1.2" />
      <text x={depth !== null ? 563 : 547} y="124" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={hColors.subFill}>Висота</text>
      <text x={depth !== null ? 563 : 547} y="139" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={hColors.textFill} fontFamily="var(--font-family-mono)">
        {isMasked(hKey) ? `? ${unitLabel}` : `${h} ${unitLabel}`}
      </text>

      {depth !== null && (
        <g>
          <line x1="490" y1="201" x2="514" y2="185" stroke="var(--text)" strokeWidth="1.5" markerStart={`url(#${arrowStartId})`} markerEnd={`url(#${arrowEndId})`} />
          <rect x="206" y="208" width="168" height="24" rx="4" fill="var(--surface)" />
          <rect x="206" y="208" width="168" height="24" rx="4" fill={dColors.fill} stroke={dColors.stroke} strokeWidth="1.2" />
          <text x="290" y="224" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={dColors.textFill} fontFamily="var(--font-family-mono)">
            {isMasked(dKey) ? `Глибина: ? ${dUnitLabel}` : `Глибина: ${depth} ${dUnitLabel}`}
          </text>
        </g>
      )}
    </svg>
  );
};
