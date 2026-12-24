import {
  KEEPSAKE_VISUAL_PRESETS,
  KeepsakeDefinition,
  KeepsakeOrigin,
  KeepsakeSystemTrigger,
  KeepsakeVisualPreset,
} from '../contracts/keepsake.contract';

const PRESET_SET = new Set<string>(KEEPSAKE_VISUAL_PRESETS);

const SYSTEM_TRIGGERS = new Set<string>([
  'perseverance_after_errors',
  'resume_after_pause',
  'extra_explorations',
  'own_reflection_streak',
  'first_try_accuracy',
]);

export function normalizeKeepsakeVisualPreset(raw: unknown): KeepsakeVisualPreset {
  const val = String(raw || '').trim().toLowerCase();
  if (PRESET_SET.has(val)) return val as KeepsakeVisualPreset;
  if (val === 'diploma' || val === 'gramota') return 'certificate';
  if (val === 'poetry' || val === 'verse' || val === 'quote') return 'poetry_sheet';
  if (val === 'coin' || val === 'badge' || val === 'medal') return 'medallion';
  if (val === 'stamp' || val === 'seal') return 'seal_stamp';
  if (val === 'key') return 'key_token';
  if (val === 'card' || val === 'expedition_card') return 'archive_card';
  return 'medallion';
}

export function normalizeKeepsakeDefinition(
  raw: any,
  defaults: { subjectId?: string; chapterId?: string; fallbackId?: string } = {}
): KeepsakeDefinition | null {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title || raw.name || '').trim();
  const id = String(raw.id || raw.relicId || defaults.fallbackId || '').trim();
  if (!title || !id) return null;

  const originRaw = String(raw.origin || 'story').trim().toLowerCase();
  const origin: KeepsakeOrigin = originRaw === 'system' ? 'system' : 'story';

  const triggerRaw = raw.systemTrigger ? String(raw.systemTrigger).trim() : '';
  const systemTrigger: KeepsakeSystemTrigger | undefined = SYSTEM_TRIGGERS.has(triggerRaw)
    ? (triggerRaw as KeepsakeSystemTrigger)
    : undefined;

  return {
    id,
    title,
    origin,
    subjectId: raw.subjectId ? String(raw.subjectId).trim() : defaults.subjectId,
    chapterId: raw.chapterId ? String(raw.chapterId).trim() : defaults.chapterId,
    isKeyHallRelic: Boolean(raw.isKeyHallRelic ?? raw.isKeyRelic ?? false),
    visualPreset: normalizeKeepsakeVisualPreset(raw.visualPreset ?? raw.preset),
    storyCaption: String(raw.storyCaption || raw.caption || raw.description || title).trim(),
    memoryRuleLine: String(raw.memoryRuleLine || raw.memoryRule || raw.rule || title).trim(),
    excerptText: raw.excerptText ? String(raw.excerptText).trim() : undefined,
    iconEmoji: raw.iconEmoji ? String(raw.iconEmoji).trim() : undefined,
    svgAsset: typeof raw.svgAsset === 'string' && raw.svgAsset.trim() ? raw.svgAsset.trim() : undefined,
    systemTrigger,
  };
}

export function parseKeepsakesList(
  rawList: unknown,
  defaults: { subjectId?: string; chapterId?: string } = {}
): KeepsakeDefinition[] | undefined {
  if (!Array.isArray(rawList) || rawList.length === 0) return undefined;
  const parsed: KeepsakeDefinition[] = [];
  rawList.forEach((item, idx) => {
    const def = normalizeKeepsakeDefinition(item, {
      ...defaults,
      fallbackId: defaults.chapterId
        ? `${defaults.chapterId}_relic_${idx + 1}`
        : `relic_${idx + 1}`,
    });
    if (def) parsed.push(def);
  });
  return parsed.length > 0 ? parsed : undefined;
}
