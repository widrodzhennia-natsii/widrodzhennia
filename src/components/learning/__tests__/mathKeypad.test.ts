import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  applyBackspace,
  applyTokenInsert,
  looksLikeNumericOrMathAnswer,
} from '../mathKeypadLogic';
import { MathExpressionInput } from '../MathExpressionInput';
import { MathKeypadPanel } from '../MathKeypadPanel';

describe('mathKeypadLogic', () => {
  it('inserts digits, operators, and cursor-positioned tokens accurately', () => {
    const r1 = applyTokenInsert('', 0, 0, { insert: '12' });
    expect(r1).toEqual({ nextValue: '12', nextCursor: 2 });

    const r2 = applyTokenInsert('12', 1, 1, { insert: '/' });
    expect(r2).toEqual({ nextValue: '1/2', nextCursor: 2 });

    const r3 = applyTokenInsert('', 0, 0, { insert: 'sqrt()', cursorOffset: -1 });
    expect(r3).toEqual({ nextValue: 'sqrt()', nextCursor: 5 });

    const r4 = applyTokenInsert(r3.nextValue, r3.nextCursor, r3.nextCursor, { insert: '9' });
    expect(r4).toEqual({ nextValue: 'sqrt(9)', nextCursor: 6 });

    const rMod = applyTokenInsert('', 0, 0, { insert: 'abs()', cursorOffset: -1 });
    expect(rMod).toEqual({ nextValue: 'abs()', nextCursor: 4 });

    // Replaces selected range
    const r5 = applyTokenInsert('12+3', 0, 2, { insert: '45' });
    expect(r5).toEqual({ nextValue: '45+3', nextCursor: 2 });
  });

  it('deletes single characters, selections, and whole sqrt( / abs( tokens on backspace', () => {
    expect(applyBackspace('123', 3, 3)).toEqual({ nextValue: '12', nextCursor: 2 });
    expect(applyBackspace('123', 0, 2)).toEqual({ nextValue: '3', nextCursor: 0 });
    expect(applyBackspace('sqrt()', 5, 5)).toEqual({ nextValue: ')', nextCursor: 0 });
    expect(applyBackspace('abs()', 4, 4)).toEqual({ nextValue: ')', nextCursor: 0 });
    expect(applyBackspace('abc', 0, 0)).toEqual({ nextValue: 'abc', nextCursor: 0 });
  });

  it('detects numeric, formula, inequality, and logic answers while excluding plain Ukrainian words', () => {
    expect(looksLikeNumericOrMathAnswer('42')).toBe(true);
    expect(looksLikeNumericOrMathAnswer('-3,5')).toBe(true);
    expect(looksLikeNumericOrMathAnswer('3/4')).toBe(true);
    expect(looksLikeNumericOrMathAnswer('12 см')).toBe(true);
    expect(looksLikeNumericOrMathAnswer('x^2 + 1')).toBe(true);
    expect(looksLikeNumericOrMathAnswer('S = a·b')).toBe(true);
    expect(looksLikeNumericOrMathAnswer('x < 5')).toBe(true);
    expect(looksLikeNumericOrMathAnswer('A ∧ B')).toBe(true);
    expect(looksLikeNumericOrMathAnswer('π')).toBe(true);
    expect(looksLikeNumericOrMathAnswer('кисень')).toBe(false);
    expect(looksLikeNumericOrMathAnswer('іменник')).toBe(false);
  });
});

describe('MathExpressionInput & MathKeypadPanel SSR markup', () => {
  it('keeps the built-in keypad closed by default while exposing a clear discoverable 123√ toggle button', () => {
    const html = renderToStaticMarkup(
      React.createElement(MathExpressionInput, {
        value: '3/4',
        onChange: () => {},
        unit: 'см',
      })
    );
    expect(html).toContain('123√');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('см');
    expect(html).not.toContain('aria-label="Вбудована клавіатура цифр і математичних символів"');
  });

  it('renders numeric, formula symbol, and variable tabs with cursor, backspace, system-keyboard Aa, and close controls', () => {
    const numHtml = renderToStaticMarkup(
      React.createElement(MathKeypadPanel, {
        activeTab: 'num',
        onChangeTab: () => {},
        onInsert: () => {},
        onBackspace: () => {},
        onClear: () => {},
        onMoveCursor: () => {},
        onSubmitOrDone: () => {},
        onSwitchToSystemKeyboard: () => {},
        onClose: () => {},
        hasEnterAction: true,
      })
    );
    expect(numHtml).toContain('7');
    expect(numHtml).toContain('0');
    expect(numHtml).toContain('·');
    expect(numHtml).toContain('=');
    expect(numHtml).toContain('%');
    expect(numHtml).toContain('⌫');
    expect(numHtml).toContain('Aa');
    expect(numHtml).toContain('✕');
    expect(numHtml).toContain('123');
    expect(numHtml).toContain('√x π');
    expect(numHtml).toContain('a b x');

    const symHtml = renderToStaticMarkup(
      React.createElement(MathKeypadPanel, {
        activeTab: 'sym',
        onChangeTab: () => {},
        onInsert: () => {},
        onBackspace: () => {},
        onClear: () => {},
        onMoveCursor: () => {},
        onSubmitOrDone: () => {},
        onSwitchToSystemKeyboard: () => {},
        onClose: () => {},
      })
    );
    expect(symHtml).toContain('π');
    expect(symHtml).toContain('√');
    expect(symHtml).toContain('|x|');
    expect(symHtml).toContain('ост.');
    expect(symHtml).toContain('&lt;');
    expect(symHtml).toContain('&gt;');
    expect(symHtml).toContain('≤');
    expect(symHtml).toContain('≥');
    expect(symHtml).toContain('≠');
    expect(symHtml).toContain('∧');
    expect(symHtml).toContain('∨');
    expect(symHtml).toContain('₂');

    const varsHtml = renderToStaticMarkup(
      React.createElement(MathKeypadPanel, {
        activeTab: 'vars',
        onChangeTab: () => {},
        onInsert: () => {},
        onBackspace: () => {},
        onClear: () => {},
        onMoveCursor: () => {},
        onSubmitOrDone: () => {},
        onSwitchToSystemKeyboard: () => {},
        onClose: () => {},
      })
    );
    expect(varsHtml).toContain('>x<');
    expect(varsHtml).toContain('>y<');
    expect(varsHtml).toContain('>a<');
    expect(varsHtml).toContain('>b<');
    expect(varsHtml).toContain('>S<');
    expect(varsHtml).toContain('>P<');
    expect(varsHtml).toContain('>V<');
  });
});
