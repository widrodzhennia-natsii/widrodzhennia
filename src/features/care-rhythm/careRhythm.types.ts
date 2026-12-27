import type { DevelopmentalScenario } from '../../core/contracts/developmental.schema';

export type CareSlotKind = 'eye_rest' | 'somatic_body' | 'voice_speech' | 'breath_or_brain';

export type CareRhythmMode = 'auto_queue' | 'soft_cue' | 'off';

export type CareTriggerSource =
  | 'timer_step_boundary'
  | 'arena_round'
  | 'hint_gate_return'
  | 'manual_banner'
  | 'guided_schedule'
  | 'story_block'
  | 'mistake_reset';

export const DEFAULT_CARE_QUEUE: readonly CareSlotKind[] = [
  'eye_rest',
  'somatic_body',
  'voice_speech',
  'breath_or_brain',
] as const;

export const DEFAULT_CARE_INTERVAL_MINUTES = 15;
export const CARE_INACTIVITY_TIMEOUT_MS = 90_000;
export const MISTAKE_BRIDGE_COOLDOWN_MS = 3 * 60_000;
export const FATIGUE_FOCUS_SECONDS_THRESHOLD = 8 * 60;
export const MIN_CARE_COMPLETION_SECONDS = 5;

export type CareOutcomeKind = 'completed' | 'snoozed' | 'early_closed' | 'skipped';

export interface CareOutcomeEvent {
  scenarioId: string;
  slotKind: CareSlotKind;
  source: CareTriggerSource;
  outcome: CareOutcomeKind;
  elapsedSec: number;
  atMs: number;
}

export interface CareBridgePrompt {
  scenario: DevelopmentalScenario;
  slotKind: CareSlotKind;
  nextQueueIndex: number;
  source: CareTriggerSource;
  overrideDurationSec?: number;
  headline: string;
  message: string;
  primaryLabel: string;
  snoozeLabel: string;
}

export const CARE_SLOT_META: Record<
  CareSlotKind,
  {
    icon: string;
    label: string;
    shortLabel: string;
    restTargetLabel: string;
    reasonLabel: string;
  }
> = {
  eye_rest: {
    icon: '👀',
    label: 'Очі та розфокусування',
    shortLabel: 'Очі',
    restTargetLabel: 'очам',
    reasonLabel: 'Розвантаження очей (20–20–20 / вісімка)',
  },
  somatic_body: {
    icon: '🧘',
    label: 'Тіло й рухливість',
    shortLabel: 'Тіло',
    restTargetLabel: 'плечам і спині',
    reasonLabel: 'Тілесна розминка для плечей, спини та рук',
  },
  voice_speech: {
    icon: '🎙️',
    label: 'Мовленнєвий апарат і голос',
    shortLabel: 'Мовлення',
    restTargetLabel: 'мовленню й голосу',
    reasonLabel: 'Розминка дикції, голосу та артикуляції',
  },
  breath_or_brain: {
    icon: '🌬️',
    label: 'Дихання і перезавантаження',
    shortLabel: 'Дихання',
    restTargetLabel: 'диханню та увазі',
    reasonLabel: 'Спокійне дихання або когнітивне перемикання',
  },
};

export interface CareQueueResolveInput {
  queueIndex: number;
  enabledSlots?: CareSlotKind[];
  gradeNum?: number;
  preferredSlot?: CareSlotKind;
  lastSlotKind?: CareSlotKind | null;
  recentScenarioIds?: string[];
}

export interface CareQueueResolution {
  slotKind: CareSlotKind;
  scenario: DevelopmentalScenario;
  nextQueueIndex: number;
  reasonLabel: string;
}
