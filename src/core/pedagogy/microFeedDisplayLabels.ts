import { MicroFrame } from '../contracts/microFeed.contract';
import { getSubjectCategoryName } from '../../services/content/subjectFallbackCatalog';

const HAS_CYRILLIC_RE = /[а-яА-ЯіІїЇєЄґҐ]/;
const GRADE_SLUG_RE = /^grade[-_\s]*\d+(?:[-_\s]+[a-z0-9_-]+)*$/i;
const INTERNAL_PREFIX_RE =
  /^(?:custom|ch|seed|step|block|dyn|srs|repair|micro|quiz_opt|concept|misc|var)[-_:.]/i;
const DOT_OR_COLON_ID_RE = /^[a-z0-9_-]+(?:(?:\.|::)[a-z0-9_-]+)+$/i;
const SNAKE_OR_KEBAB_ASCII_RE = /^[a-z0-9]+(?:[_-][a-z0-9]+)+$/i;
const SINGLE_ASCII_TOKEN_RE = /^[a-z0-9]{1,24}$/i;

/**
 * Detects raw internal identifiers / technical slugs (e.g. "grade_5_history",
 * "grade 5 history", "grade-05", "uk_prefixes_5", "math.rect_area", "history")
 * so they never leak into user-visible UI labels.
 * Natural human titles (including foreign-language multi-word titles like
 * "Present Simple: daily routines") are preserved.
 */
export function looksLikeTechnicalId(raw: unknown): boolean {
  if (typeof raw !== 'string') return true;
  const val = raw.trim();
  if (!val) return true;
  if (GRADE_SLUG_RE.test(val)) return true;
  if (INTERNAL_PREFIX_RE.test(val)) return true;
  if (val.includes('::')) return true;
  if (DOT_OR_COLON_ID_RE.test(val)) return true;
  if (SNAKE_OR_KEBAB_ASCII_RE.test(val) && !HAS_CYRILLIC_RE.test(val)) return true;
  if (val.includes('_') && !/\s/.test(val)) return true;
  if (SINGLE_ASCII_TOKEN_RE.test(val)) return true;
  return false;
}

export function resolveDisplayGradeLabel(gradeId?: string, explicitLabel?: string): string {
  const explicit = String(explicitLabel || '').trim();
  if (explicit && !looksLikeTechnicalId(explicit) && HAS_CYRILLIC_RE.test(explicit)) {
    return explicit;
  }
  const source = explicit || String(gradeId || '');
  const match = source.match(/\d+/);
  if (match) {
    const num = Number(match[0]);
    if (Number.isFinite(num) && num >= 1 && num <= 12) {
      return `${num} клас`;
    }
  }
  return 'Базовий рівень';
}

export function resolveDisplaySubjectTitle(
  subjectId?: string,
  explicitTitle?: string,
  knownCatalogName?: string
): string {
  const catalogName = String(knownCatalogName || '').trim();
  if (catalogName && !looksLikeTechnicalId(catalogName)) {
    return catalogName;
  }

  const explicit = String(explicitTitle || '').trim();
  if (explicit && !looksLikeTechnicalId(explicit)) {
    return explicit;
  }

  const candidateKey = explicit || String(subjectId || '').trim();
  if (!candidateKey) return 'Навчальний предмет';

  // Strip optional grade prefix ("grade_5_history" / "grade 5 history" -> "history")
  const stripped = candidateKey.replace(/^grade[-_\s]*\d+[-_\s]*/i, '').trim();
  return getSubjectCategoryName(stripped || candidateKey);
}

export function resolveDisplayChapterTitle(
  chapterId?: string,
  explicitTitle?: string,
  fallbackTitle: string = 'Матеріал уроку'
): string {
  const explicit = String(explicitTitle || '').trim();
  if (explicit && !looksLikeTechnicalId(explicit)) {
    return explicit;
  }
  const ch = String(chapterId || '').trim();
  if (ch && !looksLikeTechnicalId(ch)) {
    return ch;
  }
  return fallbackTitle;
}

export function resolveDisplayHeadline(
  rawHeadline?: string,
  fallback: string = 'Ключовий матеріал'
): string {
  const clean = String(rawHeadline || '').trim();
  if (!clean) return fallback;

  // Handle composite headlines like "Точкове підсилення: perimeter_instead_area"
  const colonIdx = clean.indexOf(':');
  if (colonIdx > 0) {
    const prefix = clean.slice(0, colonIdx).trim();
    const suffix = clean.slice(colonIdx + 1).trim();
    if (looksLikeTechnicalId(suffix)) {
      return prefix && !looksLikeTechnicalId(prefix) ? prefix : fallback;
    }
  }

  if (looksLikeTechnicalId(clean)) {
    return fallback;
  }
  return clean;
}

export function sanitizeMicroFrameDisplayLabels(
  frame: MicroFrame,
  knownCatalogSubjectName?: string
): MicroFrame {
  const gradeLabel = resolveDisplayGradeLabel(frame.gradeId, frame.gradeLabel);
  const subjectTitle = resolveDisplaySubjectTitle(
    frame.subjectId,
    frame.subjectTitle,
    knownCatalogSubjectName
  );
  const defaultChapterFallback =
    frame.origin === 'fsrs_due'
      ? 'Повторення поняття'
      : frame.origin === 'misconception_repair'
      ? 'Робота над помилкою'
      : 'Матеріал уроку';
  const chapterTitle = resolveDisplayChapterTitle(
    frame.chapterId,
    frame.chapterTitle,
    defaultChapterFallback
  );
  const headlineFallback =
    frame.origin === 'misconception_repair'
      ? 'Точкове підсилення'
      : frame.origin === 'fsrs_due'
      ? 'Швидке повторення'
      : chapterTitle;
  const headline = resolveDisplayHeadline(frame.headline, headlineFallback);
  const conceptLabel =
    frame.conceptLabel && !looksLikeTechnicalId(frame.conceptLabel)
      ? frame.conceptLabel
      : undefined;

  return {
    ...frame,
    gradeLabel,
    subjectTitle,
    chapterTitle,
    headline,
    conceptLabel,
  };
}
