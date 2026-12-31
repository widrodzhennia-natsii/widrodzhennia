import React, { useEffect, useMemo, useSyncExternalStore } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { useThemeStore } from '../../core/state/useThemeStore';
import { resolveEffectiveDualCoding, useComfortStore } from '../../core/state/useComfortStore';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useRovingTabIndex } from '../../hooks/useRovingTabIndex';
import { useResponsiveGridColumns } from '../../hooks/useResponsiveGridColumns';
import { QuickToolsStrip } from './QuickToolsStrip';

interface ClassDoorsHallProps {
  studentName: string;
  onOpenDoor: (gradeId: string) => void;
  onOpenProfile: () => void;
  onResumeLastLesson?: (gradeId: string, subjectId: string, chapterIndex: number) => void | Promise<void>;
}

interface ResumeLessonTarget {
  gradeId: string;
  subjectId: string;
  subjectName: string;
  chapterIndex: number;
  chapterTitle: string;
  stepNumber: number;
}

export const ClassDoorsHall: React.FC<ClassDoorsHallProps> = ({
  studentName,
  onOpenDoor,
  onOpenProfile,
  onResumeLastLesson,
}) => {
  const catalogVersion = useSyncExternalStore(
    ContentLoaderService.subscribeCatalogVersion,
    ContentLoaderService.getCatalogVersion
  );
  void catalogVersion;

  const profile = useProfileStore((s) => s.profile);
  const themeMode = useThemeStore((s) => s.themeMode);
  const { cvdMode, highContrast, dualCodingMode } = useComfortStore();
  const isDualActive = resolveEffectiveDualCoding({
    theme: themeMode,
    cvdMode,
    highContrast,
    dualCodingMode,
  });

  const preferredGradeId = ContentLoaderService.normalizeGradeId(profile.currentGrade);

  useEffect(() => {
    if (profile.selectedSubjectId && !ContentLoaderService.isGradeContentLoaded(preferredGradeId)) {
      void ContentLoaderService.loadGradeContent(preferredGradeId);
    }
  }, [preferredGradeId, profile.selectedSubjectId]);

  const grades = ContentLoaderService.getGrades();

  const resumeTarget = useMemo<ResumeLessonTarget | null>(() => {
    if (!onResumeLastLesson) return null;
    const completedSet = new Set(profile.completedQuestIds || []);
    const startedSet = new Set(profile.startedQuestIds || []);

    const tryResolveFromSubject = (
      gradeId: string,
      subjectId: string
    ): ResumeLessonTarget | null => {
      const subject = ContentLoaderService.getSubjectById(subjectId, gradeId);
      if (!subject || !subject.chapters || subject.chapters.length === 0) return null;
      const progress = profile.chapterProgressBySubject?.[subject.id] ||
        profile.chapterProgressBySubject?.[subjectId];
      const idx = Math.max(
        0,
        Math.min(progress?.currentChapterIndex ?? 0, subject.chapters.length - 1)
      );
      const candidate = subject.chapters[idx];
      if (!candidate) return null;

      const isStarted = startedSet.has(candidate.id) || Boolean(profile.questProgressMap?.[candidate.id]);
      const isCompleted = completedSet.has(candidate.id);
      if (isCompleted && startedSet.size > 0) {
        const unfinishedIdx = subject.chapters.findIndex(
          (ch) => startedSet.has(ch.id) && !completedSet.has(ch.id)
        );
        if (unfinishedIdx !== -1) {
          const ch = subject.chapters[unfinishedIdx];
          const rec = profile.questProgressMap?.[ch.id];
          return {
            gradeId: subject.gradeId || gradeId,
            subjectId: subject.id,
            subjectName: subject.name,
            chapterIndex: unfinishedIdx,
            chapterTitle: ch.title,
            stepNumber: rec ? rec.lastStepIndex + 1 : 1,
          };
        }
        return null;
      }

      if (isStarted || !isCompleted) {
        const rec = profile.questProgressMap?.[candidate.id];
        return {
          gradeId: subject.gradeId || gradeId,
          subjectId: subject.id,
          subjectName: subject.name,
          chapterIndex: idx,
          chapterTitle: candidate.title,
          stepNumber: rec ? rec.lastStepIndex + 1 : (progress?.currentTaskIndex ?? 0) + 1,
        };
      }
      return null;
    };

    if (profile.selectedSubjectId) {
      const fromSelected = tryResolveFromSubject(preferredGradeId, profile.selectedSubjectId);
      if (fromSelected) return fromSelected;
    }

    for (const [subjId] of Object.entries(profile.chapterProgressBySubject || {})) {
      const resolved = tryResolveFromSubject(preferredGradeId, subjId);
      if (resolved) return resolved;
    }

    for (const grade of grades) {
      for (const subject of grade.subjects) {
        const unfinishedIdx = subject.chapters.findIndex(
          (ch) => startedSet.has(ch.id) && !completedSet.has(ch.id)
        );
        if (unfinishedIdx !== -1) {
          const ch = subject.chapters[unfinishedIdx];
          const rec = profile.questProgressMap?.[ch.id];
          return {
            gradeId: grade.id,
            subjectId: subject.id,
            subjectName: subject.name,
            chapterIndex: unfinishedIdx,
            chapterTitle: ch.title,
            stepNumber: rec ? rec.lastStepIndex + 1 : 1,
          };
        }
      }
    }

    return null;
  }, [
    grades,
    onResumeLastLesson,
    preferredGradeId,
    profile.chapterProgressBySubject,
    profile.completedQuestIds,
    profile.questProgressMap,
    profile.selectedSubjectId,
    profile.startedQuestIds,
  ]);

  const { gridRef, columns } = useResponsiveGridColumns<HTMLDivElement>();
  const { getItemProps } = useRovingTabIndex({
    itemCount: grades.length,
    columns,
    loop: true,
  });

  return (
    <div className="space-y-5 max-w-[1120px] w-full min-w-0 mx-auto py-2">
      <div
        className="text-[var(--accent-text)] p-4 sm:p-5 rounded-[var(--radius-lg)] shadow-sm flex flex-wrap items-center justify-between gap-3 border border-[var(--border)] min-w-0 max-w-full overflow-hidden"
        style={{ background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)' }}
      >
        <div className="space-y-1 text-center sm:text-left flex-prose-safe">
          <h1 className="text-xl sm:text-2xl lg:text-[1.75rem] font-extrabold tracking-tight leading-tight break-words">
            Вітаємо, {studentName}!
          </h1>
          <p className="text-xs sm:text-sm opacity-90 max-w-2xl mx-auto sm:mx-0 leading-snug">
            Оберіть клас (1–12), щоб переглянути предмети, або продовжуйте розпочату тему:
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 w-full sm:w-auto min-w-0 max-w-full">
          {resumeTarget && onResumeLastLesson && (
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                void onResumeLastLesson(
                  resumeTarget.gradeId,
                  resumeTarget.subjectId,
                  resumeTarget.chapterIndex
                )
              }
              title={`${resumeTarget.subjectName} · ${resumeTarget.chapterTitle}`}
              className="font-extrabold text-xs px-3.5 py-2 max-w-full border border-[var(--surface)] shadow-xs"
            >
              <span className="truncate max-w-[240px] sm:max-w-[300px]">
                ▶ Продовжити: {resumeTarget.chapterTitle}
                {resumeTarget.stepNumber > 1 ? ` (крок ${resumeTarget.stepNumber})` : ''}
              </span>
            </Button>
          )}
          <Button
            variant="accent"
            onClick={onOpenProfile}
            size="sm"
            className="font-bold text-xs px-3.5 py-2"
          >
            👤 Мій Профіль
          </Button>
        </div>
      </div>

      <Card title="🚪 Двері Класів (1–12)">
        <div ref={gridRef} className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 mt-1">
          {grades.map((grade, idx) => {
            const chaptersCount = grade.subjects.reduce(
              (sum, s) => sum + Math.max(s.chapters?.length || 0, s.plannedChapterCount || 0),
              0
            );
            const hasSubjects = grade.subjects.length > 0;

            return (
              <button
                key={grade.id}
                type="button"
                {...getItemProps(idx)}
                onClick={() => onOpenDoor(grade.id)}
                className="door-card flex flex-col items-center justify-between gap-2 p-3.5 min-h-[148px] w-full text-center"
                style={{
                  borderColor: grade.isAvailable
                    ? 'var(--ok-border)'
                    : grade.hasPartialMaterials
                    ? 'var(--warn-border)'
                    : 'var(--border)',
                  backgroundColor: grade.isAvailable
                    ? 'var(--ok-bg)'
                    : grade.hasPartialMaterials
                    ? 'var(--warn-bg)'
                    : 'var(--surface)',
                }}
              >
                <div className="text-2xl" aria-hidden="true">🚪</div>

                <div className="text-center">
                  <span className="text-2xl font-black font-mono text-[var(--primary-dark)] block leading-none">
                    {grade.gradeNumber}
                  </span>
                  <span className="text-[0.6875rem] font-extrabold text-[var(--text)] block mt-0.5">
                    клас
                  </span>
                </div>

                {grade.isAvailable ? (
                  <span
                    className="text-[0.625rem] font-extrabold px-2 py-0.5 rounded-[var(--radius-sm)] border text-center max-w-full break-words leading-snug"
                    style={{
                      color: 'var(--ok-text)',
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--ok-border)',
                    }}
                  >
                    {isDualActive ? '✓ ' : ''}
                    {grade.subjects.length} предм. · {chaptersCount} тем
                  </span>
                ) : grade.hasPartialMaterials || hasSubjects ? (
                  <span
                    className="text-[0.625rem] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border text-center max-w-full break-words leading-snug"
                    style={{
                      color: 'var(--warn-text)',
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--warn-border)',
                    }}
                  >
                    {isDualActive ? '◐ ' : ''}Неповні матеріали
                  </span>
                ) : (
                  <span
                    className="text-[0.625rem] font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border text-center max-w-full break-words leading-snug"
                    style={{
                      color: 'var(--text)',
                      backgroundColor: 'var(--surface-alt)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    {isDualActive ? '○ ' : ''}Матеріали відсутні
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Card>

      <section
        aria-label="Творчість, симулятори та інструменти"
        className="card p-3.5 sm:p-4 space-y-2.5 min-w-0 max-w-full"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-[var(--primary-dark)]">
            Інструменти та вільна творчість
          </h2>
          <span className="text-[11px] text-[var(--text-muted)]">
            Доступні без прив’язки до класу
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <QuickToolsStrip
            surface="doors"
            useShortLabels
            buttonClassName="font-bold text-xs bg-[var(--surface)] text-[var(--text)] px-3 py-2"
          />
        </div>
      </section>
    </div>
  );
};
