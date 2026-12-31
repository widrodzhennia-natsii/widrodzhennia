/**
 * Shared character-budget reveal helper for progressive typewriter rendering
 * inside `RichBlockText`.
 *
 * Preserves the exact DOM tree and line wrapping from frame 0 ("ghost tail")
 * so KaTeX fractions, highlights, ortho marks, callouts, and widgets never
 * jump or swap trees when typing completes.
 */

const hasIntlSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function';

const graphemeSegmenter = hasIntlSegmenter
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

/**
 * Splits a string into user-perceived grapheme clusters (safe for Ukrainian
 * characters, combining marks, and multi-codepoint emoji sequences).
 */
export function segmentGraphemes(text: string): string[] {
  if (!text) return [];
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

export interface TextRevealSlice {
  visible: string;
  hidden: string;
  showCaret: boolean;
}

export interface RevealCursor {
  readonly isActive: boolean;
  readonly remaining: number;
  isReached(): boolean;
  /** Places the typing caret at an atomic token boundary at most once per render pass. */
  placeBoundaryCaret(): boolean;
  /** Consumes budget for an atomic token (math formula, morpheme, widget). Returns `true` if visible. */
  revealAtomic(weight?: number): boolean;
  /** Splits a prose/code string into visible prefix and hidden tail according to remaining budget. */
  takeText(text: string): TextRevealSlice;
}

/**
 * Creates a mutable single-render-pass cursor tracking how many visible
 * grapheme units remain to be revealed.
 * Returns `null` when `limit` is `undefined` (normal instant render).
 */
export function createRevealCursor(limit: number | undefined): RevealCursor | null {
  if (limit === undefined) return null;

  let remaining = Math.max(0, Math.floor(limit));
  let caretPlaced = false;
  let sawVisible = false;

  const placeBoundaryCaret = (): boolean => {
    if (caretPlaced || remaining > 0) return false;
    // Place the caret only after the cursor has revealed at least something,
    // or at index 0 before the very first hidden token.
    caretPlaced = true;
    return true;
  };

  return {
    isActive: true,
    get remaining() {
      return remaining;
    },
    isReached() {
      return remaining > 0;
    },
    placeBoundaryCaret,
    revealAtomic(weight = 1) {
      if (remaining <= 0) {
        return false;
      }
      sawVisible = true;
      remaining = Math.max(0, remaining - Math.max(1, weight));
      return true;
    },
    takeText(text: string): TextRevealSlice {
      if (!text) {
        return { visible: '', hidden: '', showCaret: false };
      }
      if (remaining <= 0) {
        const showCaret = !caretPlaced && sawVisible;
        if (showCaret) caretPlaced = true;
        return { visible: '', hidden: text, showCaret };
      }
      const graphemes = segmentGraphemes(text);
      if (graphemes.length <= remaining) {
        remaining -= graphemes.length;
        sawVisible = true;
        return { visible: text, hidden: '', showCaret: false };
      }
      const visible = graphemes.slice(0, remaining).join('');
      const hidden = graphemes.slice(remaining).join('');
      remaining = 0;
      sawVisible = true;
      const showCaret = !caretPlaced;
      if (showCaret) caretPlaced = true;
      return { visible, hidden, showCaret };
    },
  };
}
