import type { EngineWrongAttemptDetails } from '../../core/contracts/engine.contract';
import type {
  BlueprintProjectionConfig,
  CuttingOrientation,
  PartProfile,
  PlacedRect,
} from './types';

export const clamp = (val: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(val)));

export function computeCuttingLayout(
  sheetW: number,
  sheetH: number,
  blankW: number,
  blankH: number,
  orientation: CuttingOrientation
): { rects: PlacedRect[]; cols: number; rows: number } {
  if (blankW <= 0 || blankH <= 0 || (blankW > sheetW && blankH > sheetW)) {
    return { rects: [], cols: 0, rows: 0 };
  }

  const packGrid = (bw: number, bh: number, rotated: boolean): PlacedRect[] => {
    if (bw > sheetW || bh > sheetH) return [];
    const cols = Math.floor(sheetW / bw);
    const rows = Math.floor(sheetH / bh);
    const out: PlacedRect[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        out.push({ x: c * bw, y: r * bh, w: bw, h: bh, rotated });
      }
    }
    return out;
  };

  if (orientation === '0_deg') {
    const rects = packGrid(blankW, blankH, false);
    return {
      rects,
      cols: blankW <= sheetW ? Math.floor(sheetW / blankW) : 0,
      rows: blankH <= sheetH ? Math.floor(sheetH / blankH) : 0,
    };
  }

  if (orientation === '90_deg') {
    const rects = packGrid(blankH, blankW, true);
    return {
      rects,
      cols: blankH <= sheetW ? Math.floor(sheetW / blankH) : 0,
      rows: blankW <= sheetH ? Math.floor(sheetH / blankW) : 0,
    };
  }

  const tryMixed = (bw: number, bh: number, firstRot: boolean): PlacedRect[] => {
    const base = packGrid(bw, bh, firstRot);
    const usedW = bw <= sheetW ? Math.floor(sheetW / bw) * bw : 0;
    const usedH = bh <= sheetH ? Math.floor(sheetH / bh) * bh : 0;

    const remW = sheetW - usedW;
    if (bh <= remW && bw <= sheetH) {
      const rCols = Math.floor(remW / bh);
      const rRows = Math.floor(sheetH / bw);
      for (let r = 0; r < rRows; r++) {
        for (let c = 0; c < rCols; c++) {
          base.push({ x: usedW + c * bh, y: r * bw, w: bh, h: bw, rotated: !firstRot });
        }
      }
    }

    const remH = sheetH - usedH;
    if (bh <= usedW && bw <= remH) {
      const bCols = Math.floor(usedW / bh);
      const bRows = Math.floor(remH / bw);
      for (let r = 0; r < bRows; r++) {
        for (let c = 0; c < bCols; c++) {
          base.push({ x: c * bh, y: usedH + r * bw, w: bh, h: bw, rotated: !firstRot });
        }
      }
    }
    return base;
  };

  const candA = tryMixed(blankW, blankH, false);
  const candB = tryMixed(blankH, blankW, true);
  const best = candB.length > candA.length ? candB : candA;
  return { rects: best, cols: 0, rows: 0 };
}

export interface BlueprintVerifyOutcome {
  ok: boolean;
  feedback: string;
  submitPayload?: Record<string, unknown>;
  wrongAttempt?: EngineWrongAttemptDetails;
}

export function verifyBlueprintCuttingLayout(params: {
  config: BlueprintProjectionConfig;
  count: number;
  allowanceMm: number;
  blankW: number;
  blankH: number;
  orientation: CuttingOrientation;
  netEfficiencyPct: number;
  wastePct: number;
}): BlueprintVerifyOutcome {
  const { config, count, allowanceMm, blankW, blankH, orientation, netEfficiencyPct, wastePct } = params;
  const okAllowance =
    config.targetAllowanceMm !== undefined
      ? allowanceMm === config.targetAllowanceMm
      : allowanceMm >= 1;
  const okCount =
    config.targetCount !== undefined
      ? count === config.targetCount
      : config.minCount !== undefined
      ? count >= config.minCount
      : count >= 4;
  const okWaste = config.maxWastePct === undefined || wastePct <= config.maxWastePct;

  if (okAllowance && okCount && okWaste) {
    return {
      ok: true,
      feedback: `✅ Економний розкрій виконано! Розміщено ${count} заготовок (${blankW}×${blankH} мм із припуском ${allowanceMm} мм), ККД матеріалу ${netEfficiencyPct}%.`,
      submitPayload: {
        mode: 'cutting_layout',
        count,
        allowanceMm,
        orientation,
        wastePct,
      },
    };
  }

  const hints: string[] = [];
  if (!okAllowance) {
    hints.push(
      config.targetAllowanceMm !== undefined
        ? `припуск має бути ${config.targetAllowanceMm} мм`
        : 'додайте припуск ≥ 1 мм для обробки'
    );
  }
  if (!okCount) {
    hints.push(
      config.targetCount !== undefined
        ? `потрібно розмістити ${config.targetCount} шт.`
        : `потрібно щонайменше ${config.minCount ?? 4} шт.`
    );
  }
  if (!okWaste) {
    hints.push(`відходи мають бути ≤ ${config.maxWastePct}%`);
  }
  const hint = `Перевірте розкрій (${count} шт., відходи ${wastePct}%): ${hints.join('; ')}.`;
  return {
    ok: false,
    feedback: `📏 ${hint}`,
    wrongAttempt: {
      signature: 'blueprint_cutting_mismatch',
      expected: {
        allowance: config.targetAllowanceMm,
        count: config.targetCount ?? config.minCount,
        maxWastePct: config.maxWastePct,
      },
      actual: { allowanceMm, count, wastePct },
      misconceptionHint: hint,
    },
  };
}

export function verifyBlueprintProjections(params: {
  config: BlueprintProjectionConfig;
  profile: PartProfile;
  lengthMm: number;
  depthMm: number;
  heightMm: number;
  frontAreaMm2: number;
}): BlueprintVerifyOutcome {
  const { config, profile, lengthMm, depthMm, heightMm, frontAreaMm2 } = params;
  const okProfile = config.targetProfile === undefined || profile === config.targetProfile;
  const okL = config.targetL === undefined || lengthMm === config.targetL;
  const okW = config.targetW === undefined || depthMm === config.targetW;
  const okH = config.targetH === undefined || heightMm === config.targetH;
  const okArea = config.targetFrontArea === undefined || frontAreaMm2 === config.targetFrontArea;

  if (okProfile && okL && okW && okH && okArea) {
    return {
      ok: true,
      feedback: `✅ Креслення у трьох проєкціях вірне! Габарити: ${lengthMm}×${depthMm}×${heightMm} мм, площа головного виду: ${frontAreaMm2} мм².`,
      submitPayload: {
        mode: 'projections',
        profile,
        lengthMm,
        depthMm,
        heightMm,
        frontAreaMm2,
      },
    };
  }

  const hints: string[] = [];
  if (!okProfile) hints.push('форма профілю має відповідати умові');
  if (!okL) hints.push(`L = ${config.targetL} мм`);
  if (!okW) hints.push(`W = ${config.targetW} мм`);
  if (!okH) hints.push(`H = ${config.targetH} мм`);
  if (!okArea) hints.push(`площа спереду = ${config.targetFrontArea} мм²`);
  const hint = `Зараз ${lengthMm}×${depthMm}×${heightMm} мм (площа ${frontAreaMm2} мм²). Уточніть: ${hints.join(', ')}.`;
  return {
    ok: false,
    feedback: `📐 ${hint}`,
    wrongAttempt: {
      signature: 'blueprint_projections_mismatch',
      expected: {
        targetProfile: config.targetProfile,
        targetL: config.targetL,
        targetW: config.targetW,
        targetH: config.targetH,
        targetFrontArea: config.targetFrontArea,
      },
      actual: { profile, lengthMm, depthMm, heightMm, frontAreaMm2 },
      misconceptionHint: hint,
    },
  };
}
