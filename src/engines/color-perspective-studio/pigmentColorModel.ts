export type PigmentId = 'yellow' | 'red' | 'blue' | 'white' | 'black';

export interface ColorPerspectiveConfig {
  mode?: 'color_mix' | 'perspective' | 'shading';
  title?: string;
  instruction?: string;
  targetColor?: string;
  availablePigments?: PigmentId[];
  targetHorizon?: number;
  targetVanishing?: number;
  tolerance?: number;
  targetLightAngle?: number;
  toleranceAngle?: number;
  successMessage?: string;
}

export interface PigmentMeta {
  id: PigmentId;
  name: string;
  symbol: string;
  tempLabel: string;
  swatchHsl: string;
}

export interface MixedColorResult {
  id: string;
  name: string;
  temp: string;
  swatchHsl: string;
  formula: string;
}

export const PIGMENTS: Record<PigmentId, PigmentMeta> = {
  yellow: {
    id: 'yellow',
    name: 'Жовтий',
    symbol: '☀',
    tempLabel: 'Основний · Теплий',
    swatchHsl: 'hsl(48 92% 54%)',
  },
  red: {
    id: 'red',
    name: 'Червоний',
    symbol: '▲',
    tempLabel: 'Основний · Теплий',
    swatchHsl: 'hsl(4 78% 52%)',
  },
  blue: {
    id: 'blue',
    name: 'Синій',
    symbol: '◆',
    tempLabel: 'Основний · Холодний',
    swatchHsl: 'hsl(216 78% 46%)',
  },
  white: {
    id: 'white',
    name: 'Білий',
    symbol: '○',
    tempLabel: 'Ахромат · Висвітлення',
    swatchHsl: 'hsl(0 0% 97%)',
  },
  black: {
    id: 'black',
    name: 'Чорний',
    symbol: '■',
    tempLabel: 'Ахромат · Затемнення',
    swatchHsl: 'hsl(0 0% 16%)',
  },
};

export const TARGET_COLOR_NAMES: Record<string, string> = {
  green: 'Зелений',
  orange: 'Помаранчевий',
  purple: 'Фіолетовий',
  sky_blue: 'Блакитний',
  pink: 'Рожевий',
  gray: 'Сірий',
  olive: 'Оливковий',
  navy: 'Темно-синій',
  maroon: 'Бордовий',
  cream_yellow: 'Світло-жовтий',
};

const MIX_PAIR_MAP: Record<string, MixedColorResult> = {
  'blue+yellow': {
    id: 'green',
    name: 'Зелений',
    temp: 'Похідний колір · Свіжий/природний',
    swatchHsl: 'hsl(142 62% 38%)',
    formula: 'Жовтий + Синій = Зелений',
  },
  'red+yellow': {
    id: 'orange',
    name: 'Помаранчевий',
    temp: 'Похідний колір · Теплий',
    swatchHsl: 'hsl(26 90% 52%)',
    formula: 'Жовтий + Червоний = Помаранчевий',
  },
  'blue+red': {
    id: 'purple',
    name: 'Фіолетовий',
    temp: 'Похідний колір · Холодний',
    swatchHsl: 'hsl(274 58% 46%)',
    formula: 'Червоний + Синій = Фіолетовий',
  },
  'blue+white': {
    id: 'sky_blue',
    name: 'Блакитний (світло-синій)',
    temp: 'Пастельний · Холодний',
    swatchHsl: 'hsl(202 82% 72%)',
    formula: 'Синій + Білий = Блакитний',
  },
  'red+white': {
    id: 'pink',
    name: 'Рожевий',
    temp: 'Ніжний відтінок · Теплий',
    swatchHsl: 'hsl(344 78% 76%)',
    formula: 'Червоний + Білий = Рожевий',
  },
  'black+white': {
    id: 'gray',
    name: 'Сірий',
    temp: 'Ахроматичний тон',
    swatchHsl: 'hsl(0 0% 56%)',
    formula: 'Білий + Чорний = Сірий',
  },
  'black+yellow': {
    id: 'olive',
    name: 'Оливковий (темно-жовтий)',
    temp: 'Затемнений відтінок',
    swatchHsl: 'hsl(52 45% 32%)',
    formula: 'Жовтий + Чорний = Оливковий',
  },
  'black+blue': {
    id: 'navy',
    name: 'Темно-синій (індиго)',
    temp: 'Глибокий холодний тон',
    swatchHsl: 'hsl(222 64% 24%)',
    formula: 'Синій + Чорний = Темно-синій',
  },
  'black+red': {
    id: 'maroon',
    name: 'Бордовий (темно-червоний)',
    temp: 'Глибокий теплий тон',
    swatchHsl: 'hsl(356 62% 28%)',
    formula: 'Червоний + Чорний = Бордовий',
  },
  'white+yellow': {
    id: 'cream_yellow',
    name: 'Світло-жовтий (лимонний)',
    temp: 'Світлий теплий відтінок',
    swatchHsl: 'hsl(52 94% 78%)',
    formula: 'Жовтий + Білий = Світло-жовтий',
  },
};

export function resolveColorMix(a: PigmentId, b: PigmentId): MixedColorResult {
  if (a === b) {
    const p = PIGMENTS[a];
    return {
      id: a,
      name: `Чистий ${p.name.toLowerCase()}`,
      temp: p.tempLabel,
      swatchHsl: p.swatchHsl,
      formula: `${p.name} + ${p.name} = ${p.name}`,
    };
  }
  const pair = [a, b].sort().join('+');
  return (
    MIX_PAIR_MAP[pair] || {
      id: pair,
      name: `${PIGMENTS[a].name} + ${PIGMENTS[b].name}`,
      temp: 'Змішаний тон',
      swatchHsl: 'hsl(35 30% 50%)',
      formula: `${PIGMENTS[a].name} + ${PIGMENTS[b].name}`,
    }
  );
}

export function getSinglePigmentPreview(pid: PigmentId): MixedColorResult {
  const p = PIGMENTS[pid];
  return {
    id: p.id,
    name: p.name,
    temp: p.tempLabel,
    swatchHsl: p.swatchHsl,
    formula: `${p.name} + ? (оберіть другу фарбу)`,
  };
}
