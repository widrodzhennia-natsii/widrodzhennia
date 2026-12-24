import React, { useMemo } from 'react';
import {
  EarnedKeepsakeRecord,
  KEEPSAKE_VISUAL_PRESET_LABELS,
} from '../../core/contracts/keepsake.contract';
import { buildKeepsakeSvgString } from '../../core/keepsakes/keepsakeSvgBuilder';
import { resolveExportThemePalette } from '../export/exportThemeStyles';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';

interface KeepsakeArtworkViewProps {
  record: EarnedKeepsakeRecord;
  isMono?: boolean;
  className?: string;
}

export const KeepsakeArtworkView: React.FC<KeepsakeArtworkViewProps> = ({
  record,
  isMono = false,
  className = '',
}) => {
  const themeKey = useVisualThemeKey();

  const svgDataUri = useMemo(() => {
    const palette = resolveExportThemePalette(isMono ? 'bw' : 'active');
    const svgXml = buildKeepsakeSvgString(record, {
      mode: 'ui',
      isMono,
      palette,
      title: record.title,
    });
    const encoded = encodeURIComponent(svgXml)
      .replace(/'/g, '%27')
      .replace(/"/g, '%22');
    return `data:image/svg+xml;charset=utf-8,${encoded}`;
  }, [record, isMono, themeKey]);

  const presetLabel = KEEPSAKE_VISUAL_PRESET_LABELS[record.visualPreset] || 'Пам’ятка';

  return (
    <div
      className={`rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden min-w-0 max-w-full ${className}`}
    >
      <img
        src={svgDataUri}
        alt={`${record.title} (${presetLabel})`}
        className="w-full h-auto block"
        loading="lazy"
      />
    </div>
  );
};
