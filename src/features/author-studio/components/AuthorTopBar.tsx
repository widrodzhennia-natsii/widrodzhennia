import React from 'react';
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
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onExitStudio}>
          ← Повернутися до навчання
        </Button>
        <span className="font-extrabold text-sm text-[var(--primary-dark)]">
          🛠️ Майстерня уроків та вчителя
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={studioTab === 'editor' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => onSetStudioTab('editor')}
        >
          📝 Редактор і прев&apos;ю
        </Button>
        <Button
          type="button"
          variant={studioTab === 'guide' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => onSetStudioTab('guide')}
        >
          📖 Довідник автора
        </Button>
        <Button
          type="button"
          variant={studioTab === 'micro_feed' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => onSetStudioTab('micro_feed')}
        >
          ⚡ Мікроуроки
        </Button>
        {onOpenPromptModal && (
          <Button type="button" variant="primary" size="sm" onClick={onOpenPromptModal}>
            🤖 Промт для ШІ
          </Button>
        )}
        {onOpenDraftLibrary && (
          <Button type="button" variant="outline" size="sm" onClick={onOpenDraftLibrary}>
            🗂️ Чернетки{savedDraftsCount > 0 ? ` (${savedDraftsCount})` : ''}
          </Button>
        )}
        <Button type="button" variant="outline" size="sm" onClick={onOpenImportModal}>
          📥 Імпорт (.yaml / .zip)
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
          📄 Експорт .yaml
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
          📦 Експорт .zip
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onToggleGateSettings}>
          🔐 Захист доступу
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            onLockSession();
            onExitStudio();
            onNotify('Режим автора заблоковано.', 'info');
          }}
        >
          🔒 Заблокувати
        </Button>
      </div>
    </div>
  );
};
