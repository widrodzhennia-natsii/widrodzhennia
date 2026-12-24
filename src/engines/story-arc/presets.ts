import type { DualMarkerShape } from '../../utils/themeColors';
import type {
  LiteraryDeviceId,
  LiteraryWorkPreset,
  RelationTypeId,
  StageMeta,
  StoryExcerptItem,
} from './types';

export const LITERARY_DEVICES: Array<{ id: LiteraryDeviceId; label: string; hint: string }> = [
  { id: 'epithet', label: 'Епітет', hint: 'Художнє означення (який? яка?): «золота осінь», «тихий шепіт».' },
  { id: 'simile', label: 'Порівняння', hint: 'Зіставлення через «як», «мов», «наче», «ніби».' },
  { id: 'metaphor', label: 'Метафора', hint: 'Приховане перенесення властивостей без слів «як / мов».' },
  { id: 'personification', label: 'Уособлення', hint: 'Надання неживим предметам дій чи почуттів живої істоти.' },
];

export const DEFAULT_EXCERPTS: StoryExcerptItem[] = [
  {
    id: 'ex_epithet',
    quote: '«Стоїть явір над водою, в воду похилився — тиха, срібная вода…»',
    authorNote: 'Фольклорна образність',
    expectedDevice: 'epithet',
  },
  {
    id: 'ex_simile',
    quote: '«Реве та стогне Дніпр широкий… сердитий вітер завива, додолу верби гне високі, мов гори хвилю підійма.»',
    authorNote: 'Т. Шевченко',
    expectedDevice: 'simile',
  },
  {
    id: 'ex_person',
    quote: '«Усміхнулося сонце крізь весняну хмару і побігли струмки попід тини.»',
    authorNote: 'Уособлення явищ природи',
    expectedDevice: 'personification',
  },
  {
    id: 'ex_metaphor',
    quote: '«Море слів розлилося сторінками книжки, запалюючи вогник допитливості.»',
    authorNote: 'Образне перенесення значення',
    expectedDevice: 'metaphor',
  },
];

export const PLOT_STAGES: StageMeta[] = [
  {
    id: 'exposition',
    label: 'Експозиція',
    shortLabel: '1. Експозиція',
    tensionY: 0.22,
    shape: 'circle',
    desc: 'Знайомство з героями, часом і місцем дії.',
  },
  {
    id: 'inciting',
    label: 'Зав’язка',
    shortLabel: '2. Зав’язка',
    tensionY: 0.42,
    shape: 'diamond',
    desc: 'Подія, що запускає головний конфлікт твору.',
  },
  {
    id: 'rising',
    label: 'Розвиток дії',
    shortLabel: '3. Розвиток дії',
    tensionY: 0.68,
    shape: 'triangle',
    desc: 'Випробування, зіткнення характерів і наростання напруги.',
  },
  {
    id: 'climax',
    label: 'Кульмінація',
    shortLabel: '4. Кульмінація',
    tensionY: 0.94,
    shape: 'target',
    desc: 'Найвища точка напруги, вирішальний перелом.',
  },
  {
    id: 'resolution',
    label: 'Розв’язка',
    shortLabel: '5. Розв’язка',
    tensionY: 0.25,
    shape: 'square',
    desc: 'Завершення конфлікту та наслідки подій.',
  },
];

export const RELATION_META: Record<
  RelationTypeId,
  { label: string; glyph: string; shape: DualMarkerShape; lineDesc: string }
> = {
  ally: { label: 'Союз і підтримка', glyph: '●', shape: 'circle', lineDesc: 'суцільна лінія' },
  conflict: { label: 'Конфлікт', glyph: '▲', shape: 'triangle', lineDesc: 'штрихова ламана' },
  mentor: { label: 'Наставництво', glyph: '◆', shape: 'diamond', lineDesc: 'стрілка впливу' },
  family: { label: 'Родина / громада', glyph: '■', shape: 'square', lineDesc: 'подвійна лінія' },
};

export const DEFAULT_WORKS: LiteraryWorkPreset[] = [
  {
    id: 'zakhar_berkut',
    title: 'І. Франко «Захар Беркут»',
    episodes: [
      {
        id: 'zb_exp',
        title: 'Громада Тухлі живе за давніми законами рівності',
        expectedStage: 'exposition',
      },
      {
        id: 'zb_inc',
        title: 'Тугар Вовк захоплює полонину; конфлікт на громадському суді',
        expectedStage: 'inciting',
      },
      {
        id: 'zb_ris',
        title: 'Зрада боярина і навала монгольського війська Бурунди в гори',
        expectedStage: 'rising',
      },
      {
        id: 'zb_cli',
        title: 'Завалення каменю «Сторожа» й затоплення ворога в ущелині',
        expectedStage: 'climax',
      },
      {
        id: 'zb_res',
        title: 'Загибель Максима, прощальний заповіт Захара про силу єдності',
        expectedStage: 'resolution',
      },
    ],
    characters: [
      { id: 'zakhar', name: 'Захар Беркут', role: 'Старійшина громади' },
      { id: 'maksym', name: 'Максим Беркут', role: 'Син Захара, ватажок' },
      { id: 'myroslava', name: 'Мирослава', role: 'Донька боярина, союзниця тухольців' },
      { id: 'tuhar', name: 'Тугар Вовк', role: 'Боярин-зрадник' },
    ],
    relations: [
      {
        id: 'r1',
        fromId: 'zakhar',
        toId: 'maksym',
        expectedType: 'family',
        note: 'Батько й син, духовна спадкоємність',
        editable: true,
      },
      {
        id: 'r2',
        fromId: 'maksym',
        toId: 'myroslava',
        expectedType: 'ally',
        note: 'Кохання та спільна оборона громади',
        editable: true,
      },
      {
        id: 'r3',
        fromId: 'zakhar',
        toId: 'tuhar',
        expectedType: 'conflict',
        note: 'Громадська рівність проти свавілля боярина',
        editable: true,
      },
      {
        id: 'r4',
        fromId: 'myroslava',
        toId: 'tuhar',
        expectedType: 'conflict',
        note: 'Моральний розрив доньки з батьком-зрадником',
        editable: false,
      },
    ],
  },
  {
    id: 'klymko',
    title: 'Гр. Тютюнник «Климко»',
    episodes: [
      {
        id: 'kl_exp',
        title: 'Життя сироти Климка у дядька Кирила біля залізниці',
        expectedStage: 'exposition',
      },
      {
        id: 'kl_inc',
        title: 'Загибель дядька, голод і рішення йти по сіль для вчительки',
        expectedStage: 'inciting',
      },
      {
        id: 'kl_ris',
        title: 'Випробування в дорозі до Слов’янська, допомога добрих людей',
        expectedStage: 'rising',
      },
      {
        id: 'kl_cli',
        title: 'Станція під обстрілом: Климко відволікає ворога, рятуючи полоненого',
        expectedStage: 'climax',
      },
      {
        id: 'kl_res',
        title: 'Зульфат і вчителька знаходять Климка з розсипаною сіллю',
        expectedStage: 'resolution',
      },
    ],
    characters: [
      { id: 'klymko', name: 'Климко', role: 'Головний герой' },
      { id: 'zulfat', name: 'Зульфат', role: 'Вірний друг' },
      { id: 'natalia', name: 'Наталя Миколаївна', role: 'Вчителька' },
      { id: 'war', name: 'Воєнне лихоліття', role: 'Зовнішній антагоніст' },
    ],
    relations: [
      {
        id: 'k1',
        fromId: 'klymko',
        toId: 'zulfat',
        expectedType: 'ally',
        note: 'Щира хлоп’яча дружба',
        editable: true,
      },
      {
        id: 'k2',
        fromId: 'natalia',
        toId: 'klymko',
        expectedType: 'mentor',
        note: 'Турбота, взаємна духовна підтримка',
        editable: true,
      },
      {
        id: 'k3',
        fromId: 'klymko',
        toId: 'war',
        expectedType: 'conflict',
        note: 'Милосердя й людяність проти жорстокості війни',
        editable: true,
      },
    ],
  },
];
