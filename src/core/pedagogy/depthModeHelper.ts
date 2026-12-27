import type { DifficultyTier } from '../contracts/campaign.contract';
import type { DepthMode } from '../state/comfort/comfortTypes';

export interface DepthModeProfile {
  mode: DepthMode;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
  preferredTier: DifficultyTier;
  sandboxCompletionMode: 'freeze_confirm' | 'auto_advance';
  hintEase: 'gentle' | 'balanced' | 'independent';
  scaffoldErrorThreshold: number;
  allowDefer: boolean;
  allowExtraChallenge: boolean;
}

export const DEPTH_MODE_OPTIONS: DepthModeProfile[] = [
  {
    mode: 'support',
    label: 'Легкий старт',
    shortLabel: 'Легкий',
    icon: '🌱',
    description:
      'Простіше формулювання, більше опор і зразків, чіткі вказівки формату та легший перехід після правильного розв’язку.',
    preferredTier: 'scaffold',
    sandboxCompletionMode: 'auto_advance',
    hintEase: 'gentle',
    scaffoldErrorThreshold: 1,
    allowDefer: true,
    allowExtraChallenge: true,
  },
  {
    mode: 'standard',
    label: 'Основний',
    shortLabel: 'Основний',
    icon: '🧭',
    description:
      'Збалансована шкільна програма на розуміння з паузою «Подивитись → Далі» у візуальних іграх.',
    preferredTier: 'core',
    sandboxCompletionMode: 'freeze_confirm',
    hintEase: 'balanced',
    scaffoldErrorThreshold: 2,
    allowDefer: true,
    allowExtraChallenge: true,
  },
  {
    mode: 'challenge',
    label: 'Поглиблений',
    shortLabel: 'Поглибл.',
    icon: '🔬',
    description:
      'Більше даних, складніші параметри, додаткові запитання «чому?» та задачі понад базовий мінімум.',
    preferredTier: 'extension',
    sandboxCompletionMode: 'freeze_confirm',
    hintEase: 'independent',
    scaffoldErrorThreshold: 2,
    allowDefer: true,
    allowExtraChallenge: true,
  },
];

export function resolveDepthBehavior(
  depthMode: DepthMode = 'standard',
  gradeNumber?: number
): DepthModeProfile {
  const safeGrade =
    typeof gradeNumber === 'number' && Number.isFinite(gradeNumber)
      ? Math.max(1, Math.min(12, gradeNumber))
      : undefined;
  const base =
    DEPTH_MODE_OPTIONS.find((opt) => opt.mode === depthMode) || DEPTH_MODE_OPTIONS[1];

  if (safeGrade !== undefined && safeGrade <= 4 && base.mode === 'support') {
    return {
      ...base,
      description:
        'Коротке речення, наочні опори, підказка формату відповіді й м’який темп без поспіху (1–4 кл.).',
    };
  }
  return base;
}

export function resolveEffectiveDepthMode(
  userDepthMode: DepthMode = 'standard',
  blockDepthMode?: DepthMode
): DepthMode {
  if (userDepthMode && userDepthMode !== 'standard') {
    return userDepthMode;
  }
  return blockDepthMode || userDepthMode || 'standard';
}

export {
  resolveErrorResetPolicy,
  type ErrorResetPolicy,
  type ErrorPolicyConfigLike,
} from '../../engines/shared/errorProgressPolicy';
