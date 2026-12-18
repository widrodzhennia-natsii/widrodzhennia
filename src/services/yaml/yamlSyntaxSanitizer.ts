import * as yaml from 'js-yaml';

export function stripCodeFence(rawText: string): string {
  const noBom = String(rawText || '').replace(/^\uFEFF/, '').trim();
  const fullFence = noBom.match(/^```(?:ya?ml|json)?\s*\r?\n([\s\S]*?)\r?\n```\s*$/i);
  if (fullFence) return fullFence[1];

  const embeddedJsonFence = noBom.match(/```(?:json)\s*\r?\n([\s\S]*?)\r?\n```/i);
  if (embeddedJsonFence) return embeddedJsonFence[1];

  const embeddedYamlFence = noBom.match(/```(?:ya?ml)\s*\r?\n([\s\S]*?)\r?\n```/i);
  if (embeddedYamlFence) return embeddedYamlFence[1];

  return noBom;
}

function stripTrailingJsonCommas(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < input.length && /\s/.test(input[j])) j++;
      if (input[j] === '}' || input[j] === ']') {
        continue;
      }
    }
    out += ch;
  }
  return out;
}

export function extractJsonString(rawText: string): string {
  const noBom = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!noBom) return '';

  const jsonFence = noBom.match(/```(?:json)\s*\r?\n([\s\S]*?)\r?\n```/i);
  let candidate = jsonFence ? jsonFence[1].trim() : stripCodeFence(noBom).trim();

  if (!candidate.startsWith('{') && !candidate.startsWith('[')) {
    const firstObj = candidate.indexOf('{');
    const firstArr = candidate.indexOf('[');
    let start = -1;
    let end = -1;
    if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr)) {
      start = firstObj;
      end = candidate.lastIndexOf('}');
    } else if (firstArr !== -1) {
      start = firstArr;
      end = candidate.lastIndexOf(']');
    }
    if (start !== -1 && end > start) {
      candidate = candidate.slice(start, end + 1).trim();
    }
  } else {
    const open = candidate[0];
    const close = open === '{' ? '}' : ']';
    const lastClose = candidate.lastIndexOf(close);
    if (lastClose !== -1 && lastClose < candidate.length - 1) {
      candidate = candidate.slice(0, lastClose + 1).trim();
    }
  }

  return stripTrailingJsonCommas(candidate);
}

export function looksLikeJson(rawText: string): boolean {
  const noBom = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!noBom) return false;
  if (/```json\s*\r?\n/i.test(noBom)) return true;

  const stripped = stripCodeFence(noBom).trim();
  if (!stripped) return false;
  if (/^\{\s*(?:"|\})/.test(stripped)) return true;
  if (/^\[\s*(?:\{|\[|"|-?\d|true\b|false\b|null\b|\])/i.test(stripped)) return true;

  const firstObj = stripped.indexOf('{');
  if (firstObj !== -1) {
    const lastObj = stripped.lastIndexOf('}');
    if (lastObj > firstObj && /^\{\s*"[^"]+"\s*:/.test(stripped.slice(firstObj, lastObj + 1))) {
      return true;
    }
  }
  return false;
}

export function safeLoadJson(rawText: string): { data: any; error?: string } {
  const candidate = extractJsonString(rawText);
  if (!candidate) {
    return { data: null, error: 'Порожній JSON-рядок.' };
  }
  try {
    return { data: JSON.parse(candidate) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Невідома синтаксична помилка JSON';
    const posMatch = msg.match(/position\s+(\d+)/i);
    if (posMatch) {
      const pos = Number(posMatch[1]);
      if (Number.isFinite(pos) && pos >= 0 && pos <= candidate.length) {
        const before = candidate.slice(0, pos);
        const line = before.split('\n').length;
        const col = pos - before.lastIndexOf('\n');
        return {
          data: null,
          error: `Помилка синтаксису JSON (рядок ${line}, позиція ${col}): ${msg}`,
        };
      }
    }
    return { data: null, error: `Помилка синтаксису JSON: ${msg}` };
  }
}

export function convertJsonToYaml(rawText: string): { yaml?: string; data?: any; error?: string } {
  const parsed = safeLoadJson(rawText);
  if (parsed.error || parsed.data === null || parsed.data === undefined) {
    return { error: parsed.error || 'Не вдалося розібрати JSON для конвертації в YAML.' };
  }
  try {
    const dumped = yaml.dump(parsed.data, {
      indent: 2,
      lineWidth: 100,
      noRefs: true,
    });
    return { yaml: dumped.trimEnd(), data: parsed.data };
  } catch (err) {
    return {
      error: `Помилка серіалізації в YAML: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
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
  if (looksLikeJson(rawText)) {
    const jsonResult = safeLoadJson(rawText);
    if (!jsonResult.error && jsonResult.data !== null) {
      return jsonResult.data;
    }
  }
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
