import { describe, expect, it } from 'vitest';
import {
  decomposeRichText,
  formatBracketTag,
  formatMathTag,
  formatWidgetTag,
  serializeRichSegments,
} from '../richtext/inlineBlockDecomposer';

describe('inlineBlockDecomposer (Stage 3.1 bidirectional lossless parser)', () => {
  it('round-trips complex rich text with Cyrillic, widgets, math, quotes, and bracket tags losslessly', () => {
    const samples = [
      '',
      'Звичайний текст із числом $120 грн та змінною {{a}} і {{b}}.',
      'Площа дорівнює {{rect_geo:w=6;h=4;unit="см"}} при формулі $S = a \\cdot b$.',
      'Перевірка [[ortho:з[е/и]лений]] і [[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]] у реченні.',
      'У трикутнику $$a^2 + b^2 = c^2$$ маємо [[gap:гіпотенуза|гіпотенузу]] довжиною {{tangle:var="c";min=3;max=15;value=5;unit="см"}}.',
      'Діаграма:\n{{flow_diagram:title="Етапи";spec="Крок 1 (старт) -> Крок 2 -> Крок 3"}}\nКінець пояснення.',
      'У коді `$not_math$` і ```js\nconst s = "{{rect_geo:w=2;h=2}}";\n``` не розбивається!',
      '[[quote:Усі люди народжуються вільними — "цитата"]] та [[law_warn:Виняток [з правила]]].',
    ];

    for (const sample of samples) {
      const segments = decomposeRichText(sample);
      expect(serializeRichSegments(segments)).toBe(sample);
    }
  });

  it('extracts typed widget, math, and bracket_tag segments accurately while keeping template variables in prose', () => {
    const input =
      'Нехай сторона {{a}} см, тоді {{rect_geo:w=6;h=4;unit="см"}} дає $S = 24$, а слово [[subj:Сонце]] має [[gap:світить]].';
    const segments = decomposeRichText(input);

    expect(segments.some((s) => s.kind === 'text' && s.raw.includes('{{a}}'))).toBe(true);
    expect(segments.find((s) => s.kind === 'widget')).toMatchObject({
      kind: 'widget',
      widgetType: 'rect_geo',
      rawArgs: 'w=6;h=4;unit="см"',
    });
    expect(segments.find((s) => s.kind === 'math')).toMatchObject({
      kind: 'math',
      displayMode: false,
      latex: 'S = 24',
    });

    const tags = segments.filter((s) => s.kind === 'bracket_tag');
    expect(tags).toHaveLength(2);
    expect(tags[0]).toMatchObject({ tag: 'subj', body: 'Сонце' });
    expect(tags[1]).toMatchObject({ tag: 'gap', body: 'світить' });
  });

  it('formats updated widget, bracket, and math tags cleanly without double-quote corruption', () => {
    expect(
      formatWidgetTag('rect_geo', [
        ['w', 8],
        ['h', 5],
        ['unit', 'см "квадр."'],
      ])
    ).toBe('{{rect_geo:w=8;h=5;unit="см \'квадр.\'"}}');

    expect(formatBracketTag('gap', 'Київ|місто Київ')).toBe('[[gap:Київ|місто Київ]]');
    expect(formatMathTag('a^2 + b^2 = c^2', true)).toBe('$$a^2 + b^2 = c^2$$');
    expect(formatMathTag('x + 2 = 5', false)).toBe('$x + 2 = 5$');
  });
});
