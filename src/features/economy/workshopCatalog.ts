import type { PblRubricItem } from '../pbl/usePblPortfolioStore';

export type WorkshopItemCategory = 'badge' | 'pbl_template';

export interface WorkshopCost {
  investment?: number;
  details?: number;
  tokens?: number;
}

export interface WorkshopCatalogItem {
  id: string;
  category: WorkshopItemCategory;
  icon: string;
  title: string;
  description: string;
  cost: WorkshopCost;
  /** Only for badge items: shown in competency portfolio certificate */
  certificateSubtitle?: string;
  /** Only for engineering PBL project templates */
  pblTemplate?: {
    title: string;
    domain: string;
    ageMode: 'school' | 'adult';
    idea: string;
    planHypothesis: string;
    rubricChecks: PblRubricItem[];
  };
}

export const WORKSHOP_CATALOG: WorkshopCatalogItem[] = [
  // 1. Collectible Portfolio Badges & Stickers (non-blocking, purely motivational & printable)
  {
    id: 'badge_engineer_explorer',
    category: 'badge',
    icon: '🏅',
    title: 'Відзнака «Інженерне дослідження»',
    description: 'Колекційний штамп у друковане портфоліо за сталу роботу з моделями та деталями майстерні.',
    certificateSubtitle: 'Системний підхід до моделювання й перевірки гіпотез',
    cost: { details: 2, tokens: 1 },
  },
  {
    id: 'badge_astro_navigator',
    category: 'badge',
    icon: '🔭',
    title: 'Значок «Орбітальний навігатор»',
    description: 'Пам’ятний бейдж астрономічних спостережень та інвестицій у дослідження.',
    certificateSubtitle: 'Дослідження руху планет, кутів і масштабів',
    cost: { details: 2, investment: 6 },
  },
  {
    id: 'badge_model_master',
    category: 'badge',
    icon: '📐',
    title: 'Наліпка «Майстер геометричних моделей»',
    description: 'Ювілейна наліпка портфоліо за жетони міні-ігор уваги та саморегуляції.',
    certificateSubtitle: 'Точність побудов та усвідомлена практика',
    cost: { tokens: 2 },
  },
  {
    id: 'badge_eco_steward',
    category: 'badge',
    icon: '🌿',
    title: 'Штамп «Еко-практик»',
    description: 'Відзнака практичних експериментів у побуті та природознавстві.',
    certificateSubtitle: 'Турбота про ресурси й перевірка фактів у реальності',
    cost: { details: 2, tokens: 1 },
  },

  // 2. Engineering PBL Project Templates (extra templates beyond the 3 free starter templates)
  {
    id: 'tpl_home_thermo_audit',
    category: 'pbl_template',
    icon: '🔧',
    title: 'Інженерний шаблон: Теплозбереження оселі',
    description: 'Розширений план вимірювання тепловтрат вікон/дверей і розрахунок простого утеплення.',
    cost: { details: 3, investment: 5 },
    pblTemplate: {
      title: 'Інженерний аудит теплозбереження оселі',
      domain: 'Фізика / Інженерія',
      ageMode: 'school',
      idea: 'Виявити зони найбільших тепловтрат у кімнаті та оцінити ефект від простих інженерних рішень.',
      planHypothesis:
        'Гіпотеза: ущільнення щілин і раціональне використання штор підвищать комфортну температуру на 1–2 °C без додаткового обігріву.',
      rubricChecks: [
        { id: 'eng_measure', label: 'Зафіксовано температуру в 3 контрольних точках', checked: false },
        { id: 'eng_compare', label: 'Порівняно показники «до» і «після» інженерного заходу', checked: false },
        { id: 'eng_safety', label: 'Дотримано правил безпечного побутового огляду', checked: false },
        { id: 'eng_conclusion', label: 'Сформульовано реалістичну рекомендацію для родини', checked: false },
      ],
    },
  },
  {
    id: 'tpl_cyber_family_shield',
    category: 'pbl_template',
    icon: '📡',
    title: 'Інженерний шаблон: Цифрова гігієна родини',
    description: 'Чек-проєкт із перевірки парольних звичок, 2FA та розпізнавання фішингу вдома.',
    cost: { details: 2, tokens: 1 },
    pblTemplate: {
      title: 'Аудит цифрової безпеки та сімейний чекліст',
      domain: 'Кібербезпека / Практикум',
      ageMode: 'school',
      idea: 'Провести безпечний аудит базових налаштувань акаунтів (без розголошення паролів) та скласти пам’ятку захисту від фішингу.',
      planHypothesis:
        'Гіпотеза: перехід на унікальні парольні фрази й 2FA знижує ризик компрометації основних сервісів.',
      rubricChecks: [
        { id: 'cyb_2fa', label: 'Перевірено ввімкнення двофакторної автентифікації (2FA)', checked: false },
        { id: 'cyb_phish', label: 'Складено 3 приклади типових фішингових ознак', checked: false },
        { id: 'cyb_backup', label: 'Перевірено наявність резервних копій важливих навчальних файлів', checked: false },
        { id: 'cyb_memo', label: 'Створено зрозумілу інфографіку або пам’ятку для близьких', checked: false },
      ],
    },
  },
  {
    id: 'tpl_personal_budget_30d',
    category: 'pbl_template',
    icon: '📊',
    title: 'Інженерний шаблон: Бюджет і фінансова подушка 30 днів',
    description: 'Практична модель розподілу 3 рахунків (Поточний / Резерв / Інвестиції) на реальному місяці.',
    cost: { details: 3, investment: 8 },
    pblTemplate: {
      title: 'Проєкт: Бюджет 30 днів та правило трьох рахунків',
      domain: 'Фінансова грамотність',
      ageMode: 'adult',
      idea: 'Протестувати розподіл навчальних або кишенькових витрат на операційні, резервні та розвивальні.',
      planHypothesis:
        'Гіпотеза: автоматичне відкладання 15–20% у резерв на початку періоду не погіршує щоденний комфорт, але створює запас стійкості.',
      rubricChecks: [
        { id: 'fin_track', label: 'Зібрано структуру категорій витрат без пропусків', checked: false },
        { id: 'fin_reserve', label: 'Визначено мінімальний недоторканний резерв', checked: false },
        { id: 'fin_impulse', label: 'Проаналізовано 2 потенційні імпульсивні витрати', checked: false },
        { id: 'fin_review', label: 'Підбито підсумок та скориговано пропорції на наступний цикл', checked: false },
      ],
    },
  },
];

export const WORKSHOP_BADGES = WORKSHOP_CATALOG.filter((item) => item.category === 'badge');
export const WORKSHOP_PBL_TEMPLATES = WORKSHOP_CATALOG.filter(
  (item) => item.category === 'pbl_template' && item.pblTemplate
);

export function formatWorkshopCost(cost: WorkshopCost): string {
  const parts: string[] = [];
  if (cost.investment && cost.investment > 0) parts.push(`${cost.investment} 📈 інвест.`);
  if (cost.details && cost.details > 0) parts.push(`${cost.details} 🔩 дет.`);
  if (cost.tokens && cost.tokens > 0) parts.push(`${cost.tokens} 🪙 ж.`);
  return parts.join(' + ') || 'Безкоштовно';
}
