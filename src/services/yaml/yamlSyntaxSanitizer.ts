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

/**
 * Strips stray AI-generated comments outside JSON string literals:
 * - `// ...` single-line comments
 * - `/* ... *\/` block comments (preserving newlines for accurate error line numbers)
 * - `/ ... /` slash-wrapped comments (e.g. `/ - примітка /` after `"blocks": [`)
 */
export function stripJsonComments(input: string): string {
  if (!input || !input.includes('/')) return input;
  let out = '';
  let inString = false;
  let escaped = false;
  const len = input.length;

  for (let i = 0; i < len; i++) {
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

    if (ch === '/') {
      const next = input[i + 1];
      if (next === '/') {
        while (i < len && input[i] !== '\n' && input[i] !== '\r') i++;
        if (i < len) out += input[i];
        continue;
      }
      if (next === '*') {
        const closeIdx = input.indexOf('*/', i + 2);
        if (closeIdx !== -1) {
          const segment = input.slice(i, closeIdx + 2);
          for (let k = 0; k < segment.length; k++) {
            if (segment[k] === '\n') out += '\n';
          }
          i = closeIdx + 1;
          continue;
        }
        while (i < len && input[i] !== '\n' && input[i] !== '\r') i++;
        if (i < len) out += input[i];
        continue;
      }
      let lineEnd = i + 1;
      while (lineEnd < len && input[lineEnd] !== '\n' && input[lineEnd] !== '\r') lineEnd++;
      const restOfLine = input.slice(i + 1, lineEnd);
      const lastSlashOffset = restOfLine.lastIndexOf('/');
      if (lastSlashOffset !== -1) {
        const afterLast = restOfLine.slice(lastSlashOffset + 1);
        if (/^\s*$/.test(afterLast)) {
          i = i + 1 + lastSlashOffset;
          continue;
        }
        let closeOffset = -1;
        for (let k = 0; k < restOfLine.length; k++) {
          if (restOfLine[k] === '"') break;
          if (restOfLine[k] === '/') {
            const after = restOfLine[k + 1];
            if (after === undefined || /[\s,{}\[\]]/.test(after)) {
              closeOffset = k;
              break;
            }
          }
        }
        if (closeOffset !== -1) {
          i = i + 1 + closeOffset;
          continue;
        }
      }
    }

    out += ch;
  }

  return out;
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

function sanitizeJsonChunk(input: string): string {
  return stripTrailingJsonCommas(stripJsonComments(input));
}

/**
 * Extracts one or more JSON chunks from raw text:
 * - Multiple ```json ... ``` fenced blocks, OR
 * - Consecutive balanced top-level `{...}` / `[...]` values (respecting strings & escapes).
 */
export function extractAllJsonChunks(rawText: string): string[] {
  const noBom = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!noBom) return [];

  const fencedMatches: string[] = [];
  const fenceRegex = /```(?:json)\s*\r?\n([\s\S]*?)\r?\n```/gi;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(noBom)) !== null) {
    const body = sanitizeJsonChunk(match[1].trim());
    if (body) fencedMatches.push(body);
  }
  if (fencedMatches.length > 0) {
    return fencedMatches;
  }

  const candidate = stripCodeFence(noBom).trim();
  const chunks: string[] = [];
  let i = 0;
  while (i < candidate.length) {
    const ch = candidate[i];
    if (ch !== '{' && ch !== '[') {
      i++;
      continue;
    }
    const stack: string[] = [ch === '{' ? '}' : ']'];
    let inString = false;
    let escaped = false;
    let j = i + 1;
    for (; j < candidate.length; j++) {
      const c = candidate[j];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (c === '\\') {
          escaped = true;
        } else if (c === '"') {
          inString = false;
        }
        continue;
      }
      if (c === '"') {
        inString = true;
      } else if (c === '{') {
        stack.push('}');
      } else if (c === '[') {
        stack.push(']');
      } else if (c === '}' || c === ']') {
        if (stack[stack.length - 1] === c) {
          stack.pop();
          if (stack.length === 0) {
            chunks.push(sanitizeJsonChunk(candidate.slice(i, j + 1).trim()));
            i = j + 1;
            break;
          }
        }
      }
    }
    if (stack.length > 0) {
      // Unbalanced tail — keep slice so JSON.parse reports an accurate syntax error
      chunks.push(sanitizeJsonChunk(candidate.slice(i).trim()));
      break;
    }
  }

  return chunks;
}

export function extractJsonString(rawText: string): string {
  const chunks = extractAllJsonChunks(rawText);
  if (chunks.length > 0) return chunks[0];

  const noBom = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!noBom) return '';

  const candidate = stripCodeFence(noBom).trim();
  return sanitizeJsonChunk(candidate);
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

function formatJsonParseError(candidate: string, err: unknown): string {
  const msg = err instanceof Error ? err.message : 'Невідома синтаксична помилка JSON';
  const posMatch = msg.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    if (Number.isFinite(pos) && pos >= 0 && pos <= candidate.length) {
      const before = candidate.slice(0, pos);
      const line = before.split('\n').length;
      const col = pos - before.lastIndexOf('\n');
      return `Помилка синтаксису JSON (рядок ${line}, позиція ${col}): ${msg}`;
    }
  }
  return `Помилка синтаксису JSON: ${msg}`;
}

export function safeLoadAllJson(rawText: string): { items: unknown[]; error?: string } {
  const chunks = extractAllJsonChunks(rawText);
  if (chunks.length === 0) {
    const fallback = extractJsonString(rawText);
    if (!fallback) {
      return { items: [], error: 'Порожній JSON-рядок.' };
    }
    try {
      return { items: [JSON.parse(fallback) as unknown] };
    } catch (err) {
      return { items: [], error: formatJsonParseError(fallback, err) };
    }
  }

  const items: unknown[] = [];
  for (let idx = 0; idx < chunks.length; idx++) {
    const chunk = chunks[idx];
    try {
      items.push(JSON.parse(chunk) as unknown);
    } catch (err) {
      const prefix = chunks.length > 1 ? `JSON-блок #${idx + 1}: ` : '';
      return { items: [], error: `${prefix}${formatJsonParseError(chunk, err)}` };
    }
  }
  return { items };
}

export function safeLoadJson(rawText: string): { data: unknown; error?: string } {
  const res = safeLoadAllJson(rawText);
  if (res.error) {
    return { data: null, error: res.error };
  }
  if (res.items.length === 0) {
    return { data: null, error: 'Порожній JSON-рядок.' };
  }
  if (res.items.length === 1) {
    return { data: res.items[0] };
  }
  return { data: res.items };
}

function isLikelyLessonRecord(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const rec = value as Record<string, unknown>;
  if (
    Array.isArray(rec.blocks) ||
    Array.isArray(rec.pipeline) ||
    Array.isArray(rec.steps) ||
    Array.isArray(rec.stages) ||
    Array.isArray(rec.scenes) ||
    Array.isArray(rec.chapters) ||
    Array.isArray(rec.lessons)
  ) {
    return true;
  }
  return Boolean((rec.title || rec.name) && !rec.type && !rec.blockType && !rec.kind);
}

export function convertJsonToYaml(rawText: string): { yaml?: string; data?: unknown; error?: string } {
  const parsed = safeLoadAllJson(rawText);
  if (parsed.error || parsed.items.length === 0) {
    return { error: parsed.error || 'Не вдалося розібрати JSON для конвертації в YAML.' };
  }
  try {
    if (parsed.items.length === 1) {
      const dumped = yaml.dump(parsed.items[0], {
        indent: 2,
        lineWidth: 100,
        noRefs: true,
      });
      return { yaml: dumped.trimEnd(), data: parsed.items[0] };
    }
    const flattenedLessons = parsed.items.flatMap((entry) => {
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const rec = entry as Record<string, unknown>;
        if (Array.isArray(rec.chapters)) return rec.chapters;
        if (Array.isArray(rec.lessons)) return rec.lessons;
      }
      if (Array.isArray(entry) && entry.length > 0 && entry.every(isLikelyLessonRecord)) {
        return entry;
      }
      return [entry];
    });
    if (flattenedLessons.every(isLikelyLessonRecord)) {
      const bookPayload = { chapters: flattenedLessons };
      const dumped = yaml.dump(bookPayload, {
        indent: 2,
        lineWidth: 100,
        noRefs: true,
      });
      return { yaml: dumped.trimEnd(), data: bookPayload };
    }
    const dumped = parsed.items
      .map((entry) =>
        yaml
          .dump(entry, {
            indent: 2,
            lineWidth: 100,
            noRefs: true,
          })
          .trimEnd()
      )
      .join('\n---\n');
    return { yaml: dumped, data: parsed.items };
  } catch (err) {
    return {
      error: `Помилка серіалізації в YAML: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function dumpObjectToYaml(data: unknown): string {
  return yaml
    .dump(data, {
      indent: 2,
      lineWidth: 100,
      noRefs: true,
    })
    .trimEnd();
}

const YAML_CONTAINER_KEYS_RE =
  /^(\s*(?:-\s+)?(?:blocks|pipeline|steps|stages|scenes|tasks|sections|slides|episodes|activities|items|elements|chapters|lessons|options|pairs|choices|microAnchors|diagnosticTraps|reactionZones|distractors|vars|difficultyProfiles|engineConfig|course|meta|metadata)\s*:)\s*(?:\/\/.*|\/\*.*\*\/|\/.*\/)\s*$/;

const YAML_BLOCK_SCALAR_START_RE =
  /^(\s*)(?:(?:-\s+)?[a-zA-Z_][a-zA-Z0-9_-]*\s*:\s*|-\s+)[|>][-+\d]*\s*(?:#.*)?$/;

/**
 * Strips stray AI-generated comments from YAML documents outside block scalars (`|`/`>`):
 * - standalone `// ...`, `/* ... *\/`, and `/ ... /` lines (e.g. `/ - примітка /`)
 * - inline comments right after structural keys (`blocks: / - примітка /`, `blocks: // ...`)
 */
export function stripStrayYamlComments(text: string): string {
  if (!text || !text.includes('/')) return text;
  const lines = text.split('\n');
  let blockScalarIndent = -1;
  let inBlockComment = false;

  return lines
    .map((line) => {
      const trimmed = line.trim();
      const indent = line.length - line.trimStart().length;

      if (blockScalarIndent !== -1) {
        if (!trimmed) return line;
        if (indent > blockScalarIndent) return line;
        blockScalarIndent = -1;
      }

      if (inBlockComment) {
        const closeIdx = trimmed.indexOf('*/');
        if (closeIdx !== -1) {
          inBlockComment = false;
          const remainder = trimmed.slice(closeIdx + 2).trim();
          return remainder ? `${line.slice(0, indent)}${remainder}` : '';
        }
        return '';
      }

      const scalarMatch = line.match(YAML_BLOCK_SCALAR_START_RE);
      if (scalarMatch) {
        blockScalarIndent = scalarMatch[1].length;
        return line;
      }

      if (!trimmed) return line;

      if (trimmed.startsWith('//')) {
        return '';
      }

      if (trimmed.startsWith('/*')) {
        const closeIdx = trimmed.indexOf('*/', 2);
        if (closeIdx !== -1) {
          const remainder = trimmed.slice(closeIdx + 2).trim();
          return remainder ? `${line.slice(0, indent)}${remainder}` : '';
        }
        inBlockComment = true;
        return '';
      }

      if (/^\/(?![/*]).+\/\s*$/.test(trimmed)) {
        return '';
      }

      const containerMatch = line.match(YAML_CONTAINER_KEYS_RE);
      if (containerMatch) {
        return containerMatch[1];
      }

      return line;
    })
    .join('\n');
}

export function normalizeYamlSyntax(text: string): string {
  let out = text;
  if (out.charCodeAt(0) === 0xfeff) out = out.slice(1);
  if (out.includes('\u00A0')) out = out.replace(/\u00A0/g, ' ');
  if (out.includes('\r')) out = out.replace(/\r\n?/g, '\n');
  if (out.includes('\t')) {
    out = out.replace(/^[ \t]+/gm, (indent) => indent.replace(/\t/g, '  '));
  }
  out = stripStrayYamlComments(out);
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

function parseYamlDocuments(text: string): unknown {
  const docs: unknown[] = [];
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
    return Object.assign({}, ...docs) as Record<string, unknown>;
  }
  return docs.find((d) => d && typeof d === 'object') || docs[0];
}

export function safeLoadYaml(rawText: string): unknown {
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
