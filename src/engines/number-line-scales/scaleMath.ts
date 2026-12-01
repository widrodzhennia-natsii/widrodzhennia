export interface NumberLineScalesConfig {
  scaleType?: 'thermometer' | 'beaker' | 'clock' | 'ruler';
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  initialValue?: number;
  targetValue?: number;
  tolerance?: number;
  targetHour?: number;
  targetMinute?: number;
  initialHour?: number;
  initialMinute?: number;
  hideDigital?: boolean;
  instruction?: string;
}

export interface ScaleTick {
  val: number;
  ratio: number;
  isMajor: boolean;
}

export const SCALE_TITLE_BY_TYPE: Record<string, string> = {
  thermometer: '🌡️ Лабораторний термометр',
  beaker: '🧪 Вимірювальна мензурка',
  clock: '🕒 Аналоговий годинник',
  ruler: '📏 Шкала вимірювальної лінійки',
};

export const roundPrecision = (val: number): number => Math.round(val * 100) / 100;

export const pad2 = (n: number): string => String(Math.max(0, Math.floor(n))).padStart(2, '0');

export const normalizeHour = (h: number): number => {
  const mod = ((Math.round(h) % 12) + 12) % 12;
  return mod === 0 ? 12 : mod;
};

export const normalizeMinute = (m: number): number => ((Math.round(m) % 60) + 60) % 60;

export const clampScaleNumeric = (next: number, min: number, safeMax: number, step: number): number => {
  const snapped = Math.round((next - min) / step) * step + min;
  const bounded = Math.max(min, Math.min(safeMax, snapped));
  return roundPrecision(bounded);
};

export function buildScaleTicks(min: number, safeMax: number, step: number): ScaleTick[] {
  const totalSteps = Math.max(1, Math.round((safeMax - min) / step));
  const majorEvery = totalSteps <= 10 ? 2 : totalSteps <= 25 ? 5 : Math.ceil(totalSteps / 6);
  const list: ScaleTick[] = [];
  const renderStride = totalSteps > 60 ? Math.ceil(totalSteps / 40) : 1;
  for (let i = 0; i <= totalSteps; i += renderStride) {
    const v = roundPrecision(min + i * step);
    const ratio = (v - min) / (safeMax - min);
    const isMajor = i % majorEvery === 0 || i === totalSteps;
    list.push({ val: v, ratio, isMajor });
  }
  return list;
}
