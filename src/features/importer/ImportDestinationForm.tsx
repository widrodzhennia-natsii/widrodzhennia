import React from 'react';
import { Chapter, GradeConfig, SubjectConfig } from '../../curriculum/types';

const CATEGORY_DEFAULT_BOOK_TITLES: Record<string, string> = {
  math: 'Математика: Додатковий курс',
  history: 'Історія України: Додатковий курс',
  physics: 'Фізика: Моделювання',
  science: 'Природознавство: Дослідження',
  ukrainian: 'Українська мова та література',
  informatics: 'Інформатика та алгоритми',
  cybersecurity: 'Кібербезпека та цифрова гігієна',
  music: 'Музичне мистецтво: Ритм і слух',
  art: 'Образотворче мистецтво: Колір і перспектива',
};

interface ImportDestinationFormProps {
  availableGrades: GradeConfig[];
  currentGrade: GradeConfig;
  availableChapters: Chapter[];
  selectedGrade: string;
  selectedSubjectCategory: string;
  bookTitle: string;
  authorLabel: string;
  importMode: 'create_new_book' | 'append' | 'extend_lesson';
  targetSubjectId: string;
  targetChapterId: string;
  onChangeGrade: (gradeId: string) => void;
  onChangeSubjectCategory: (cat: string) => void;
  onChangeBookTitle: (title: string) => void;
  onChangeAuthorLabel: (label: string) => void;
  onChangeImportMode: (mode: 'create_new_book' | 'append' | 'extend_lesson') => void;
  onChangeTargetSubjectId: (subjectId: string, firstChapterId: string) => void;
  onChangeTargetChapterId: (chapterId: string) => void;
}

export const ImportDestinationForm: React.FC<ImportDestinationFormProps> = ({
  availableGrades,
  currentGrade,
  availableChapters,
  selectedGrade,
  selectedSubjectCategory,
  bookTitle,
  authorLabel,
  importMode,
  targetSubjectId,
  targetChapterId,
  onChangeGrade,
  onChangeSubjectCategory,
  onChangeBookTitle,
  onChangeAuthorLabel,
  onChangeImportMode,
  onChangeTargetSubjectId,
  onChangeTargetChapterId,
}) => {
  return (
    <div className="p-3 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-[var(--radius-sm)] space-y-2.5">
      <span className="font-extrabold text-[var(--color-primary-dark)] block">
        ⚙️ 1. Куди інтегрувати матеріали:
      </span>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block font-bold text-[var(--color-text)] mb-1">Цільовий Клас (1–12):</label>
          <select
            value={selectedGrade}
            onChange={(e) => onChangeGrade(e.target.value)}
            className="input-field text-xs py-1.5 w-full"
          >
            {availableGrades.map((gr) => (
              <option key={gr.id} value={gr.id}>
                🚪 {gr.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-[var(--color-text)] mb-1">Предметна Категорія:</label>
          <select
            value={selectedSubjectCategory}
            onChange={(e) => {
              const cat = e.target.value;
              onChangeSubjectCategory(cat);
              if (CATEGORY_DEFAULT_BOOK_TITLES[cat]) {
                onChangeBookTitle(CATEGORY_DEFAULT_BOOK_TITLES[cat]);
              }
            }}
            className="input-field text-xs py-1.5 w-full"
          >
            <option value="math">📐 Математика</option>
            <option value="history">📜 Історія</option>
            <option value="physics">⚛️ Фізика</option>
            <option value="science">🌿 Природознавство</option>
            <option value="ukrainian">📖 Українська мова</option>
            <option value="informatics">💻 Інформатика</option>
            <option value="cybersecurity">🛡️ Кібербезпека</option>
            <option value="music">🎵 Музичне мистецтво</option>
            <option value="art">🎨 Образотворче мистецтво</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block font-bold text-[var(--color-text)] mb-1">Назва предмета / книги:</label>
          <input
            type="text"
            value={bookTitle}
            onChange={(e) => onChangeBookTitle(e.target.value)}
            placeholder="Введіть назву..."
            className="input-field text-xs py-1.5 w-full"
          />
        </div>

        <div>
          <label className="block font-bold text-[var(--color-text)] mb-1">Джерело / Автор:</label>
          <select
            value={authorLabel}
            onChange={(e) => onChangeAuthorLabel(e.target.value)}
            className="input-field text-xs py-1.5 w-full"
          >
            <option value="Авторський курс вчителя">👨‍🏫 Авторський курс вчителя</option>
            <option value="Пояснення від батьків">👨‍👩‍👧 Пояснення від батьків</option>
            <option value="Додатковий посібник">📘 Додатковий посібник</option>
            <option value="Імпортований пакет">📦 Імпортований пакет</option>
          </select>
        </div>
      </div>

      <div className="pt-1 space-y-2">
        <label className="block font-bold text-[var(--color-text)]">Спосіб інтеграції:</label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onChangeImportMode('create_new_book')}
            className={`px-3.5 py-2 rounded border-2 font-extrabold text-[11px] uppercase tracking-wide transition-all cursor-pointer ${
              importMode === 'create_new_book'
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)] shadow-sm'
                : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-muted)]'
            }`}
          >
            📚 Новий предмет
          </button>

          <button
            type="button"
            onClick={() => onChangeImportMode('append')}
            className={`px-3.5 py-2 rounded border-2 font-extrabold text-[11px] uppercase tracking-wide transition-all cursor-pointer ${
              importMode === 'append'
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)] shadow-sm'
                : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-muted)]'
            }`}
          >
            ➕ Додати до предмета
          </button>

          <button
            type="button"
            onClick={() => onChangeImportMode('extend_lesson')}
            className={`px-3.5 py-2 rounded border-2 font-extrabold text-[11px] uppercase tracking-wide transition-all cursor-pointer ${
              importMode === 'extend_lesson'
                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)] shadow-sm'
                : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-muted)]'
            }`}
          >
            🔗 Доповнити урок
          </button>
        </div>

        {importMode !== 'create_new_book' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 bg-[var(--color-surface)] p-3 rounded border border-[var(--color-border)]">
            <div>
              <label className="block font-bold text-[11px] text-[var(--color-text)] mb-1">
                Оберіть предмет ({currentGrade.name}):
              </label>
              <select
                value={targetSubjectId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const subj: SubjectConfig | undefined = currentGrade.subjects.find(
                    (s) => s.id === nextId
                  );
                  onChangeTargetSubjectId(nextId, subj?.chapters[0]?.id || '');
                }}
                className="input-field text-xs py-1.5 w-full"
              >
                {currentGrade.subjects.length > 0 ? (
                  currentGrade.subjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.name} ({subj.isCustom ? 'Імпортований' : 'Базовий'})
                    </option>
                  ))
                ) : (
                  <option value="">У цьому класі ще немає предметів</option>
                )}
              </select>
            </div>

            {importMode === 'extend_lesson' && (
              <div>
                <label className="block font-bold text-[11px] text-[var(--color-text)] mb-1">
                  Оберіть урок для доповнення:
                </label>
                <select
                  value={targetChapterId}
                  onChange={(e) => onChangeTargetChapterId(e.target.value)}
                  className="input-field text-xs py-1.5 w-full"
                >
                  {availableChapters.length > 0 ? (
                    availableChapters.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.title}
                      </option>
                    ))
                  ) : (
                    <option value="">Немає уроків у предметі</option>
                  )}
                </select>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
