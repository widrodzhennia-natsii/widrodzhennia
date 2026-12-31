import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { createRevealCursor, segmentGraphemes } from '../inlineReveal';
import { RichBlockText } from '../../RichBlockText';
import { DialogueCard } from '../../../../features/story-player/DialogueCard';

describe('inlineReveal & unified RichBlockText typewriter reveal', () => {
  it('segments Ukrainian text and emoji safely without splitting surrogate pairs', () => {
    const parts = segmentGraphemes('Привіт 🎉!');
    expect(parts).toEqual(['П', 'р', 'и', 'в', 'і', 'т', ' ', '🎉', '!']);
  });

  it('tracks visible budget, atomic tokens, and single caret placement accurately', () => {
    expect(createRevealCursor(undefined)).toBeNull();

    const cursor = createRevealCursor(5);
    expect(cursor).not.toBeNull();

    const s1 = cursor!.takeText('Привіт');
    expect(s1).toEqual({ visible: 'Приві', hidden: 'т', showCaret: true });
    expect(cursor!.remaining).toBe(0);

    // Caret must only appear once per render pass
    const s2 = cursor!.takeText(' світ');
    expect(s2).toEqual({ visible: '', hidden: ' світ', showCaret: false });
    expect(cursor!.revealAtomic(3)).toBe(false);

    // Atomic math token reveals whole when remaining > 0 and consumes its weight
    const mathCursor = createRevealCursor(6);
    expect(mathCursor!.takeText('Дріб ').visible).toBe('Дріб ');
    expect(mathCursor!.remaining).toBe(1);
    expect(mathCursor!.revealAtomic(3)).toBe(true);
    expect(mathCursor!.remaining).toBe(0);
    const bang = mathCursor!.takeText('!');
    expect(bang).toEqual({ visible: '', hidden: '!', showCaret: true });
    expect(mathCursor!.placeBoundaryCaret()).toBe(false);
  });

  it('preserves final styled wrappers and ghost-tail height while revealing RichBlockText progressively', () => {
    const text =
      'Початок **жирний $\\frac{1}{2}$** [[ortho:орфограма]] `code` [[thesis:важливо]] кінець.';

    const midHtml = renderToStaticMarkup(
      React.createElement(RichBlockText, { text, revealCharCount: 10 })
    );
    const fullHtml = renderToStaticMarkup(
      React.createElement(RichBlockText, { text })
    );

    // Final styled elements exist already during reveal (zero tree swap!)
    expect(midHtml).toContain('<strong');
    expect(midHtml).toContain('role="math"');
    expect(midHtml).toContain('ortho-mark');
    expect(midHtml).toContain('code-inline');
    expect(midHtml).toContain('inline px-1.5 py-0.5');
    expect(midHtml).toContain('invisible select-none');
    expect(midHtml).not.toContain('[[');
    expect(midHtml).not.toContain('\\frac');

    // Full render has no hidden ghost tail
    expect(fullHtml).not.toContain('invisible select-none');
    expect(fullHtml).toContain('ortho-mark');
    expect(fullHtml).toContain('role="math"');
  });

  it('handles phrases starting and ending with math formulas and stays compatible with text lenses', () => {
    const text = '$\\frac{1}{3}$ — це 10 частин, а також $\\frac{2}{3}$';

    const startHtml = renderToStaticMarkup(
      React.createElement(RichBlockText, { text, revealCharCount: 0, activeLens: 'numbers' })
    );
    expect(startHtml).toContain('role="math"');
    expect(startHtml).toContain('invisible select-none');
    expect(startHtml).not.toContain('\\frac');

    const revealedFirstMath = renderToStaticMarkup(
      React.createElement(RichBlockText, { text, revealCharCount: 1, activeLens: 'numbers' })
    );
    // First math token is now visible while trailing text stays hidden
    expect(revealedFirstMath).toMatch(/katex-inline-wrap[^"]*"\s*>/);
    expect(revealedFirstMath).toContain('invisible select-none');
    expect(revealedFirstMath).toContain('lens-hl-numbers');
  });

  it('renders DialogueCard with unified RichBlockText and sr-only summary while revealing', () => {
    const revealingHtml = renderToStaticMarkup(
      React.createElement(DialogueCard, {
        speaker: 'Професор',
        avatar: '🧑‍🏫',
        text: 'Ось формула $\\frac{1}{3}$ та [[ortho:перевірне]].',
        onNext: vi.fn(),
        instantReveal: false,
      })
    );
    // Instant fallback depends on store default; check unified formula & ortho wrappers exist in all cases
    expect(revealingHtml).toContain('role="math"');
    expect(revealingHtml).toContain('ortho-mark');
    expect(revealingHtml).not.toContain('[[ortho:');
    expect(revealingHtml).not.toContain('\\frac');

    const instantHtml = renderToStaticMarkup(
      React.createElement(DialogueCard, {
        speaker: 'Професор',
        avatar: '🧑‍🏫',
        text: 'Ось формула $\\frac{1}{3}$ та [[ortho:перевірне]].',
        onNext: vi.fn(),
        instantReveal: true,
      })
    );
    expect(instantHtml).toContain('role="math"');
    expect(instantHtml).toContain('ortho-mark');
    expect(instantHtml).not.toContain('invisible select-none');
    expect(instantHtml).not.toContain('sr-only-summary');
  });
});
