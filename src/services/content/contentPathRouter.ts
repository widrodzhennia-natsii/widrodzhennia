import { ParsedContentPath } from './contentTypes';

/**
 * Normalize grade IDs across formats ('grade_1'..'grade_12', 'grade-05', '5', 5)
 */
export function normalizeGradeId(gradeId?: string | number): string {
  if (!gradeId) return 'grade_5';
  const str = String(gradeId).toLowerCase();
  const numMatch = str.match(/\d+/);
  if (numMatch) {
    const n = Number(numMatch[0]);
    if (n >= 1 && n <= 12) {
      return `grade_${n}`;
    }
  }
  return 'grade_5';
}

export function extractGradeNumber(gradeId: string): number {
  const m = gradeId.match(/\d+/);
  const n = m ? Number(m[0]) : 5;
  return n >= 1 && n <= 12 ? n : 5;
}

/**
 * Parses `/content/...` into isolated contours:
 * - `developmental` (`/content/developmental/<track>/...`)
 * - `life_cartridge` (`/content/life-cartridges/<domain>/...`)
 * - `curriculum` (`/content/grades/grade-XX/subjects/<subjectId>/...`)
 */
export function parseContentPath(filePath: string): ParsedContentPath {
  const normalized = filePath.replace(/\\/g, '/').toLowerCase();

  if (normalized.includes('/developmental/')) {
    const devMatch = normalized.match(/\/developmental\/([^/]+)\//);
    return {
      contour: 'developmental',
      gradeId: 'developmental',
      subjectId: devMatch ? devMatch[1] : 'general_dev',
      categoryKey: devMatch ? devMatch[1] : 'general_dev',
      kind: 'chapter',
    };
  }

  if (normalized.includes('/life-cartridges/')) {
    const lifeMatch = normalized.match(/\/life-cartridges\/([^/]+)\//);
    return {
      contour: 'life_cartridge',
      gradeId: 'life_cartridges',
      subjectId: lifeMatch ? lifeMatch[1] : 'general_life',
      categoryKey: lifeMatch ? lifeMatch[1] : 'general_life',
      kind: 'chapter',
    };
  }

  const gradeMatch = normalized.match(/\/grades\/([^/]+)\//);
  const subjectMatch = normalized.match(/\/subjects\/([^/]+)\//);

  const gradeId = normalizeGradeId(gradeMatch ? gradeMatch[1] : 'grade-05');
  const subjectId = subjectMatch ? subjectMatch[1] : 'general';

  if (normalized.endsWith('/map.yaml') || normalized.endsWith('/map.yml')) {
    return { contour: 'curriculum', gradeId, subjectId, categoryKey: subjectId, kind: 'map' };
  }
  if (normalized.endsWith('/subject.yaml') || normalized.endsWith('/subject.yml')) {
    return { contour: 'curriculum', gradeId, subjectId, categoryKey: subjectId, kind: 'subject' };
  }
  if (normalized.includes('/blueprints/')) {
    return { contour: 'curriculum', gradeId, subjectId, categoryKey: subjectId, kind: 'blueprint' };
  }
  if (normalized.includes('/characters/') || normalized.endsWith('characters.yaml')) {
    return { contour: 'curriculum', gradeId, subjectId, categoryKey: subjectId, kind: 'character' };
  }
  if (normalized.includes('/question-bank/')) {
    return { contour: 'curriculum', gradeId: 'question_bank', subjectId: 'question_bank', categoryKey: 'question_bank', kind: 'other' };
  }
  if (normalized.includes('/chapters/') || (!normalized.includes('/registry.yaml') && !normalized.includes('/manifest.'))) {
    return { contour: 'curriculum', gradeId, subjectId, categoryKey: subjectId, kind: 'chapter' };
  }
  return { contour: 'curriculum', gradeId, subjectId, categoryKey: subjectId, kind: 'other' };
}
