import {
  type CharacterMood,
  type SubjectAudioTrackSpec,
  type SubjectBackdropStyle,
  type SubjectMediaPack,
  SubjectMediaPackSchema,
} from '../core/contracts/subjectMediaPack.contract';
import { isSafeOfflineAssetUrl } from '../core/ingestion/canvasGameSanitizer';

export interface ResolvedCharacterMoodMap {
  name: string;
  role?: string;
  moods: Partial<Record<CharacterMood, string>>;
}

export type GameInitCharactersPayload = Record<string, ResolvedCharacterMoodMap>;

/**
 * Safely parses an optional `subject.yaml` media pack section.
 * Returns `undefined` when absent or invalid so lessons never fail to load.
 */
export function parseSubjectMediaPack(raw: unknown): SubjectMediaPack | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const parsed = SubjectMediaPackSchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

/**
 * Resolves a character SVG/image URL by id and mood with offline-safety checks.
 * Falls back cleanly to `idle` if the requested mood asset is absent.
 */
export function resolveSubjectCharacterAsset(
  pack: SubjectMediaPack | undefined,
  characterId: string,
  mood: CharacterMood = 'idle'
): { name: string; src: string; resolvedMood: CharacterMood } | undefined {
  if (!pack?.cast?.length || !characterId) return undefined;
  const entry = pack.cast.find((c) => c.id === characterId);
  if (!entry) return undefined;

  const candidate = entry.moods[mood];
  if (candidate && isSafeOfflineAssetUrl(candidate)) {
    return { name: entry.name, src: candidate, resolvedMood: mood };
  }
  const idleFallback = entry.moods.idle;
  if (idleFallback && isSafeOfflineAssetUrl(idleFallback)) {
    return { name: entry.name, src: idleFallback, resolvedMood: 'idle' };
  }
  return undefined;
}

/**
 * Resolves a declared subject audio track (`ambient` or `sfx`) by id.
 * Rejects any external network URLs via `isSafeOfflineAssetUrl`.
 */
export function resolveSubjectAudioTrack(
  pack: SubjectMediaPack | undefined,
  trackId: string
): SubjectAudioTrackSpec | undefined {
  if (!pack?.audio?.length || !trackId) return undefined;
  const track = pack.audio.find((t) => t.id === trackId);
  if (!track || !isSafeOfflineAssetUrl(track.src)) return undefined;
  return track;
}

/**
 * Builds a sanitized dictionary of character SVG assets suitable for passing
 * inside `COMBINE_INIT.characters` to sandboxed Canvas mini-games.
 */
export function buildGameInitCharactersPayload(
  pack: SubjectMediaPack | undefined
): GameInitCharactersPayload | undefined {
  if (!pack?.cast?.length) return undefined;
  const out: GameInitCharactersPayload = {};
  let count = 0;

  for (const ch of pack.cast) {
    const safeMoods: Partial<Record<CharacterMood, string>> = {};
    for (const moodKey of ['idle', 'happy', 'think', 'warn'] as const) {
      const url = ch.moods[moodKey];
      if (url && isSafeOfflineAssetUrl(url)) {
        safeMoods[moodKey] = url;
      }
    }
    if (Object.keys(safeMoods).length > 0) {
      out[ch.id] = {
        name: ch.name,
        ...(ch.role ? { role: ch.role } : {}),
        moods: safeMoods,
      };
      count += 1;
    }
  }

  return count > 0 ? out : undefined;
}

/**
 * Picks a calm default decorative motif for a subject hub header when a subject
 * does not explicitly declare `backdrop.style`.
 */
export function resolveSubjectBackdropStyle(
  subjectKey: string | undefined,
  explicitStyle?: SubjectBackdropStyle
): SubjectBackdropStyle {
  if (explicitStyle) return explicitStyle;
  const key = (subjectKey || '').toLowerCase();
  if (/(math|geom|algebra|phys|meridian|coord|inform)/.test(key)) {
    return 'topographic';
  }
  if (/(astro|space|bio|chem|sci|nature|geo)/.test(key)) {
    return 'constellation';
  }
  if (/(ocean|water|music|art|sport)/.test(key)) {
    return 'waves';
  }
  return 'paper_grain';
}
