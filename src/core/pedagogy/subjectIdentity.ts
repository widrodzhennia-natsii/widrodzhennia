import { normalizeGradeId } from '../../services/content/contentPathRouter';

export interface CanonicalSubjectRef {
  subjectKey: string;
  gradeId?: string;
  scopedSubjectId?: string;
}

const SCOPED_SUBJECT_RE = /^(grade[_-]?\d+)[_-](.+)$/i;

const SUBJECT_ALIAS_MAP: Record<string, string> = {
  english: 'foreign',
  eng: 'foreign',
  'історія україни': 'history',
  history_ua: 'history',
  ukr: 'ukrainian',
  mova: 'ukrainian',
  lit: 'literature',
};

/**
 * Strips any `grade_<N>_` or `grade-<N>-` prefix and normalizes subject identifiers into
 * a canonical lowercase subject key (e.g. `grade_5_math` -> `math`).
 */
export function canonicalizeSubjectKey(rawSubjectId?: string): string {
  const raw = String(rawSubjectId || '').trim();
  if (!raw) return 'general';
  const stripped = raw.replace(/^grade[_-]?\d+[_-]/i, '').trim().toLowerCase();
  if (!stripped) return 'general';
  return SUBJECT_ALIAS_MAP[stripped] || stripped;
}

/**
 * Extracts a canonical `grade_<N>` identifier from either an explicit gradeId
 * or a scoped subjectId like `grade_5_foreign`.
 */
export function extractGradeIdFromSubjectRef(
  rawSubjectId?: string,
  explicitGradeId?: string
): string | undefined {
  if (explicitGradeId && String(explicitGradeId).trim()) {
    return normalizeGradeId(explicitGradeId);
  }
  const raw = String(rawSubjectId || '').trim();
  const match = raw.match(SCOPED_SUBJECT_RE);
  if (match) {
    return normalizeGradeId(match[1]);
  }
  return undefined;
}

/**
 * Returns the canonical `(subjectKey, gradeId)` pair together with a scoped
 * `<gradeId>_<subjectKey>` id when `gradeId` is known.
 */
export function canonicalizeSubjectRef(
  rawSubjectId?: string,
  explicitGradeId?: string
): CanonicalSubjectRef {
  const subjectKey = canonicalizeSubjectKey(rawSubjectId);
  const gradeId = extractGradeIdFromSubjectRef(rawSubjectId, explicitGradeId);
  return {
    subjectKey,
    gradeId,
    scopedSubjectId: gradeId ? `${gradeId}_${subjectKey}` : undefined,
  };
}

/**
 * Matches a stored/candidate record against active subject, grade, and category filters,
 * handling both legacy scoped keys (`grade_5_math`) and canonical keys (`math`).
 */
export function matchesSubjectAndGradeFilter(params: {
  candidateSubjectId?: string;
  candidateGradeId?: string;
  subjectIdFilter?: string;
  targetGradeIds?: string[];
  subjectCategoryFilter?: string[];
}): boolean {
  const candRef = canonicalizeSubjectRef(params.candidateSubjectId, params.candidateGradeId);

  if (
    params.targetGradeIds &&
    params.targetGradeIds.length > 0 &&
    candRef.gradeId &&
    !params.targetGradeIds.map((g) => normalizeGradeId(g)).includes(candRef.gradeId)
  ) {
    return false;
  }

  if (params.subjectIdFilter && params.subjectIdFilter !== 'all') {
    const filterRef = canonicalizeSubjectRef(params.subjectIdFilter);
    if (candRef.subjectKey !== filterRef.subjectKey) {
      return false;
    }
    if (filterRef.gradeId && candRef.gradeId && candRef.gradeId !== filterRef.gradeId) {
      return false;
    }
  }

  if (params.subjectCategoryFilter && params.subjectCategoryFilter.length > 0) {
    const normalizedCats = params.subjectCategoryFilter.map((c) => canonicalizeSubjectKey(c));
    if (!normalizedCats.includes(candRef.subjectKey)) {
      return false;
    }
  }

  return true;
}
