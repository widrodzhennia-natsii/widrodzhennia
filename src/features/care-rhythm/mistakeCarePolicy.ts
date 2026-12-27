import type { BruteForceReason } from '../../hooks/useAttemptTracker';
import {
  CARE_SLOT_META,
  CareBridgePrompt,
  CareQueueResolution,
  CareRhythmMode,
  CareTriggerSource,
  FATIGUE_FOCUS_SECONDS_THRESHOLD,
  MISTAKE_BRIDGE_COOLDOWN_MS,
} from './careRhythm.types';

export interface MistakeCarePolicyInput {
  mode: CareRhythmMode;
  bruteForceReason: BruteForceReason;
  consecutiveErrors: number;
  activeFocusSeconds: number;
  isGuidedBreakActive: boolean;
  hasActiveCareOrBridge: boolean;
  lastMistakeBridgeAtMs: number;
  nowMs?: number;
}

export function isRushOrFatigueSignal(params: {
  bruteForceReason: BruteForceReason;
  consecutiveErrors: number;
  activeFocusSeconds: number;
}): boolean {
  if (
    params.bruteForceReason === 'rapid_clicks' ||
    params.bruteForceReason === 'sequential_guessing'
  ) {
    return true;
  }
  return (
    params.consecutiveErrors >= 2 &&
    params.activeFocusSeconds >= FATIGUE_FOCUS_SECONDS_THRESHOLD
  );
}

export function shouldOfferMistakeCareBridge(input: MistakeCarePolicyInput): boolean {
  const nowMs = input.nowMs ?? Date.now();
  if (input.mode === 'off') return false;
  if (input.isGuidedBreakActive) return false;
  if (input.hasActiveCareOrBridge) return false;
  if (nowMs - input.lastMistakeBridgeAtMs < MISTAKE_BRIDGE_COOLDOWN_MS) return false;
  return isRushOrFatigueSignal({
    bruteForceReason: input.bruteForceReason,
    consecutiveErrors: input.consecutiveErrors,
    activeFocusSeconds: input.activeFocusSeconds,
  });
}

export interface BoundaryBridgeContext {
  fromTitle?: string;
  toTitle?: string;
  activeFocusSeconds?: number;
  source: CareTriggerSource;
}

export function buildBoundaryBridgePrompt(
  resolution: CareQueueResolution,
  ctx: BoundaryBridgeContext
): CareBridgePrompt {
  const slotMeta = CARE_SLOT_META[resolution.slotKind];
  const durationSec = Math.max(15, Math.min(60, Math.round(resolution.scenario.durationSec || 20)));
  const focusMinutes = Math.max(1, Math.round((ctx.activeFocusSeconds ?? 0) / 60));

  const completedPhrase = ctx.fromTitle?.trim()
    ? `ми щойно пройшли «${ctx.fromTitle.trim()}»`
    : `ми вже ${focusMinutes} хв у зосередженій роботі`;
  const nextPhrase = ctx.toTitle?.trim()
    ? `Перед тим як рухатися до «${ctx.toTitle.trim()}»`
    : 'Перед наступним кроком';

  return {
    scenario: resolution.scenario,
    slotKind: resolution.slotKind,
    nextQueueIndex: resolution.nextQueueIndex,
    source: ctx.source,
    headline: `${slotMeta.icon} Пауза турботи від наставника`,
    message: `Наставник: ${completedPhrase}. ${nextPhrase}, даймо коротко відпочити ${slotMeta.restTargetLabel} — виконаємо «${resolution.scenario.title}».`,
    primaryLabel: `▶ Виконати (${durationSec} с)`,
    snoozeLabel: 'Відкласти на 5 хв',
  };
}

export function buildMistakeBridgePrompt(
  resolution: CareQueueResolution,
  bruteForceReason: BruteForceReason
): CareBridgePrompt {
  const slotMeta = CARE_SLOT_META[resolution.slotKind];
  const durationSec = 15;
  const isRush =
    bruteForceReason === 'rapid_clicks' || bruteForceReason === 'sequential_guessing';

  const message = isRush
    ? `Помічаю, що кліки пішли надто швидко — так легко пропустити пастку в умові. Зробімо 15-секундне перемикання ${slotMeta.restTargetLabel} («${resolution.scenario.title}»), а потім подивимося на задачу свіжим поглядом.`
    : `Ти вже довго тримаєш фокус і кілька спроб поспіль далися непросто. Зробімо коротке 15-секундне перезавантаження ${slotMeta.restTargetLabel} («${resolution.scenario.title}»), щоб повернути ясність уваги.`;

  return {
    scenario: resolution.scenario,
    slotKind: resolution.slotKind,
    nextQueueIndex: resolution.nextQueueIndex,
    source: 'mistake_reset',
    overrideDurationSec: durationSec,
    headline: `${slotMeta.icon} Переналаштування перед новою спробою`,
    message,
    primaryLabel: `▶ Перемикання (${durationSec} с)`,
    snoozeLabel: 'Відкласти на 5 хв',
  };
}
