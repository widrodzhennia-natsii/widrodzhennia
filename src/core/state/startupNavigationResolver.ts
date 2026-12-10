import { StudentProfile } from '../contracts/profile.contract';
import { ActiveView } from '../../app/appTypes';

export interface InitialNavigationResolution {
  activeView: Extract<ActiveView, 'doors' | 'bookshelf'>;
  selectedGradeId: string;
}

export function resolveGradeIdFromNumber(gradeNumber?: number | null): string {
  const safeNum = Number.isFinite(Number(gradeNumber))
    ? Math.max(1, Math.min(12, Math.round(Number(gradeNumber))))
    : 5;
  return `grade_${safeNum}`;
}

export function hasRegularClassActivity(profile: Partial<StudentProfile> | null | undefined): boolean {
  if (!profile) return false;
  if (Array.isArray(profile.startedQuestIds) && profile.startedQuestIds.length > 0) return true;
  if (Array.isArray(profile.completedQuestIds) && profile.completedQuestIds.length > 0) return true;
  if (Array.isArray(profile.completedTaskIds) && profile.completedTaskIds.length > 0) return true;
  if (typeof profile.selectedSubjectId === 'string' && profile.selectedSubjectId.trim().length > 0) {
    return true;
  }
  if (
    profile.chapterProgressBySubject &&
    Object.keys(profile.chapterProgressBySubject).length > 0
  ) {
    return true;
  }
  return false;
}

/**
 * When a learner has an active grade and regular study activity,
 * opens straight into that class's bookshelf while keeping Class Doors one click away.
 */
export function resolveInitialNavigation(
  profile: Partial<StudentProfile> | null | undefined
): InitialNavigationResolution {
  const selectedGradeId = resolveGradeIdFromNumber(profile?.currentGrade);
  const activeView = hasRegularClassActivity(profile) ? 'bookshelf' : 'doors';
  return { activeView, selectedGradeId };
}
