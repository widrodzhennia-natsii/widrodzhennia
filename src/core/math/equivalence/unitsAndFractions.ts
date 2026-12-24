function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function stripExpectedUnit(raw: string, expectedUnit?: string): string {
  const trimmed = raw.trim();
  const unitClean = String(expectedUnit ?? '').trim();
  if (!trimmed || !unitClean) return trimmed;

  const baseUnit = unitClean.replace(/\.+$/, '');
  const candidates = new Set<string>([unitClean]);
  if (baseUnit) candidates.add(baseUnit);

  const lowerUnit = unitClean.toLowerCase();
  if (lowerUnit === '°' || lowerUnit.startsWith('град')) {
    candidates.add('°');
  }
  if (lowerUnit === 'см²' || lowerUnit === 'см^2') {
    candidates.add('см²');
    candidates.add('см^2');
    candidates.add('кв. см');
    candidates.add('кв.см');
  }
  if (lowerUnit === 'м²' || lowerUnit === 'м^2') {
    candidates.add('м²');
    candidates.add('м^2');
    candidates.add('кв. м');
    candidates.add('кв.м');
  }

  for (const cand of candidates) {
    if (!cand) continue;
    const isSymbol = cand === '°' || cand === '%';
    const suffixRe = isSymbol
      ? new RegExp(`\\s*${escapeRegex(cand)}\\s*$`, 'i')
      : new RegExp(`(?:^|\\s)${escapeRegex(cand)}\\.?\\s*$`, 'i');
    const attachedRe = new RegExp(`^(.+\\d)${escapeRegex(cand)}\\.?\\s*$`, 'i');

    if (suffixRe.test(trimmed)) {
      const stripped = trimmed.replace(suffixRe, '').trim();
      if (stripped) return stripped;
    } else if (attachedRe.test(trimmed)) {
      const match = attachedRe.exec(trimmed);
      if (match && match[1].trim()) return match[1].trim();
    }
  }
  return trimmed;
}

export function parseQuotientRemainderTuple(raw: string): { quotient: string; remainder: string } | null {
  const cleaned = raw.trim().replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  const match =
    /^(-?\d+)\s*(?:,|;)?\s*(?:остача|ост\.?|rem\.?|r|та|і)\s*[:=]?\s*(\d+)$/i.exec(cleaned);
  if (!match) return null;
  return {
    quotient: String(Number(match[1])),
    remainder: String(Number(match[2])),
  };
}

/** Splits expected alternatives on `|` while preserving `|expr|` absolute-value bars. */
export function splitAnswerAlternatives(expectedStr: string): string[] {
  if (!expectedStr.includes('|')) return [expectedStr];
  const tokens: string[] = [];
  const masked = expectedStr.replace(
    /(^|[=<>!≈+\-*/^(\s])\|([^|=<>]+)\|(?=$|[=<>!≈+\-*/^)\s])/g,
    (_, lead: string, inner: string) => {
      const idx = tokens.push(`|${inner}|`) - 1;
      return `${lead}__ABS_TOKEN_${idx}__`;
    }
  );
  return masked
    .split('|')
    .map((part) =>
      part
        .replace(/__ABS_TOKEN_(\d+)__/g, (_, i: string) => tokens[Number(i)] || '')
        .trim()
    )
    .filter(Boolean);
}
