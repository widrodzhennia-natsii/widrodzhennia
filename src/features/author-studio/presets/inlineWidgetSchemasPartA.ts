export type WidgetFieldControlType =
  | 'number'
  | 'text'
  | 'textarea'
  | 'select'
  | 'boolean_num'
  | 'pipe_list'
  | 'diagram';

export interface WidgetParamField {
  key: string;
  aliases?: string[];
  posIdx?: number;
  label: string;
  hint?: string;
  type: WidgetFieldControlType;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: Array<{ value: string; label: string }>;
  defaultValue: string | number;
  optional?: boolean;
}

export interface WidgetParamSchema {
  type: string;
  icon: string;
  title: string;
  category: 'stem' | 'humanities' | 'subject' | 'reactive';
  editorKind?: 'standard' | 'diagram';
  fields: WidgetParamField[];
  summarize: (vals: Record<string, string>) => string;
}

export const STEM_AND_REACTIVE_WIDGET_SCHEMAS: Record<string, WidgetParamSchema> = {
  compare: {
    type: 'compare',
    icon: '📊',
    title: 'Порівняння величин',
    category: 'stem',
    fields: [
      { key: 'a', aliases: ['v1'], posIdx: 0, label: 'Перше значення', type: 'number', min: 0, max: 10000, step: 1, defaultValue: 12 },
      { key: 'b', aliases: ['v2'], posIdx: 1, label: 'Друге значення', type: 'number', min: 0, max: 10000, step: 1, defaultValue: 8 },
      { key: 'labelA', aliases: ['la'], label: 'Підпис 1', type: 'text', defaultValue: 'Перше' },
      { key: 'labelB', aliases: ['lb'], label: 'Підпис 2', type: 'text', defaultValue: 'Друге' },
    ],
    summarize: (v) => `${v.labelA || 'A'} (${v.a}) vs ${v.labelB || 'B'} (${v.b})`,
  },
  split: {
    type: 'split',
    icon: '🌿',
    title: 'Частина і ціле (розклад)',
    category: 'stem',
    fields: [
      { key: 'total', aliases: ['whole', 'sum'], posIdx: 0, label: 'Ціле число', type: 'number', min: 2, max: 1000, step: 1, defaultValue: 15 },
      { key: 'left', aliases: ['a', 'part1'], posIdx: 1, label: 'Перша частина', type: 'number', min: 0, max: 999, step: 1, defaultValue: 10 },
    ],
    summarize: (v) => `${v.total} = ${v.left} + ${Math.max(0, Number(v.total || 0) - Number(v.left || 0))}`,
  },
  tape: {
    type: 'tape',
    icon: '📏',
    title: 'Стрічкова схема задачі',
    category: 'stem',
    fields: [
      { key: 'parts', posIdx: 0, label: 'Частини стрічки (числа)', type: 'pipe_list', defaultValue: '10|14', hint: 'Додайте значення кожного відрізка' },
      { key: 'labels', posIdx: 1, label: 'Підписи частин (необов’язково)', type: 'pipe_list', defaultValue: '', optional: true },
      { key: 'whole', label: 'Загальний підпис над дужкою', type: 'text', defaultValue: '', optional: true },
    ],
    summarize: (v) => `${v.parts || '—'}${v.whole ? ` · ${v.whole}` : ''}`,
  },
  machine: {
    type: 'machine',
    icon: '⚙️',
    title: 'Функціональна машина',
    category: 'stem',
    fields: [
      { key: 'in', aliases: ['x', 'input'], posIdx: 0, label: 'Вхідне число', type: 'number', min: -100, max: 1000, step: 1, defaultValue: 5 },
      { key: 'factor', aliases: ['k'], label: 'Множник', type: 'number', min: -20, max: 50, step: 1, defaultValue: 3 },
      { key: 'add', aliases: ['b'], label: 'Доданок (+ / −)', type: 'number', min: -100, max: 100, step: 1, defaultValue: 2 },
      { key: 'op', label: 'Або формула з x (необов’язково)', type: 'text', defaultValue: '', optional: true, hint: 'Напр.: 2*x + 1' },
    ],
    summarize: (v) => v.op ? `x=${v.in} → ${v.op}` : `${v.in} → ×${v.factor} ${Number(v.add) >= 0 ? `+${v.add}` : v.add}`,
  },
  rect_geo: {
    type: 'rect_geo',
    icon: '📐',
    title: 'Прямокутник (площа і периметр)',
    category: 'stem',
    fields: [
      { key: 'w', aliases: ['a', 'width'], posIdx: 0, label: 'Ширина (a)', type: 'number', min: 1, max: 16, step: 1, unit: 'од.', defaultValue: 6 },
      { key: 'h', aliases: ['b', 'height'], posIdx: 1, label: 'Висота (b)', type: 'number', min: 1, max: 12, step: 1, unit: 'од.', defaultValue: 4 },
      { key: 'unit', label: 'Одиниця виміру', type: 'text', defaultValue: 'см' },
      { key: 'varW', label: 'Зв’язати ширину зі змінною', type: 'text', defaultValue: '', optional: true },
      { key: 'varH', label: 'Зв’язати висоту зі змінною', type: 'text', defaultValue: '', optional: true },
    ],
    summarize: (v) => `${v.w} × ${v.h} ${v.unit || 'см'} (S=${Number(v.w) * Number(v.h)})`,
  },
  angle: {
    type: 'angle',
    icon: '📐',
    title: 'Кутомірна дуга',
    category: 'stem',
    fields: [
      { key: 'deg', aliases: ['angle', 'a'], posIdx: 0, label: 'Градусна міра кута', type: 'number', min: 5, max: 180, step: 5, unit: '°', defaultValue: 60 },
      { key: 'varDeg', label: 'Зв’язати зі змінною (необов’язково)', type: 'text', defaultValue: '', optional: true },
    ],
    summarize: (v) => `${v.deg}°`,
  },
  grid: {
    type: 'grid',
    icon: '🔢',
    title: 'Координатна міні-сітка',
    category: 'stem',
    fields: [
      { key: 'rows', aliases: ['r'], posIdx: 0, label: 'Рядків', type: 'number', min: 1, max: 8, step: 1, defaultValue: 3 },
      { key: 'cols', aliases: ['c'], posIdx: 1, label: 'Стовпців', type: 'number', min: 1, max: 10, step: 1, defaultValue: 4 },
      { key: 'points', label: 'Позначені точки (x:y)', type: 'pipe_list', defaultValue: '1:2|3:1', optional: true },
    ],
    summarize: (v) => `${v.rows} × ${v.cols}`,
  },
  clock_face: {
    type: 'clock_face',
    icon: '🕒',
    title: 'Аналоговий годинник',
    category: 'stem',
    fields: [
      { key: 'hour', aliases: ['h'], posIdx: 0, label: 'Години', type: 'number', min: 1, max: 12, step: 1, defaultValue: 3 },
      { key: 'minute', aliases: ['min', 'm'], posIdx: 1, label: 'Хвилини', type: 'number', min: 0, max: 59, step: 5, defaultValue: 15 },
    ],
    summarize: (v) => `${String(v.hour).padStart(2, '0')}:${String(v.minute).padStart(2, '0')}`,
  },
  fraction: {
    type: 'fraction',
    icon: '🍰',
    title: 'Модель дробу',
    category: 'stem',
    fields: [
      { key: 'num', aliases: ['n'], posIdx: 0, label: 'Чисельник', type: 'number', min: 0, max: 12, step: 1, defaultValue: 3 },
      { key: 'den', aliases: ['d'], posIdx: 1, label: 'Знаменник', type: 'number', min: 1, max: 12, step: 1, defaultValue: 4 },
      {
        key: 'mode',
        label: 'Вигляд моделі',
        type: 'select',
        defaultValue: 'pie',
        options: [
          { value: 'pie', label: 'Кругова діаграма' },
          { value: 'bar', label: 'Смужка' },
        ],
      },
      { key: 'varNum', label: 'Зв’язати чисельник зі змінною', type: 'text', defaultValue: '', optional: true },
      { key: 'varDen', label: 'Зв’язати знаменник зі змінною', type: 'text', defaultValue: '', optional: true },
    ],
    summarize: (v) => `${v.num}/${v.den} (${v.mode === 'bar' ? 'смуга' : 'коло'})`,
  },
  axis: {
    type: 'axis',
    icon: '↔️',
    title: 'Числова пряма зі стрибком',
    category: 'stem',
    fields: [
      { key: 'min', label: 'Початок осі', type: 'number', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'max', label: 'Кінець осі', type: 'number', min: -90, max: 200, step: 1, defaultValue: 10 },
      { key: 'start', aliases: ['a'], posIdx: 0, label: 'Стартова точка', type: 'number', min: -100, max: 200, step: 1, defaultValue: 2 },
      { key: 'jump', aliases: ['step'], posIdx: 1, label: 'Стрибок (+ або −)', type: 'number', min: -100, max: 100, step: 1, defaultValue: 4 },
    ],
    summarize: (v) => `[${v.min}..${v.max}] від ${v.start} (${Number(v.jump) >= 0 ? `+${v.jump}` : v.jump})`,
  },
  balance: {
    type: 'balance',
    icon: '⚖️',
    title: 'Важільні терези (рівняння)',
    category: 'stem',
    fields: [
      { key: 'leftVal', aliases: ['l', 'left'], posIdx: 0, label: 'Вага лівої шальки', type: 'number', min: 0, max: 200, step: 1, defaultValue: 10 },
      { key: 'rightVal', aliases: ['r', 'right'], posIdx: 1, label: 'Вага правої шальки', type: 'number', min: 0, max: 200, step: 1, defaultValue: 10 },
      { key: 'leftExpr', label: 'Підпис лівої шальки (напр. x + 5)', type: 'text', defaultValue: '', optional: true },
      { key: 'rightExpr', label: 'Підпис правої шальки', type: 'text', defaultValue: '', optional: true },
    ],
    summarize: (v) => `${v.leftExpr || v.leftVal} = ${v.rightExpr || v.rightVal}`,
  },
  formula: {
    type: 'formula',
    icon: '🧮',
    title: 'Картка формули',
    category: 'stem',
    fields: [
      { key: 'expr', aliases: ['f'], posIdx: 0, label: 'Формула', type: 'text', defaultValue: 'S = v · t' },
      { key: 'legend', aliases: ['vars'], posIdx: 1, label: 'Позначення величин (через ;)', type: 'text', defaultValue: 'S — шлях; v — швидкість', optional: true },
    ],
    summarize: (v) => v.expr || 'Формула',
  },
  vectors: {
    type: 'vectors',
    icon: '➡️',
    title: 'Вектори сил / швидкостей',
    category: 'stem',
    fields: [
      { key: 'f1', aliases: ['v1'], posIdx: 0, label: 'Перша сила F₁', type: 'number', min: 1, max: 100, step: 1, unit: 'Н', defaultValue: 12 },
      { key: 'f2', aliases: ['v2'], posIdx: 1, label: 'Друга сила F₂', type: 'number', min: 0, max: 100, step: 1, unit: 'Н', defaultValue: 7 },
      {
        key: 'dir',
        label: 'Напрямки векторів',
        type: 'select',
        defaultValue: 'opposite',
        options: [
          { value: 'opposite', label: 'У протилежні боки' },
          { value: 'same', label: 'В один бік' },
        ],
      },
    ],
    summarize: (v) => `F₁=${v.f1} Н, F₂=${v.f2} Н (${v.dir === 'same' ? 'разом' : 'проти'})`,
  },
  scale_gauge: {
    type: 'scale_gauge',
    icon: '🌡️',
    title: 'Шкала приладу (термометр / мензурка)',
    category: 'stem',
    fields: [
      {
        key: 'type',
        aliases: ['kind'],
        label: 'Тип приладу',
        type: 'select',
        defaultValue: 'thermometer',
        options: [
          { value: 'thermometer', label: 'Термометр' },
          { value: 'beaker', label: 'Мензурка з рідиною' },
        ],
      },
      { key: 'value', aliases: ['val', 'v'], posIdx: 0, label: 'Поточне показання', type: 'number', min: -50, max: 500, step: 1, defaultValue: 22 },
      { key: 'min', label: 'Мінімум шкали', type: 'number', min: -100, max: 100, step: 1, defaultValue: -10 },
      { key: 'max', label: 'Максимум шкали', type: 'number', min: 1, max: 1000, step: 1, defaultValue: 40 },
      { key: 'step', label: 'Ціна поділки', type: 'number', min: 0.5, max: 50, step: 0.5, defaultValue: 2 },
      { key: 'unit', label: 'Одиниця виміру', type: 'text', defaultValue: '°C' },
    ],
    summarize: (v) => `${v.type === 'beaker' ? 'Мензурка' : 'Термометр'}: ${v.value} ${v.unit || ''}`,
  },
  pythagoras_squares: {
    type: 'pythagoras_squares',
    icon: '🔺',
    title: 'Візуальна теорема Піфагора',
    category: 'stem',
    fields: [
      { key: 'a', posIdx: 0, label: 'Катет a', type: 'number', min: 2, max: 10, step: 1, defaultValue: 3 },
      { key: 'b', posIdx: 1, label: 'Катет b', type: 'number', min: 2, max: 10, step: 1, defaultValue: 4 },
    ],
    summarize: (v) => `a=${v.a}, b=${v.b} → c²=${Number(v.a) ** 2 + Number(v.b) ** 2}`,
  },
  circle_theorem: {
    type: 'circle_theorem',
    icon: '⭕',
    title: 'Центральний і вписаний кути кола',
    category: 'stem',
    fields: [
      { key: 'deg', posIdx: 0, label: 'Центральний кут 2α', type: 'number', min: 30, max: 160, step: 10, unit: '°', defaultValue: 80 },
      { key: 'r', posIdx: 1, label: 'Радіус r', type: 'number', min: 2, max: 12, step: 1, unit: 'см', defaultValue: 5 },
    ],
    summarize: (v) => `2α=${v.deg}° (α=${Number(v.deg) / 2}°), r=${v.r} см`,
  },
  express_graph: {
    type: 'express_graph',
    icon: '📈',
    title: 'Експрес-графік y = ax² + kx + b',
    category: 'stem',
    fields: [
      { key: 'a', label: 'Коефіцієнт a (при x²)', type: 'number', min: -1, max: 1, step: 0.25, defaultValue: 0 },
      { key: 'k', posIdx: 0, label: 'Нахил k (при x)', type: 'number', min: -3, max: 3, step: 0.5, defaultValue: 1 },
      { key: 'b', posIdx: 1, label: 'Зсув b', type: 'number', min: -4, max: 4, step: 0.5, defaultValue: 0 },
    ],
    summarize: (v) => `y = ${Number(v.a) !== 0 ? `${v.a}x² + ` : ''}${v.k}x ${Number(v.b) >= 0 ? `+ ${v.b}` : v.b}`,
  },
  tangle: {
    type: 'tangle',
    icon: '🎛️',
    title: 'Живе число-повзунок у реченні',
    category: 'reactive',
    fields: [
      { key: 'var', aliases: ['name', 'key'], posIdx: 0, label: 'Ім’я змінної (латиницею)', type: 'text', defaultValue: 'x' },
      { key: 'value', aliases: ['val', 'default'], posIdx: 1, label: 'Початкове число', type: 'number', min: -100, max: 1000, step: 1, defaultValue: 6 },
      { key: 'min', label: 'Мінімум', type: 'number', min: -100, max: 500, step: 1, defaultValue: 1 },
      { key: 'max', label: 'Максимум', type: 'number', min: 1, max: 1000, step: 1, defaultValue: 12 },
      { key: 'step', label: 'Крок зміни', type: 'number', min: 0.1, max: 50, step: 0.5, defaultValue: 1 },
      { key: 'unit', label: 'Одиниця', type: 'text', defaultValue: 'см', optional: true },
      { key: 'label', label: 'Підпис перед числом', type: 'text', defaultValue: '', optional: true },
    ],
    summarize: (v) => `${v.var}=${v.value}${v.unit ? ` ${v.unit}` : ''} [${v.min}..${v.max}]`,
  },
  scope_expr: {
    type: 'scope_expr',
    icon: '⚡',
    title: 'Жива формула, що перераховується автоматично',
    category: 'reactive',
    fields: [
      { key: 'expr', aliases: ['formula'], posIdx: 0, label: 'Вираз (напр. x * 2)', type: 'text', defaultValue: 'x * 2' },
      { key: 'label', label: 'Назва величини', type: 'text', defaultValue: 'P', optional: true },
      { key: 'unit', label: 'Одиниця виміру', type: 'text', defaultValue: 'см', optional: true },
    ],
    summarize: (v) => `${v.label ? `${v.label} = ` : ''}${v.expr}`,
  },
};
