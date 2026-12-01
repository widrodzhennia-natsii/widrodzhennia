export const KEY_TRANSLATIONS: Record<string, { label: string; unit?: string }> = {
  totalWidthCm: { label: 'Загальна ширина', unit: 'см' },
  totalWidth: { label: 'Загальна ширина', unit: 'см' },
  widthCm: { label: 'Ширина', unit: 'см' },
  width: { label: 'Ширина' },
  doorLeftWidthCm: { label: 'Ліва стулка', unit: 'см' },
  doorRightWidthCm: { label: 'Права стулка', unit: 'см' },
  doorsSumCm: { label: 'Ширина обох стулок', unit: 'см' },
  leftWidthCm: { label: 'Ліва частина', unit: 'см' },
  rightWidthCm: { label: 'Права частина', unit: 'см' },
  beamThicknessCm: { label: 'Товщина бічної балки', unit: 'см' },
  thicknessCm: { label: 'Товщина елемента', unit: 'см' },
  archHeightCm: { label: 'Висота арки', unit: 'см' },
  heightCm: { label: 'Висота', unit: 'см' },
  height: { label: 'Висота' },
  heightMeters: { label: 'Висота', unit: 'м' },
  lengthCm: { label: 'Довжина', unit: 'см' },
  length: { label: 'Довжина' },
  depthCm: { label: 'Глибина', unit: 'см' },
  depth: { label: 'Глибина' },
  spanMeters: { label: 'Проліт', unit: 'м' },
  totalSpanMeters: { label: 'Загальний проліт', unit: 'м' },
  clearanceCm: { label: 'Внутрішній просвіт', unit: 'см' },
  centerGapCm: { label: 'Арковий просвіт', unit: 'см' },
  gapCm: { label: 'Монтажний зазор', unit: 'см' },
  pillars: { label: 'Кількість опор', unit: 'шт.' },
  beamsRequired: { label: 'Балки несучі', unit: 'шт.' },
  planksRequired: { label: 'Дошки обшивки', unit: 'шт.' },
  nailsRequired: { label: 'Кріплення', unit: 'шт.' },
  steelBolts: { label: 'Сталеві стяжки', unit: 'шт.' },
  loadCapacityTons: { label: 'Несуча здатність', unit: 'т' },
  angleDeg: { label: 'Кут нахилу', unit: '°' },
  radiusCm: { label: 'Радіус дуги', unit: 'см' },
};

export function formatBlueprintSpec(
  rawKey: string,
  rawVal: unknown
): { label: string; value: string; unit: string } {
  const mapped = KEY_TRANSLATIONS[rawKey];
  if (mapped) {
    const unit = mapped.unit || '';
    const valStr = unit && typeof rawVal === 'number' ? `${rawVal} ${unit}` : String(rawVal);
    return { label: mapped.label, value: valStr, unit };
  }

  let unit = '';
  let cleanKey = rawKey;
  if (/Cm$/i.test(cleanKey)) {
    unit = 'см';
    cleanKey = cleanKey.replace(/Cm$/i, '');
  } else if (/Meters?$/i.test(cleanKey)) {
    unit = 'м';
    cleanKey = cleanKey.replace(/Meters?$/i, '');
  } else if (/Mm$/i.test(cleanKey)) {
    unit = 'мм';
    cleanKey = cleanKey.replace(/Mm$/i, '');
  } else if (/Tons?$/i.test(cleanKey)) {
    unit = 'т';
    cleanKey = cleanKey.replace(/Tons?$/i, '');
  }

  const spaced = cleanKey
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  const capitalized = spaced.charAt(0).toUpperCase() + spaced.slice(1);
  return {
    label: capitalized || 'Параметр',
    value: typeof rawVal === 'number' && unit ? `${rawVal} ${unit}` : String(rawVal),
    unit,
  };
}

export function toFiniteNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export interface BlueprintBoxColors {
  fill: string;
  stroke: string;
  textFill: string;
  subFill: string;
}

export function resolveBlueprintBoxColors(
  isMasked: (key: string) => boolean,
  isUnlocked: (key: string) => boolean,
  fieldKey: string
): BlueprintBoxColors {
  if (isMasked(fieldKey)) {
    return {
      fill: 'var(--hl-bg)',
      stroke: 'var(--hl-border)',
      textFill: 'var(--hl-text)',
      subFill: 'var(--hl-text)',
    };
  }
  if (isUnlocked(fieldKey)) {
    return {
      fill: 'var(--ok-bg)',
      stroke: 'var(--ok-border)',
      textFill: 'var(--ok-text)',
      subFill: 'var(--ok-text)',
    };
  }
  return {
    fill: 'var(--surface)',
    stroke: 'var(--border-hover)',
    textFill: 'var(--text)',
    subFill: 'var(--text-muted)',
  };
}
