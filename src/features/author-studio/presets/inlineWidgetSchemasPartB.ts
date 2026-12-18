import type { WidgetParamSchema } from './inlineWidgetSchemasPartA';

export const HUMANITIES_AND_SUBJECT_WIDGET_SCHEMAS: Record<string, WidgetParamSchema> = {
  timeline: {
    type: 'timeline',
    icon: '⏳',
    title: 'Хронологічна стрічка',
    category: 'humanities',
    fields: [
      {
        key: 'events',
        aliases: ['items'],
        posIdx: 0,
        label: 'Події (формат Дата:Назва)',
        type: 'pipe_list',
        defaultValue: '1556:Січ|1648:Гетьманщина|1991:Незалежність',
        hint: 'Кожен елемент у форматі Рік:Подія (до 5 подій)',
      },
    ],
    summarize: (v) => {
      const count = String(v.events || '').split('|').filter(Boolean).length;
      return `${count} подій на стрічці`;
    },
  },
  tree: {
    type: 'tree',
    icon: '🌳',
    title: 'Ієрархічне дерево понять',
    category: 'humanities',
    fields: [
      { key: 'root', posIdx: 0, label: 'Головне поняття (вершина)', type: 'text', defaultValue: 'Речення' },
      { key: 'children', aliases: ['nodes'], posIdx: 1, label: 'Гілки (до 4 шт.)', type: 'pipe_list', defaultValue: 'Підмет|Присудок|Другорядні' },
    ],
    summarize: (v) => `${v.root} → ${String(v.children || '').split('|').filter(Boolean).length} гілки`,
  },
  flow: {
    type: 'flow',
    icon: '🔀',
    title: 'Причинно-наслідковий ланцюг',
    category: 'humanities',
    fields: [
      { key: 'steps', aliases: ['items'], posIdx: 0, label: 'Послідовні кроки', type: 'pipe_list', defaultValue: 'Причина|Дія|Наслідок' },
    ],
    summarize: (v) => String(v.steps || '').split(/->|\|/).filter(Boolean).slice(0, 3).join(' → '),
  },
  deep_dive: {
    type: 'deep_dive',
    icon: '🔍',
    title: 'Блок поглиблення («Для допитливих»)',
    category: 'humanities',
    fields: [
      { key: 'title', aliases: ['t'], posIdx: 0, label: 'Заголовок кнопки розкриття', type: 'text', defaultValue: 'Цікавий факт' },
      { key: 'body', aliases: ['text'], posIdx: 1, label: 'Текст усередині розкривної картки', type: 'textarea', defaultValue: 'Додаткове пояснення або приклад.' },
    ],
    summarize: (v) => v.title || 'Додаткова довідка',
  },
  venn: {
    type: 'venn',
    icon: '⭕',
    title: 'Діаграма Ейлера–Венна',
    category: 'humanities',
    fields: [
      { key: 'a', posIdx: 0, label: 'Перша множина (ліве коло)', type: 'text', defaultValue: 'Рослини' },
      { key: 'b', posIdx: 1, label: 'Друга множина (праве коло)', type: 'text', defaultValue: 'Тварини' },
      { key: 'both', aliases: ['intersection'], posIdx: 2, label: 'Спільна ознака (перетин)', type: 'text', defaultValue: 'Клітини' },
      { key: 'c', label: 'Третя множина (необов’язково)', type: 'text', defaultValue: '', optional: true },
    ],
    summarize: (v) => `${v.a} ∩ ${v.b} (${v.both})`,
  },
  protocol_steps: {
    type: 'protocol_steps',
    icon: '🛡️',
    title: 'Протокол дій / безпеки',
    category: 'subject',
    fields: [
      { key: 'title', aliases: ['t'], posIdx: 0, label: 'Назва протоколу', type: 'text', defaultValue: 'Порядок дій у ситуації' },
      { key: 'steps', aliases: ['items'], posIdx: 1, label: 'Пронумеровані кроки', type: 'pipe_list', defaultValue: 'Зупинитись і перевірити|Зберегти докази|Повідомити дорослих' },
    ],
    summarize: (v) => `${v.title} (${String(v.steps || '').split('|').filter(Boolean).length} кр.)`,
  },
  algorithm_trace: {
    type: 'algorithm_trace',
    icon: '💻',
    title: 'Таблиця трасування алгоритму',
    category: 'subject',
    fields: [
      { key: 'vars', aliases: ['init'], label: 'Початкові значення змінних', type: 'text', defaultValue: 'x = 2', optional: true },
      { key: 'steps', posIdx: 0, label: 'Рядки (Команда:Стан змінних)', type: 'pipe_list', defaultValue: 'x = x + 3:x = 5|Вивід x:5' },
    ],
    summarize: (v) => `${v.vars || 'Старт'} · ${String(v.steps || '').split('|').filter(Boolean).length} кр.`,
  },
  binary_bits: {
    type: 'binary_bits',
    icon: '🔢',
    title: 'Двійковий 8-бітний регістр',
    category: 'subject',
    fields: [
      { key: 'value', aliases: ['val', 'n'], posIdx: 0, label: 'Десяткове число (0..255)', type: 'number', min: 0, max: 255, step: 1, defaultValue: 13 },
    ],
    summarize: (v) => `${v.value}₁₀ = ${Math.max(0, Math.min(255, Number(v.value) || 0)).toString(2).padStart(8, '0')}₂`,
  },
  circuit: {
    type: 'circuit',
    icon: '⚡',
    title: 'Електричне коло (закон Ома)',
    category: 'subject',
    fields: [
      { key: 'voltage', aliases: ['u', 'v'], posIdx: 0, label: 'Напруга U', type: 'number', min: 1, max: 24, step: 1, unit: 'В', defaultValue: 12 },
      { key: 'resistance', aliases: ['r'], posIdx: 1, label: 'Опір резистора R', type: 'number', min: 1, max: 20, step: 1, unit: 'Ом', defaultValue: 4 },
      { key: 'closed', posIdx: 2, label: 'Стан ключа (увімкнуто / розімкнуто)', type: 'boolean_num', defaultValue: 1 },
    ],
    summarize: (v) => `U=${v.voltage}В, R=${v.resistance}Ом (${Number(v.closed) !== 0 ? 'замкнуто' : 'розімкнуто'})`,
  },
  cycle_diagram: {
    type: 'cycle_diagram',
    icon: '🔄',
    title: 'Замкнутий природний цикл',
    category: 'subject',
    fields: [
      { key: 'title', label: 'Назва в центрі', type: 'text', defaultValue: 'Колообіг', optional: true },
      { key: 'nodes', aliases: ['items'], posIdx: 0, label: 'Етапи циклу (до 4 шт.)', type: 'pipe_list', defaultValue: 'Випаровування|Конденсація|Опади|Стік' },
    ],
    summarize: (v) => `${v.title ? `${v.title}: ` : ''}${String(v.nodes || '').split('|').filter(Boolean).length} етапи`,
  },
  atom_shell: {
    type: 'atom_shell',
    icon: '⚛️',
    title: 'Модель атома Бора',
    category: 'subject',
    fields: [
      { key: 'element', aliases: ['el'], posIdx: 0, label: 'Назва та символ елемента', type: 'text', defaultValue: 'Карбон (C)' },
      { key: 'protons', aliases: ['p'], posIdx: 1, label: 'Заряд ядра (протони)', type: 'number', min: 1, max: 118, step: 1, defaultValue: 6 },
      { key: 'electrons', aliases: ['shells'], label: 'Електрони по рівнях (1-3 шари)', type: 'pipe_list', defaultValue: '2|4' },
    ],
    summarize: (v) => `${v.element} (+${v.protons})`,
  },
  morpheme_builder: {
    type: 'morpheme_builder',
    icon: '🔤',
    title: 'Морфемна картка слова',
    category: 'subject',
    fields: [
      { key: 'parts', posIdx: 0, label: 'Частини слова (вид:текст)', type: 'pipe_list', defaultValue: 'prefix:під|root:сніж|suffix:ник|ending:и', hint: 'prefix, root, suffix, ending' },
    ],
    summarize: (v) =>
      String(v.parts || '')
        .split('|')
        .map((c) => c.slice(c.indexOf(':') + 1))
        .join('') || 'Морфеми',
  },
  music_rhythm: {
    type: 'music_rhythm',
    icon: '🎵',
    title: 'Музичний ритм і такт',
    category: 'subject',
    fields: [
      { key: 'pattern', posIdx: 0, label: 'Долі такту (2-сильна, 1-слабка, 3-восьма, 0-пауза)', type: 'pipe_list', defaultValue: '2|1|0|1' },
      { key: 'bpm', aliases: ['tempo'], posIdx: 1, label: 'Темп (ударів/хв)', type: 'number', min: 40, max: 180, step: 4, unit: 'bpm', defaultValue: 96 },
    ],
    summarize: (v) => `♩=${v.bpm} BPM (${String(v.pattern || '').split('|').filter(Boolean).length} долі)`,
  },
  perspective_guide: {
    type: 'perspective_guide',
    icon: '🖼️',
    title: 'Схема лінійної перспективи',
    category: 'subject',
    fields: [
      { key: 'horizon', aliases: ['h'], posIdx: 0, label: 'Висота горизонту', type: 'number', min: 20, max: 80, step: 2, unit: '%', defaultValue: 40 },
      { key: 'vanishing', aliases: ['f', 'v'], posIdx: 1, label: 'Точка сходу F (зліва направо)', type: 'number', min: 15, max: 85, step: 5, unit: '%', defaultValue: 50 },
    ],
    summarize: (v) => `Горизонт ${v.horizon}% · F=${v.vanishing}%`,
  },
  before_after: {
    type: 'before_after',
    icon: '🪟',
    title: 'Шторка порівняння До / Після',
    category: 'humanities',
    fields: [
      { key: 'title', label: 'Заголовок картки', type: 'text', defaultValue: 'Порівняння: До і Після' },
      { key: 'beforeLabel', aliases: ['beforeTitle'], posIdx: 0, label: 'Назва 1 стану', type: 'text', defaultValue: 'До' },
      { key: 'beforeText', aliases: ['before'], posIdx: 2, label: 'Опис 1 стану', type: 'textarea', defaultValue: 'Початковий стан.' },
      { key: 'afterLabel', aliases: ['afterTitle'], posIdx: 1, label: 'Назва 2 стану', type: 'text', defaultValue: 'Після' },
      { key: 'afterText', aliases: ['after'], posIdx: 3, label: 'Опис 2 стану', type: 'textarea', defaultValue: 'Оновлений стан.' },
    ],
    summarize: (v) => `${v.title || 'Порівняння'} (${v.beforeLabel} ↔ ${v.afterLabel})`,
  },
  arg_map: {
    type: 'arg_map',
    icon: '🧭',
    title: 'Карта аргументів',
    category: 'humanities',
    fields: [
      { key: 'title', label: 'Заголовок схеми', type: 'text', defaultValue: 'Доведення тези' },
      { key: 'thesis', aliases: ['root', 'claim'], posIdx: 0, label: 'Головна теза', type: 'text', defaultValue: 'Ключове твердження' },
      { key: 'branches', aliases: ['nodes'], posIdx: 1, label: 'Гілки (Група:Пункт 1, Пункт 2)', type: 'pipe_list', defaultValue: 'Аргумент:Доказ із тексту|Висновок:Підсумок', optional: true },
      { key: 'evidence', aliases: ['args', 'proofs'], label: 'Окремо аргументи (необов’язково)', type: 'pipe_list', defaultValue: '', optional: true },
      { key: 'counter', aliases: ['counterargument'], label: 'Контраргументи (необов’язково)', type: 'pipe_list', defaultValue: '', optional: true },
      { key: 'conclusion', aliases: ['summary'], label: 'Висновок (необов’язково)', type: 'pipe_list', defaultValue: '', optional: true },
    ],
    summarize: (v) => v.thesis || v.title || 'Карта аргументів',
  },
  mindmap: {
    type: 'mindmap',
    icon: '🧠',
    title: 'Інтелект-карта понять',
    category: 'humanities',
    fields: [
      { key: 'title', label: 'Заголовок карти', type: 'text', defaultValue: 'Опорна схема понять' },
      { key: 'root', aliases: ['thesis', 'center'], posIdx: 0, label: 'Центральна тема', type: 'text', defaultValue: 'Ключова тема' },
      { key: 'branches', aliases: ['nodes'], posIdx: 1, label: 'Гілки (Назва:Деталі через кому)', type: 'pipe_list', defaultValue: 'Гілка 1:Деталь А, Деталь Б|Гілка 2:Властивість' },
    ],
    summarize: (v) => `${v.root} (${String(v.branches || '').split('|').filter(Boolean).length} гілки)`,
  },
  hotspot_diagram: {
    type: 'hotspot_diagram',
    icon: '📍',
    title: 'Інтерактивна схема з активними мітками',
    category: 'subject',
    fields: [
      { key: 'title', aliases: ['label'], posIdx: 0, label: 'Назва схеми', type: 'text', defaultValue: 'Інтерактивна схема' },
      {
        key: 'kind',
        aliases: ['theme'],
        label: 'Підкладка схеми',
        type: 'select',
        defaultValue: 'cell',
        options: [
          { value: 'cell', label: 'Біологічна клітина / система' },
          { value: 'circuit', label: 'Електрична / технічна схема' },
        ],
      },
      { key: 'points', label: 'Мітки (x,y,Назва:Опис)', type: 'pipe_list', defaultValue: '105,72,Ядро:Керує клітиною|176,84,Мітохондрія:Енергія' },
    ],
    summarize: (v) => `${v.title} (${String(v.points || '').split('|').filter(Boolean).length} точок)`,
  },
  flow_diagram: {
    type: 'flow_diagram',
    icon: '🗺️',
    title: 'Структурна схема (->)',
    category: 'subject',
    editorKind: 'diagram',
    fields: [
      { key: 'title', aliases: ['label'], label: 'Заголовок схеми', type: 'text', defaultValue: 'Етапи розв’язання' },
      { key: 'spec', aliases: ['src', 'text', 'steps'], posIdx: 0, label: 'Текстовий опис зв’язків', type: 'diagram', defaultValue: 'Умова -> Аналіз -> Формула -> Перевірка' },
    ],
    summarize: (v) => v.title || 'Структурна схема',
  },
  indented_diagram: {
    type: 'indented_diagram',
    icon: '🗂️',
    title: 'Ієрархічна діаграма з відступами',
    category: 'subject',
    editorKind: 'diagram',
    fields: [
      { key: 'title', aliases: ['label'], label: 'Заголовок діаграми', type: 'text', defaultValue: 'Ієрархія понять' },
      { key: 'spec', aliases: ['src', 'text', 'steps'], posIdx: 0, label: 'Структура з відступами', type: 'diagram', defaultValue: 'Головне|  Гілка 1 -> Деталь|  Гілка 2' },
    ],
    summarize: (v) => v.title || 'Ієрархічна діаграма',
  },
};
