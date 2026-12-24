import { ContentLoaderService } from '../../../services/contentLoaderService';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import { Chapter, GradeConfig, SubjectConfig } from '../../../curriculum/types';
import { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import { BLOCK_TYPE_TEMPLATES } from '../presets/blockTemplates';

export interface ConfirmDialogFn {
  (opts: {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
  }): Promise<boolean>;
}

export type NotifyFn = (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;

export function saveLessonDraft(params: {
  activeGrade: GradeConfig | undefined;
  activeSubject: SubjectConfig | undefined;
  lessonId: string;
  lessonTitle: string;
  lessonDesc: string;
  lessonStage: string;
  lessonEstimatedMinutes?: number;
  lessonTeacherHook?: string;
  lessonFamilyMission?: string;
  lessonMicroAnchors?: MicroAnchorSpec[];
  lessonAttribution?: ContentAttribution;
  draftBlocks: any[];
  onRefresh: () => void;
  onSelectVolumeAndChapter: (volumeId: string, questId: string) => void;
  notify: NotifyFn;
}): boolean {
  const {
    activeGrade,
    activeSubject,
    lessonId,
    lessonTitle,
    lessonDesc,
    lessonStage,
    lessonEstimatedMinutes,
    lessonTeacherHook,
    lessonFamilyMission,
    lessonMicroAnchors,
    lessonAttribution,
    draftBlocks,
    onRefresh,
    onSelectVolumeAndChapter,
    notify,
  } = params;
  if (!activeSubject || !activeGrade) return false;

  if (activeSubject.isCustom) {
    const ok = ContentLoaderService.upsertChapterInVolume(
      activeSubject.id,
      {
        id: lessonId.trim() || `lesson_${Date.now()}`,
        title: lessonTitle.trim() || 'Навчальний урок',
        description: lessonDesc,
        islandStageName: lessonStage,
        estimatedMinutes: lessonEstimatedMinutes,
        teacherHook: lessonTeacherHook?.trim() || undefined,
        familyMission: lessonFamilyMission?.trim() || undefined,
        microAnchors: lessonMicroAnchors?.length ? lessonMicroAnchors : undefined,
        authorLabel: lessonAttribution?.authorLabel,
        attribution: lessonAttribution,
      },
      draftBlocks
    );
    if (ok) {
      onRefresh();
      notify(`Урок «${lessonTitle}» збережено в курсі «${activeSubject.name}»!`, 'success');
      return true;
    }
    return false;
  }

  const newCourseTitle = `${activeSubject.name} (Авторська версія)`;
  const existingCopy = ContentLoaderService.getStoredCustomVolumes().find(
    (v) =>
      ContentLoaderService.normalizeGradeId(v.gradeId) ===
        ContentLoaderService.normalizeGradeId(activeGrade.id) &&
      v.name.trim().toLowerCase() === newCourseTitle.trim().toLowerCase()
  );

  if (existingCopy) {
    const targetLessonId = lessonId.trim() || `lesson_${Date.now()}`;
    const ok = ContentLoaderService.upsertChapterInVolume(
      existingCopy.id,
      {
        id: targetLessonId,
        title: lessonTitle.trim() || 'Відредагований урок',
        description: lessonDesc || 'Авторський варіант уроку.',
        islandStageName: lessonStage,
        estimatedMinutes: lessonEstimatedMinutes,
        teacherHook: lessonTeacherHook?.trim() || undefined,
        familyMission: lessonFamilyMission?.trim() || undefined,
        microAnchors: lessonMicroAnchors?.length ? lessonMicroAnchors : undefined,
        authorLabel: lessonAttribution?.authorLabel,
        attribution: lessonAttribution,
      },
      draftBlocks
    );
    if (ok) {
      onRefresh();
      onSelectVolumeAndChapter(existingCopy.id, targetLessonId);
      notify(`Зміни збережено в авторській версії «${newCourseTitle}».`, 'success');
      return true;
    }
  }

  const res = ContentLoaderService.registerCustomVolume({
    gradeId: activeGrade.id,
    subjectCategory: activeSubject.subjectCategory || activeSubject.id,
    bookTitle: newCourseTitle,
    authorLabel: 'Авторська редакція',
    description: activeSubject.description,
    iconName: activeSubject.iconName,
    quest: {
      id: lessonId.trim() || `lesson_${Date.now()}`,
      title: lessonTitle.trim() || 'Відредагований урок',
      description: lessonDesc || 'Авторський варіант уроку.',
      islandStageName: lessonStage,
      estimatedMinutes: lessonEstimatedMinutes,
      teacherHook: lessonTeacherHook?.trim() || undefined,
      familyMission: lessonFamilyMission?.trim() || undefined,
      microAnchors: lessonMicroAnchors?.length ? lessonMicroAnchors : undefined,
      authorLabel: lessonAttribution?.authorLabel,
      attribution: lessonAttribution,
      pipeline: draftBlocks,
    },
    mode: 'create_new_book',
  });
  onRefresh();
  onSelectVolumeAndChapter(res.volumeId, res.questId);
  notify(`Створено авторську копію курсу «${newCourseTitle}» зі змінами.`, 'success');
  return true;
}

export function createAuthorCourse(params: {
  activeGrade: GradeConfig | undefined;
  newCourseName: string;
  newCourseCategory: string;
  customSubjectName?: string;
  subjectDomain?: import('../../../core/curriculum/educationSubjectCatalog').EducationDomainId;
  authorLabel?: string;
  attribution?: ContentAttribution;
  description?: string;
  iconName?: string;
  onCreated: (volumeId: string, questId: string) => void;
  notify: NotifyFn;
}) {
  const {
    activeGrade,
    newCourseName,
    newCourseCategory,
    customSubjectName,
    subjectDomain,
    authorLabel,
    attribution,
    description,
    iconName,
    onCreated,
    notify,
  } = params;
  if (!activeGrade || !newCourseName.trim()) return;
  const effectiveCategory =
    newCourseCategory === 'custom'
      ? customSubjectName?.trim() || 'custom'
      : newCourseCategory;
  if (newCourseCategory === 'custom' && !customSubjectName?.trim()) {
    notify('Введіть назву власного предмета.', 'warning');
    return;
  }
  const resolvedAuthorLabel = authorLabel?.trim() || attribution?.authorLabel || 'Авторський курс вчителя';
  const res = ContentLoaderService.registerCustomVolume({
    gradeId: activeGrade.id,
    subjectCategory: effectiveCategory,
    subjectDomain,
    bookTitle: newCourseName.trim(),
    authorLabel: resolvedAuthorLabel,
    attribution: attribution ? { ...attribution, authorLabel: resolvedAuthorLabel } : undefined,
    description: description?.trim() || 'Власний курс, створений у Майстерні уроків.',
    iconName: iconName || undefined,
    quest: {
      id: `lesson_${Date.now()}`,
      title: 'Урок 1. Вступ до теми',
      description: 'Перший урок нового курсу.',
      pipeline: [BLOCK_TYPE_TEMPLATES[2].create(1)],
    },
    mode: 'create_new_book',
  });
  onCreated(res.volumeId, res.questId);
  notify(`Створено курс «${newCourseName.trim()}»!`, 'success');
}

export async function confirmDeleteLesson(params: {
  activeSubject: SubjectConfig | undefined;
  activeChapter: Chapter | undefined;
  confirm: ConfirmDialogFn;
  onDeleted: () => void;
  notify: NotifyFn;
}) {
  const { activeSubject, activeChapter, confirm, onDeleted, notify } = params;
  if (!activeSubject?.isCustom || !activeChapter) return;
  const step1 = await confirm({
    title: 'Видалення уроку (Крок 1 з 2)',
    message: `Ви справді хочете видалити урок «${activeChapter.title}»?`,
    confirmLabel: 'Так, далі',
    cancelLabel: 'Скасувати',
    danger: true,
  });
  if (!step1) return;
  const step2 = await confirm({
    title: 'Остаточне підтвердження (Крок 2 з 2)',
    message: `Цю дію не можна скасувати. Видалити «${activeChapter.title}» назавжди?`,
    confirmLabel: 'Видалити назавжди',
    cancelLabel: 'Залишити',
    danger: true,
  });
  if (!step2) return;
  ContentLoaderService.deleteChapterFromVolume(activeSubject.id, activeChapter.id);
  onDeleted();
  notify(`Урок «${activeChapter.title}» видалено.`, 'success');
}

export async function confirmDeleteCourse(params: {
  activeSubject: SubjectConfig | undefined;
  chaptersCount: number;
  confirm: ConfirmDialogFn;
  onDeleted: () => void;
  notify: NotifyFn;
}) {
  const { activeSubject, chaptersCount, confirm, onDeleted, notify } = params;
  if (!activeSubject?.isCustom) return;
  const step1 = await confirm({
    title: 'Видалення курсу (Крок 1 з 2)',
    message: `Видалити весь курс «${activeSubject.name}» (${chaptersCount} уроків)?`,
    confirmLabel: 'Продовжити',
    cancelLabel: 'Скасувати',
    danger: true,
  });
  if (!step1) return;
  const step2 = await confirm({
    title: 'Підтвердження видалення курсу (Крок 2 з 2)',
    message: `Підтвердьте повне видалення авторського курсу «${activeSubject.name}».`,
    confirmLabel: 'Видалити курс',
    cancelLabel: 'Скасувати',
    danger: true,
  });
  if (!step2) return;
  ContentLoaderService.deleteCustomVolume(activeSubject.id, activeSubject.name);
  onDeleted();
  notify(`Курс «${activeSubject.name}» видалено.`, 'success');
}

export async function confirmResetStudentProgress(params: {
  confirm: ConfirmDialogFn;
  resetProfile: () => void;
  notify: NotifyFn;
}) {
  const { confirm, resetProfile, notify } = params;
  const step1 = await confirm({
    title: 'Скидання прогресу учня (Крок 1 з 2)',
    message: 'Усі бали компетенцій, пройдені уроки та записи щоденника буде очищено.',
    confirmLabel: 'Далі',
    cancelLabel: 'Скасувати',
    danger: true,
  });
  if (!step1) return;
  const step2 = await confirm({
    title: 'Підтвердити скидання (Крок 2 з 2)',
    message: 'Повернути профіль учня до початкового стану?',
    confirmLabel: 'Скинути прогрес',
    cancelLabel: 'Скасувати',
    danger: true,
  });
  if (!step2) return;
  resetProfile();
  notify('Прогрес учня скинуто.', 'info');
}
