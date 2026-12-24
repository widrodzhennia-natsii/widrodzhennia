import {
  AiInvolvementKind,
  ContentModalityKey,
  ContributorEntry,
  HumanInvolvementRole,
  LicensePresetId,
  ModalityAttributionItem,
  VerificationStatusId,
} from '../../contracts/attribution.contract';

export function resolveLicensePresetId(raw?: string): LicensePresetId | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const norm = raw
    .trim()
    .toLowerCase()
    .replace(/[\s._-]+/g, '_');
  if (!norm) return undefined;

  if (norm === 'cc0' || norm.startsWith('cc0_') || norm.includes('public_domain')) return 'cc0';
  if (norm === 'cc_by_nc_sa' || norm.startsWith('cc_by_nc_sa_')) return 'cc_by_nc_sa';
  if (norm === 'cc_by_nc' || norm.startsWith('cc_by_nc_')) return 'cc_by_nc';
  if (norm === 'cc_by_sa' || norm.startsWith('cc_by_sa_')) return 'cc_by_sa';
  if (norm === 'cc_by_nd' || norm.startsWith('cc_by_nd_')) return 'cc_by_nd';
  if (norm === 'cc_by' || norm.startsWith('cc_by_')) return 'cc_by';
  if (norm === 'educational_free' || norm === 'edu_free' || norm === 'free_edu') {
    return 'educational_free';
  }
  if (
    norm === 'all_rights_reserved' ||
    norm === 'proprietary' ||
    norm === 'copyright' ||
    norm === 'reserved'
  ) {
    return 'all_rights_reserved';
  }
  if (norm === 'custom') return 'custom';
  return undefined;
}

export function normalizeOriginKind(raw: unknown): AiInvolvementKind | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const norm = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (
    norm === 'human_authored' ||
    norm === 'human' ||
    norm === 'author' ||
    norm === 'manual'
  ) {
    return 'human_authored';
  }
  if (norm === 'ai_assisted' || norm === 'assisted' || norm === 'hybrid') {
    return 'ai_assisted';
  }
  if (
    norm === 'ai_generated_reviewed' ||
    norm === 'ai_reviewed' ||
    norm === 'reviewed_ai'
  ) {
    return 'ai_generated_reviewed';
  }
  if (norm === 'ai_generated' || norm === 'ai' || norm === 'generated') {
    return 'ai_generated';
  }
  if (norm === 'third_party' || norm === 'external' || norm === 'imported' || norm === 'open') {
    return 'third_party';
  }
  return undefined;
}

function normalizeHumanRole(raw: unknown): HumanInvolvementRole | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const norm = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (norm === 'authoring' || norm === 'author' || norm === 'writing' || norm.includes('склад') || norm.includes('автор')) {
    return 'authoring';
  }
  if (norm === 'editing' || norm === 'edit' || norm === 'edited' || norm.includes('редаг') || norm.includes('адапт')) {
    return 'editing';
  }
  if (norm === 'review' || norm === 'reviewed' || norm === 'fact_check' || norm.includes('перегляд') || norm.includes('реценз')) {
    return 'review';
  }
  if (norm === 'mentoring' || norm === 'guidance' || norm === 'supervision' || norm.includes('супров') || norm.includes('метод')) {
    return 'mentoring';
  }
  if (norm === 'normalization' || norm === 'standardization' || norm.includes('нормув') || norm.includes('стандарт')) {
    return 'normalization';
  }
  return undefined;
}

export function normalizeHumanRolesList(raw: unknown): HumanInvolvementRole[] | undefined {
  if (!raw) return undefined;
  const arr = Array.isArray(raw) ? raw : String(raw).split(/[,;]/);
  const out: HumanInvolvementRole[] = [];
  for (const item of arr) {
    const role = normalizeHumanRole(item);
    if (role && !out.includes(role)) {
      out.push(role);
    }
  }
  return out.length > 0 ? out : undefined;
}

export function normalizeReviewStatus(raw: unknown): VerificationStatusId | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const norm = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (
    norm === 'unverified' ||
    norm === 'unreviewed' ||
    norm === 'raw' ||
    norm === 'draft' ||
    norm.includes('не_перевір') ||
    norm.includes('неперевір')
  ) {
    return 'unverified';
  }
  if (
    norm === 'testing' ||
    norm === 'beta' ||
    norm === 'pilot' ||
    norm === 'partial_review' ||
    norm.includes('тест') ||
    norm.includes('пілот')
  ) {
    return 'testing';
  }
  if (
    norm === 'error_checked' ||
    norm === 'checked' ||
    norm === 'verified' ||
    norm === 'fact_checked' ||
    norm.includes('перевірено')
  ) {
    return 'error_checked';
  }
  if (
    norm === 'expert_approved' ||
    norm === 'approved' ||
    norm === 'peer_reviewed' ||
    norm.includes('затвердж') ||
    norm.includes('фахівц')
  ) {
    return 'expert_approved';
  }
  if (
    norm === 'institution_endorsed' ||
    norm === 'endorsed' ||
    norm === 'recommended' ||
    norm.includes('рекоменд') ||
    norm.includes('інституц')
  ) {
    return 'institution_endorsed';
  }
  return undefined;
}

function clampPercent(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num)) return undefined;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function resolveShareSplit(
  aiRaw?: unknown,
  humanRaw?: unknown
): { aiSharePercent?: number; humanSharePercent?: number } {
  const ai = clampPercent(aiRaw);
  const human = clampPercent(humanRaw);
  if (ai !== undefined && human !== undefined) {
    const sum = ai + human;
    if (sum === 100 || sum === 0) return { aiSharePercent: ai, humanSharePercent: human };
    const normAi = Math.round((ai / sum) * 100);
    return { aiSharePercent: normAi, humanSharePercent: 100 - normAi };
  }
  if (ai !== undefined) return { aiSharePercent: ai, humanSharePercent: 100 - ai };
  if (human !== undefined) return { aiSharePercent: 100 - human, humanSharePercent: human };
  return {};
}

function normalizeModalityKey(raw: unknown): ContentModalityKey | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const norm = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (norm === 'text' || norm === 'texts' || norm === 'scenario' || norm === 'theory' || norm.includes('текст')) {
    return 'text';
  }
  if (norm === 'minigames' || norm === 'minigame' || norm === 'games' || norm === 'engines' || norm === 'simulations' || norm.includes('ігр') || norm.includes('симул')) {
    return 'minigames';
  }
  if (norm === 'tasks' || norm === 'exercises' || norm === 'quizzes' || norm.includes('задач') || norm.includes('вправ')) {
    return 'tasks';
  }
  if (norm === 'media' || norm === 'images' || norm === 'illustrations' || norm === 'diagrams' || norm.includes('ілюст') || norm.includes('схем') || norm.includes('граф')) {
    return 'media';
  }
  if (norm === 'audio' || norm === 'voice' || norm === 'sound' || norm === 'tts' || norm.includes('аудіо') || norm.includes('озвуч')) {
    return 'audio';
  }
  return undefined;
}

export function normalizeModalityBreakdown(raw: unknown): ModalityAttributionItem[] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const items: ModalityAttributionItem[] = [];

  const pushEntry = (keyRaw: unknown, val: unknown) => {
    const modality = normalizeModalityKey(keyRaw);
    if (!modality) return;
    if (typeof val === 'string') {
      const originKind = normalizeOriginKind(val);
      if (originKind) {
        items.push({ modality, originKind });
      } else if (val.trim()) {
        items.push({ modality, note: val.trim() });
      }
      return;
    }
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      const originKind = normalizeOriginKind(obj.originKind ?? obj.origin ?? obj.kind ?? obj.by);
      const aiModel = obj.aiModel ? String(obj.aiModel).trim() : undefined;
      const split = resolveShareSplit(obj.aiSharePercent ?? obj.aiPercent, obj.humanSharePercent ?? obj.humanPercent);
      const note = obj.note ? String(obj.note).trim() : undefined;
      if (originKind || aiModel || split.aiSharePercent !== undefined || note) {
        items.push({
          modality,
          originKind,
          aiModel,
          ...split,
          note,
        });
      }
    }
  };

  if (Array.isArray(raw)) {
    raw.forEach((entry) => {
      if (entry && typeof entry === 'object') {
        const rec = entry as Record<string, unknown>;
        pushEntry(rec.modality ?? rec.type ?? rec.part ?? rec.area, entry);
      }
    });
  } else {
    Object.entries(raw as Record<string, unknown>).forEach(([k, v]) => pushEntry(k, v));
  }

  return items.length > 0 ? items : undefined;
}

export function normalizeCreatorsList(raw: unknown): ContributorEntry[] | undefined {
  if (!raw) return undefined;
  const arr = Array.isArray(raw) ? raw : [raw];
  const entries: ContributorEntry[] = [];
  for (const item of arr) {
    if (typeof item === 'string') {
      const name = item.trim();
      if (name) entries.push({ name, kind: 'human' });
      continue;
    }
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const name = String(obj.name || obj.author || obj.title || obj.label || '').trim();
      if (!name) continue;
      const rawKind = String(obj.kind || obj.type || '').trim().toLowerCase();
      const kind: ContributorEntry['kind'] =
        rawKind === 'ai' || rawKind === 'organization' || rawKind === 'hybrid'
          ? rawKind
          : 'human';
      entries.push({
        name,
        role: obj.role ? String(obj.role).trim() : undefined,
        kind,
        aiModel: obj.aiModel ? String(obj.aiModel).trim() : undefined,
        note: obj.note ? String(obj.note).trim() : undefined,
      });
    }
  }
  return entries.length > 0 ? entries : undefined;
}
