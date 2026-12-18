export type EducationDomainId =
  | 'math'
  | 'languages'
  | 'science'
  | 'social'
  | 'informatics'
  | 'arts_health'
  | 'custom';

export type PromptTagBucketId =
  | 'all'
  | 'math'
  | 'ukrainian'
  | 'literature'
  | 'foreign'
  | 'history'
  | 'science'
  | 'physics'
  | 'biology'
  | 'informatics'
  | 'cybersecurity'
  | 'technology'
  | 'music'
  | 'art';

export interface EducationDomainMeta {
  id: EducationDomainId;
  label: string;
  shortLabel: string;
  icon: string;
  tagBuckets: PromptTagBucketId[];
  engineSubjects: string[];
}

export interface EducationSubjectDefinition {
  id: string;
  label: string;
  icon: string;
  domain: EducationDomainId;
  gradeRange: [number, number];
  defaultBookTitle: string;
  defaultDescription: string;
  tagBuckets: PromptTagBucketId[];
  engineSubjects: string[];
  aliases: string[];
}

export const EDUCATION_DOMAINS: Record<EducationDomainId, EducationDomainMeta> = {
  math: {
    id: 'math',
    label: '📐 Математика та логіка',
    shortLabel: 'Математика',
    icon: '📐',
    tagBuckets: ['math'],
    engineSubjects: ['math'],
  },
  languages: {
    id: 'languages',
    label: '📖 Мови та література',
    shortLabel: 'Мови й література',
    icon: '📖',
    tagBuckets: ['ukrainian', 'literature', 'foreign'],
    engineSubjects: ['ukrainian', 'literature', 'foreign'],
  },
  science: {
    id: 'science',
    label: '🌿 Природничі науки',
    shortLabel: 'Природничі',
    icon: '🌿',
    tagBuckets: ['science', 'physics', 'biology'],
    engineSubjects: ['science', 'physics', 'biology', 'chemistry', 'geography'],
  },
  social: {
    id: 'social',
    label: '📜 Історія, суспільство і право',
    shortLabel: 'Суспільні',
    icon: '📜',
    tagBuckets: ['history'],
    engineSubjects: ['history', 'civic'],
  },
  informatics: {
    id: 'informatics',
    label: '💻 Інформатика і технології',
    shortLabel: 'Технології та ІТ',
    icon: '💻',
    tagBuckets: ['informatics', 'cybersecurity', 'technology'],
    engineSubjects: ['informatics', 'cybersecurity', 'technology'],
  },
  arts_health: {
    id: 'arts_health',
    label: '🎨 Мистецтво і здоров’я',
    shortLabel: 'Мистецтво і здоров’я',
    icon: '🎨',
    tagBuckets: ['music', 'art', 'biology'],
    engineSubjects: ['music', 'art', 'science'],
  },
  custom: {
    id: 'custom',
    label: '✨ Власний / інтегрований предмет',
    shortLabel: 'Власний предмет',
    icon: '✨',
    tagBuckets: ['all'],
    engineSubjects: ['math', 'ukrainian', 'science', 'history', 'informatics'],
  },
};

export const EDUCATION_DOMAIN_ORDER: EducationDomainId[] = [
  'math',
  'languages',
  'science',
  'social',
  'informatics',
  'arts_health',
];

export const EDUCATION_SUBJECT_CATALOG: EducationSubjectDefinition[] = [
  // Математична галузь
  {
    id: 'math',
    label: 'Математика',
    icon: '📐',
    domain: 'math',
    gradeRange: [1, 6],
    defaultBookTitle: 'Математика: авторський курс',
    defaultDescription: 'Числа, величини, текстові задачі, дроби та геометрія.',
    tagBuckets: ['math'],
    engineSubjects: ['math'],
    aliases: ['matematika', 'математика', 'arithmetic', 'арифметика'],
  },
  {
    id: 'algebra',
    label: 'Алгебра',
    icon: '✖️',
    domain: 'math',
    gradeRange: [7, 12],
    defaultBookTitle: 'Алгебра і початки аналізу',
    defaultDescription: 'Вирази, рівняння, функції, нерівності та послідовності.',
    tagBuckets: ['math'],
    engineSubjects: ['math'],
    aliases: ['алгебра', 'algebra_analysis'],
  },
  {
    id: 'geometry',
    label: 'Геометрія',
    icon: '📏',
    domain: 'math',
    gradeRange: [7, 12],
    defaultBookTitle: 'Геометрія: планіметрія і стереометрія',
    defaultDescription: 'Фігури, доведення, трикутники, кола, координати та просторові тіла.',
    tagBuckets: ['math'],
    engineSubjects: ['math'],
    aliases: ['геометрія', 'planimetry', 'stereometry'],
  },
  {
    id: 'logic',
    label: 'Логіка та критичне мислення',
    icon: '🧩',
    domain: 'math',
    gradeRange: [1, 12],
    defaultBookTitle: 'Логіка: задачі й міркування',
    defaultDescription: 'Логічні висловлювання, комбінаторика, аналіз тверджень і доведень.',
    tagBuckets: ['math', 'informatics'],
    engineSubjects: ['math', 'informatics', 'cybersecurity'],
    aliases: ['логіка', 'critical_thinking'],
  },

  // Мовно-літературна галузь
  {
    id: 'ukrainian',
    label: 'Українська мова',
    icon: '📖',
    domain: 'languages',
    gradeRange: [1, 12],
    defaultBookTitle: 'Українська мова: курс і практикум',
    defaultDescription: 'Фонетика, орфографія, будова слова, частини мови та синтаксис.',
    tagBuckets: ['ukrainian'],
    engineSubjects: ['ukrainian'],
    aliases: ['mova', 'ukr', 'українська мова', 'українська'],
  },
  {
    id: 'literature',
    label: 'Українська література',
    icon: '📚',
    domain: 'languages',
    gradeRange: [5, 12],
    defaultBookTitle: 'Українська література: читання та аналіз',
    defaultDescription: 'Художні твори, літературні роди, образи, віршування та ідеї.',
    tagBuckets: ['literature', 'ukrainian'],
    engineSubjects: ['literature', 'ukrainian'],
    aliases: ['lit', 'ukrainian_literature', 'література', 'українська література', 'читання'],
  },
  {
    id: 'world_literature',
    label: 'Зарубіжна література',
    icon: '🌍',
    domain: 'languages',
    gradeRange: [5, 12],
    defaultBookTitle: 'Зарубіжна література',
    defaultDescription: 'Світова класика та сучасна проза, міфи, жанри й культурні контексти.',
    tagBuckets: ['literature', 'ukrainian'],
    engineSubjects: ['literature', 'ukrainian'],
    aliases: ['foreign_literature', 'зарубіжна література', 'світова література'],
  },
  {
    id: 'foreign',
    label: 'Англійська мова',
    icon: '🇬🇧',
    domain: 'languages',
    gradeRange: [1, 12],
    defaultBookTitle: 'English: діалоги та граматика',
    defaultDescription: 'Лексика, часи дієслів, читання, діалоги та аудіопрактика.',
    tagBuckets: ['foreign'],
    engineSubjects: ['foreign'],
    aliases: ['english', 'eng', 'англійська', 'англійська мова', 'іноземна мова'],
  },
  {
    id: 'foreign_other',
    label: 'Друга іноземна мова',
    icon: '🗣️',
    domain: 'languages',
    gradeRange: [5, 12],
    defaultBookTitle: 'Друга іноземна мова (німецька / французька / польська / іспанська)',
    defaultDescription: 'Комунікативні діалоги, базова граматика та читання текстів.',
    tagBuckets: ['foreign', 'ukrainian'],
    engineSubjects: ['foreign'],
    aliases: ['german', 'french', 'polish', 'spanish', 'німецька', 'французька', 'польська', 'іспанська'],
  },

  // Природнича галузь
  {
    id: 'science',
    label: 'Природознавство / ЯДС / Пізнаємо природу',
    icon: '🌿',
    domain: 'science',
    gradeRange: [1, 6],
    defaultBookTitle: 'Пізнаємо природу / ЯДС',
    defaultDescription: 'Спостереження за природою, речовини, організми, екосистеми та безпека.',
    tagBuckets: ['science'],
    engineSubjects: ['science'],
    aliases: ['nature', 'prirod', 'yads', 'я досліджую світ', 'ядс', 'пізнаємо природу', 'природознавство'],
  },
  {
    id: 'physics',
    label: 'Фізика',
    icon: '⚛️',
    domain: 'science',
    gradeRange: [7, 12],
    defaultBookTitle: 'Фізика: закони та моделювання',
    defaultDescription: 'Механіка, теплота, електрика, оптика та фізичні експерименти.',
    tagBuckets: ['physics', 'science'],
    engineSubjects: ['physics', 'science'],
    aliases: ['фізика'],
  },
  {
    id: 'chemistry',
    label: 'Хімія',
    icon: '⚗️',
    domain: 'science',
    gradeRange: [7, 12],
    defaultBookTitle: 'Хімія: речовини, реакції та розрахунки',
    defaultDescription: 'Атоми, періодична система, формули, суміші та рівняння реакцій.',
    tagBuckets: ['science', 'physics'],
    engineSubjects: ['science', 'physics'],
    aliases: ['хімія', 'chem'],
  },
  {
    id: 'biology',
    label: 'Біологія',
    icon: '🧬',
    domain: 'science',
    gradeRange: [6, 12],
    defaultBookTitle: 'Біологія: живі системи',
    defaultDescription: 'Клітина, ботаніка, зоологія, анатомія людини та генетика.',
    tagBuckets: ['biology', 'science'],
    engineSubjects: ['biology', 'science'],
    aliases: ['біологія', 'bio'],
  },
  {
    id: 'geography',
    label: 'Географія',
    icon: '🗺️',
    domain: 'science',
    gradeRange: [6, 12],
    defaultBookTitle: 'Географія: материки, Україна і світ',
    defaultDescription: 'Картографія, атмосфера, гідросфера, материки та географія України.',
    tagBuckets: ['science', 'history'],
    engineSubjects: ['science', 'history'],
    aliases: ['географія', 'geo'],
  },
  {
    id: 'astronomy',
    label: 'Астрономія',
    icon: '🔭',
    domain: 'science',
    gradeRange: [10, 12],
    defaultBookTitle: 'Астрономія і Всесвіт',
    defaultDescription: 'Сонячна система, рух планет, зоряна еволюція та космологія.',
    tagBuckets: ['physics', 'science'],
    engineSubjects: ['physics', 'science'],
    aliases: ['астрономія'],
  },
  {
    id: 'ecology',
    label: 'Екологія',
    icon: '♻️',
    domain: 'science',
    gradeRange: [7, 12],
    defaultBookTitle: 'Екологія та сталий розвиток',
    defaultDescription: 'Біосфера, баланс екосистем, збереження ресурсів і довкілля.',
    tagBuckets: ['biology', 'science'],
    engineSubjects: ['biology', 'science'],
    aliases: ['екологія'],
  },

  // Суспільна, історична та громадянська галузь
  {
    id: 'history',
    label: 'Історія України',
    icon: '📜',
    domain: 'social',
    gradeRange: [5, 12],
    defaultBookTitle: 'Історія України: події та джерела',
    defaultDescription: 'Хронологія, історичні джерела, постаті та культурна спадщина України.',
    tagBuckets: ['history'],
    engineSubjects: ['history'],
    aliases: ['history_ua', 'історія', 'історія україни'],
  },
  {
    id: 'world_history',
    label: 'Всесвітня історія',
    icon: '🏛️',
    domain: 'social',
    gradeRange: [6, 12],
    defaultBookTitle: 'Всесвітня історія',
    defaultDescription: 'Цивілізації давнини, середньовіччя, новий та новітній час у світі.',
    tagBuckets: ['history'],
    engineSubjects: ['history'],
    aliases: ['всесвітня історія', 'world_hist'],
  },
  {
    id: 'civic',
    label: 'Громадянська освіта',
    icon: '⚖️',
    domain: 'social',
    gradeRange: [6, 12],
    defaultBookTitle: 'Громадянська освіта та права людини',
    defaultDescription: 'Демократія, участь громади, медіаграмотність і критичний аналіз.',
    tagBuckets: ['history', 'cybersecurity'],
    engineSubjects: ['history', 'cybersecurity'],
    aliases: ['citizen', 'citizenship', 'громадянська освіта', 'громадянська'],
  },
  {
    id: 'ethics',
    label: 'Етика',
    icon: '🤝',
    domain: 'social',
    gradeRange: [5, 6],
    defaultBookTitle: 'Етика: спілкування і цінності',
    defaultDescription: 'Взаємоповага, моральні дилеми, діалог та культура співжиття.',
    tagBuckets: ['history', 'literature'],
    engineSubjects: ['history', 'literature'],
    aliases: ['етика'],
  },
  {
    id: 'law',
    label: 'Правознавство',
    icon: '🏛️',
    domain: 'social',
    gradeRange: [9, 12],
    defaultBookTitle: 'Основи правознавства',
    defaultDescription: 'Конституція України, права та обов’язки, правові ситуації.',
    tagBuckets: ['history'],
    engineSubjects: ['history'],
    aliases: ['право', 'правознавство', 'основи правознавства'],
  },
  {
    id: 'economics',
    label: 'Економіка і фінансова грамотність',
    icon: '💹',
    domain: 'social',
    gradeRange: [8, 12],
    defaultBookTitle: 'Економіка та фінансова грамотність',
    defaultDescription: 'Особистий бюджет, відсотки, підприємництво та ринкові рішення.',
    tagBuckets: ['math', 'history'],
    engineSubjects: ['math', 'history'],
    aliases: ['economy', 'finance', 'економіка', 'фінансова грамотність'],
  },

  // Інформатична і технологічна галузь
  {
    id: 'informatics',
    label: 'Інформатика',
    icon: '💻',
    domain: 'informatics',
    gradeRange: [2, 12],
    defaultBookTitle: 'Інформатика та алгоритми',
    defaultDescription: 'Алгоритми, структури даних, таблиці, програмування та цифрові інструменти.',
    tagBuckets: ['informatics'],
    engineSubjects: ['informatics'],
    aliases: ['cs', 'info', 'інформатика'],
  },
  {
    id: 'cybersecurity',
    label: 'Кібербезпека та медіаграмотність',
    icon: '🛡️',
    domain: 'informatics',
    gradeRange: [5, 12],
    defaultBookTitle: 'Кібербезпека та цифрова гігієна',
    defaultDescription: 'Захист облікових записів, розпізнавання маніпуляцій і безпека в мережі.',
    tagBuckets: ['cybersecurity', 'informatics'],
    engineSubjects: ['cybersecurity', 'informatics'],
    aliases: ['cyber', 'кібербезпека', 'медіаграмотність'],
  },
  {
    id: 'technology',
    label: 'Технології / Трудове навчання',
    icon: '🛠️',
    domain: 'informatics',
    gradeRange: [1, 12],
    defaultBookTitle: 'Технології та проєктування',
    defaultDescription: 'Креслення, проєкції, матеріали, дизайн виробів та інженерне мислення.',
    tagBuckets: ['technology', 'informatics'],
    engineSubjects: ['technology', 'math'],
    aliases: ['tech', 'технології', 'трудове навчання', 'дизайн і технології'],
  },

  // Мистецтво і здоров'язбережувальна галузь
  {
    id: 'health',
    label: 'Здоров’я, безпека та добробут',
    icon: '❤️‍🩹',
    domain: 'arts_health',
    gradeRange: [5, 12],
    defaultBookTitle: 'Здоров’я, безпека та добробут',
    defaultDescription: 'Психологічна стійкість, безпека життя, здорові звички та перша допомога.',
    tagBuckets: ['biology', 'science', 'cybersecurity'],
    engineSubjects: ['biology', 'science', 'cybersecurity'],
    aliases: ['safety', 'основи здоров’я', 'здоров’я', 'добробут', 'безпека'],
  },
  {
    id: 'music',
    label: 'Музичне мистецтво',
    icon: '🎵',
    domain: 'arts_health',
    gradeRange: [1, 9],
    defaultBookTitle: 'Музичне мистецтво: ритм і слух',
    defaultDescription: 'Мелодія, ритм, лад, жанри та нотна грамота.',
    tagBuckets: ['music'],
    engineSubjects: ['music'],
    aliases: ['музика', 'музичне мистецтво'],
  },
  {
    id: 'art',
    label: 'Образотворче мистецтво',
    icon: '🎨',
    domain: 'arts_health',
    gradeRange: [1, 9],
    defaultBookTitle: 'Образотворче мистецтво: колір і композиція',
    defaultDescription: 'Кольорознавство, орнамент, перспектива, форма та стилі мистецтва.',
    tagBuckets: ['art'],
    engineSubjects: ['art'],
    aliases: ['draw', 'drawing', 'образотворче мистецтво', 'малювання', 'мистецтво'],
  },
];

export const AUTHOR_PUBLISHER_PRESETS: string[] = [
  'Авторський курс вчителя',
  'Шкільний підручник (вкажіть автора)',
  'Пояснення від батьків',
  'Додатковий посібник',
  'Імпортований пакет',
];

const SUBJECT_BY_ID = new Map<string, EducationSubjectDefinition>(
  EDUCATION_SUBJECT_CATALOG.map((s) => [s.id, s])
);

const ALIAS_TO_SUBJECT_ID = new Map<string, string>();
for (const entry of EDUCATION_SUBJECT_CATALOG) {
  ALIAS_TO_SUBJECT_ID.set(entry.id.toLowerCase(), entry.id);
  ALIAS_TO_SUBJECT_ID.set(entry.label.toLowerCase(), entry.id);
  for (const alias of entry.aliases) {
    ALIAS_TO_SUBJECT_ID.set(alias.toLowerCase(), entry.id);
  }
}

function cleanRawSubjectKey(rawKey?: string): string {
  return String(rawKey || '')
    .replace(/^grade[_-]?\d+[_-]/i, '')
    .trim()
    .toLowerCase();
}

export function findEducationSubject(rawKey?: string): EducationSubjectDefinition | undefined {
  const cleaned = cleanRawSubjectKey(rawKey);
  if (!cleaned) return undefined;

  const exactId = ALIAS_TO_SUBJECT_ID.get(cleaned);
  if (exactId) return SUBJECT_BY_ID.get(exactId);

  for (const entry of EDUCATION_SUBJECT_CATALOG) {
    if (cleaned === entry.id) return entry;
  }

  if (!/\s/.test(cleaned)) {
    for (const [alias, id] of ALIAS_TO_SUBJECT_ID.entries()) {
      if (alias.length >= 4 && !/\s/.test(alias) && cleaned.includes(alias)) {
        return SUBJECT_BY_ID.get(id);
      }
    }
  }

  return undefined;
}

export function isOfficialSubjectId(subjectId?: string): boolean {
  const cleaned = cleanRawSubjectKey(subjectId);
  return SUBJECT_BY_ID.has(cleaned);
}

export function resolveSubjectDomain(
  rawKey?: string,
  explicitDomain?: EducationDomainId
): EducationDomainId {
  if (explicitDomain && EDUCATION_DOMAINS[explicitDomain]) {
    return explicitDomain;
  }
  const found = findEducationSubject(rawKey);
  if (found) return found.domain;
  return 'custom';
}

export function getSubjectDisplayInfo(
  rawKey?: string,
  explicitDomain?: EducationDomainId
): {
  id: string;
  label: string;
  icon: string;
  domain: EducationDomainId;
  defaultBookTitle: string;
  defaultDescription: string;
  isCatalogSubject: boolean;
} {
  const found = findEducationSubject(rawKey);
  if (found) {
    return {
      id: found.id,
      label: found.label,
      icon: found.icon,
      domain: explicitDomain || found.domain,
      defaultBookTitle: found.defaultBookTitle,
      defaultDescription: found.defaultDescription,
      isCatalogSubject: true,
    };
  }

  const trimmed = String(rawKey || '').trim();
  const domain = resolveSubjectDomain(rawKey, explicitDomain);
  const domainMeta = EDUCATION_DOMAINS[domain];
  const hasHumanCyrillic =
    /[а-яА-ЯіІїЇєЄґҐ]/.test(trimmed) && !/[_:]/.test(trimmed);

  const label =
    !trimmed || trimmed.toLowerCase() === 'custom'
      ? 'Власний предмет'
      : trimmed.toLowerCase() === 'general'
      ? 'Навчальний предмет'
      : hasHumanCyrillic
      ? trimmed
      : 'Навчальний предмет';

  return {
    id: trimmed || 'custom',
    label,
    icon: domainMeta.icon || '📘',
    domain,
    defaultBookTitle: hasHumanCyrillic ? `${trimmed}: авторський курс` : 'Авторський навчальний курс',
    defaultDescription: 'Власний навчальний курс із інтерактивними вправами.',
    isCatalogSubject: false,
  };
}

export function resolveSubjectTagBuckets(
  rawKey?: string,
  explicitDomain?: EducationDomainId
): PromptTagBucketId[] {
  const cleaned = cleanRawSubjectKey(rawKey);
  if (!cleaned || cleaned === 'all' || cleaned === 'усі') {
    if (explicitDomain && explicitDomain !== 'custom') {
      return EDUCATION_DOMAINS[explicitDomain].tagBuckets;
    }
    return ['all'];
  }

  const found = findEducationSubject(cleaned);
  if (found) {
    return found.tagBuckets;
  }

  if (explicitDomain && EDUCATION_DOMAINS[explicitDomain]) {
    return EDUCATION_DOMAINS[explicitDomain].tagBuckets;
  }

  return ['all'];
}

export function getDomainFallbackEngineSubjects(
  rawKey?: string,
  explicitDomain?: EducationDomainId
): string[] {
  const found = findEducationSubject(rawKey);
  if (found) return found.engineSubjects;

  const domain = resolveSubjectDomain(rawKey, explicitDomain);
  return EDUCATION_DOMAINS[domain]?.engineSubjects || ['math', 'ukrainian', 'science'];
}

export function getSubjectsGroupedByDomain(gradeNumber?: number): Array<{
  domain: EducationDomainMeta;
  subjects: EducationSubjectDefinition[];
}> {
  return EDUCATION_DOMAIN_ORDER.map((domainId) => {
    const domain = EDUCATION_DOMAINS[domainId];
    const subjects = EDUCATION_SUBJECT_CATALOG.filter((s) => s.domain === domainId).sort((a, b) => {
      if (!gradeNumber) return 0;
      const aInRange = gradeNumber >= a.gradeRange[0] && gradeNumber <= a.gradeRange[1] ? 0 : 1;
      const bInRange = gradeNumber >= b.gradeRange[0] && gradeNumber <= b.gradeRange[1] ? 0 : 1;
      return aInRange - bInRange;
    });
    return { domain, subjects };
  });
}
