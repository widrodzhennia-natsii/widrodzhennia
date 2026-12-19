import type { DomainGeneratorSpec } from '../contracts/campaign.contract';
import { createMulberry32, hashSeedString, VarMap } from './var-engine';

export interface DomainGeneratedScope {
  vars: VarMap;
  generatedDistractors?: Array<{
    value: string;
    misconceptionTag: string;
    misconceptionTitle: string;
    feedback: string;
  }>;
}

const DEFAULT_ORTHO_POOL: Array<Record<string, string>> = [
  {
    wordMasked: 'з[е/и]мовий',
    answer: 'е',
    fullWord: 'зимовий',
    checkWord: 'зи́ми',
    orthoRuleId: 'unstressed_e_i',
  },
  {
    wordMasked: 'в[е/и]сняний',
    answer: 'е',
    fullWord: 'весняний',
    checkWord: 'ве́сни',
    orthoRuleId: 'unstressed_e_i',
  },
  {
    wordMasked: 'ш[е/и]рокий',
    answer: 'и',
    fullWord: 'широкий',
    checkWord: 'ши́роко',
    orthoRuleId: 'unstressed_e_i',
  },
  {
    wordMasked: 'к[е/и]шеня',
    answer: 'и',
    fullWord: 'кишеня',
    checkWord: 'словарне слово',
    orthoRuleId: 'dictionary_e_i',
  },
  {
    wordMasked: 'л[е/и]стопад',
    answer: 'и',
    fullWord: 'листопад',
    checkWord: 'ли́ст',
    orthoRuleId: 'unstressed_e_i',
  },
];

const DEFAULT_DENSITY_SUBSTANCES: Array<{ name: string; nameGen: string; density: number }> = [
  { name: 'вода', nameGen: 'води', density: 1.0 },
  { name: 'дуб (сухий)', nameGen: 'сухого дуба', density: 0.7 },
  { name: 'алюміній', nameGen: 'алюмінію', density: 2.7 },
  { name: 'залізо', nameGen: 'заліза', density: 7.8 },
  { name: 'мед', nameGen: 'меду', density: 1.4 },
];

export function resolveDomainGenerator(
  spec: DomainGeneratorSpec | undefined,
  seedStr: string
): DomainGeneratedScope {
  if (!spec) return { vars: {} };
  const rng = createMulberry32(`${seedStr}::domain::${spec.kind}`);
  const pickInt = (min: number, max: number) => {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(rng() * (hi - lo + 1));
  };

  switch (spec.kind) {
    case 'language_ortho_tuple': {
      const pool = Array.isArray(spec.pool) && spec.pool.length > 0 ? spec.pool : DEFAULT_ORTHO_POOL;
      const picked = pool[Math.floor(rng() * pool.length)] || DEFAULT_ORTHO_POOL[0];
      const out: VarMap = {};
      for (const [k, v] of Object.entries(picked)) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          out[k] = v;
        }
      }
      const wrongLetter = out.answer === 'е' ? 'и' : 'е';
      return {
        vars: out,
        generatedDistractors: [
          {
            value: wrongLetter,
            misconceptionTag: String(out.orthoRuleId || 'unstressed_e_i'),
            misconceptionTitle: 'Плутанина ненаголошених [е]/[и]',
            feedback: out.checkWord
              ? `Перевірте наголосом або за словником: «${String(out.checkWord)}».`
              : 'Доберіть перевірне слово, де сумнівний голосний під наголосом.',
          },
        ],
      };
    }

    case 'informatics_binary': {
      const bitWidth = Math.max(3, Math.min(8, spec.bitWidth ?? 5));
      const maxAllow = Math.min((1 << bitWidth) - 1, spec.max ?? (1 << bitWidth) - 1);
      const minAllow = Math.max(2, spec.min ?? 4);
      const decValue = pickInt(minAllow, Math.max(minAllow, maxAllow));
      const binValue = decValue.toString(2).padStart(bitWidth, '0');
      const shiftedDown = Math.max(1, decValue >> 1).toString(2).padStart(bitWidth, '0');
      const flippedLow = (decValue ^ 1).toString(2).padStart(bitWidth, '0');
      const offByOne = Math.min((1 << bitWidth) - 1, decValue + 1).toString(2).padStart(bitWidth, '0');

      return {
        vars: {
          decValue,
          binValue,
          bitWidth,
        },
        generatedDistractors: [
          {
            value: shiftedDown,
            misconceptionTag: 'binary_bit_shift',
            misconceptionTitle: 'Зсув розряду в двійковому числі',
            feedback: 'Перевірте ваги розрядів справа наліво: 1, 2, 4, 8, 16…',
          },
          {
            value: flippedLow,
            misconceptionTag: 'binary_parity_bit',
            misconceptionTitle: 'Помилка молодшого біта (парність)',
            feedback: 'Непарне десяткове число завжди закінчується на 1, парне — на 0.',
          },
          {
            value: offByOne,
            misconceptionTag: 'binary_off_by_one',
            misconceptionTitle: 'Похибка на 1 при переведенні',
            feedback: 'Перевірте суму степенів двійки для одиничних бітів.',
          },
        ],
      };
    }

    case 'informatics_loop_trace': {
      const start = pickInt(spec.startMin ?? 1, spec.startMax ?? 5);
      const step = spec.step ?? pickInt(2, 4);
      const iters = pickInt(spec.itersMin ?? 3, spec.itersMax ?? 6);
      const finalValue = start + step * iters;
      return {
        vars: {
          start,
          step,
          iters,
          finalValue,
        },
        generatedDistractors: [
          {
            value: String(start + step * (iters - 1)),
            misconceptionTag: 'loop_off_by_one',
            misconceptionTitle: 'Помилка на одну ітерацію циклу',
            feedback: `Цикл виконується рівно ${iters} рази (додається ${step} × ${iters}), а не ${iters - 1}.`,
          },
          {
            value: String(step * iters),
            misconceptionTag: 'loop_forgot_initial',
            misconceptionTitle: 'Забуто початкове значення змінної',
            feedback: `Перед циклом змінна вже дорівнювала ${start}, тому потрібно додати ${start} до ${step * iters}.`,
          },
        ],
      };
    }

    case 'history_bc_ad': {
      const bcYear = pickInt(spec.min ?? 120, Math.min(900, spec.max ?? 753));
      const adYear = pickInt(120, 988);
      // Historical timeline has no year 0: 1 BC -> 1 AD is 1 year!
      const durationYears = bcYear + adYear - 1;
      return {
        vars: {
          bcYear,
          adYear,
          durationYears,
          yearLabelA: `${bcYear} р. до н. е.`,
          yearLabelB: `${adYear} р. н. е.`,
        },
        generatedDistractors: [
          {
            value: String(bcYear + adYear),
            misconceptionTag: 'history_zero_year_trap',
            misconceptionTitle: 'Враховано неіснуючий «нульовий рік»',
            feedback:
              'На історичній шкалі часу після 1 р. до н. е. одразу настає 1 р. н. е. (нульового року немає, тому віднімаємо 1).',
          },
          {
            value: String(Math.abs(adYear - bcYear)),
            misconceptionTag: 'history_same_era_subtract',
            misconceptionTitle: 'Віднімання замість додавання різних ер',
            feedback:
              'Коли події лежать по різні боки від межі ер (до н. е. та н. е.), інтервали до межі додаються, а не віднімаються.',
          },
        ],
      };
    }

    case 'science_scale_tick': {
      const stepChoices = [2, 5, 10, 20];
      const divisionValue = spec.step ?? stepChoices[Math.floor(rng() * stepChoices.length)];
      const divisions = spec.divisions ?? 5;
      const scaleMin = spec.min ?? 0;
      const majorStep = divisionValue * divisions;
      const majorStart = scaleMin + pickInt(0, 2) * majorStep;
      const majorNext = majorStart + majorStep;
      const tickOffset = pickInt(1, Math.max(1, divisions - 1));
      const reading = majorStart + tickOffset * divisionValue;
      return {
        vars: {
          scaleMin,
          majorStart,
          majorNext,
          divisions,
          divisionValue,
          tickOffset,
          reading,
        },
        generatedDistractors: [
          {
            value: String(majorStart + tickOffset),
            misconceptionTag: 'scale_ignored_tick_price',
            misconceptionTitle: 'Ціну поділки помилково взято за 1',
            feedback: `Спочатку знайдіть ціну поділки: (${majorNext} − ${majorStart}) / ${divisions} = ${divisionValue}.`,
          },
          {
            value: String(reading + divisionValue),
            misconceptionTag: 'scale_off_by_one_tick',
            misconceptionTitle: 'Зсув відліку на одну поділку',
            feedback: 'Рахуйте інтервали (проміжки) від ближчої числової позначки, а не саму першу риску.',
          },
        ],
      };
    }

    case 'science_density': {
      const item =
        DEFAULT_DENSITY_SUBSTANCES[Math.floor(rng() * DEFAULT_DENSITY_SUBSTANCES.length)];
      const volumeCm3 = pickInt(2, 10) * 10;
      const massG = Number((item.density * volumeCm3).toFixed(1));
      const generatedPrompt = `Зливок (${item.name}) має масу m = ${massG} г і займає об’єм V = ${volumeCm3} см³. Обчисліть густину речовини ρ = m / V (у г/см³).`;
      const generatedHint = `Поділіть масу на об’єм: ρ = m / V = ${massG} / ${volumeCm3} (г/см³).`;
      return {
        vars: {
          substance: item.name,
          substanceGen: item.nameGen,
          density: item.density,
          volumeCm3,
          massG,
          generatedPrompt,
          generatedAnswer: item.density,
          generatedHint,
        },
        generatedDistractors: [
          {
            value: String(Number((massG / 10).toFixed(2))),
            misconceptionTag: 'density_decimal_shift',
            misconceptionTitle: 'Помилка розряду при множенні десяткового дробу',
            feedback: `Перевірте множення ${item.density} г/см³ на ${volumeCm3} см³.`,
          },
        ],
      };
    }
  }
}

export function deriveDomainSeed(
  questId: string,
  blockId: string,
  variantNonce: number
): number {
  return hashSeedString(`${questId}::${blockId}::${variantNonce}`);
}
