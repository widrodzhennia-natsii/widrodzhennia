import React, { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  CustomMicroSlide,
  MicroFeedCategoryId,
  MicroIllustrationId,
} from '../../core/contracts/microFeed.contract';
import { MICRO_FEED_CATEGORIES } from '../../core/pedagogy/microFeedPresets';
import { customSlideToMicroFrame } from '../../core/pedagogy/microFeedDeckBuilder';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import { ContentLoaderService } from '../../services/contentLoaderService';
import {
  resolveDisplayChapterTitle,
  resolveDisplayGradeLabel,
  resolveDisplaySubjectTitle,
} from '../../core/pedagogy/microFeedDisplayLabels';

const ILLUSTRATION_OPTIONS: Array<{ id: MicroIllustrationId | ''; label: string }> = [
  { id: 'bird_cafe', label: '🐦 Сизий ПТаХ у КаФе (асоціація)' },
  { id: 'fraction_pie', label: '🥧 Кругова діаграма дробу' },
  { id: 'olga_scroll', label: '📜 Історичні блоки (Ольга)' },
  { id: 'leaf_sun', label: '🌿 Сонце і листок (фотосинтез)' },
  { id: 'ski_pressure', label: '⛷️ Площа і тиск (лижі)' },
  { id: '', label: 'Без ілюстрації (тільки текст / формула)' },
];

export const CustomMicroSlideEditor: React.FC = () => {
  const { customSlides, addCustomSlide, updateCustomSlide, deleteCustomSlide, requestOpenFeed } =
    useMicroFeedStore();
  const activeGradeId = useSessionStore((s) => s.selectedGradeId);

  const grades = ContentLoaderService.getGrades();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [gradeId, setGradeId] = useState<string>(activeGradeId || 'grade_5');
  const [subjectId, setSubjectId] = useState<string>('');
  const [chapterId, setChapterId] = useState<string>('');
  const [category, setCategory] = useState<MicroFeedCategoryId>('custom_topic');
  const [illustrationKind, setIllustrationKind] = useState<MicroIllustrationId | ''>('bird_cafe');
  const [title, setTitle] = useState('');
  const [associativeHook, setAssociativeHook] = useState('');
  const [explanation, setExplanation] = useState('');
  const [formulaText, setFormulaText] = useState('');
  const [withCheck, setWithCheck] = useState(true);
  const [question, setQuestion] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [correctIndex, setCorrectIndex] = useState<number>(0);
  const [checkExplanation, setCheckExplanation] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [, setLoadedVersion] = useState(0);

  useEffect(() => {
    void ContentLoaderService.loadGradeContent(gradeId).then(() => {
      setLoadedVersion((v) => v + 1);
    });
  }, [gradeId]);

  const gradeObj = grades.find((g) => g.id === gradeId);
  const subjects = gradeObj?.subjects || [];
  const selectedSubject = subjects.find((s) => s.id === subjectId);
  const chapters = selectedSubject?.chapters || [];
  const selectedChapter = chapters.find((c) => c.id === chapterId);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setAssociativeHook('');
    setExplanation('');
    setFormulaText('');
    setQuestion('');
    setOptionA('');
    setOptionB('');
    setCorrectIndex(0);
    setCheckExplanation('');
  };

  const applySampleTemplate = () => {
    setEditingId(null);
    setIllustrationKind('bird_cafe');
    setTitle('Сизий ПТаХ у КаФе (мій слайд)');
    setAssociativeHook(
      'У затишному КаФе сів Сизий ПТаХ. Приголосні К, Ф, П, Т, Х завжди кличуть префікс С-!'
    );
    setExplanation(
      'Перед літерами К, П, Т, Ф, Х пишемо С- (спитати, сфотографувати). Перед усіма іншими — З- (зробити).'
    );
    setFormulaText('');
    setWithCheck(true);
    setQuestion('Який префікс оберемо в слові «(_)казати»?');
    setOptionA('С- (бо «к» є у фразі КаФе ПТаХ)');
    setOptionB('З- (бо дзвінкий звук)');
    setCorrectIndex(0);
    setCheckExplanation('Літера «К» є в КаФе ПТаХ — отже пишемо «сказати»!');
    setStatusMsg('Взірець заповнено — змініть деталі під ваш урок або збережіть.');
  };

  const handleLoadForEdit = (slide: CustomMicroSlide) => {
    setEditingId(slide.id);
    setGradeId(slide.gradeId);
    setSubjectId(slide.subjectId || '');
    setChapterId(slide.chapterId || '');
    setCategory(slide.category || 'custom_topic');
    setIllustrationKind(slide.illustrationKind || '');
    setTitle(slide.title);
    setAssociativeHook(slide.associativeHook);
    setExplanation(slide.explanation);
    setFormulaText(slide.formulaText || '');
    if (slide.miniCheck?.question) {
      setWithCheck(true);
      setQuestion(slide.miniCheck.question);
      setOptionA(slide.miniCheck.options?.[0] || '');
      setOptionB(slide.miniCheck.options?.[1] || '');
      setCorrectIndex(slide.miniCheck.correctIndex ?? 0);
      setCheckExplanation(slide.miniCheck.explanation || '');
    } else {
      setWithCheck(false);
    }
    setStatusMsg(null);
  };

  const handleSave = () => {
    if (!title.trim() || !associativeHook.trim()) {
      setStatusMsg('Заповніть принаймні заголовок слайда та асоціативний гачок.');
      return;
    }

    const payload = {
      gradeId,
      gradeLabel: gradeObj?.name || `${gradeId.replace(/\D+/g, '') || '5'} клас`,
      subjectId: subjectId || undefined,
      subjectTitle: selectedSubject?.name || 'Власний слайд',
      chapterId: chapterId || undefined,
      chapterTitle: selectedChapter?.title || title.trim(),
      category,
      title: title.trim(),
      associativeHook: associativeHook.trim(),
      explanation: explanation.trim() || associativeHook.trim(),
      formulaText: formulaText.trim() || undefined,
      illustrationKind: illustrationKind || undefined,
      estimatedSec: 25,
      miniCheck:
        withCheck && question.trim() && optionA.trim() && optionB.trim()
          ? {
              question: question.trim(),
              options: [optionA.trim(), optionB.trim()],
              correctIndex,
              explanation: checkExplanation.trim() || explanation.trim() || associativeHook.trim(),
            }
          : undefined,
    };

    if (editingId) {
      updateCustomSlide(editingId, payload);
      setStatusMsg('Власний слайд оновлено!');
    } else {
      addCustomSlide(payload);
      setStatusMsg('Слайд збережено — він автоматично потрапить до вашої стрічки!');
    }
    resetForm();
  };

  const handlePreviewSlide = (slide: CustomMicroSlide) => {
    requestOpenFeed({
      customFrames: [customSlideToMicroFrame(slide, 0)],
      previewLabel: `Власний слайд: ${slide.title}`,
    });
  };

  const handlePreviewAllCustom = () => {
    if (customSlides.length === 0) return;
    requestOpenFeed({
      customFrames: customSlides.map((s, idx) => customSlideToMicroFrame(s, idx)),
      previewLabel: `Мої власні слайди (${customSlides.length})`,
    });
  };

  return (
    <div className="space-y-4 text-sm text-[var(--text)] min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
        <p className="flex-prose-safe text-xs text-[var(--text-muted)] leading-relaxed">
          Створюйте власні наочні слайди під конкретні уроки (з ілюстрацією, асоціацією та
          міні-перевіркою прямо на картці). Вони зберігаються у вашому профілі та бекапі.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={applySampleTemplate}>
          ✨ Взірець «Сизий ПТаХ»
        </Button>
      </div>

      {statusMsg && <div className="status-panel status-panel--success text-xs">{statusMsg}</div>}

      {/* Form card */}
      <div className="surface-subtle rounded-[var(--radius-sm)] p-3 space-y-2.5 min-w-0 max-w-full">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="text-xs font-bold space-y-1">
            <span>Клас:</span>
            <select
              value={gradeId}
              onChange={(e) => {
                setGradeId(e.target.value);
                setSubjectId('');
                setChapterId('');
              }}
              className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
            >
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-bold space-y-1">
            <span>Предмет:</span>
            <select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setChapterId('');
              }}
              className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
            >
              <option value="">Загальний / будь-який</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-bold space-y-1">
            <span>Урок (тема):</span>
            <select
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              disabled={chapters.length === 0}
              className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
            >
              <option value="">Без прив’язки до глави</option>
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="block text-xs font-bold space-y-1">
            <span>Візуальна ілюстрація на картці:</span>
            <select
              value={illustrationKind}
              onChange={(e) => setIllustrationKind(e.target.value as MicroIllustrationId | '')}
              className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
            >
              {ILLUSTRATION_OPTIONS.map((opt) => (
                <option key={opt.id || 'none'} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold space-y-1">
            <span>Категорія:</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MicroFeedCategoryId)}
              className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
            >
              {MICRO_FEED_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Заголовок слайда (наприклад: Сизий ПТаХ у КаФе)"
          className="w-full px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[15px] font-bold"
        />

        <textarea
          rows={2}
          value={associativeHook}
          onChange={(e) => setAssociativeHook(e.target.value)}
          placeholder="Асоціативний образ або яскравий гачок для запам’ятовування…"
          className="w-full px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[15px]"
        />

        <textarea
          rows={2}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          placeholder="Стисле пояснення правила чи висновку…"
          className="w-full px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[15px]"
        />

        <input
          type="text"
          value={formulaText}
          onChange={(e) => setFormulaText(e.target.value)}
          placeholder="Формула LaTeX (необов’язково, напр. p = \\frac{F}{S})"
          className="w-full px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
        />

        <div className="pt-1 space-y-2">
          <Button
            type="button"
            variant={withCheck ? 'accent' : 'outline'}
            size="sm"
            onClick={() => setWithCheck((v) => !v)}
          >
            {withCheck ? '✓ Інтерактивна перевірка увімкнена' : '+ Додати перевірку на слайд'}
          </Button>

          {withCheck && (
            <div className="space-y-2 p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Запитання для перевірки (1 рядок)"
                className="w-full px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-sm font-bold"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={optionA}
                  onChange={(e) => setOptionA(e.target.value)}
                  placeholder="Варіант 1"
                  className="w-full px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-sm"
                />
                <input
                  type="text"
                  value={optionB}
                  onChange={(e) => setOptionB(e.target.value)}
                  placeholder="Варіант 2"
                  className="w-full px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs min-w-0 max-w-full">
                <span className="font-bold">Правильний варіант:</span>
                <Button
                  type="button"
                  size="sm"
                  variant={correctIndex === 0 ? 'primary' : 'outline'}
                  onClick={() => setCorrectIndex(0)}
                >
                  Варіант 1
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={correctIndex === 1 ? 'primary' : 'outline'}
                  onClick={() => setCorrectIndex(1)}
                >
                  Варіант 2
                </Button>
              </div>
              <input
                type="text"
                value={checkExplanation}
                onChange={(e) => setCheckExplanation(e.target.value)}
                placeholder="Пояснення після відповіді"
                className="w-full px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-sm"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-between gap-2 pt-1 min-w-0 max-w-full">
          {editingId ? (
            <Button type="button" variant="outline" size="sm" onClick={resetForm}>
              Скасувати редагування
            </Button>
          ) : (
            <span />
          )}
          <Button type="button" variant="primary" size="sm" onClick={handleSave}>
            {editingId ? '💾 Оновити слайд' : '💾 Зберегти власний слайд'}
          </Button>
        </div>
      </div>

      {/* Saved Custom Slides List */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div className="text-xs font-extrabold text-[var(--primary-dark)]">
            Збережені власні слайди ({customSlides.length}):
          </div>
          {customSlides.length > 0 && (
            <Button type="button" variant="accent" size="sm" onClick={handlePreviewAllCustom}>
              ▶ Переглянути мої слайди
            </Button>
          )}
        </div>

        {customSlides.length === 0 ? (
          <div className="status-panel status-panel--neutral text-xs">
            Поки що власних слайдів немає. Натисніть «✨ Взірець «Сизий ПТаХ»», щоб побачити формат і
            адаптувати його під потрібний урок.
          </div>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {customSlides.map((slide) => (
              <div
                key={slide.id}
                className="surface-subtle rounded-[var(--radius-sm)] p-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full"
              >
                <div className="flex-prose-safe min-w-0">
                  <div className="text-sm font-extrabold truncate">{slide.title}</div>
                  <div className="text-xs text-[var(--text-muted)] truncate">
                    {resolveDisplayGradeLabel(slide.gradeId, slide.gradeLabel)} ·{' '}
                    {resolveDisplaySubjectTitle(slide.subjectId, slide.subjectTitle)} ·{' '}
                    {resolveDisplayChapterTitle(slide.chapterId, slide.chapterTitle, slide.title)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handlePreviewSlide(slide)}
                  >
                    ▶
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleLoadForEdit(slide)}
                  >
                    ✏️
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => deleteCustomSlide(slide.id)}
                  >
                    🗑️
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
