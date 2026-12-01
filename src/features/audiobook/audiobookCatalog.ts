export interface AudiobookParagraph {
  id: string;
  startSec: number;
  chapterTitle?: string;
  text: string;
}

export interface AudiobookWork {
  id: string;
  title: string;
  author: string;
  subjectLabel: string;
  category: 'literature' | 'dictation' | 'foreign' | 'history';
  recommendedCodec: string;
  estimatedSizeLabel: string;
  durationSec: number;
  localSampleUrl?: string;
  licenseLabel?: string;
  remoteUrl?: string;
  paragraphs: AudiobookParagraph[];
}

export const AUDIOBOOK_CATALOG: AudiobookWork[] = [
  {
    id: 'lit_shevchenko_dumka',
    title: 'Думка («Тече вода в синє море…»)',
    author: 'Тарас Шевченко · чит. Дмитро Мажуга',
    subjectLabel: 'Українська література',
    category: 'literature',
    recommendedCodec: 'Opus 16 kbps (моно)',
    estimatedSizeLabel: '120 КБ',
    durationSec: 59,
    localSampleUrl: '/audio/shevchenko_dumka.ogg',
    licenseLabel: 'CC BY 3.0 · Wikimedia Commons',
    paragraphs: [
      {
        id: 'p1',
        startSec: 0,
        chapterTitle: 'Строфа 1 · Доля козацька',
        text: 'Тече вода в синє море, та не витікає; шука козак свою долю, а долі немає. Пішов козак світ за очі; грає синє море, грає серце козацькеє, а думка говорить:',
      },
      {
        id: 'p2',
        startSec: 17,
        chapterTitle: 'Строфа 2 · Розмова з думкою',
        text: '«Куди ти йдеш, не спитавшись? На кого покинув батька, неньку старенькую, молоду дівчину? На чужині не ті люде — тяжко з ними жити! Ні з ким буде поплакати, ні поговорити».',
      },
      {
        id: 'p3',
        startSec: 39,
        chapterTitle: 'Строфа 3 · Журавлі й терни',
        text: 'Сидить козак на тім боці, — грає синє море. Думав, доля зустрінеться, — спіткалося горе. А журавлі летять собі додому ключами. Плаче козак — шляхи биті заросли тернами.',
      },
    ],
  },
  {
    id: 'lit_ukrainka_khvylya',
    title: 'Хвиля',
    author: 'Леся Українка · чит. Людмила Важньова',
    subjectLabel: 'Українська література',
    category: 'literature',
    recommendedCodec: 'Opus 16 kbps (моно)',
    estimatedSizeLabel: '271 КБ',
    durationSec: 142,
    localSampleUrl: '/audio/ukrainka_khvylya.ogg',
    licenseLabel: 'CC BY-SA 4.0 · Wikimedia Commons',
    paragraphs: [
      {
        id: 'p1',
        startSec: 10,
        chapterTitle: 'Строфа 1 · Білий вал',
        text: 'Хвиля йде, вал гуде — білий, смілий, срібний, дрібний, нападе на сухеє баговиння, на розсипане каміння, білим пломенем метнеться, стрепенеться, скине з себе все, що ясне, й гасне…',
      },
      {
        id: 'p2',
        startSec: 42,
        chapterTitle: 'Строфа 2 · Смуток глибин',
        text: 'Хвиля смутна, каламутна, вже не ясна, вже не біла, відпливає посумніла, мов до гробу. Із плачем до себе горне баговиння тьмяне, чорне, мов жалобу. І зітхає, і втихає, рине в море величезне й чезне…',
      },
      {
        id: 'p3',
        startSec: 74,
        chapterTitle: 'Строфа 3 · Чи піде до дна?',
        text: 'Чи вона йде до дна? Може, буде там покірно, мов рабиня, тихо, вірно, колихать малі молюски, гаптувать прозорі луски, на коралі класти карби, вартувати морю скарби, і слугою під вагою там вона довіку стане й не повстане?',
      },
      {
        id: 'p4',
        startSec: 112,
        chapterTitle: 'Строфа 4 · Воля й воскресіння',
        text: 'Чи полине межи сестри, межи милі, вільні хвилі, розтечеться, розпливеться, знову сили набереться, потім зрине і гучна, і бучна, переможно валом сплесне і воскресне?',
      },
    ],
  },
  {
    id: 'ukr_dictation_autumn_forest',
    title: 'Диктант: Ранковий ритм мови й правопису',
    author: 'Орфоепічний практикум',
    subjectLabel: 'Українська мова',
    category: 'dictation',
    recommendedCodec: 'Opus 16 kbps (моно)',
    estimatedSizeLabel: '36 КБ',
    durationSec: 75,
    localSampleUrl: '/audio/ukr_dictation_autumn.ogg',
    licenseLabel: 'CC0 · Сигнальні такт-паузи диктанту + TTS',
    paragraphs: [
      {
        id: 'd1',
        startSec: 0,
        chapterTitle: 'Речення 1 · Ненаголошені е, и',
        text: 'Тихий вечір поволі спускається на береги широкої річки, торкаючись верхівок сосон.',
      },
      {
        id: 'd2',
        startSec: 24,
        chapterTitle: 'Речення 2 · Апостроф і м’який знак',
        text: 'У прозорому повітрі лунає м’який шелест листя, а в’юнкі стежки ведуть до лісової галявини.',
      },
      {
        id: 'd3',
        startSec: 48,
        chapterTitle: 'Речення 3 · Розділові знаки',
        text: 'Коли вчишся уважно слухати слово, воно розкриває не лише свій зміст, а й точний орфографічний малюнок.',
      },
    ],
  },
  {
    id: 'hist_kyiv_craft_streets',
    title: 'Повсякденне життя ремісників стародавнього міста',
    author: 'Аудіопараграф для дороги',
    subjectLabel: 'Історія',
    category: 'history',
    recommendedCodec: 'Opus 12 kbps (моно)',
    estimatedSizeLabel: '41 КБ',
    durationSec: 80,
    localSampleUrl: '/audio/hist_kyiv_crafts.ogg',
    licenseLabel: 'CC0 · Вбудовані мітки розділів + TTS',
    paragraphs: [
      {
        id: 'h1',
        startSec: 0,
        chapterTitle: 'Частина 1 · Поділ і майстерні',
        text: 'Торгові й ремісничі квартали міста розташовувалися поблизу річкових пристаней, де було зручно приймати сировину та збувати готові вироби.',
      },
      {
        id: 'h2',
        startSec: 27,
        chapterTitle: 'Частина 2 · Ковалі та гончарі',
        text: 'Гончарі таврували дно кожного глечика власним родовим знаком, що сьогодні дозволяє археологам відстежувати давні торгові шляхи.',
      },
      {
        id: 'h3',
        startSec: 54,
        chapterTitle: 'Частина 3 · Значення грамотності',
        text: 'Знахідки берестяних грамот і стилусів для письма свідчать, що ремісники й містяни активно користувалися письмом у щоденних розрахунках.',
      },
    ],
  },
  {
    id: 'en_daily_dialogue_travel',
    title: 'Everyday Listening: Planning a Quiet Trip',
    author: 'Audio Listening Practice',
    subjectLabel: 'Англійська мова',
    category: 'foreign',
    recommendedCodec: 'Opus 16 kbps (моно)',
    estimatedSizeLabel: '20 КБ',
    durationSec: 64,
    localSampleUrl: '/audio/en_daily_travel.ogg',
    licenseLabel: 'CC0 · Cue chimes + Device TTS',
    paragraphs: [
      {
        id: 'e1',
        startSec: 0,
        chapterTitle: 'Part 1 · Checking the train schedule',
        text: 'Excuse me, does the morning train to Lviv leave from platform three? Yes, it departs at eight fifteen sharp.',
      },
      {
        id: 'e2',
        startSec: 22,
        chapterTitle: 'Part 2 · Packing light',
        text: 'Remember to keep your water bottle and notebook in the small backpack so you can reach them easily during the journey.',
      },
      {
        id: 'e3',
        startSec: 44,
        chapterTitle: 'Part 3 · Arrival notes',
        text: 'When we arrive, let us walk through the quiet park first and review our map before visiting the museum.',
      },
    ],
  },
];
