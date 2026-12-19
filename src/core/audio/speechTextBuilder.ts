import { MicroFrame } from '../contracts/microFeed.contract';
import { normalizeEscapedNewlines } from '../utils/formatMathAndNewlines';
import { stripInlineMarkup } from '../utils/stripInlineMarkup';

const GREEK_AND_MATH_SYMBOLS: Record<string, string> = {
  '\\rho': 'ро',
  '\\alpha': 'альфа',
  '\\beta': 'бета',
  '\\gamma': 'гама',
  '\\delta': 'дельта',
  '\\Delta': 'дельта',
  '\\pi': 'пі',
  '\\theta': 'тета',
  '\\lambda': 'лямбда',
  '\\mu': 'мю',
  '\\sigma': 'сигма',
  '\\omega': 'омега',
  '\\Omega': 'омега',
  '\\cdot': ' помножити на ',
  '\\times': ' помножити на ',
  '\\div': ' поділити на ',
  '\\pm': ' плюс-мінус ',
  '\\leq': ' менше або дорівнює ',
  '\\le': ' менше або дорівнює ',
  '\\geq': ' більше або дорівнює ',
  '\\ge': ' більше або дорівнює ',
  '\\neq': ' не дорівнює ',
  '\\ne': ' не дорівнює ',
  '\\approx': ' приблизно дорівнює ',
  '\\to': ' дає ',
  '\\rightarrow': ' переходить у ',
  '\\Rightarrow': ' отже ',
  '\\infty': ' нескінченність ',
  '\\degree': ' градусів ',
  '\\circ': ' градусів ',
  '\\percent': ' відсотків ',
  '\\sum': ' сума ',
  '\\prod': ' добуток ',
};

function readBalancedGroup(src: string, startIdx: number): { content: string; endIdx: number } | null {
  if (src[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(startIdx + 1, i), endIdx: i + 1 };
      }
    }
  }
  return null;
}

function replaceCommandWithArg(
  input: string,
  command: string,
  argCount: 1 | 2,
  formatter: (...args: string[]) => string
): string {
  let out = input;
  let guard = 0;
  while (guard++ < 30) {
    const idx = out.indexOf(command);
    if (idx === -1) break;
    let cursor = idx + command.length;
    while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
    const first = readBalancedGroup(out, cursor);
    if (!first) break;
    cursor = first.endIdx;

    if (argCount === 1) {
      out = out.slice(0, idx) + formatter(first.content) + out.slice(cursor);
    } else {
      while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
      const second = readBalancedGroup(out, cursor);
      if (!second) break;
      out = out.slice(0, idx) + formatter(first.content, second.content) + out.slice(second.endIdx);
    }
  }
  return out;
}

/**
 * Converts a LaTeX math expression into natural Ukrainian speech text
 * so screen readers (TalkBack / NVDA) and Web Speech API never read raw backslashes.
 */
export function latexToReadableUk(rawLatex: string): string {
  if (!rawLatex || typeof rawLatex !== 'string') return '';
  let text = normalizeEscapedNewlines(rawLatex).trim();
  if (!text) return '';

  // Handle pipe-separated formula variations (e.g. "ρ = m / V | m = ρ · V")
  if (text.includes('|') && !text.includes('\\mid')) {
    const parts = text
      .split(/\s*\|\s*/)
      .map((p) => latexToReadableUk(p))
      .filter(Boolean);
    if (parts.length > 1) return parts.join('; ');
  }

  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}, \vec{...}
  for (const cmd of ['\\text', '\\mathrm', '\\mathbf', '\\operatorname', '\\overline', '\\underline']) {
    text = replaceCommandWithArg(text, cmd, 1, (inner) => ` ${inner} `);
  }
  text = replaceCommandWithArg(text, '\\vec', 1, (inner) => ` вектор ${inner} `);
  text = replaceCommandWithArg(text, '\\frac', 2, (num, den) => `${num} поділити на ${den}`);
  text = replaceCommandWithArg(text, '\\dfrac', 2, (num, den) => `${num} поділити на ${den}`);
  text = replaceCommandWithArg(text, '\\sqrt', 1, (inner) => `корінь з ${inner}`);

  text = text.replace(/\\left|\\right/g, '');

  for (const [token, spoken] of Object.entries(GREEK_AND_MATH_SYMBOLS)) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp(`${escaped}(?![a-zA-Z])`, 'g'), spoken);
  }

  // Common Unicode math & Greek characters that appear in formulas
  text = text
    .replace(/ρ/g, 'ро')
    .replace(/π/g, 'пі')
    .replace(/α/g, 'альфа')
    .replace(/β/g, 'бета')
    .replace(/γ/g, 'гама')
    .replace(/Δ/g, 'дельта')
    .replace(/·/g, ' помножити на ')
    .replace(/×/g, ' помножити на ')
    .replace(/÷/g, ' поділити на ')
    .replace(/≤/g, ' менше або дорівнює ')
    .replace(/≥/g, ' більше або дорівнює ')
    .replace(/≠/g, ' не дорівнює ')
    .replace(/≈/g, ' приблизно дорівнює ')
    .replace(/²/g, ' у квадраті ')
    .replace(/³/g, ' у кубі ')
    .replace(/\^\s*\{2\}/g, ' у квадраті ')
    .replace(/\^\s*\{3\}/g, ' у кубі ')
    .replace(/\^\s*2\b/g, ' у квадраті ')
    .replace(/\^\s*3\b/g, ' у кубі ')
    .replace(/\^\s*\{([^}]+)\}/g, ' у степені $1 ')
    .replace(/\^\s*([a-zA-Z0-9])/g, ' у степені $1 ')
    .replace(/_\s*\{([^}]+)\}/g, ' $1 ')
    .replace(/_\s*([a-zA-Z0-9])/g, ' $1 ')
    .replace(/\s*\/\s*/g, ' поділити на ')
    .replace(/\s*\*\s*/g, ' помножити на ')
    .replace(/\s*=\s*/g, ' дорівнює ')
    .replace(/\\([a-zA-Z]+)/g, ' $1 ')
    .replace(/[{}]/g, ' ');

  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Normalizes mixed lesson text (YAML/markdown/widgets/inline LaTeX/cloze blanks)
 * into clean Ukrainian text suitable for Web Speech API or aria-label descriptions.
 */
export function normalizeTextForSpeech(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';

  // 1. Normalize escaped newlines and expand display & inline math before stripping markdown
  let text = normalizeEscapedNewlines(raw)
    .replace(/\$\$([\s\S]+?)\$\$/g, (_m, expr: string) => ` ${latexToReadableUk(expr)} `)
    .replace(/\$([^$\n]+?)\$/g, (_m, expr: string) => ` ${latexToReadableUk(expr)} `);

  // 2. Replace cloze gaps with spoken word
  text = text.replace(/\[\[gap:([^\]]+)\]\]/gi, ' пропуск ');

  // 3. Strip bracket semantic tags, widget tokens, HTML, markdown
  text = stripInlineMarkup(text);

  // 4. Replace blank underscores with spoken word
  text = text.replace(/_{2,}/g, ' пропуск ');

  return text.replace(/\s+/g, ' ').trim();
}

export function resolveMicroSpeechLangTag(langCode?: string): string {
  const code = String(langCode || 'uk').trim().toLowerCase();
  if (code.startsWith('en')) return 'en-US';
  if (code.startsWith('de')) return 'de-DE';
  if (code.startsWith('pl')) return 'pl-PL';
  if (code.startsWith('fr')) return 'fr-FR';
  if (code.startsWith('es')) return 'es-ES';
  if (code.startsWith('it')) return 'it-IT';
  return 'uk-UA';
}

export interface BuildMicroFrameSpeechOptions {
  includeRevealed?: boolean;
  includeHiddenAnswers?: boolean;
}

export function buildMicroFrameSpeechText(
  frame: MicroFrame,
  options: BuildMicroFrameSpeechOptions = {}
): { text: string; lang: string } {
  const { includeRevealed = false, includeHiddenAnswers = false } = options;
  const parts: string[] = [];
  const seenNorm = new Set<string>();

  const pushUnique = (raw: string | undefined | null) => {
    const clean = normalizeTextForSpeech(raw || '');
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seenNorm.has(key)) return;
    seenNorm.add(key);
    parts.push(clean);
  };

  if (frame.interaction.kind === 'vocabulary_card') {
    const v = frame.interaction.vocabulary;
    const lang = resolveMicroSpeechLangTag(v.langCode);
    const vocabParts: string[] = [v.word];
    if (v.practiceMode === 'choice_meaning' && v.choiceOptions?.length) {
      vocabParts.push(
        `Обери значення: ${v.choiceOptions.map((o, i) => `${i + 1}. ${o}`).join('. ')}`
      );
    } else if (v.practiceMode === 'assemble_word') {
      vocabParts.push(`Значення: ${v.meaning}`);
    } else if (includeRevealed || includeHiddenAnswers) {
      vocabParts.push(`Значення: ${v.meaning}`);
      if (v.usageExample) vocabParts.push(`Приклад: ${v.usageExample}`);
      if (v.synonymsOrNotes) vocabParts.push(v.synonymsOrNotes);
    }
    return {
      text: vocabParts.map((p) => normalizeTextForSpeech(p)).filter(Boolean).join('. '),
      lang,
    };
  }

  pushUnique(frame.headline);

  if (frame.comicScene && frame.comicScene.keyframes.length > 0) {
    const kfTexts = frame.comicScene.keyframes
      .map((kf) => `${kf.label}: ${normalizeTextForSpeech(kf.bubbleText)}`)
      .filter(Boolean);
    if (kfTexts.length > 0) {
      pushUnique(`${frame.comicScene.speaker}. ${kfTexts.join('. ')}`);
    }
  }

  pushUnique(frame.associativeHook);

  const mainExplanation = frame.fullBodyText || frame.bodyText;
  // Avoid duplicating associativeHook if mainExplanation is identical or starts cleanly with it
  const normHook = normalizeTextForSpeech(frame.associativeHook).toLowerCase();
  const normMain = normalizeTextForSpeech(mainExplanation).toLowerCase();
  if (normMain && normMain !== normHook) {
    if (normHook && normMain.startsWith(normHook) && parts.length > 0) {
      // Replace the shorter hook with the fuller explanation so speech doesn't repeat the first sentence twice
      const idx = parts.findIndex((p) => p.toLowerCase() === normHook);
      if (idx !== -1) {
        parts[idx] = normalizeTextForSpeech(mainExplanation);
        seenNorm.add(normMain);
      } else {
        pushUnique(mainExplanation);
      }
    } else {
      pushUnique(mainExplanation);
    }
  }

  if (frame.formulaText) {
    pushUnique(`Формула: ${latexToReadableUk(frame.formulaText)}`);
  }

  if (frame.stepHighlights && frame.stepHighlights.length > 0) {
    const stepsText = frame.stepHighlights
      .map((s, i) => `Крок ${i + 1}: ${normalizeTextForSpeech(s)}`)
      .join('. ');
    pushUnique(stepsText);
  }

  const inter = frame.interaction;
  if (inter.kind === 'self_recall') {
    if (frame.origin !== 'fsrs_due' || includeRevealed || includeHiddenAnswers) {
      pushUnique(inter.revealText);
    }
  } else if (inter.kind === 'quick_check') {
    pushUnique(inter.question);
    if (inter.options.length > 0) {
      pushUnique(
        `Варіанти відповіді: ${inter.options
          .map((opt, idx) => `${idx + 1}. ${normalizeTextForSpeech(opt)}`)
          .join('. ')}`
      );
    }
    if (includeHiddenAnswers && inter.explanation) {
      pushUnique(`Пояснення: ${inter.explanation}`);
    }
  } else if (inter.kind === 'micro_cloze_input') {
    pushUnique(inter.prompt);
    pushUnique(inter.templateText);
    if (inter.chips.length > 0) {
      pushUnique(`Варіанти: ${inter.chips.map((c) => normalizeTextForSpeech(c)).join(', ')}`);
    }
    if (includeHiddenAnswers && inter.explanation) {
      pushUnique(`Пояснення: ${inter.explanation}`);
    }
  } else if (inter.kind === 'touch_micro') {
    pushUnique(inter.prompt);
    if (inter.stressWord) {
      pushUnique(`Слово для наголосу: ${inter.stressWord.word}`);
    } else if (inter.punctuationData) {
      pushUnique(inter.punctuationData.tokens.join(' '));
    } else if (inter.tokenMarkingData) {
      pushUnique(inter.tokenMarkingData.tokens.map((t) => t.text).join(' '));
    } else if (inter.orthoData) {
      pushUnique(
        inter.orthoData.segments
          .map((seg) => (seg.options ? seg.options.join(' або ') : seg.text))
          .join('')
      );
    } else if (inter.fractionData) {
      pushUnique(`Зафарбуй ${inter.fractionData.targetNum} із ${inter.fractionData.den} частин.`);
    } else if (inter.axisData) {
      pushUnique(`Познач точку ${inter.axisData.target} на числовій осі.`);
    } else if (inter.pairData) {
      pushUnique(
        `Пари: ${inter.pairData.pairs.map((p) => `${p.left} — ${p.right}`).join('. ')}`
      );
    }
  } else if (inter.kind === 'micro_sandbox') {
    pushUnique(inter.instruction);
  }

  return {
    text: parts.join('. '),
    lang: 'uk-UA',
  };
}
