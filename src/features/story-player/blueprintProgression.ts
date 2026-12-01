import { BlueprintCalculationStep } from '../../core/contracts/campaign.contract';

export interface BlueprintProgressionState {
  maskedKeys: string[];
  unlockedKeys: string[];
  calcSteps: BlueprintCalculationStep[];
  activeCalcStepIndex: number;
  activeCalcStep: BlueprintCalculationStep | null;
}

export function resolveBlueprintProgression(
  step: any,
  targetAns: unknown,
  unlockedKeysRaw: string,
  isCompleted: boolean
): BlueprintProgressionState {
  const mode = step?.blueprintMode;
  if (mode === 'reference' || mode === 'audit') {
    return {
      maskedKeys: [],
      unlockedKeys: [],
      calcSteps: [],
      activeCalcStepIndex: -1,
      activeCalcStep: null,
    };
  }

  const calcSteps: BlueprintCalculationStep[] = Array.isArray(step?.calculationSteps)
    ? step.calculationSteps
    : [];

  if (calcSteps.length > 0) {
    const allKeys = calcSteps.map((c) => c.fieldKey).filter(Boolean);
    const savedUnlocked = unlockedKeysRaw ? unlockedKeysRaw.split(',').filter(Boolean) : [];
    const unlockedKeys = isCompleted ? allKeys : savedUnlocked;
    const activeCalcStepIndex = calcSteps.findIndex((c) => !unlockedKeys.includes(c.fieldKey));
    return {
      maskedKeys: allKeys,
      unlockedKeys,
      calcSteps,
      activeCalcStepIndex,
      activeCalcStep: activeCalcStepIndex >= 0 ? calcSteps[activeCalcStepIndex] : null,
    };
  }

  let targetKey: string | undefined =
    typeof step?.targetField === 'string' && step.targetField.trim() !== ''
      ? step.targetField.trim()
      : undefined;

  if (!targetKey && (step?.blueprint || step?.geometry)) {
    const ansStr = targetAns !== undefined && targetAns !== null ? String(targetAns).trim() : '';
    if (ansStr !== '') {
      const pool: Record<string, unknown> = {
        ...(step.blueprint?.geometry || {}),
        ...(step.geometry || {}),
        ...(step.blueprint?.materials || {}),
      };
      const priorityKeys = [
        'totalWidthCm',
        'totalWidth',
        'totalSpanMeters',
        'spanMeters',
        'archHeightCm',
        'heightCm',
        'widthCm',
        'heightMeters',
      ];
      targetKey = priorityKeys.find(
        (k) => pool[k] !== undefined && String(pool[k]).trim() === ansStr
      );
      if (!targetKey) {
        const matches = Object.entries(pool)
          .filter(([, v]) => v !== undefined && String(v).trim() === ansStr)
          .map(([k]) => k);
        if (matches.length === 1) {
          targetKey = matches[0];
        }
      }
    }
  }

  const maskedKeys = targetKey ? [targetKey] : [];
  const unlockedKeys = isCompleted && targetKey ? [targetKey] : [];

  return {
    maskedKeys,
    unlockedKeys,
    calcSteps: [],
    activeCalcStepIndex: -1,
    activeCalcStep: null,
  };
}
