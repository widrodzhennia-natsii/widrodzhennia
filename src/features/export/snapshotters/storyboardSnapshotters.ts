import { numArg, parseWidgetArgString, strArg } from '../../../components/widgets/widget.types';
import { BW_PRINT_PALETTE, type ExportThemePalette } from '../exportThemeStyles';
import { renderRegisteredWidgetSvg } from './engineSchematicSnapshotters';
import type { WidgetStoryboardFrame } from './types';

/**
 * Generates multi-frame preset storyboards for key interactive STEM widgets
 * so static PDF/EPUB/HTML readers clearly show boundary states and classifications.
 */
export function buildWidgetStoryboardFrames(
  widgetType: string,
  rawArgs: string,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): WidgetStoryboardFrame[] {
  const args = parseWidgetArgString(rawArgs);

  if (widgetType === 'angle') {
    const authorDeg = Math.max(5, Math.min(180, Math.round(numArg(args, {}, ['deg', 'angle', 'a'], 60, 0))));
    const acuteDeg = authorDeg < 90 ? authorDeg : 45;
    const rightDeg = 90;
    const obtuseDeg = authorDeg > 90 && authorDeg < 180 ? authorDeg : 135;
    const straightDeg = 180;

    return [
      {
        title: `Гострий (${acuteDeg}°)`,
        badge: authorDeg < 90 ? 'Приклад уроку' : '0° < α < 90°',
        svgMarkup: renderRegisteredWidgetSvg('angle', `deg=${acuteDeg}`, palette),
        note: 'Менший за прямий кут',
      },
      {
        title: `Прямий (${rightDeg}°)`,
        badge: authorDeg === 90 ? 'Приклад уроку' : 'α = 90°',
        svgMarkup: renderRegisteredWidgetSvg('angle', `deg=${rightDeg}`, palette),
        note: 'Перпендикулярні промені',
      },
      {
        title: `Тупий (${obtuseDeg}°)`,
        badge: authorDeg > 90 && authorDeg < 180 ? 'Приклад уроку' : '90° < α < 180°',
        svgMarkup: renderRegisteredWidgetSvg('angle', `deg=${obtuseDeg}`, palette),
        note: 'Більший за 90°, менший за 180°',
      },
      {
        title: `Розгорнутий (${straightDeg}°)`,
        badge: authorDeg === 180 ? 'Приклад уроку' : 'α = 180°',
        svgMarkup: renderRegisteredWidgetSvg('angle', `deg=${straightDeg}`, palette),
        note: 'Утворює пряму лінію',
      },
    ].filter((f) => Boolean(f.svgMarkup));
  }

  if (widgetType === 'fraction') {
    const slash = args.positional[0]?.includes('/') ? args.positional[0].split('/') : null;
    const den = Math.max(
      2,
      Math.min(12, Math.round(numArg(args, {}, ['den', 'd'], slash ? Number(slash[1]) || 4 : 4, 1)))
    );
    const num = Math.max(
      0,
      Math.min(den, Math.round(numArg(args, {}, ['num', 'n'], slash ? Number(slash[0]) || 1 : 3, 0)))
    );
    const mode = strArg(args, ['mode'], 'pie') === 'bar' ? 'bar' : 'pie';

    const candidates: Array<{ n: number; title: string; badge: string; note: string }> = [
      {
        n: 1,
        title: `Одинична частка (1/${den})`,
        badge: num === 1 ? 'Приклад уроку' : '1 частина',
        note: `${Math.round((1 / den) * 100)}% від цілого`,
      },
    ];
    if (num !== 1 && num !== den) {
      candidates.push({
        n: num,
        title: `Заданий дріб (${num}/${den})`,
        badge: 'Приклад уроку',
        note: `Залишок до цілого: ${den - num}/${den}`,
      });
    } else if (den >= 3) {
      const mid = Math.max(2, Math.round(den / 2));
      candidates.push({
        n: mid,
        title: `Проміжна частка (${mid}/${den})`,
        badge: 'Порівняння',
        note: `${Math.round((mid / den) * 100)}% від цілого`,
      });
    }
    candidates.push({
      n: den,
      title: `Повне ціле (${den}/${den})`,
      badge: num === den ? 'Приклад уроку' : '100%',
      note: 'Дорівнює одиниці (1)',
    });

    return candidates
      .map((c) => ({
        title: c.title,
        badge: c.badge,
        svgMarkup: renderRegisteredWidgetSvg('fraction', `num=${c.n};den=${den};mode="${mode}"`, palette),
        note: c.note,
      }))
      .filter((f) => Boolean(f.svgMarkup));
  }

  if (widgetType === 'circuit') {
    const u = numArg(args, {}, ['voltage', 'u', 'v'], 6, 0);
    const r = Math.max(1, numArg(args, {}, ['resistance', 'r'], 3, 1));
    const closed = numArg(args, {}, ['closed'], 1, 2) !== 0;
    const iVal = Number((u / r).toFixed(2));
    return [
      {
        title: 'Стан 1: Ключ розімкнуто',
        badge: !closed ? 'Поточний стан' : 'Без струму',
        svgMarkup: renderRegisteredWidgetSvg('circuit', `voltage=${u};resistance=${r};closed=0`, palette),
        note: 'Розрив кола: I = 0 А',
      },
      {
        title: 'Стан 2: Ключ замкнуто',
        badge: closed ? 'Поточний стан' : 'Робоче коло',
        svgMarkup: renderRegisteredWidgetSvg('circuit', `voltage=${u};resistance=${r};closed=1`, palette),
        note: `Закон Ома: I = ${u} / ${r} = ${iVal} А`,
      },
    ];
  }

  if (widgetType === 'vectors') {
    const f1 = numArg(args, {}, ['f1', 'v1'], 12, 0);
    const f2 = numArg(args, {}, ['f2', 'v2'], 7, 1);
    const opposite = strArg(args, ['dir'], 'opposite') !== 'same';
    return [
      {
        title: 'Сили в один бік',
        badge: !opposite ? 'Приклад уроку' : 'Додавання',
        svgMarkup: renderRegisteredWidgetSvg('vectors', `f1=${f1};f2=${f2};dir="same"`, palette),
        note: `R = ${f1} + ${f2} = ${f1 + f2} Н`,
      },
      {
        title: 'Сили в протилежні боки',
        badge: opposite ? 'Приклад уроку' : 'Віднімання',
        svgMarkup: renderRegisteredWidgetSvg('vectors', `f1=${f1};f2=${f2};dir="opposite"`, palette),
        note: `R = |${f1} − ${f2}| = ${Math.abs(f1 - f2)} Н`,
      },
    ];
  }

  if (widgetType === 'balance') {
    const leftVal = numArg(args, {}, ['leftVal', 'left', 'l'], 10, 0);
    const rightVal = numArg(args, {}, ['rightVal', 'right', 'r'], 10, 1);
    const leftExpr = strArg(args, ['leftExpr', 'le'], String(leftVal));
    const rightExpr = strArg(args, ['rightExpr', 're'], String(rightVal));
    const eqVal = Math.max(2, Math.round(leftVal));
    const heavyLeft = eqVal + 6;
    const heavyRight = eqVal + 6;
    const isEq = Math.abs(leftVal - rightVal) < 0.01;
    return [
      {
        title: 'Перевага ліворуч',
        badge: leftVal > rightVal ? 'Приклад уроку' : 'Незбалансовано',
        svgMarkup: renderRegisteredWidgetSvg(
          'balance',
          `leftVal=${leftVal > rightVal ? leftVal : heavyLeft};rightVal=${
            leftVal > rightVal ? rightVal : eqVal
          };leftExpr="${leftVal > rightVal ? leftExpr : heavyLeft}";rightExpr="${
            leftVal > rightVal ? rightExpr : eqVal
          }"`,
          palette
        ),
        note: 'Ліве плече опускається вниз',
      },
      {
        title: 'Рівновага терезів',
        badge: isEq ? 'Приклад уроку' : 'Збалансовано',
        svgMarkup: renderRegisteredWidgetSvg(
          'balance',
          `leftVal=${eqVal};rightVal=${eqVal};leftExpr="${isEq ? leftExpr : eqVal}";rightExpr="${
            isEq ? rightExpr : eqVal
          }"`,
          palette
        ),
        note: 'Ліва й права частини рівні',
      },
      {
        title: 'Перевага праворуч',
        badge: rightVal > leftVal ? 'Приклад уроку' : 'Незбалансовано',
        svgMarkup: renderRegisteredWidgetSvg(
          'balance',
          `leftVal=${rightVal > leftVal ? leftVal : eqVal};rightVal=${
            rightVal > leftVal ? rightVal : heavyRight
          };leftExpr="${rightVal > leftVal ? leftExpr : eqVal}";rightExpr="${
            rightVal > leftVal ? rightExpr : heavyRight
          }"`,
          palette
        ),
        note: 'Праве плече опускається вниз',
      },
    ];
  }

  if (widgetType === 'scale_gauge') {
    const kind = strArg(args, ['type', 'kind'], 'thermometer') === 'beaker' ? 'beaker' : 'thermometer';
    const min = numArg(args, {}, ['min'], kind === 'thermometer' ? -10 : 0);
    const max = numArg(args, {}, ['max'], kind === 'thermometer' ? 40 : 100);
    const safeMax = max <= min ? min + 10 : max;
    const step = Math.max(0.5, numArg(args, {}, ['step'], kind === 'beaker' ? 10 : 2));
    const unit = strArg(args, ['unit'], kind === 'beaker' ? 'мл' : '°C');
    const val = Math.max(min, Math.min(safeMax, numArg(args, {}, ['value', 'val', 'v'], kind === 'beaker' ? 60 : 22, 0)));
    const lowVal = min + Math.round((safeMax - min) * 0.2);
    const highVal = min + Math.round((safeMax - min) * 0.85);

    return [
      {
        title: `Низький рівень (${lowVal} ${unit})`,
        badge: 'Початок шкали',
        svgMarkup: renderRegisteredWidgetSvg(
          'scale_gauge',
          `type="${kind}";min=${min};max=${safeMax};step=${step};value=${lowVal};unit="${unit}"`,
          palette
        ),
      },
      {
        title: `Показник уроку (${val} ${unit})`,
        badge: 'Приклад уроку',
        svgMarkup: renderRegisteredWidgetSvg(
          'scale_gauge',
          `type="${kind}";min=${min};max=${safeMax};step=${step};value=${val};unit="${unit}"`,
          palette
        ),
      },
      {
        title: `Високий рівень (${highVal} ${unit})`,
        badge: 'Ближче до межі',
        svgMarkup: renderRegisteredWidgetSvg(
          'scale_gauge',
          `type="${kind}";min=${min};max=${safeMax};step=${step};value=${highVal};unit="${unit}"`,
          palette
        ),
      },
    ];
  }

  if (widgetType === 'rect_geo') {
    const w = Math.max(1, Math.min(8, Math.round(numArg(args, {}, ['w', 'a', 'width'], 6, 0))));
    const h = Math.max(1, Math.min(6, Math.round(numArg(args, {}, ['h', 'b', 'height'], 3, 1))));
    const unit = strArg(args, ['unit'], 'см');
    return [
      {
        title: `Базовий (${w} × ${h} ${unit})`,
        badge: 'Приклад уроку',
        svgMarkup: renderRegisteredWidgetSvg('rect_geo', `w=${w};h=${h};unit="${unit}"`, palette),
        note: `S = ${w * h} ${unit}², P = ${2 * (w + h)} ${unit}`,
      },
      {
        title: `Масштаб 2× (${w * 2} × ${h * 2} ${unit})`,
        badge: 'Подвоєні сторони',
        svgMarkup: renderRegisteredWidgetSvg('rect_geo', `w=${w * 2};h=${h * 2};unit="${unit}"`, palette),
        note: `S зростає у 4× (${w * h * 4} ${unit}²)`,
      },
    ];
  }

  if (widgetType === 'pythagoras_squares') {
    const a = numArg(args, {}, ['a'], 3, 0);
    const b = numArg(args, {}, ['b'], 4, 1);
    const isEgyptian = a === 3 && b === 4;
    const altA = isEgyptian ? 6 : 3;
    const altB = isEgyptian ? 8 : 4;
    return [
      {
        title: `Катети ${a} і ${b}`,
        badge: 'Приклад уроку',
        svgMarkup: renderRegisteredWidgetSvg('pythagoras_squares', `a=${a};b=${b}`, palette),
        note: `c² = ${a * a + b * b}`,
      },
      {
        title: `Порівняння: ${altA} і ${altB}`,
        badge: isEgyptian ? 'Масштаб 2×' : 'Еталон 3–4–5',
        svgMarkup: renderRegisteredWidgetSvg('pythagoras_squares', `a=${altA};b=${altB}`, palette),
        note: `c² = ${altA * altA + altB * altB}`,
      },
    ];
  }

  if (widgetType === 'split') {
    const total = numArg(args, {}, ['total', 'whole', 'sum'], 15, 0);
    const left = Math.max(1, Math.min(total - 1, numArg(args, {}, ['left', 'a', 'part1'], 10, 1)));
    const balancedLeft = Math.max(1, Math.floor(total / 2));
    if (balancedLeft === left) return [];
    return [
      {
        title: `Поточний розклад (${left} + ${total - left})`,
        badge: 'Приклад уроку',
        svgMarkup: renderRegisteredWidgetSvg('split', `total=${total};left=${left}`, palette),
      },
      {
        title: `Майже навпіл (${balancedLeft} + ${total - balancedLeft})`,
        badge: 'Альтернативний розклад',
        svgMarkup: renderRegisteredWidgetSvg('split', `total=${total};left=${balancedLeft}`, palette),
      },
    ];
  }

  return [];
}
