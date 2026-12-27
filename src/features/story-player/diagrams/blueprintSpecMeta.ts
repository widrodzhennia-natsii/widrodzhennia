export const INTERNAL_BLUEPRINT_META_KEYS = new Set([
  'type',
  'kind',
  'shape',
  'mode',
  'id',
  'preset',
  'template',
  'variant',
  'category',
  'schema',
  'version',
  'rendermode',
  'layout',
]);

export function isInternalBlueprintMetaKey(rawKey: string): boolean {
  const normalized = String(rawKey || '').trim().toLowerCase();
  return !normalized || INTERNAL_BLUEPRINT_META_KEYS.has(normalized);
}

const TOKEN_TRANSLATIONS: Record<string, string> = {
  width: 'Ширина',
  height: 'Висота',
  depth: 'Глибина',
  length: 'Довжина',
  thickness: 'Товщина',
  radius: 'Радіус',
  diameter: 'Діаметр',
  span: 'Проліт',
  angle: 'Кут',
  gap: 'Зазор',
  clearance: 'Просвіт',
  allowance: 'Припуск',
  total: 'Загальний',
  left: 'Ліва',
  right: 'Права',
  center: 'Центр',
  top: 'Верх',
  bottom: 'Низ',
  min: 'Мін.',
  max: 'Макс.',
  area: 'Площа',
  perimeter: 'Периметр',
  volume: 'Об’єм',
  mass: 'Маса',
  weight: 'Вага',
  pillars: 'Опори',
  beams: 'Балки',
  planks: 'Дошки',
  nails: 'Кріплення',
  bolts: 'Болти',
  sheets: 'Листи',
  wood: 'Деревина',
  oak: 'Дуб',
  pine: 'Сосна',
  plywood: 'Фанера',
  steel: 'Сталь',
  required: 'потрібно',
  count: 'кількість',
  step: 'крок',
  pitch: 'крок',
  spacing: 'інтервал',
  margin: 'відступ',
  offset: 'зсув',
  border: 'рамка',
  frame: 'каркас',
  panel: 'панель',
  side: 'бік',
  base: 'основа',
  slot: 'паз',
  hole: 'отвір',
  wall: 'стіна',
  door: 'двері',
  window: 'вікно',
  floor: 'підлога',
  roof: 'дах',
  load: 'навантаження',
  force: 'сила',
  speed: 'швидкість',
  power: 'потужність',
  capacity: 'місткість',
  ratio: 'співвідношення',
  scale: 'масштаб',
  outer: 'зовнішній',
  inner: 'внутрішній',
  layer: 'шар',
  section: 'переріз',
  segment: 'сегмент',
  edge: 'край',
  corner: 'кут',
  tolerance: 'допуск',
  cut: 'різ',
  material: 'матеріал',
  part: 'деталь',
  detail: 'деталь',
  front: 'передня',
  back: 'задня',
  size: 'розмір',
};

export const KEY_TRANSLATIONS: Record<string, { label: string; unit?: string }> = {
  totalWidthCm: { label: 'Загальна ширина', unit: 'см' },
  totalWidth: { label: 'Загальна ширина', unit: 'см' },
  widthCm: { label: 'Ширина', unit: 'см' },
  widthMm: { label: 'Ширина', unit: 'мм' },
  width: { label: 'Ширина' },
  doorLeftWidthCm: { label: 'Ліва стулка', unit: 'см' },
  doorRightWidthCm: { label: 'Права стулка', unit: 'см' },
  doorsSumCm: { label: 'Ширина обох стулок', unit: 'см' },
  leftWidthCm: { label: 'Ліва частина', unit: 'см' },
  rightWidthCm: { label: 'Права частина', unit: 'см' },
  beamThicknessCm: { label: 'Товщина бічної балки', unit: 'см' },
  thicknessCm: { label: 'Товщина елемента', unit: 'см' },
  thicknessMm: { label: 'Товщина елемента', unit: 'мм' },
  archHeightCm: { label: 'Висота арки', unit: 'см' },
  heightCm: { label: 'Висота', unit: 'см' },
  heightMm: { label: 'Висота', unit: 'мм' },
  height: { label: 'Висота' },
  heightMeters: { label: 'Висота', unit: 'м' },
  lengthCm: { label: 'Довжина', unit: 'см' },
  lengthMm: { label: 'Довжина', unit: 'мм' },
  length: { label: 'Довжина' },
  depthCm: { label: 'Глибина', unit: 'см' },
  depthMm: { label: 'Глибина', unit: 'мм' },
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
  radiusMm: { label: 'Радіус дуги', unit: 'мм' },
  diameterCm: { label: 'Діаметр', unit: 'см' },
  diameterMm: { label: 'Діаметр', unit: 'мм' },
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
  } else if (/Deg$/i.test(cleanKey)) {
    unit = '°';
    cleanKey = cleanKey.replace(/Deg$/i, '');
  } else if (/Kg$/i.test(cleanKey)) {
    unit = 'кг';
    cleanKey = cleanKey.replace(/Kg$/i, '');
  } else if (/(?:Pct|Percent)$/i.test(cleanKey)) {
    unit = '%';
    cleanKey = cleanKey.replace(/(?:Pct|Percent)$/i, '');
  } else if (/Sec$/i.test(cleanKey)) {
    unit = 'с';
    cleanKey = cleanKey.replace(/Sec$/i, '');
  }

  const tokens = cleanKey
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const translatedTokens = tokens
    .map((tok) => {
      const lower = tok.toLowerCase();
      if (TOKEN_TRANSLATIONS[lower]) return TOKEN_TRANSLATIONS[lower];
      return /[а-яА-ЯіІїЇєЄґҐ]/.test(tok) ? tok : '';
    })
    .filter(Boolean);

  const joinedLabel = translatedTokens
    .map((word, idx) => (idx === 0 ? word : word.toLowerCase()))
    .join(' ')
    .trim();
  const capitalized = joinedLabel
    ? joinedLabel.charAt(0).toUpperCase() + joinedLabel.slice(1)
    : 'Параметр';

  return {
    label: capitalized,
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
