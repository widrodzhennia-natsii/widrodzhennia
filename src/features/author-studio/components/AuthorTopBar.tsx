import React from 'react';
import {
  Archive,
  ArrowLeft,
  BookOpen,
  FileDown,
  FileEdit,
  FolderOpen,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
  Wrench,
  Zap,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { GradeConfig, SubjectConfig } from '../../../curriculum/types';
import { exportCourseToZipDownload, exportLessonYamlDownload } from '../../../core/export/course-exporter';

interface AuthorTopBarProps {
  studioTab: 'editor' | 'guide' | 'micro_feed';
  lessonId: string;
  lessonTitle: string;
  lessonDesc: string;
  lessonStage: string;
  draftBlocks: any[];
  activeGrade: GradeConfig | undefined;
  activeSubject: SubjectConfig | undefined;
  onExitStudio: () => void;
  onSetStudioTab: (tab: 'editor' | 'guide' | 'micro_feed') => void;
  onOpenPromptModal?: () => void;
  onOpenDraftLibrary?: () => void;
  savedDraftsCount?: number;
  onOpenImportModal: () => void;
  onToggleGateSettings: () => void;
  onLockSession: () => void;
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

export const AuthorTopBar: React.FC<AuthorTopBarProps> = ({
  studioTab,
  lessonId,
  lessonTitle,
  lessonDesc,
  lessonStage,
  draftBlocks,
  activeGrade,
  activeSubject,
  onExitStudio,
  onSetStudioTab,
  onOpenPromptModal,
  onOpenDraftLibrary,
  savedDraftsCount = 0,
  onOpenImportModal,
  onToggleGateSettings,
  onLockSession,
  onNotify,
}) => {
  const showContentCluster = Boolean(onOpenPromptModal || onOpenDraftLibrary);

  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
        <Button type="button" variant="outline" size="sm" onClick={onExitStudio}>
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          <span>Повернутися до навчання</span>
        </Button>
        <span className="inline-flex items-center gap-1.5 font-extrabold text-sm text-[var(--primary-dark)] flex-prose-safe">
          <Wrench size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          <span className="truncate">Майстерня уроків та вчителя</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
        {/* Cluster 1: Workspace Mode Tabs */}
        <div
          role="tablist"
          aria-label="Режими майстерні"
          className="flex flex-wrap items-center gap-1.5 p-1 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] min-w-0 max-w-full"
        >
          <Button
            type="button"
            role="tab"
            aria-selected={studioTab === 'editor'}
            variant={studioTab === 'editor' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onSetStudioTab('editor')}
          >
            <FileEdit size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>Редактор і прев&apos;ю</span>
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={studioTab === 'guide'}
            variant={studioTab === 'guide' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onSetStudioTab('guide')}
          >
            <BookOpen size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>Довідник автора</span>
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={studioTab === 'micro_feed'}
            variant={studioTab === 'micro_feed' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onSetStudioTab('micro_feed')}
          >
            <Zap size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>Мікроуроки</span>
          </Button>
        </div>

        {/* Cluster 2: Creation & Drafts */}
        {showContentCluster && (
          <>
            <span className="hidden sm:block h-6 w-px bg-[var(--border)]" aria-hidden="true" />
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full" aria-label="Створення та чернетки">
              {onOpenPromptModal && (
                <Button type="button" variant="primary" size="sm" onClick={onOpenPromptModal}>
                  <Sparkles size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  <span>Промт для ШІ</span>
                </Button>
              )}
              {onOpenDraftLibrary && (
                <Button type="button" variant="outline" size="sm" onClick={onOpenDraftLibrary}>
                  <FolderOpen size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  <span>Чернетки{savedDraftsCount > 0 ? ` (${savedDraftsCount})` : ''}</span>
                </Button>
              )}
            </div>
          </>
        )}

        <span className="hidden sm:block h-6 w-px bg-[var(--border)]" aria-hidden="true" />

        {/* Cluster 3: Import / Export Files */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full" aria-label="Файли та експорт">
          <Button type="button" variant="outline" size="sm" onClick={onOpenImportModal}>
            <Upload size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>Імпорт (.yaml / .zip)</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              exportLessonYamlDownload({
                id: lessonId,
                title: lessonTitle,
                subjectId: activeSubject?.subjectCategory || activeSubject?.id,
                gradeId: activeGrade?.id,
                description: lessonDesc,
                islandStageName: lessonStage,
                blocks: draftBlocks,
              });
              onNotify('Урок експортовано у .yaml!', 'success');
            }}
          >
            <FileDown size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>Експорт .yaml</span>
          </Button>
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => {
              if (activeSubject && activeGrade && exportCourseToZipDownload(activeSubject.id, activeGrade.id)) {
                onNotify(`Пакет курсу «${activeSubject.name}» збережено у .zip!`, 'success');
              }
            }}
          >
            <Archive size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>Експорт .zip</span>
          </Button>
        </div>

        {/* Cluster 4: Access & Security */}
        <div
          className="flex flex-wrap items-center gap-1.5 border-l border-[var(--border)] pl-2 min-w-0 max-w-full"
          aria-label="Доступ та безпека"
        >
          <Button type="button" variant="outline" size="sm" onClick={onToggleGateSettings}>
            <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>Захист доступу</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hover:border-[var(--err-border)] hover:text-[var(--err-text)] focus-visible:border-[var(--err-border)]"
            onClick={() => {
              onLockSession();
              onExitStudio();
              onNotify('Режим автора заблоковано.', 'info');
            }}
          >
            <Lock size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>Заблокувати</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
