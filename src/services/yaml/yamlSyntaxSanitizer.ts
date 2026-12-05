import * as yaml from 'js-yaml';

export function stripCodeFence(rawText: string): string {
  const noBom = String(rawText || '').replace(/^\uFEFF/, '').trim();
  const fullFence = noBom.match(/^```(?:ya?ml|json)?\s*\r?\n([\s\S]*?)\r?\n```\s*$/i);
  if (fullFence) return fullFence[1];

  const embeddedYamlFence = noBom.match(/```(?:ya?ml)\s*\r?\n([\s\S]*?)\r?\n```/i);
  if (embeddedYamlFence) return embeddedYamlFence[1];

  return noBom;
}

export function normalizeYamlSyntax(text: string): string {
  let out = text;
  if (out.charCodeAt(0) === 0xfeff) out = out.slice(1);
  if (out.includes('\u00A0')) out = out.replace(/\u00A0/g, ' ');
  if (out.includes('\r')) out = out.replace(/\r\n?/g, '\n');
  if (out.includes('\t')) {
    out = out.replace(/^[ \t]+/gm, (indent) => indent.replace(/\t/g, '  '));
  }
  return out;
}

function isBalancedDelimited(val: string, open: string, close: string): boolean {
  return val.startsWith(open) && val.endsWith(close) && val.length >= 2;
}

export function autoQuoteProblematicColons(text: string): string {
  const keyValRegex = /^(\s*(?:-\s+)?[a-zA-Z_][a-zA-Z0-9_-]*\s*:\s*)(.+)$/;
  return text
    .split('\n')
    .map((line) => {
      const m = line.match(keyValRegex);
      if (!m) return line;
      const prefix = m[1];
      const val = m[2].trim();
      if (
        !val ||
        val === '|' ||
        val === '|-' ||
        val === '>' ||
        val === '>-' ||
        isBalancedDelimited(val, "'", "'") ||
        isBalancedDelimited(val, '[', ']') ||
        isBalancedDelimited(val, '{', '}')
      ) {
        return line;
      }
      if (val.startsWith('"') && val.endsWith('"') && !val.slice(1, -1).includes('"')) {
        return line;
      }
      if (
        val.includes(': ') ||
        val.endsWith(':') ||
        val.includes(' #') ||
        val.startsWith('#') ||
        val.startsWith('*') ||
        val.startsWith('!') ||
        val.startsWith('@') ||
        val.startsWith('&') ||
        val.startsWith('%') ||
        val.startsWith('[') ||
        val.startsWith('{') ||
        (val.startsWith('"') && !val.endsWith('"'))
      ) {
        const escaped = val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        return `${prefix}"${escaped}"`;
      }
      return line;
    })
    .join('\n');
}

export function escapeBadDoubleQuoteBackslashes(text: string): string {
  if (!text.includes('\\')) return text;
  return text.replace(/"([^"\n]*)"/g, (full, inner) => {
    if (!inner.includes('\\')) return full;
    let fixed = inner.replace(
      /(?<!\\)\\(?=(?:frac|forall|times|text|textbf|textit|tan|theta|tau|to|triangle|beta|binom|bar|right|Rightarrow|rho|neq|nu|nabla|notin)\b)/g,
      '\\\\'
    );
    fixed = fixed.replace(/(?<!\\)\\(?![\\"\/bfnrtuUx0])/g, '\\\\');
    return `"${fixed}"`;
  });
}

function parseYamlDocuments(text: string): any {
  const docs: any[] = [];
  yaml.loadAll(
    text,
    (doc) => {
      if (doc !== undefined && doc !== null) docs.push(doc);
    },
    { json: true }
  );
  if (docs.length === 0) return null;
  if (docs.length === 1) return docs[0];
  if (docs.every((d) => d && typeof d === 'object' && !Array.isArray(d))) {
    return Object.assign({}, ...docs);
  }
  return docs.find((d) => d && typeof d === 'object') || docs[0];
}

export function safeLoadYaml(rawText: string): any {
  if (!rawText) return null;
  const cleaned = escapeBadDoubleQuoteBackslashes(normalizeYamlSyntax(stripCodeFence(rawText)));
  if (!cleaned) return null;
  try {
    return parseYamlDocuments(cleaned);
  } catch {
    try {
      const fixed = autoQuoteProblematicColons(cleaned);
      return parseYamlDocuments(fixed);
    } catch {
      try {
        const fixed2 = escapeBadDoubleQuoteBackslashes(autoQuoteProblematicColons(cleaned));
        return parseYamlDocuments(fixed2);
      } catch {
        return null;
      }
    }
  }
}

export function looksLikeYaml(rawText: string): boolean {
  const cleaned = normalizeYamlSyntax(stripCodeFence(rawText));
  if (!cleaned) return false;
  const hasYamlStructure =
    /(?:^|\n)\s*(?:blocks|pipeline|steps|stages|scenes|tasks|sections|slides|episodes|activities|items|elements|lesson|chapter|scenario|quest|module|unit|topic|course)\s*:/i.test(
      cleaned
    ) ||
    /(?:^|\n)\s*-\s+(?:type|id|speaker|question|title|headline|theory|fact|rule|dialogue|quiz|task|sandbox)\s*:/i.test(
      cleaned
    ) ||
    (/^(?:id|title|subjectId|gradeId|meta|metadata)\s*:/im.test(cleaned) &&
      /(?:^|\n)\s*-\s+[a-zA-Z_]+\s*:/m.test(cleaned));
  if (!hasYamlStructure) return false;
  const parsed = safeLoadYaml(cleaned);
  return Boolean(parsed && (typeof parsed === 'object' || Array.isArray(parsed)));
}

export function naturalCompare(a: string, b: string): number {
  return String(a || '').localeCompare(String(b || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}
