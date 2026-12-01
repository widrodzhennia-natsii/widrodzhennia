import type {
  CoopMission,
  TeamRoleBlueprint,
  TeamTransportBlueprint,
} from './coop.types';
import { DevelopmentalContentService } from '../../services/developmentalContentService';

const FALLBACK_COOP_MISSIONS: CoopMission[] = [
  {
    id: 'coop_rescue_bridge',
    title: 'Місія «Переправа крізь Дніпро»',
    subjectLabel: 'Математика і Логіка',
    difficultyLabel: 'Легкий старт (1–6 кл.)',
    description:
      'Штурман бачить маршрутну схему й обмеження вантажопідйомності, а Пілот керує маневром на пульті.',
    rewardPoints: { collaboration: 6, leadership: 4, energy: 15 },
    steps: [
      {
        id: 'bridge_s1',
        title: 'Етап 1 · Розрахунок часу маршруту',
        navigatorBriefing:
          'Відстань між двома островами — 18 км. Катер іде за течією зі швидкістю 9 км/год, а біля мілини робить зупинку на 30 хвилин (0,5 год).',
        navigatorStrategyHint:
          'Порадь Пілоту поділити 18 на 9 і додати 0,5 години зупинки.',
        pilotPrompt: 'Який повний час займе переправа до причалу (у годинах, наприклад 2.5)?',
        controlType: 'numeric',
        unit: 'год',
        expectedAnswer: 2.5,
        tolerance: 0.05,
        successReflection: 'Точний розрахунок: 18 / 9 + 0,5 = 2,5 години!',
      },
    ],
  },
];

export function getFamilyCoopMissions(): CoopMission[] {
  const fromYaml = DevelopmentalContentService.getCoopMissions();
  return fromYaml.length > 0 ? fromYaml : FALLBACK_COOP_MISSIONS;
}

export const FAMILY_COOP_MISSIONS: CoopMission[] = getFamilyCoopMissions();

export const TEAM_ROLE_BLUEPRINTS: TeamRoleBlueprint[] = [
  {
    role: 'engineer',
    title: 'Інженер',
    icon: '⚙️',
    responsibility: 'Керує інтерактивним симулятором, обчисленнями та збіркою схеми.',
    rotationFocus: 'Точність параметрів і технічна перевірка гіпотези.',
  },
  {
    role: 'navigator',
    title: 'Навігатор',
    icon: '🧭',
    responsibility: 'Тримає умову задачі, карту маршруту й орієнтири команди.',
    rotationFocus: 'Координація етапу та пояснення плану дій словами.',
  },
  {
    role: 'archivist',
    title: 'Архіваріус',
    icon: '📜',
    responsibility: 'Звіряє теорію, офлайн-словник і фіксує висновок у журналі.',
    rotationFocus: 'Доказова аргументація та збереження правил.',
  },
  {
    role: 'economist',
    title: 'Економіст',
    icon: '⚖️',
    responsibility: 'Контролює бюджет підказок, ресурси команди й оцінку ризиків.',
    rotationFocus: 'Ощадливість ходів та збалансована стратегія.',
  },
];

export const TEAM_TRANSPORT_BLUEPRINTS: TeamTransportBlueprint[] = [
  {
    transport: 'pass_and_play',
    title: 'Pass-and-Play (1 пристрій по колу)',
    icon: '🔄',
    summary: 'Чіткий екран передачі ходу з індивідуальною карткою поточної ролі.',
    statusLabel: 'Каркас режиму закладено (Етап 5+)',
  },
  {
    transport: 'projector',
    title: 'Режим класного проектора',
    icon: '📽️',
    summary: 'Спільна умова й симуляція на великому екрані з локальною фіксацією відповідей.',
    statusLabel: 'Спроєктовано у TEAM_COOP_FUTURE_PLAN',
  },
  {
    transport: 'qr_sync',
    title: 'Multi-phone Live Table (QR-синхронізація)',
    icon: '📱',
    summary: 'Компактні офлайн QR-пакети для обміну ходами без центрального сервера.',
    statusLabel: 'Відкладено на детальне опрацювання',
  },
  {
    transport: 'web_bluetooth',
    title: 'Web Bluetooth (Progressive Enhancement)',
    icon: '📡',
    summary: 'Прямий локальний канал між сумісними пристроями в межах класу без інтернету.',
    statusLabel: 'Відкладено на детальне опрацювання',
  },
];
