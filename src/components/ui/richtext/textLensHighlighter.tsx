import React from 'react';
import { TextLensMode } from '../../../features/story-player/TextLensSwitch';

const LENS_NUMBER_RE = /(\d+(?:[.,–-]\d+)?(?:\s?(?:см|мм|м|км|кг|г|т|л|с|хв|год|рр?\.|ст\.|°|%|₴|ккал|м\/с|км\/год|Вт|В|А|Ом))?)/gi;
const LENS_CAUSE_RE = /\b(тому що|тому|щоб|аби|оскільки|через те що|через|завдяки|внаслідок|отже|якщо|тоді|бо|призводить до|перевищує|дорівнює|визначали)\b/gi;
const LENS_RULE_RE = /\b(правил[оау]|формул[аиу]|теорем[аи]|закон|периметр|площ[аіу]|підмет|присудок|означенн[яі]|додаток|обставин[аи]|префікс|корінь|суфікс|закінченн[яі]|орфограм[аи]|перевірне слово|правопис)\b/gi;
const LENS_FACT_RE = /\b(\d{3,4}(?:–\d{3,4})?\s?(?:р\.|рр\.|році|року|ст\.|століття)?|[А-ЯІЇЄҐ][а-яіїєґ']{2,}(?:\s+[А-ЯІЇЄҐ][а-яіїєґ'’]+)?)\b/g;

export function renderTextWithLens(text: string, lens: TextLensMode, keyPrefix: string): React.ReactNode {
  if (!text || lens === 'all') return text;

  const regex =
    lens === 'numbers'
      ? LENS_NUMBER_RE
      : lens === 'causes'
      ? LENS_CAUSE_RE
      : lens === 'rules'
      ? LENS_RULE_RE
      : LENS_FACT_RE;

  regex.lastIndex = 0;
  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let counter = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const cls =
      lens === 'numbers'
        ? 'lens-hl-numbers'
        : lens === 'causes'
        ? 'lens-hl-causes'
        : lens === 'rules'
        ? 'lens-hl-rules'
        : 'lens-hl-facts';
    parts.push(
      <mark key={`${keyPrefix}_l_${counter++}`} className={`lens-hl ${cls}`}>
        {match[0]}
      </mark>
    );
    lastIdx = match.index + match[0].length;
    if (match[0].length === 0) break;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }

  return parts.length > 0 ? parts : text;
}
