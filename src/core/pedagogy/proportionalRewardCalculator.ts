import { interpolateVarTemplate, type VarMap } from '../vars/var-engine';

export interface ResourceReward {
  wood: number;
  stone: number;
  energy: number;
}

export interface ProportionalRewardInput {
  roundsCount: number;
  firstTryCount: number;
  correctedAfterErrorCount?: number;
  baseReward?: Partial<ResourceReward>;
  isMiniGame?: boolean;
  isRepeatSameVariant?: boolean;
  isFreshGeneratedVariant?: boolean;
}

export function calculateProportionalReward(input: ProportionalRewardInput): ResourceReward {
  const rounds = Math.max(1, Math.round(input.roundsCount || 1));
  const firstTry = Math.max(0, Math.min(rounds, Math.round(input.firstTryCount || 0)));
  const corrected = Math.max(
    0,
    Math.min(rounds - firstTry, Math.round(input.correctedAfterErrorCount || 0))
  );

  let wood: number;
  let stone: number;
  let energy: number;

  if (input.isMiniGame || rounds > 1) {
    // Mini-games scale fairly with the real number of solved rounds + clean/correction bonuses
    const perRoundWood = 7;
    const perRoundStone = 3;
    const perRoundEnergy = 5;
    wood = rounds * perRoundWood + firstTry * 3 + corrected * 1;
    stone = rounds * perRoundStone + firstTry * 1 + corrected * 2;
    energy = rounds * perRoundEnergy + firstTry * 2 + corrected * 2;
  } else {
    const baseWood = Math.max(0, Math.round(input.baseReward?.wood ?? 20));
    const baseStone = Math.max(0, Math.round(input.baseReward?.stone ?? 10));
    const baseEnergy = Math.max(0, Math.round(input.baseReward?.energy ?? 15));
    wood = baseWood + firstTry * 4 + corrected * 2;
    stone = baseStone + firstTry * 2 + corrected * 2;
    energy = baseEnergy + firstTry * 3 + corrected * 2;
  }

  let factor = 1;
  if (input.isFreshGeneratedVariant) {
    // Fresh generated numbers honestly earn a solid 85% reward
    factor = 0.85;
  } else if (input.isRepeatSameVariant) {
    // Repeating identical already-credited task has an anti-farm throttle
    factor = 0.25;
  }

  const scale = (v: number) => (v > 0 ? Math.max(1, Math.round(v * factor)) : 0);
  return {
    wood: scale(wood),
    stone: scale(stone),
    energy: scale(energy),
  };
}

export function resolveLogPromptText(rawText: string | undefined, vars?: VarMap): string {
  const clean = String(rawText || '').trim();
  if (!clean) return '';
  if (!vars || Object.keys(vars).length === 0) {
    return clean;
  }
  return interpolateVarTemplate(clean, vars);
}
