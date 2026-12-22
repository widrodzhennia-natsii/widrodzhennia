import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  formatLatexToPlainText,
  normalizeEscapedNewlines,
  prepareLatexForKatex,
  splitFormulaSegments,
} from '../formatMathAndNewlines';
import { stripInlineMarkup } from '../stripInlineMarkup';
import {
  looksLikeLatexFormula,
  MathFormulaRenderer,
} from '../../../components/ui/richtext/MathFormulaRenderer';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { sanitizeProseSegment } from '../../../components/ui/richtext/inlineTokenScanner';
import { FormulaCard } from '../../../components/widgets/stem/FractionsAndAlgebraWidgets';
import { toVisiblePlainText } from '../../pedagogy/microFeedRichText';

describe('formatMathAndNewlines', () => {
  it('converts literal \\n and \\r\\n to real newlines while preserving LaTeX commands starting with \\n', () => {
    const input = 'Рядок 1\\nРядок 2\\r\\n$a \\neq b, \\nu = 5, \\notin A, \\nabla f$';
    const out = normalizeEscapedNewlines(input);

    expect(out).toBe('Рядок 1\nРядок 2\n$a \\neq b, \\nu = 5, \\notin A, \\nabla f$');
    expect(out).toContain('\\neq');
    expect(out).toContain('\\nu');
    expect(out).toContain('\\notin');
    expect(out).toContain('\\nabla');
  });

  it('does not corrupt double-escaped LaTeX linebreaks like \\\\neq or \\\\n', () => {
    const input = 'a \\\\ next \\\\neq b';
    expect(normalizeEscapedNewlines(input)).toBe(input);
  });

  it('converts standalone and punctuation-adjacent /n to newlines without corrupting m/n, 1/n, a/num, or днів/ночей', () => {
    expect(normalizeEscapedNewlines('Формула 1 /n Формула 2')).toBe('Формула 1\nФормула 2');
    expect(normalizeEscapedNewlines('Формула:/nS = v · t')).toBe('Формула:\nS = v · t');
    expect(normalizeEscapedNewlines('Рядок./nНаступний')).toBe('Рядок.\nНаступний');
    expect(normalizeEscapedNewlines('Перший/nДругий')).toBe('Перший\nДругий');

    // Must remain untouched:
    expect(normalizeEscapedNewlines('дріб m/n')).toBe('дріб m/n');
    expect(normalizeEscapedNewlines('частка 1/n')).toBe('частка 1/n');
    expect(normalizeEscapedNewlines('шлях a/num та https://example.com/notes')).toBe(
      'шлях a/num та https://example.com/notes'
    );
    expect(normalizeEscapedNewlines('зміна днів/ночей')).toBe('зміна днів/ночей');
  });

  it('formats LaTeX math to clean readable Unicode without backslashes, braces, or dollar signs', () => {
    expect(formatLatexToPlainText('$$\\rho = \\frac{m}{V}$$')).toBe('ρ = m/V');
    expect(formatLatexToPlainText('$1\\frac{2}{5}$')).toBe('1 2/5');
    expect(formatLatexToPlainText('\\frac{a + b}{c} \\cdot \\sqrt{x} \\neq 0')).toBe(
      '(a + b)/c · √(x) ≠ 0'
    );
    expect(formatLatexToPlainText('E = mc^2, \\; \\alpha = 90^\\circ')).toBe('E = mc², α = 90°');
  });

  it('splits formula segments across both pipe separators and real/escaped/slash newlines', () => {
    expect(splitFormulaSegments('$$S = a \\cdot b \\n P = 2(a + b)$$')).toEqual([
      'S = a \\cdot b',
      'P = 2(a + b)',
    ]);
    expect(splitFormulaSegments('ρ = m / V | m = ρ · V /n V = m / ρ')).toEqual([
      'ρ = m / V',
      'm = ρ · V',
      'V = m / ρ',
    ]);
  });

  it('prepares multi-line formulas and unbraced multi-char subscripts safely for KaTeX', () => {
    const prepared = prepareLatexForKatex('U_led = 2\\nS_фронт = a \\cdot h');
    expect(prepared).toContain('U_{\\text{led}}');
    expect(prepared).toContain('S_{\\text{фронт}}');
    expect(prepared).toContain('\\begin{gathered}');
    expect(prepared).toContain('\\\\');
    expect(prepared).toContain('\\end{gathered}');
  });

  it('recognizes physics/geometry formulas without false-positiving on snake_case identifiers', () => {
    expect(looksLikeLatexFormula('R = (U − U_led) / I')).toBe(true);
    expect(looksLikeLatexFormula('S_фронт = a · h')).toBe(true);
    expect(looksLikeLatexFormula('\\frac{1}{F} = \\frac{1}{d} + \\frac{1}{f}')).toBe(true);
    expect(looksLikeLatexFormula('my_var_name')).toBe(false);
    expect(looksLikeLatexFormula('task_id_01')).toBe(false);
  });
});

describe('raw formatting elimination across plain text and React rendering', () => {
  it('stripInlineMarkup converts math, formula widgets, and escaped/slash newlines to clean plain text', () => {
    const raw =
      'Правило:\\n$$\\rho = \\frac{m}{V}$$ /n {{formula:expr="S = v \\cdot t";legend="v - швидкість"}} [[thesis:**Важливо**]]';
    const plain = stripInlineMarkup(raw);

    expect(plain).not.toContain('$$');
    expect(plain).not.toContain('\\frac');
    expect(plain).not.toContain('\\rho');
    expect(plain).not.toContain('\\n');
    expect(plain).not.toContain('/n');
    expect(plain).not.toContain('{{');
    expect(plain).not.toContain('[[');
    expect(plain).not.toContain('**');
    expect(plain).toContain('ρ = m/V');
    expect(plain).toContain('S = v · t');
    expect(plain).toContain('Важливо');
    expect(plain.split('\n').length).toBeGreaterThanOrEqual(3);
  });

  it('toVisiblePlainText turns inline math into readable Unicode instead of leaking raw LaTeX', () => {
    const vis = toVisiblePlainText('Площа $\\rho = \\frac{m}{V}$ та \\n новий рядок');
    expect(vis).toContain('ρ = m/V');
    expect(vis).not.toContain('$');
    expect(vis).not.toContain('\\frac');
    expect(vis).not.toContain('\\n');
  });

  it('sanitizeProseSegment fixes bare LaTeX in prose while preserving protected $...$ and code spans', () => {
    const out = sanitizeProseSegment(
      'У формулі \\frac{m}{V} та $a \\cdot b$ і `console.log("a\\nb")` /n кінець'
    );
    expect(out).toContain('m/V');
    expect(out).toContain('$a \\cdot b$');
    expect(out).toContain('`console.log("a\\nb")`');
    expect(out).toContain('\nкінець');
  });

  it('MathFormulaRenderer SSR fallback never displays raw \\frac or \\rho syntax', () => {
    const html = renderToStaticMarkup(
      React.createElement(MathFormulaRenderer, {
        latex: '\\rho = \\frac{m}{V}\\n m = \\rho \\cdot V',
        displayMode: true,
      })
    );
    expect(html).toContain('ρ = m/V');
    expect(html).toContain('m = ρ · V');
    expect(html).not.toContain('\\frac');
    expect(html).not.toContain('\\rho');
    expect(html).not.toContain('\\n');
  });

  it('RichBlockText renders multi-line $$...$$ blocks and keeps fenced code escapes untouched', () => {
    const html = renderToStaticMarkup(
      React.createElement(RichBlockText, {
        text: 'Опис\\n$$\\n\\rho = \\frac{m}{V}\\nm = \\rho \\cdot V\\n$$\\n```js\nconsole.log("hi\\nbye");\n```',
      })
    );
    expect(html).toContain('ρ = m/V');
    expect(html).toContain('m = ρ · V');
    expect(html).not.toContain('$$');
    expect(html).not.toContain('\\frac');
    // Code snippet must retain literal \n
    expect(html).toContain('hi\\nbye');
  });

  it('FormulaCard formats LaTeX expressions and legend items cleanly across newlines', () => {
    const html = renderToStaticMarkup(
      React.createElement(FormulaCard, {
        expr: '\\rho = \\frac{m}{V} /n m = \\rho \\cdot V',
        legend: '\\rho — густина; V — обʼєм',
      })
    );
    expect(html).toContain('ρ = m/V');
    expect(html).toContain('m = ρ · V');
    expect(html).not.toContain('\\frac');
    expect(html).not.toContain('/n');
    expect(html).toContain('ρ — густина');
  });
});

describe('Stage 2: LaTeX arrows, inline RichBlockText, and math-meridian markup sweep', () => {
  it('formats equilibrium, implication, geometry symbols, and labeled arrows cleanly', () => {
    expect(formatLatexToPlainText('\\text{A} \\rightleftharpoons \\text{B}')).toBe('A ⇌ B');
    expect(formatLatexToPlainText('x \\Rightarrow y \\Leftarrow z')).toBe('x ⇒ y ⇐ z');
    expect(formatLatexToPlainText('\\angle ABC \\perp DE \\parallel FG')).toBe('∠ ABC ⊥ DE ∥ FG');
    expect(
      formatLatexToPlainText(
        '\\text{Одиниця} \\xrightarrow{\\times 10} \\text{Десяток} \\xleftarrow{-10} \\text{Сотня}'
      )
    ).toBe('Одиниця —(× 10)→ Десяток ←(-10)— Сотня');
    expect(formatLatexToPlainText('A \\xrightarrow[нижній]{+5} B')).toBe('A —(+5)→ B');
  });

  it('converts stray arrow commands in sanitizeProseSegment and stripInlineMarkup', () => {
    const raw = 'Перехід \\xrightarrow{\\times 10}, рівновага \\rightleftharpoons, кут \\angle A';
    expect(sanitizeProseSegment(raw)).not.toMatch(/\\(?:xrightarrow|rightleftharpoons|angle|times)\b/);
    expect(stripInlineMarkup(raw)).toBe('Перехід —(× 10)→, рівновага ⇌, кут ∠ A');
  });

  it('recognizes extended arrow commands in looksLikeLatexFormula', () => {
    expect(looksLikeLatexFormula('A \\xrightarrow{\\times 10} B')).toBe(true);
    expect(looksLikeLatexFormula('A \\xleftarrow{-1} B')).toBe(true);
    expect(looksLikeLatexFormula('A \\rightleftharpoons B')).toBe(true);
    expect(looksLikeLatexFormula('A \\leftrightarrow B')).toBe(true);
    expect(looksLikeLatexFormula('A \\Leftarrow B')).toBe(true);
  });

  it('supports inline RichBlockText without wrapping in div and protects multiline inline $...$', () => {
    const inlineHtml = renderToStaticMarkup(
      React.createElement(RichBlockText, {
        inline: true,
        text: '10 одиниць $\\rightarrow$ 1 десяток [[thesis:важливо]]',
      })
    );
    expect(inlineHtml).not.toContain('<div');
    expect(inlineHtml).toContain('→');
    expect(inlineHtml).not.toContain('\\rightarrow');
    expect(inlineHtml).not.toContain('[[thesis:');

    const multilineHtml = renderToStaticMarkup(
      React.createElement(RichBlockText, {
        text: 'Перетворення:\n$\\text{Одиниця} \\xrightarrow{\\times\n10} \\text{Десяток}$\nГотово.',
      })
    );
    expect(multilineHtml).toContain('—(× 10)→');
    expect(multilineHtml).not.toContain('\\xrightarrow');
    expect(multilineHtml).not.toContain('\\text');
  });

  it('ensures zero raw LaTeX arrows or markup tags leak in any math-meridian Grade 5 chapter', () => {
    const chaptersDir = path.resolve(
      process.cwd(),
      'content/grades/grade-05/subjects/math-meridian/chapters'
    );
    const files = fs
      .readdirSync(chaptersDir)
      .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
      .sort();

    const leakedRegex = /\\(?:rightarrow|xrightarrow|xleftarrow|rightleftharpoons|text|times)\b|\[\[/;

    for (const file of files) {
      const parsed = yaml.load(fs.readFileSync(path.join(chaptersDir, file), 'utf8')) as {
        blocks?: Array<Record<string, unknown>>;
      } | null;
      const blocks = Array.isArray(parsed?.blocks) ? parsed.blocks : [];

      for (const block of blocks) {
        const texts: string[] = [];
        for (const field of ['hint', 'explanation', 'ruleSummary', 'formulaText', 'microSummary']) {
          if (typeof block[field] === 'string') texts.push(block[field]);
        }
        if (Array.isArray(block.stepByStepBreakdown)) {
          for (const item of block.stepByStepBreakdown) {
            if (typeof item === 'string') texts.push(item);
          }
        }

        for (const raw of texts) {
          const plain = stripInlineMarkup(raw);
          expect(plain, `Leaked raw token in stripInlineMarkup(${file}#${block.id}): ${plain}`).not.toMatch(
            leakedRegex
          );

          const html = renderToStaticMarkup(React.createElement(RichBlockText, { text: raw }));
          expect(html, `Leaked raw token in RichBlockText(${file}#${block.id}): ${html}`).not.toMatch(
            leakedRegex
          );
        }
      }
    }
  });
});

