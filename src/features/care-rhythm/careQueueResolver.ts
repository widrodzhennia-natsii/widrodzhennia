import type {
  DevelopmentalScenario,
  DevelopmentalSubkind,
} from '../../core/contracts/developmental.schema';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import {
  CARE_SLOT_META,
  CareQueueResolution,
  CareQueueResolveInput,
  CareSlotKind,
  DEFAULT_CARE_QUEUE,
} from './careRhythm.types';

const BODY_MOBILITY_KEYWORDS = [
  'долоні',
  'постава',
  'плечі',
  'шия',
  'спина',
  'рух',
  'міорелаксація',
  'баланс',
  'крила',
  'кисті',
];

const VOICE_RESONANCE_KEYWORDS = ['резонанс', 'голос', 'голосні', 'бджілка', 'тембр', 'інтонація'];

const FALLBACK_SCENARIOS: Record<CareSlotKind, DevelopmentalScenario> = {
  eye_rest: {
    id: 'fallback-eye-20-20',
    category: 'eye_rest',
    subkind: 'eye_focus',
    gradeRange: [1, 12],
    tags: ['очі', '20-20-20'],
    title: '🔭 Фокус 20–20–20 (Далеко і близько)',
    subtitle: 'Розслаблення м’язів очей поглядом у далечінь',
    instruction: 'Подивіться у вікно або на найдальший предмет кімнати протягом 20 секунд і легко моргніть.',
    durationSec: 32,
    visualMode: 'eye_eight',
    activityId: 'eye_eight',
    guideVoiceText: 'Переведіть погляд далеко вперед, а потім м’яко моргніть і розслабте повіки.',
    reward: { resilienceXp: 12, trait: 'selfRegulation', traitPoints: 12 },
  },
  somatic_body: {
    id: 'fallback-body-mobility',
    category: 'somatic_pause',
    subkind: 'body_mobility',
    gradeRange: [1, 12],
    tags: ['плечі', 'шия', 'постава', 'рух'],
    title: '🌀 Крила вітряка (шия та плечі)',
    subtitle: 'М’яка розминка плечового поясу та спини за партою',
    instruction: 'Зробіть 4 повільні кола плечима назад і потягніться маківкою догори.',
    durationSec: 30,
    visualMode: 'step_cards',
    activityId: 'muscle_squeeze',
    guideVoiceText: 'Розкрийте плечі назад і вниз, потягніться маківкою догори.',
    breathPhases: [
      { kind: 'inhale', label: 'Плечі вгору й назад', hint: '4 повільні кола плечима назад', durationSec: 10 },
      { kind: 'exhale', label: 'Вільна шия', hint: 'Плавний нахил голови до правого й лівого плеча', durationSec: 10 },
      { kind: 'rest', label: 'Рівна спина', hint: 'Опустіть плечі вниз і розслабтесь', durationSec: 10 },
    ],
    reward: { resilienceXp: 15, trait: 'selfRegulation', traitPoints: 12 },
  },
  voice_speech: {
    id: 'fallback-voice-articulation',
    category: 'voice_and_speech',
    subkind: 'articulation',
    gradeRange: [1, 12],
    tags: ['артикуляція', 'дикція'],
    title: '🕰️ Артикуляційна гра «Годинник і Конячка»',
    subtitle: 'Розігрів губ і язика для чіткої вимови',
    instruction: 'Виконуйте рухи губами та язиком під спокійний ритм.',
    durationSec: 30,
    visualMode: 'step_cards',
    activityId: 'vocal_humming',
    guideVoiceText: 'Пограємося з артикуляцією: усмішка — трубочка, годинник вліво-вправо.',
    speechPlay: {
      cues: ['Усмішка ↔ Трубочка', 'Тік — так: язик вліво ↔ вправо', 'Конячка: цок — цок'],
      bpm: 64,
    },
    reward: { resilienceXp: 15, trait: 'selfRegulation', traitPoints: 10 },
  },
  breath_or_brain: {
    id: 'fallback-breath-double-sigh',
    category: 'somatic_pause',
    subkind: 'breath',
    gradeRange: [1, 12],
    tags: ['дихання', 'заспокоєння'],
    title: '🫁 Подвійний фізіологічний видих',
    subtitle: 'Швидке скидання напруги між складними кроками',
    instruction: 'Зробіть глибокий вдих носом, короткий довдих догори, а потім довгий повільний видих.',
    durationSec: 30,
    visualMode: 'breathing_circle',
    activityId: 'double_sigh',
    guideVoiceText: 'Спокійний вдих носом, м’який довдих догори і довгий теплий видих.',
    reward: { resilienceXp: 15, trait: 'selfRegulation', traitPoints: 15 },
  },
};

export function inferScenarioSubkind(sc: DevelopmentalScenario): DevelopmentalSubkind {
  if (sc.subkind) return sc.subkind;

  const lowerId = sc.id.toLowerCase();
  const lowerTags = (sc.tags || []).map((t) => t.toLowerCase());

  if (sc.category === 'eye_rest' || sc.activityId === 'eye_eight') {
    return 'eye_focus';
  }

  if (sc.category === 'voice_and_speech') {
    const isResonance =
      sc.activityId === 'vocal_humming' ||
      sc.activityId === 'vowel_sound_flow' ||
      lowerTags.some((tag) => VOICE_RESONANCE_KEYWORDS.some((kw) => tag.includes(kw)));
    return isResonance ? 'voice_resonance' : 'articulation';
  }

  if (sc.category === 'somatic_pause') {
    const isMobility =
      sc.activityId === 'muscle_squeeze' ||
      lowerId.includes('posture') ||
      lowerId.includes('muscle-squeeze') ||
      lowerId.includes('mobility') ||
      lowerId.startsWith('body-') ||
      lowerTags.some((tag) => BODY_MOBILITY_KEYWORDS.some((kw) => tag.includes(kw)));
    return isMobility ? 'body_mobility' : 'breath';
  }

  return 'breath';
}

export function inferSlotKindFromScenario(sc: DevelopmentalScenario): CareSlotKind {
  if (sc.category === 'eye_rest') return 'eye_rest';
  if (sc.category === 'voice_and_speech') return 'voice_speech';
  if (sc.category === 'brain_break') return 'breath_or_brain';

  const subkind = inferScenarioSubkind(sc);
  if (subkind === 'eye_focus') return 'eye_rest';
  if (subkind === 'body_mobility') return 'somatic_body';
  if (subkind === 'articulation' || subkind === 'voice_resonance') return 'voice_speech';
  return 'breath_or_brain';
}

export function normalizeEnabledCareSlots(enabledSlots?: CareSlotKind[]): CareSlotKind[] {
  if (!Array.isArray(enabledSlots) || enabledSlots.length === 0) {
    return [...DEFAULT_CARE_QUEUE];
  }
  const allowedSet = new Set(enabledSlots);
  const ordered = DEFAULT_CARE_QUEUE.filter((slot) => allowedSet.has(slot));
  return ordered.length > 0 ? ordered : [...DEFAULT_CARE_QUEUE];
}

export function getScenariosForCareSlot(
  slotKind: CareSlotKind,
  gradeNum?: number
): DevelopmentalScenario[] {
  const filterBySlot = (scenarios: DevelopmentalScenario[]): DevelopmentalScenario[] =>
    scenarios.filter((sc) => inferSlotKindFromScenario(sc) === slotKind);

  if (slotKind === 'eye_rest') {
    const graded = DevelopmentalContentService.getScenarios('eye_rest', gradeNum);
    if (graded.length > 0) return graded;
    return DevelopmentalContentService.getScenarios('eye_rest');
  }

  if (slotKind === 'voice_speech') {
    const graded = DevelopmentalContentService.getScenarios('voice_and_speech', gradeNum);
    if (graded.length > 0) return graded;
    return DevelopmentalContentService.getScenarios('voice_and_speech');
  }

  if (slotKind === 'somatic_body') {
    const graded = filterBySlot(DevelopmentalContentService.getScenarios('somatic_pause', gradeNum));
    if (graded.length > 0) return graded;
    return filterBySlot(DevelopmentalContentService.getScenarios('somatic_pause'));
  }

  const breathGraded = filterBySlot(DevelopmentalContentService.getScenarios('somatic_pause', gradeNum));
  const brainGraded = DevelopmentalContentService.getScenarios('brain_break', gradeNum);
  const combinedGraded = [...breathGraded, ...brainGraded];
  if (combinedGraded.length > 0) return combinedGraded;

  const breathAll = filterBySlot(DevelopmentalContentService.getScenarios('somatic_pause'));
  const brainAll = DevelopmentalContentService.getScenarios('brain_break');
  return [...breathAll, ...brainAll];
}

function pickNonRepeatingFromPool(
  pool: DevelopmentalScenario[],
  recentIds: string[],
  fallback: DevelopmentalScenario
): DevelopmentalScenario {
  if (pool.length === 0) return fallback;

  const recentSet = new Set(recentIds);
  const unseen = pool.filter((sc) => !recentSet.has(sc.id));
  if (unseen.length > 0) {
    return unseen[0];
  }

  let best = pool[0];
  let bestIdx = -1;
  for (const sc of pool) {
    const idx = recentIds.indexOf(sc.id);
    if (idx === -1 || idx > bestIdx) {
      bestIdx = idx;
      best = sc;
    }
  }
  return best;
}

export function resolveNextCareExercise({
  queueIndex,
  enabledSlots,
  gradeNum = 5,
  preferredSlot,
  lastSlotKind = null,
  recentScenarioIds,
}: CareQueueResolveInput): CareQueueResolution {
  const activeSlots = normalizeEnabledCareSlots(enabledSlots);
  const safeQueuePos =
    ((Math.floor(Number.isFinite(queueIndex) ? queueIndex : 0) % activeSlots.length) +
      activeSlots.length) %
    activeSlots.length;

  let chosenPos = safeQueuePos;
  if (preferredSlot) {
    const preferredIdx = activeSlots.indexOf(preferredSlot);
    if (preferredIdx !== -1) {
      chosenPos = preferredIdx;
    }
  }

  let slotKind = activeSlots[chosenPos];
  if (activeSlots.length > 1 && lastSlotKind && slotKind === lastSlotKind) {
    chosenPos = (chosenPos + 1) % activeSlots.length;
    slotKind = activeSlots[chosenPos];
  }

  const pool = getScenariosForCareSlot(slotKind, gradeNum);
  const effectiveRecent =
    recentScenarioIds ?? DevelopmentalContentService.getRecentScenarioIds();
  const scenario = pickNonRepeatingFromPool(pool, effectiveRecent, FALLBACK_SCENARIOS[slotKind]);
  const nextQueueIndex = (chosenPos + 1) % activeSlots.length;

  return {
    slotKind,
    scenario,
    nextQueueIndex,
    reasonLabel: CARE_SLOT_META[slotKind].reasonLabel,
  };
}
