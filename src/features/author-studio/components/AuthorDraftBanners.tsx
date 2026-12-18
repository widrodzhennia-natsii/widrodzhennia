import React from 'react';
import { Button } from '../../../components/ui/Button';
import { AuthorLessonDraft, formatDraftTime } from '../../../core/storage/workshopDraftCache';

interface AuthorDraftBannersProps {
  pendingOtherDraft: AuthorLessonDraft | null;
  restoredDraftAt: number | null;
  onRestoreOtherDraft: () => void;
  onDismissOtherDraft: () => void;
  onSaveLesson: () => void;
  onDiscardCurrentDraft: () => void;
}

export const AuthorDraftBanners: React.FC<AuthorDraftBannersProps> = ({
  pendingOtherDraft,
  restoredDraftAt,
  onRestoreOtherDraft,
  onDismissOtherDraft,
  onSaveLesson,
  onDiscardCurrentDraft,
}) => (
  <>
    {pendingOtherDraft && (
      <div className="status-panel status-panel--warning flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold">
          💾 Знайдено незбережену чернетку уроку «{pendingOtherDraft.lessonTitle || 'Урок без назви'}»
          {pendingOtherDraft.updatedAt ? ` (${formatDraftTime(pendingOtherDraft.updatedAt)})` : ''}.
        </span>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="primary" onClick={onRestoreOtherDraft}>
            📂 Відновити чернетку
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onDismissOtherDraft}>
            🗑️ Видалити
          </Button>
        </div>
      </div>
    )}

    {restoredDraftAt && (
      <div className="status-panel status-panel--success flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold">
          💾 Відновлено незбережені зміни чернетки
          {restoredDraftAt ? ` (${formatDraftTime(restoredDraftAt)})` : ''}.
        </span>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="accent" onClick={onSaveLesson}>
            💾 Зберегти в курс
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onDiscardCurrentDraft}>
            ↺ Скинути до збереженого
          </Button>
        </div>
      </div>
    )}
  </>
);
