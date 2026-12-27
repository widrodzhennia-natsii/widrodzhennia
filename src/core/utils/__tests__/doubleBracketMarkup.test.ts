import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  findMatchingDoubleBracketClose,
  unwrapDoubleBracketMarkup,
} from '../doubleBracketMarkup';
import { stripInlineMarkup } from '../stripInlineMarkup';
import { scanInlineTokens } from '../../../components/ui/richtext/inlineTokenScanner';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { VennSvg } from '../../../components/widgets/humanities/VennDiagramWidget';
import { composeTieredPrompt } from '../../../features/author-studio/presets/promptSpecComposer';

describe('Nested [[...]] markup parser, sanitizer & widget hygiene', () => {
  it('matches outer ]] accurately across nested [[...]] and single [...] orthography hints', () => {
    const orthoInsideThesis = '[[thesis: Слово [[ortho:з[е/и]лений]] у реченні]]';
    expect(findMatchingDoubleBracketClose(orthoInsideThesis, 0)).toBe(orthoInsideThesis.length - 2);

    const tripleClose = '[[ortho:word [e]]]';
    expect(findMatchingDoubleBracketClose(tripleClose, 0)).toBe(tripleClose.length - 2);

    const nestedTripleClose = '[[thesis: Приклад [[ortho:word [e]]]]]';
    expect(findMatchingDoubleBracketClose(nestedTripleClose, 0)).toBe(nestedTripleClose.length - 2);
  });

  it('unwraps nested tags and removes technical metadata tags in stripInlineMarkup', () => {
    expect(
      stripInlineMarkup('[[thesis: Головне [[ortho:з[е/и]лений]] правило [[meta:не показувати]]]]')
    ).toBe('Головне з[е/и]лений правило');

    expect(stripInlineMarkup('[[outer: текст [[inner: слово]]]]')).toBe('текст слово');
    expect(stripInlineMarkup('[[Матеріал без тега]]')).toBe('Матеріал без тега');
    expect(
      stripInlineMarkup('Початок [[internal:debug info]] [[службове:примітка]] кінець')
    ).toBe('Початок кінець');
    expect(
      unwrapDoubleBracketMarkup('[[morpheme:prefix:при|root:ліс|ending:а]]')
    ).toBe('приліса');
  });

  it('preserves mathematical matrices like det([[3, 2], [4, 5]]) and symbolic [[a, b], [c, d]]', () => {
    const det = 'Обчисли det([[3, 2], [4, 5]]) у зошиті.';
    expect(stripInlineMarkup(det)).toBe(det);
    const detTokens = scanInlineTokens(det);
    expect(detTokens.map((t) => (t.kind === 'text' ? t.value : '')).join('')).toBe(det);

    const sym = 'Матриця A = [[a, b], [c, d]]';
    expect(stripInlineMarkup(sym)).toBe(sym);
  });

  it('renders nested [[...]] cleanly in RichBlockText without raw brackets or technical notes', () => {
    const html = renderToStaticMarkup(
      React.createElement(RichBlockText, {
        text: '[[thesis: Запамʼятай [[ortho:з[е/и]лений]] [[meta:приховано]] та [[Матеріал]].]]',
      })
    );
    expect(html).toContain('sem-thesis');
    expect(html).toContain('ortho-mark');
    expect(html).toContain('з[е/и]лений');
    expect(html).toContain('Матеріал');
    expect(html).not.toContain('[[');
    expect(html).not.toContain(']]');
    expect(html).not.toContain('приховано');

    const nestedOrthoHtml = renderToStaticMarkup(
      React.createElement(RichBlockText, {
        text: '[[ortho:[[term:з[е/и]лений]]]] і [[subj:[[term:Сонце]]]]',
      })
    );
    expect(nestedOrthoHtml).toContain('з[е/и]лений');
    expect(nestedOrthoHtml).toContain('Сонце');
    expect(nestedOrthoHtml).not.toContain('[[');
    expect(nestedOrthoHtml).not.toContain(']]');

    const unclosedHtml = renderToStaticMarkup(
      React.createElement(RichBlockText, {
        text: '[[Матеріал [[ortho:слово]] далі',
      })
    );
    expect(unclosedHtml).toContain('Матеріал');
    expect(unclosedHtml).toContain('слово');
    expect(unclosedHtml).not.toContain('[[');
    expect(unclosedHtml).not.toContain(']]');
  });

  it('sanitizes [[...]] inside VennSvg circle callout labels', () => {
    const html = renderToStaticMarkup(
      React.createElement(VennSvg, {
        a: '[[term:Клітина]] [[meta:секрет]]',
        b: '[[Тканина]]',
        both: '[[thesis:Спільна [[term:будова]]]]',
        c: '[[ortho:Орган]]',
      })
    );
    expect(html).toContain('Клітина');
    expect(html).toContain('Тканина');
    expect(html).toContain('будова');
    expect(html).toContain('Орган');
    expect(html).not.toContain('[[');
    expect(html).not.toContain(']]');
    expect(html).not.toContain('секрет');
  });

  it('includes explicit anti-nesting and anti-technical-note [[...]] rules in composed AI prompts', () => {
    const prompt = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'ukrainian',
      lessonTitle: 'Склад і наголос',
      developmentalMode: 'none',
      outputFormat: 'json',
      selectedEngineIds: [],
      engineSelectionMode: 'manual',
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      includeFewShot: false,
    });
    expect(prompt.promptText).toContain('НЕ вкладай одні [[...]] всередину інших [[...]]');
    expect(prompt.promptText).toContain('{{venn}}');
    expect(prompt.promptText).toContain('службові нотатки');
  });
});
