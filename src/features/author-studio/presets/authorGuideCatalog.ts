import {
  EDUCATION_SUBJECT_CATALOG,
  EducationDomainId,
  resolveSubjectTagBuckets,
} from '../../../core/curriculum/educationSubjectCatalog';

export type SubjectFilterId =
  | 'all'
  | 'math'
  | 'algebra'
  | 'geometry'
  | 'logic'
  | 'ukrainian'
  | 'literature'
  | 'world_literature'
  | 'foreign'
  | 'foreign_other'
  | 'history'
  | 'world_history'
  | 'civic'
  | 'ethics'
  | 'law'
  | 'economics'
  | 'informatics'
  | 'cybersecurity'
  | 'technology'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'geography'
  | 'astronomy'
  | 'ecology'
  | 'science'
  | 'health'
  | 'music'
  | 'art';

export interface GuideWidgetExample {
  id: string;
  title: string;
  subjects: SubjectFilterId[];
  snippet: string;
  notes: string;
}

export interface YamlPatternExample {
  title: string;
  subjects: SubjectFilterId[];
  code: string;
}

export const SUBJECT_FILTERS: Array<{ id: SubjectFilterId; label: string }> = [
  { id: 'all', label: 'Усі предмети' },
  ...EDUCATION_SUBJECT_CATALOG.map((s) => ({
    id: s.id as SubjectFilterId,
    label: `${s.icon} ${s.label}`,
  })),
];

export function matchesGuideSubjectFilter(
  itemSubjects: SubjectFilterId[],
  filterId: SubjectFilterId,
  customDomain?: EducationDomainId
): boolean {
  if (filterId === 'all') return true;
  if (itemSubjects.includes(filterId)) return true;
  const buckets = resolveSubjectTagBuckets(filterId, customDomain);
  if (buckets.includes('all')) return true;
  return buckets.some((b) => itemSubjects.includes(b as SubjectFilterId));
}

export const GUIDE_WIDGET_EXAMPLES: GuideWidgetExample[] = [
  {
    id: 'compare',
    title: 'Порівняння величин ({{compare}})',
    subjects: ['math', 'science', 'history'],
    snippet: '{{compare:a=480;b=540;labelA="Ширина (см)";labelB="Висота (см)"}}',
    notes: 'Порівнює дві величини у вигляді штрихованих смуг із табличними числами.',
  },
  {
    id: 'split',
    title: 'Декомпозиція цілого ({{split}})',
    subjects: ['math', 'science'],
    snippet: '{{split:total=100;left=71}}',
    notes: 'Показує розклад цілого на дві частини; у теорії відкриває повзунки.',
  },
  {
    id: 'rect_geo',
    title: 'Прямокутник: площа і периметр ({{rect_geo}})',
    subjects: ['math'],
    snippet: '{{rect_geo:w=8;h=5;unit="см"}}',
    notes: 'Автоматично обчислює S = a · b та P = 2 · (a + b), підтримує повзунки.',
  },
  {
    id: 'tape',
    title: 'Стрічкова модель задачі ({{tape}})',
    subjects: ['math'],
    snippet: '{{tape:parts="160|160|160";labels="Ліва|Опора|Права";whole="Усього 480 см"}}',
    notes: 'Складена стрічка довільної кількості відрізків через «|».',
  },
  {
    id: 'fraction',
    title: 'Модель дробу ({{fraction}})',
    subjects: ['math', 'science'],
    snippet: '{{fraction:num=3;den=4;mode="pie"}}',
    notes: 'mode="pie" (кругова) або mode="bar" (стрічкова); підтримує слайдери.',
  },
  {
    id: 'angle',
    title: 'Кутомірна дуга ({{angle}})',
    subjects: ['math', 'physics'],
    snippet: '{{angle:deg=45}}',
    notes: 'Визначає тип кута (гострий, прямий, тупий, розгорнутий) зі слайдером.',
  },
  {
    id: 'axis',
    title: 'Числова вісь зі стрибками ({{axis}})',
    subjects: ['math'],
    snippet: '{{axis:min=0;max=10;start=2;jump=5}}',
    notes: 'Ілюструє додавання/віднімання стрибками на числовій прямій.',
  },
  {
    id: 'balance',
    title: 'Важільні терези ({{balance}})',
    subjects: ['math', 'physics'],
    snippet: '{{balance:leftVal=12;rightVal=12;leftExpr="x + 4";rightExpr="12"}}',
    notes: 'Динамічно нахиляється при нерівності; підтримує повзунки.',
  },
  {
    id: 'grid',
    title: 'Координатна сітка ({{grid}})',
    subjects: ['math', 'informatics'],
    snippet: '{{grid:rows=3;cols=4;points="1:2|3:1"}}',
    notes: 'Малює матрицю клітинок та опорні точки x:y через «|».',
  },
  {
    id: 'formula',
    title: 'Картка формули ({{formula}})',
    subjects: ['math', 'physics'],
    snippet: '{{formula:expr="I = U / R";legend="I — струм (А); U — напруга (В); R — опір (Ом)"}}',
    notes: 'Акцентна формула з поясненням кожної змінної.',
  },
  {
    id: 'vectors',
    title: 'Вектори сил і швидкостей ({{vectors}})',
    subjects: ['physics', 'math'],
    snippet: '{{vectors:f1=16;f2=7;dir="opposite"}}',
    notes: 'dir="opposite" або dir="same"; рахує рівнодійну силу R.',
  },
  {
    id: 'machine',
    title: 'Функція-автомат «Вхід → Вихід» ({{machine}})',
    subjects: ['math', 'informatics'],
    snippet: '{{machine:in=5;factor=3;add=2}}',
    notes: 'Підтримує формулу op="3 * x + 2" через безпечний обчислювач.',
  },
  {
    id: 'timeline',
    title: 'Хронологічна стрічка ({{timeline}})',
    subjects: ['history'],
    snippet: '{{timeline:events="1556:Заснування Січі|січ. 1557:24-денна облога|осінь 1557:Велика облога"}}',
    notes: 'Події у форматі Дата:Підпис розділяються вертикальною рискою «|».',
  },
  {
    id: 'venn',
    title: 'Діаграма Ейлера-Венна ({{venn}})',
    subjects: ['science', 'ukrainian', 'math'],
    snippet: '{{venn:a="Жива природа";b="Нежива природа";both="Вода й повітря"}}',
    notes: 'Використовує окремі штриховки <pattern> для Ч/Б тем.',
  },
  {
    id: 'tree',
    title: 'Ієрархічне дерево ({{tree}})',
    subjects: ['ukrainian', 'history', 'science'],
    snippet: '{{tree:root="Члени речення";children="Підмет|Присудок|Означення|Додаток"}}',
    notes: 'Показує головне поняття та дочірні гілки через «|».',
  },
  {
    id: 'flow',
    title: 'Ланцюжок алгоритму ({{flow}})',
    subjects: ['informatics', 'history', 'science'],
    snippet: '{{flow:steps="Старт|Умова x > 3?|Так: y = x * 2|Вивід y"}}',
    notes: 'Послідовні етапи процесу чи причинно-наслідкових зв’язків.',
  },
  {
    id: 'deep_dive',
    title: 'Розкривна довідка ({{deep_dive}})',
    subjects: ['history', 'science', 'ukrainian'],
    snippet: '{{deep_dive:title="Цікава деталь";body="Додатковий матеріал, прихований за акордеоном."}}',
    notes: 'Розкривається за кліком, не перевантажуючи мобільний екран.',
  },
  {
    id: 'algorithm_trace',
    title: 'Таблиця трасування ({{algorithm_trace}})',
    subjects: ['informatics'],
    snippet: '{{algorithm_trace:vars="x = 4";steps="x = x + 3:x = 7|y = x * 2:y = 14|Вивід y:14"}}',
    notes: 'Покроковий стан змінних алгоритму (Команда:Значення через «|»).',
  },
  {
    id: 'binary_bits',
    title: 'Інтерактивний 8-бітний регістр ({{binary_bits}})',
    subjects: ['informatics'],
    snippet: '{{binary_bits:value=13}}',
    notes: 'У теорії дозволяє вмикати/вимикати окремі біти кліком.',
  },
  {
    id: 'circuit',
    title: 'Електричне коло ({{circuit}})',
    subjects: ['physics'],
    snippet: '{{circuit:voltage=12;resistance=4;closed=1}}',
    notes: 'Живі повзунки напруги, опору та вимикача (закон Ома I = U / R).',
  },
  {
    id: 'cycle_diagram',
    title: 'Замкнутий природний цикл ({{cycle_diagram}})',
    subjects: ['science'],
    snippet: '{{cycle_diagram:nodes="Випаровування|Конденсація|Опади|Стік";title="Вода"}}',
    notes: 'Відображає до 4 етапів циклічного процесу.',
  },
  {
    id: 'atom_shell',
    title: 'Модель електронних оболонок ({{atom_shell}})',
    subjects: ['science', 'physics'],
    snippet: '{{atom_shell:element="Кисень (O)";protons=8;electrons="2|6"}}',
    notes: 'Будує ядро та орбіти з вказаною кількістю електронів на шарах.',
  },
  {
    id: 'morpheme_builder',
    title: 'Морфемна будова слова ({{morpheme_builder}})',
    subjects: ['ukrainian'],
    snippet: '{{morpheme_builder:parts="prefix:при|root:кордон|suffix:н|ending:ий"}}',
    notes: 'Типи частин: prefix, root, suffix, ending через «|».',
  },
  {
    id: 'scale_gauge',
    title: 'Шкала приладу: термометр / мензурка ({{scale_gauge}})',
    subjects: ['science', 'physics', 'math'],
    snippet: '{{scale_gauge:type="beaker";min=0;max=100;value=60;step=10;unit="мл"}}',
    notes: 'type="thermometer" або "beaker"; живий повзунок показань і підпис ціни поділки.',
  },
  {
    id: 'clock_face',
    title: 'Аналоговий годинник ({{clock_face}})',
    subjects: ['math'],
    snippet: '{{clock_face:hour=3;minute=15}}',
    notes: 'Живий циферблат зі стрілками, який рахує кут між годинною й хвилинною стрілками.',
  },
  {
    id: 'protocol_steps',
    title: 'Протокол кроків безпеки ({{protocol_steps}})',
    subjects: ['cybersecurity', 'informatics', 'science'],
    snippet: '{{protocol_steps:title="Захист від фішингу";steps="Перевірте домен відправника|Не переходьте за підозрілим посиланням|Повідомте дорослих"}}',
    notes: 'Пронумерований картковий список дій для кібергігієни, лабораторних інструкцій чи правил.',
  },
  {
    id: 'music_rhythm',
    title: 'Схема музичного ритму і такту ({{music_rhythm}})',
    subjects: ['music'],
    snippet: '{{music_rhythm:pattern="2|1|0|1";bpm=96}}',
    notes: 'pattern: 2 (сильна ● ТУК), 1 (слабка ▲ ТА), 0 (пауза 𝄽); живий повзунок темпу bpm.',
  },
  {
    id: 'perspective_guide',
    title: 'Схема лінійної перспективи ({{perspective_guide}})',
    subjects: ['art'],
    snippet: '{{perspective_guide:horizon=40;vanishing=50}}',
    notes: 'Живі повзунки лінії горизонту та точки сходу F для пояснення глибини простору.',
  },
  {
    id: 'before_after',
    title: 'Шторка порівняння До / Після ({{before_after}})',
    subjects: ['history', 'science', 'art'],
    snippet: '{{before_after:title="Реформа чи зміна явища";beforeLabel="До";afterLabel="Після";beforeText="Початковий стан системи.";afterText="Оновлений стан після перетворення."}}',
    notes: 'Інтерактивна картка порівняння двох станів до і після події чи процесу.',
  },
  {
    id: 'arg_map',
    title: 'Карта аргументів ({{arg_map}})',
    subjects: ['ukrainian', 'history', 'cybersecurity'],
    snippet: '{{arg_map:title="Доведення тези";thesis="Перевіряй джерело до переходу";branches="Домен:Звір адресу|Відправник:Перевір пошту|Дія:Не вводь пароль"}}',
    notes: 'Будує опорну тезу та аргументи-гілки у форматі «Гілка:Пояснення» через «|».',
  },
  {
    id: 'mindmap',
    title: 'Інтелект-карта понять ({{mindmap}})',
    subjects: ['ukrainian', 'science', 'history', 'informatics'],
    snippet: '{{mindmap:title="Опорна схема";root="Іменник";branches="Рід:Чоловічий, жіночий, середній|Число:Однина й множина|Відмінок:7 відмінків"}}',
    notes: 'Візуалізує центральне поняття та дочірні гілки для конспектів.',
  },
  {
    id: 'hotspot_diagram',
    title: 'Інтерактивна схема з мітками ({{hotspot_diagram}})',
    subjects: ['science', 'physics'],
    snippet: '{{hotspot_diagram:title="Будова клітини / кола";kind="cell";points="105,72,Ядро:Керує процесами клітини|176,84,Мітохондрія:Виробляє енергію|62,56,Мембрана:Захисна оболонка"}}',
    notes: 'kind="cell" або "circuit"; формат точок: x,y,Назва:Опис через «|».',
  },
  {
    id: 'pythagoras_squares',
    title: 'Візуальна теорема Піфагора ({{pythagoras_squares}})',
    subjects: ['math'],
    snippet: '{{pythagoras_squares:a=3;b=4}}',
    notes: 'Живі повзунки катетів a і b із наочними квадратами площ a² + b² = c².',
  },
  {
    id: 'circle_theorem',
    title: 'Властивості кола і кутів ({{circle_theorem}})',
    subjects: ['math'],
    snippet: '{{circle_theorem:deg=80;r=6}}',
    notes: 'Живі повзунки центрального кута 2α та радіуса r; показує вписаний кут α і довжину кола.',
  },
  {
    id: 'express_graph',
    title: 'Експрес-графік функції ({{express_graph}})',
    subjects: ['math', 'physics'],
    snippet: '{{express_graph:a=0.5;k=1;b=-2}}',
    notes: 'Живі повзунки коефіцієнтів a, k, b для параболи та прямої y = ax² + kx + b.',
  },
  {
    id: 'flow_diagram',
    title: 'Текстова блок-схема ({{flow_diagram}})',
    subjects: ['informatics', 'math', 'science'],
    snippet: '{{flow_diagram:title="Послідовність дій";spec="Умова -> Аналіз -> Формула -> Перевірка"}}',
    notes: 'Перетворює короткий текстовий опис зі стрілками -> або відступами у чітку SVG-схему.',
  },
  {
    id: 'indented_diagram',
    title: 'Ієрархічна діаграма з відступами ({{indented_diagram}})',
    subjects: ['informatics', 'ukrainian', 'history'],
    snippet: '{{indented_diagram:title="Структура теми";spec="Тема -> Розділ А -> Розділ Б"}}',
    notes: 'Генерує структуровану SVG-діаграму з ланцюжка чи списку понять.',
  },
];

export { YAML_PATTERNS } from './authorGuideYamlPatterns';
