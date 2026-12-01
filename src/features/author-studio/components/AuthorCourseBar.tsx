import React from 'react';
import { Button } from '../../../components/ui/Button';
import { Chapter, GradeConfig, SubjectConfig } from '../../../curriculum/types';

interface AuthorCourseBarProps {
  grades: GradeConfig[];
  selectedGradeId: string;
  activeGrade: GradeConfig | undefined;
  activeSubject: SubjectConfig | undefined;
  chapters: Chapter[];
  activeChapter: Chapter | undefined;
  showNewCourseForm: boolean;
  newCourseName: string;
  newCourseCategory: string;
  onSelectGrade: (gradeId: string) => void;
  onSelectSubject: (subjectId: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onToggleNewCourseForm: () => void;
  onNewCourseNameChange: (val: string) => void;
  onNewCourseCategoryChange: (val: string) => void;
  onCreateCourse: (e: React.FormEvent) => void;
  onCreateLesson: () => void;
  onMoveChapter: (idx: number, dir: -1 | 1) => void;
  onDeleteCurrentLesson: () => void;
  onDeleteCurrentCourse: () => void;
}

export const AuthorCourseBar: React.FC<AuthorCourseBarProps> = ({
  grades,
  selectedGradeId,
  activeGrade,
  activeSubject,
  chapters,
  activeChapter,
  showNewCourseForm,
  newCourseName,
  newCourseCategory,
  onSelectGrade,
  onSelectSubject,
  onSelectChapter,
  onToggleNewCourseForm,
  onNewCourseNameChange,
  onNewCourseCategoryChange,
  onCreateCourse,
  onCreateLesson,
  onMoveChapter,
  onDeleteCurrentLesson,
  onDeleteCurrentCourse,
}) => {
  const currentChapterIdx = activeChapter
    ? chapters.findIndex((c) => c.id === activeChapter.id)
    : -1;

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-end gap-3 text-xs">
        <div>
          <label className="block font-bold text-[var(--text-muted)] mb-1">Клас</label>
          <select
            value={selectedGradeId}
            onChange={(e) => onSelectGrade(e.target.value)}
            className="input-field py-1.5 text-xs"
          >
            {grades.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[210px]">
          <label className="block font-bold text-[var(--text-muted)] mb-1">Курс / Предмет</label>
          <select
            value={activeSubject?.id || ''}
            onChange={(e) => onSelectSubject(e.target.value)}
            className="input-field py-1.5 text-xs w-full"
          >
            {(activeGrade?.subjects || []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.iconName || '📘'} {s.name} ({s.isCustom ? 'Авторський' : 'Шаблон'})
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[210px]">
          <label className="block font-bold text-[var(--text-muted)] mb-1">
            Урок ({chapters.length})
          </label>
          <select
            value={activeChapter?.id || ''}
            onChange={(e) => onSelectChapter(e.target.value)}
            className="input-field py-1.5 text-xs w-full"
          >
            {chapters.map((c, idx) => (
              <option key={c.id} value={c.id}>
                {idx + 1}. {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={onToggleNewCourseForm}>
            + Новий курс
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onCreateLesson}>
            + Новий урок
          </Button>
          {activeSubject?.isCustom && activeChapter && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentChapterIdx <= 0}
                onClick={() => onMoveChapter(currentChapterIdx, -1)}
                title="Перемістити урок раніше"
              >
                ⬆️
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentChapterIdx >= chapters.length - 1}
                onClick={() => onMoveChapter(currentChapterIdx, 1)}
                title="Перемістити урок пізніше"
              >
                ⬇️
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onDeleteCurrentLesson}>
                🗑️ Урок
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onDeleteCurrentCourse}>
                🗑️ Курс
              </Button>
            </>
          )}
        </div>
      </div>

      {showNewCourseForm && (
        <form
          onSubmit={onCreateCourse}
          className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] flex flex-wrap items-end gap-2 text-xs"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block font-bold mb-1">Назва нового курсу:</label>
            <input
              type="text"
              value={newCourseName}
              onChange={(e) => onNewCourseNameChange(e.target.value)}
              className="input-field py-1.5 text-xs w-full"
              required
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Предмет:</label>
            <select
              value={newCourseCategory}
              onChange={(e) => onNewCourseCategoryChange(e.target.value)}
              className="input-field py-1.5 text-xs"
            >
              <option value="ukrainian">📖 Українська мова</option>
              <option value="math">📐 Математика</option>
              <option value="informatics">💻 Інформатика</option>
              <option value="cybersecurity">🛡️ Кібербезпека</option>
              <option value="physics">⚛️ Фізика</option>
              <option value="science">🌿 Природознавство</option>
              <option value="history">📜 Історія</option>
              <option value="music">🎵 Музичне мистецтво</option>
              <option value="art">🎨 Образотворче мистецтво</option>
            </select>
          </div>
          <Button type="submit" variant="primary" size="sm">
            Створити курс
          </Button>
        </form>
      )}
    </div>
  );
};
