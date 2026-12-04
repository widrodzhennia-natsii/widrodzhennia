import React, { useId } from 'react';
import { Blueprint } from '../../core/contracts/blueprint.schema';
import { formatBlueprintSpec, isInternalBlueprintMetaKey } from './diagrams/blueprintSpecMeta';
import { GateElevationSvg } from './diagrams/GateElevationSvg';
import { BridgeElevationSvg, GenericSchematicSvg } from './diagrams/BridgeAndGenericSvg';

interface BlueprintDiagramCardProps {
  blueprint?: Blueprint | Record<string, any>;
  geometry?: Record<string, any>;
  /** Keys hidden behind `?` until calculated by the student */
  maskedKeys?: string[];
  /** Keys unlocked during multi-component / progressive calculation */
  unlockedKeys?: string[];
  /** Optional claim shown in Logical Review mode */
  claimedBanner?: { label?: string; value: string | number };
}

export const BlueprintDiagramCard: React.FC<BlueprintDiagramCardProps> = ({
  blueprint,
  geometry,
  maskedKeys = [],
  unlockedKeys = [],
  claimedBanner,
}) => {
  const uid = useId().replace(/:/g, '');
  const gridPatternId = `bp-grid-${uid}`;
  const hatchPatternId = `bp-hatch-${uid}`;
  const arrowStartId = `bp-arrow-start-${uid}`;
  const arrowEndId = `bp-arrow-end-${uid}`;

  const unlockedSet = new Set(unlockedKeys);
  const isMasked = (key: string) => maskedKeys.includes(key) && !unlockedSet.has(key);
  const isUnlocked = (key: string) => unlockedSet.has(key);

  const geo: Record<string, any> = {
    ...(blueprint?.geometry || {}),
    ...(geometry || {}),
  };
  const materialEntries = Object.entries(blueprint?.materials || {}).filter(
    ([key]) => !isInternalBlueprintMetaKey(key)
  );
  const geoEntries = Object.entries(geo).filter(([key]) => !isInternalBlueprintMetaKey(key));

  if (!blueprint && geoEntries.length === 0) return null;

  const isGateBlueprint =
    blueprint?.category === 'gate' ||
    blueprint?.id?.includes('gate') ||
    geo.doorLeftWidthCm !== undefined ||
    geo.doorRightWidthCm !== undefined ||
    geo.archHeightCm !== undefined;

  const isBridgeBlueprint =
    blueprint?.category === 'bridge' ||
    blueprint?.id?.includes('bridge') ||
    geo.spanMeters !== undefined ||
    geo.pillars !== undefined;

  const svgProps = {
    blueprint,
    geo,
    gridPatternId,
    hatchPatternId,
    arrowStartId,
    arrowEndId,
    isMasked,
    isUnlocked,
  };

  return (
    <div className="p-3.5 sm:p-4 bg-[var(--surface-alt)] border border-[var(--border-hover)] rounded-[var(--radius-md)] space-y-3 text-xs text-[var(--text)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
        <span className="font-extrabold text-xs sm:text-sm text-[var(--text)]">
          📐 {blueprint?.title || 'Технічне креслення об’єкта'}
        </span>
        {blueprint?.totalSpanMeters !== undefined && !isMasked('totalSpanMeters') && !isMasked('totalWidthCm') && (
          <span className="text-[11px] font-mono font-bold text-[var(--text-muted)] tabular-nums">
            Загальний проліт: {blueprint.totalSpanMeters} м
          </span>
        )}
      </div>

      {claimedBanner && (
        <div className="p-2.5 bg-[var(--hl-bg)] border border-[var(--hl-border)] rounded-[var(--radius-sm)] text-[var(--hl-text)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <span>📋 {claimedBanner.label || 'Запис у документі на перевірку'}:</span>
          <span className="font-mono font-extrabold">{String(claimedBanner.value)}</span>
        </div>
      )}

      {blueprint?.description && (
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">{blueprint.description}</p>
      )}

      {/* Holistic Technical SVG Blueprint with Dimension Lines */}
      <div className="rounded-[var(--radius-sm)] overflow-hidden bg-[var(--surface)] shadow-xs">
        {isGateBlueprint ? (
          <GateElevationSvg {...svgProps} />
        ) : isBridgeBlueprint ? (
          <BridgeElevationSvg {...svgProps} />
        ) : (
          <GenericSchematicSvg {...svgProps} />
        )}
      </div>

      {/* Translated Ukrainian Engineering Parameters */}
      {geoEntries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 font-mono text-[11px] tabular-nums">
          {geoEntries.map(([key, val]) => {
            const spec = formatBlueprintSpec(key, val);
            const masked = isMasked(key);
            const unlocked = isUnlocked(key);

            const cardClass = masked
              ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
              : unlocked
              ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]';

            return (
              <div
                key={key}
                className={`px-2.5 py-1.5 rounded-[var(--radius-sm)] border flex items-center justify-between gap-2 ${cardClass}`}
              >
                <span className={`font-sans font-semibold ${masked || unlocked ? 'opacity-95' : 'text-[var(--text-muted)]'}`}>
                  {spec.label}
                </span>
                <strong className="font-extrabold">
                  {masked
                    ? `? ${spec.unit || '(обчислити)'}`
                    : unlocked
                    ? `${spec.value} ✓`
                    : spec.value}
                </strong>
              </div>
            );
          })}
        </div>
      )}

      {/* Translated Materials Summary */}
      {materialEntries.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-[var(--border)] text-[11px] text-[var(--text-muted)] tabular-nums">
          <span className="font-bold text-[var(--text)]">Матеріали:</span>
          {materialEntries.map(([key, val], idx) => {
            const spec = formatBlueprintSpec(key, val);
            const masked = isMasked(key);
            return (
              <span key={key}>
                {idx > 0 && <span className="mr-3 opacity-60">·</span>}
                {spec.label}:{' '}
                <strong className="font-mono text-[var(--text)]">
                  {masked ? `? ${spec.unit}` : spec.value}
                </strong>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
