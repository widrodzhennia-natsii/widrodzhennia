import { Chapter, GradeConfig, SubjectConfig } from '../../../curriculum/types';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import { serializeLessonToYaml } from '../../../core/export/course-exporter';
import { AuthorLessonDraft } from '../../../core/storage/workshopDraftCache';
import { BLOCK_TYPE_TEMPLATES } from '../presets/blockTemplates';

export function doesDraftMatchChapter(
  draft: AuthorLessonDraft | null | undefined,
  activeChapter: Chapter | undefined,
  activeGrade: GradeConfig | undefined,
  activeSubject: SubjectConfig | undefined
): boolean {
  if (!draft) return false;
  if (activeChapter) return draft.chapterId === activeChapter.id;
  return (
    draft.chapterId === '' &&
    draft.gradeId === activeGrade?.id &&
    draft.subjectId === activeSubject?.id
  );
}

export function serializeLessonSnapshotToYaml(params: {
  id: string;
  title: string;
  subjectId?: string;
  gradeId?: string;
  description?: string;
  islandStageName?: string;
  estimatedMinutes?: number;
  teacherHook?: string;
  familyMission?: string;
  microAnchors?: MicroAnchorSpec[];
  authorLabel?: string;
  attribution?: ContentAttribution;
  blocks: any[];
}): string {
  return serializeLessonToYaml({
    id: params.id,
    title: params.title,
    subjectId: params.subjectId || 'math',
    gradeId: params.gradeId || 'grade_5',
    description: params.description,
    islandStageName: params.islandStageName || undefined,
    estimatedMinutes: params.estimatedMinutes,
    teacherHook: params.teacherHook || undefined,
    familyMission: params.familyMission || undefined,
    microAnchors: params.microAnchors && params.microAnchors.length > 0 ? params.microAnchors : undefined,
    authorLabel: params.authorLabel,
    attribution: params.attribution,
    blocks: params.blocks,
  });
}

export function createFallbackBlocks(): any[] {
  return [BLOCK_TYPE_TEMPLATES[0].create(1)];
}
