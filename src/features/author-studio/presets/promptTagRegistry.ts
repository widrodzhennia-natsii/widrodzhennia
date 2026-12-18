import {
  EducationDomainId,
  PromptTagBucketId,
  resolveSubjectTagBuckets,
} from '../../../core/curriculum/educationSubjectCatalog';
import { CANONICAL_BLOCK_SPECS, CanonicalBlockSpec } from './promptTagBlocks';
import { ENGINE_PROMPT_SPECS, EnginePromptSpec } from './promptTagEngines';
import { INLINE_TEXT_TAG_SPECS, InlineTextTagSpec } from './promptTagInline';
import { GradeBandId, PromptSubjectId } from './promptTagTypes';
import { WIDGET_TAG_SPECS, WidgetTagSpec } from './promptTagWidgets';

export * from './promptTagTypes';
export * from './promptTagBlocks';
export * from './promptTagInline';
export * from './promptTagWidgets';
export * from './promptTagEngines';

function scoreByBuckets(
  itemSubjects: 'all' | PromptSubjectId[],
  buckets: PromptTagBucketId[]
): number {
  if (buckets.includes('all')) return 0;
  if (itemSubjects === 'all') return buckets.length;
  for (let i = 0; i < buckets.length; i += 1) {
    if (itemSubjects.includes(buckets[i])) return i;
  }
  if (itemSubjects.includes('all')) return buckets.length + 1;
  return -1;
}

export function getAllowedBlocksForContext(
  gradeBand: GradeBandId | 'all',
  subject: PromptSubjectId | string,
  customDomain?: EducationDomainId
): CanonicalBlockSpec[] {
  const buckets = resolveSubjectTagBuckets(subject, customDomain);
  return CANONICAL_BLOCK_SPECS.filter((blk) => {
    const okGrade = gradeBand === 'all' || blk.gradeBands.includes(gradeBand);
    const okSubject = buckets.includes('all') || scoreByBuckets(blk.subjects, buckets) >= 0;
    return okGrade && okSubject;
  });
}

export function getAllowedWidgetsForContext(
  gradeBand: GradeBandId | 'all',
  subject: PromptSubjectId | string,
  customDomain?: EducationDomainId
): WidgetTagSpec[] {
  const buckets = resolveSubjectTagBuckets(subject, customDomain);
  const filtered = WIDGET_TAG_SPECS.filter((w) => {
    const okGrade = gradeBand === 'all' || w.gradeBands.includes(gradeBand);
    const okSubject = buckets.includes('all') || scoreByBuckets(w.subjects, buckets) >= 0;
    return okGrade && okSubject;
  });
  if (buckets.includes('all')) return filtered;
  return [...filtered].sort(
    (a, b) => scoreByBuckets(a.subjects, buckets) - scoreByBuckets(b.subjects, buckets)
  );
}

export function getAllowedInlineTagsForContext(
  gradeBand: GradeBandId | 'all',
  subject: PromptSubjectId | string,
  customDomain?: EducationDomainId
): InlineTextTagSpec[] {
  const buckets = resolveSubjectTagBuckets(subject, customDomain);
  const filtered = INLINE_TEXT_TAG_SPECS.filter((tag) => {
    const okGrade = gradeBand === 'all' || tag.gradeBands.includes(gradeBand);
    const okSubject = buckets.includes('all') || scoreByBuckets(tag.subjects, buckets) >= 0;
    return okGrade && okSubject;
  });
  if (buckets.includes('all')) return filtered;
  return [...filtered].sort(
    (a, b) => scoreByBuckets(a.subjects, buckets) - scoreByBuckets(b.subjects, buckets)
  );
}

const GRADE_BAND_ORDER: GradeBandId[] = ['1-4', '5-6', '7-9', '10-12'];

export function getGradeBandsUpTo(gradeBand: GradeBandId | 'all'): GradeBandId[] {
  if (gradeBand === 'all') return [...GRADE_BAND_ORDER];
  const idx = GRADE_BAND_ORDER.indexOf(gradeBand);
  return idx === -1 ? [...GRADE_BAND_ORDER] : GRADE_BAND_ORDER.slice(0, idx + 1);
}

export function getRecommendedEnginesForContext(
  gradeBand: GradeBandId | 'all',
  subject: PromptSubjectId | string,
  customDomain?: EducationDomainId,
  includeLowerGrades = false
): EnginePromptSpec[] {
  const buckets = resolveSubjectTagBuckets(subject, customDomain);
  const allowedBands = includeLowerGrades ? getGradeBandsUpTo(gradeBand) : null;
  const filtered = ENGINE_PROMPT_SPECS.filter((eng) => {
    const okGrade =
      gradeBand === 'all' ||
      (allowedBands
        ? eng.gradeBands.some((b) => allowedBands.includes(b))
        : eng.gradeBands.includes(gradeBand));
    const okSubject = buckets.includes('all') || scoreByBuckets(eng.subjects, buckets) >= 0;
    return okGrade && okSubject;
  });
  return [...filtered].sort((a, b) => {
    if (!buckets.includes('all')) {
      const sDiff = scoreByBuckets(a.subjects, buckets) - scoreByBuckets(b.subjects, buckets);
      if (sDiff !== 0) return sDiff;
    }
    if (gradeBand !== 'all') {
      const aExact = a.gradeBands.includes(gradeBand) ? 0 : 1;
      const bExact = b.gradeBands.includes(gradeBand) ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
    }
    return 0;
  });
}
