import type {
  ReflectionBonusQuestion,
  ReflectionLinkedLifeSkill,
  ReflectionNeedVsWantComparison,
  ReflectionSummarySpec,
  ReflectionSummaryTable,
  ReflectionThinkPrompt,
} from '../contracts/canvasGame.contract';

const ALLOWED_LIFE_SKILLS = new Set<ReflectionLinkedLifeSkill>([
  'financial_literacy',
  'ecology',
  'safety',
  'critical_thinking',
  'daily_life',
]);

function clampText(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string' && typeof val !== 'number') return undefined;
  const trimmed = String(val).trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function clampCell(val: unknown): string | number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') return val.trim().slice(0, 80);
  return '—';
}

export function sanitizeReflectionSummary(raw: unknown): ReflectionSummarySpec | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;

  let summaryTable: ReflectionSummaryTable | undefined;
  if (src.summaryTable && typeof src.summaryTable === 'object' && !Array.isArray(src.summaryTable)) {
    const t = src.summaryTable as Record<string, unknown>;
    const columns = Array.isArray(t.columns)
      ? t.columns.slice(0, 8).map((c) => String(c ?? '').trim().slice(0, 60)).filter(Boolean)
      : [];
    const rows = Array.isArray(t.rows)
      ? t.rows
          .slice(0, 20)
          .filter((r): r is unknown[] => Array.isArray(r))
          .map((r) => r.slice(0, 8).map(clampCell))
      : [];
    const totalsRow = Array.isArray(t.totalsRow)
      ? t.totalsRow.slice(0, 8).map(clampCell)
      : undefined;
    if (columns.length > 0 && rows.length > 0) {
      summaryTable = {
        title: clampText(t.title, 120) || 'Підсумкова таблиця',
        columns,
        rows,
        ...(totalsRow && totalsRow.length > 0 ? { totalsRow } : {}),
      };
    }
  }

  let bonusQuestion: ReflectionBonusQuestion | undefined;
  if (src.bonusQuestion && typeof src.bonusQuestion === 'object' && !Array.isArray(src.bonusQuestion)) {
    const b = src.bonusQuestion as Record<string, unknown>;
    const prompt = clampText(b.prompt, 240);
    if (prompt) {
      const expectedAnswer =
        typeof b.expectedAnswer === 'number' && Number.isFinite(b.expectedAnswer)
          ? b.expectedAnswer
          : clampText(b.expectedAnswer, 80);
      const unit = clampText(b.unit, 24);
      bonusQuestion = {
        prompt,
        ...(expectedAnswer !== undefined ? { expectedAnswer } : {}),
        ...(unit ? { unit } : {}),
      };
    }
  }

  let thinkPrompt: ReflectionThinkPrompt | undefined;
  if (src.thinkPrompt && typeof src.thinkPrompt === 'object' && !Array.isArray(src.thinkPrompt)) {
    const tp = src.thinkPrompt as Record<string, unknown>;
    const question = clampText(tp.question, 320);
    if (question) {
      const rawSkill = typeof tp.linkedLifeSkill === 'string' ? tp.linkedLifeSkill.trim() : '';
      const linkedLifeSkill = ALLOWED_LIFE_SKILLS.has(rawSkill as ReflectionLinkedLifeSkill)
        ? (rawSkill as ReflectionLinkedLifeSkill)
        : undefined;
      const discussionHint = clampText(tp.discussionHint, 320);
      const noteTemplate = clampText(tp.noteTemplate, 260);
      thinkPrompt = {
        question,
        ...(discussionHint ? { discussionHint } : {}),
        ...(linkedLifeSkill ? { linkedLifeSkill } : {}),
        ...(noteTemplate ? { noteTemplate } : {}),
      };
    }
  }

  let needVsWantComparison: ReflectionNeedVsWantComparison | undefined;
  if (
    src.needVsWantComparison &&
    typeof src.needVsWantComparison === 'object' &&
    !Array.isArray(src.needVsWantComparison)
  ) {
    const nw = src.needVsWantComparison as Record<string, unknown>;
    const needItems = Array.isArray(nw.needItems)
      ? nw.needItems.slice(0, 10).map((x) => String(x ?? '').trim().slice(0, 80)).filter(Boolean)
      : [];
    const wantItems = Array.isArray(nw.wantItems)
      ? nw.wantItems.slice(0, 10).map((x) => String(x ?? '').trim().slice(0, 80)).filter(Boolean)
      : [];
    if (needItems.length > 0 || wantItems.length > 0) {
      const takeaway = clampText(nw.takeaway, 240);
      const unit = clampText(nw.unit, 24);
      const potentialReserveAmount =
        typeof nw.potentialReserveAmount === 'number' && Number.isFinite(nw.potentialReserveAmount)
          ? Math.round(nw.potentialReserveAmount * 100) / 100
          : undefined;
      needVsWantComparison = {
        needItems,
        wantItems,
        ...(takeaway ? { takeaway } : {}),
        ...(potentialReserveAmount !== undefined ? { potentialReserveAmount } : {}),
        ...(unit ? { unit } : {}),
      };
    }
  }

  if (!summaryTable && !bonusQuestion && !thinkPrompt && !needVsWantComparison) {
    return undefined;
  }

  return {
    ...(summaryTable ? { summaryTable } : {}),
    ...(bonusQuestion ? { bonusQuestion } : {}),
    ...(thinkPrompt ? { thinkPrompt } : {}),
    ...(needVsWantComparison ? { needVsWantComparison } : {}),
  };
}
