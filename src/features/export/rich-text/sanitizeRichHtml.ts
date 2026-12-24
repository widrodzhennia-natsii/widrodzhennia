import { normalizeEscapedNewlines } from '../../../core/utils/formatMathAndNewlines';

export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const MORPHEME_ROLE_LABELS: Record<string, string> = {
  prefix: 'префікс',
  root: 'корінь',
  suffix: 'суфікс',
  ending: 'закінчення',
  stem: 'основа',
  postfix: 'постфікс',
};

export const SYNTAX_ROLE_LABELS: Record<string, string> = {
  subj: 'підмет',
  pred: 'присудок',
  attr: 'означення',
  obj: 'додаток',
  adv: 'обставина',
};

const LATEX_SYMBOL_MAP: Record<string, string> = {
  '\\cdot': '·',
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\mp': '∓',
  '\\le': '≤',
  '\\leq': '≤',
  '\\ge': '≥',
  '\\geq': '≥',
  '\\neq': '≠',
  '\\ne': '≠',
  '\\approx': '≈',
  '\\equiv': '≡',
  '\\infty': '∞',
  '\\circ': '°',
  '\\degree': '°',
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\delta': 'δ',
  '\\Delta': 'Δ',
  '\\theta': 'θ',
  '\\lambda': 'λ',
  '\\mu': 'μ',
  '\\pi': 'π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\phi': 'φ',
  '\\omega': 'ω',
  '\\Omega': 'Ω',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\int': '∫',
  '\\rightarrow': '→',
  '\\to': '→',
  '\\leftarrow': '←',
  '\\leftrightarrow': '↔',
  '\\Rightarrow': '⇒',
  '\\in': '∈',
  '\\notin': '∉',
  '\\subset': '⊂',
  '\\cup': '∪',
  '\\cap': '∩',
  '\\angle': '∠',
  '\\triangle': '△',
  '\\perp': '⊥',
  '\\parallel': '∥',
  '\\%': '%',
};

export function formatLatexMathToExportHtml(rawLatex: string): string {
  let expr = escapeHtml(normalizeEscapedNewlines(String(rawLatex || '')).trim());
  if (!expr) return '';

  // Remove \left and \right sizing directives and \text{...} wrapper
  expr = expr
    .replace(/\\begin\{(?:aligned|align\*?|gathered|gather\*?|cases|array|matrix|pmatrix|bmatrix)\}(?:\{[^}]*\})?/g, '')
    .replace(/\\end\{(?:aligned|align\*?|gathered|gather\*?|cases|array|matrix|pmatrix|bmatrix)\}/g, '')
    .replace(/\\\\(?:\[[^\]]*\])?/g, '<br />')
    .replace(/\r?\n/g, '<br />')
    .replace(/\\(?:left|right)\s*/g, '')
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^{}]*)\}/g, '$1')
    .replace(/\\mathbf\{([^{}]*)\}/g, '<strong>$1</strong>');

  // Degree notation: 90^\circ or 90^{\circ} -> 90°
  expr = expr.replace(/\^\{\\circ\}|\^\\circ/g, '°');

  // Common LaTeX symbols
  for (const [cmd, sym] of Object.entries(LATEX_SYMBOL_MAP)) {
    const escapedCmd = cmd.replace(/\\/g, '\\\\');
    expr = expr.replace(new RegExp(`${escapedCmd}(?![a-zA-Z])`, 'g'), sym);
  }

  // Simple nested-free \frac{a}{b} -> inline typographic fraction
  for (let pass = 0; pass < 3; pass += 1) {
    expr = expr.replace(
      /\\(?:d?frac|tfrac)\{([^{}]+)\}\{([^{}]+)\}/g,
      '<span class="export-frac"><span class="export-frac-num">$1</span><span class="export-frac-den">$2</span></span>'
    );
    expr = expr.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
  }

  // Braced and single-char superscripts / subscripts
  expr = expr
    .replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>')
    .replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>')
    .replace(/\^([a-zA-Z0-9])/g, '<sup>$1</sup>')
    .replace(/_([a-zA-Z0-9])/g, '<sub>$1</sub>');

  return expr.replace(/\\([a-zA-Z]+)/g, '$1');
}
