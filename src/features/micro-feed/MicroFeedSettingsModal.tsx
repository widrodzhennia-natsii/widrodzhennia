import React, { useEffect, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
  MicroExportResolutionScale,
  MicroFeedContentSourceMode,
  MicroFeedFocusMode,
  MicroFeedLaunchMode,
  MicroFeedTopicOrderMode,
} from '../../core/contracts/microFeed.contract';
import type { BlockRoleTag } from '../../core/contracts/campaign.contract';
import { BLOCK_ROLE_LABELS } from '../story-player/blocks/blockCapabilities';
import {
  BUILTIN_MICRO_FEED_PRESETS,
  MICRO_FEED_CATEGORIES,
} from '../../core/pedagogy/microFeedPresets';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { CustomMicroSlideEditor } from './CustomMicroSlideEditor';
import { MicroPacksAndDictionaryPanel } from './MicroPacksAndDictionaryPanel';

const EXPORT_RESOLUTION_OPTIONS: Array<{ id: MicroExportResolutionScale; label: string }> = [
  { id: 'compact', label: 'Компактний (540p · швидкий GIF)' },
  { id: 'standard', label: 'Збалансований (720p HD)' },
  { id: 'hd', label: 'Високий (1080p Full HD)' },
];

const FOCUS_OPTIONS: Array<{ id: MicroFeedFocusMode; label: string }> = [
  { id: 'balanced', label: 'Збалансовано (Якорі + FSRS)' },
  { id: 'new_systemic', label: 'Нові теми (системно)' },
  { id: 'fsrs_review', label: 'Повторення FSRS' },
  { id: 'anchors_only', label: 'Лише візуальні якорі' },
];

const TOPIC_ORDER_OPTIONS: Array<{ id: MicroFeedTopicOrderMode; label: string }> = [
  { id: 'mixed_topics', label: 'Різні теми по черзі (живий мікс)' },
  { id: 'single_topic_chain', label: 'Одна тема послідовно (ланцюжок)' },
  { id: 'selected_topic', label: 'Обрати конкретний предмет / урок особисто' },
];

const SOURCE_OPTIONS: Array<{ id: MicroFeedContentSourceMode; label: string }> = [
  { id: 'all', label: 'Усі джерела (Власні + Уроки + Зернята)' },
  { id: 'custom_and_seeds', label: 'Власні + Опорні картки (без сценаріїв)' },
  { id: 'scenarios_and_custom', label: 'Уроки + Власні слайди' },
  { id: 'custom_only', label: 'Лише мої власні слайди' },
];

const LAUNCH_OPTIONS: Array<{ id: MicroFeedLaunchMode; label: string }> = [
  { id: 'manual_only', label: 'Тільки вручну з іконки [⚡] на панелі' },
  { id: 'auto_on_app_launch', label: 'Автоматично при відкритті / повторному вході' },
];

export const MicroFeedSettingsModal: React.FC = () => {
  const {
    isSettingsOpen,
    settingsInitialTab,
    launchMode,
    cardsPerLaunchSession,
    gradeSelectionMode,
    manualGradeIds,
    focusMode,
    topicOrderMode,
    contentSourceMode,
    selectedSubjectIdFilter,
    selectedChapterIdFilter,
    selectedRoleTags,
    selectedCategories,
    activePresetId,
    customPresets,
    exportResolutionScale,
    includeSandboxStubs,
    showPaceTimer,
    paceSecondsPerSlide,
    autoAdvanceOnTimer,
    showLongPreparedTexts,
    enableAnimatedComicCards,
    enablePlayfulComicHumor,
    customSlides,
    setSettingsOpen,
    setLaunchMode,
    setCardsPerLaunchSession,
    setGradeSelectionMode,
    toggleManualGradeId,
    setFocusMode,
    setTopicOrderMode,
    setContentSourceMode,
    setTopicFilter,
    toggleRoleTag,
    setSelectedRoleTags,
    toggleCategory,
    setSelectedCategories,
    applyPreset,
    saveCurrentAsPreset,
    deleteCustomPreset,
    setExportResolutionScale,
    setIncludeSandboxStubs,
    setShowPaceTimer,
    setPaceSecondsPerSlide,
    setAutoAdvanceOnTimer,
    setShowLongPreparedTexts,
    setEnableAnimatedComicCards,
    setEnablePlayfulComicHumor,
    requestOpenFeed,
  } = useMicroFeedStore();

  const selectedGradeId = useSessionStore((s) => s.selectedGradeId);
  const grades = ContentLoaderService.getGrades();
  const [activeTab, setActiveTab] = useState<'settings' | 'custom_slides' | 'packs'>(
    settingsInitialTab
  );
  const [newPresetName, setNewPresetName] = useState('');
  const [, setGradeLoadTick] = useState(0);

  useEffect(() => {
    if (isSettingsOpen) {
      setActiveTab(settingsInitialTab);
    }
  }, [isSettingsOpen, settingsInitialTab]);

  const effectivePrimaryGrade =
    gradeSelectionMode === 'manual' && manualGradeIds.length > 0
      ? manualGradeIds[0]
      : selectedGradeId || 'grade_5';

  useEffect(() => {
    if (isSettingsOpen && topicOrderMode === 'selected_topic') {
      void ContentLoaderService.loadGradeContent(effectivePrimaryGrade).then(() => {
        setGradeLoadTick((t) => t + 1);
      });
    }
  }, [isSettingsOpen, topicOrderMode, effectivePrimaryGrade]);

  const primaryGradeObj = grades.find((g) => g.id === effectivePrimaryGrade);
  const availableSubjects = primaryGradeObj?.subjects || [];
  const chosenSubject = availableSubjects.find((s) => s.id === selectedSubjectIdFilter);
  const availableChapters = chosenSubject?.chapters || [];

  return (
    <Modal
      isOpen={isSettingsOpen}
      onClose={() => setSettingsOpen(false)}
      title="⚡ Мікрострічка: налаштування та слайди"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4 text-sm text-[var(--text)] min-w-0 max-w-full">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2 pb-2 border-b border-[var(--border)] min-w-0 max-w-full">
          <Button
            type="button"
            variant={activeTab === 'settings' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('settings')}
          >
            ⚙️ Налаштування показу
          </Button>
          <Button
            type="button"
            variant={activeTab === 'custom_slides' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('custom_slides')}
          >
            🎨 Власні слайди ({customSlides.length})
          </Button>
          <Button
            type="button"
            variant={activeTab === 'packs' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('packs')}
          >
            📦 Паки й словники
          </Button>
        </div>

        {activeTab === 'custom_slides' ? (
          <CustomMicroSlideEditor />
        ) : activeTab === 'packs' ? (
          <MicroPacksAndDictionaryPanel />
        ) : (
          <div className="space-y-4 min-w-0 max-w-full">
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Вибір класу на Дверях лише тихо готує контент без нав’язливих пропозицій. Тут ви
              керуєте незалежними пресетами режимів, категоріями карток, розміром експорту й чергою.
            </p>

            {/* Independent Mode Presets */}
            <div className="surface-subtle rounded-[var(--radius-sm)] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                  Незалежні пресети режимів:
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  {activePresetId ? 'Пресет активний' : 'Власна комбінація параметрів'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                {BUILTIN_MICRO_FEED_PRESETS.map((preset) => (
                  <Button
                    key={preset.id}
                    type="button"
                    variant={activePresetId === preset.id ? 'primary' : 'outline'}
                    size="sm"
                    title={preset.description}
                    onClick={() => applyPreset(preset.id)}
                  >
                    {preset.name}
                  </Button>
                ))}
                {customPresets.map((preset) => (
                  <div key={preset.id} className="inline-flex items-center gap-1">
                    <Button
                      type="button"
                      variant={activePresetId === preset.id ? 'accent' : 'outline'}
                      size="sm"
                      onClick={() => applyPreset(preset.id)}
                    >
                      {preset.name}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Видалити пресет ${preset.name}`}
                      onClick={() => deleteCustomPreset(preset.id)}
                      className="!px-2"
                    >
                      ✕
                    </Button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Назва нового пресету (напр. Мої слова 10хв)"
                  className="input-field flex-1 min-w-[180px] !py-1.5 !px-2.5 text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    saveCurrentAsPreset(newPresetName);
                    setNewPresetName('');
                  }}
                >
                  Зберегти як пресет
                </Button>
              </div>
            </div>

            {/* Topic Mixing / Order Mode */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Порядок подачі тем:
              </div>
              <div className="flex flex-col gap-1.5 min-w-0 max-w-full">
                {TOPIC_ORDER_OPTIONS.map((opt) => (
                  <Button
                    key={opt.id}
                    type="button"
                    variant={topicOrderMode === opt.id ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setTopicOrderMode(opt.id)}
                    className="justify-start text-left min-h-[40px]"
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>

              {topicOrderMode === 'selected_topic' && (
                <div className="surface-subtle rounded-[var(--radius-sm)] p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="text-xs font-bold space-y-1">
                    <span>Предмет ({primaryGradeObj?.name || 'Клас'}):</span>
                    <select
                      value={selectedSubjectIdFilter}
                      onChange={(e) => setTopicFilter(e.target.value, '')}
                      className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
                    >
                      <option value="">Усі предмети класу</option>
                      {availableSubjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs font-bold space-y-1">
                    <span>Конкретний урок (тема):</span>
                    <select
                      value={selectedChapterIdFilter}
                      onChange={(e) => setTopicFilter(selectedSubjectIdFilter, e.target.value)}
                      disabled={availableChapters.length === 0}
                      className="w-full px-2.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
                    >
                      <option value="">Усі теми предмета</option>
                      {availableChapters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>

            {/* Content source selection */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Джерело карток:
              </div>
              <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
                {SOURCE_OPTIONS.map((opt) => (
                  <Button
                    key={opt.id}
                    type="button"
                    variant={contentSourceMode === opt.id ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setContentSourceMode(opt.id)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Grade selection without requiring prior stats */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Класи для добору контенту:
              </div>
              <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
                <Button
                  type="button"
                  variant={gradeSelectionMode === 'follow_active_door' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setGradeSelectionMode('follow_active_door')}
                >
                  Поточний клас ({selectedGradeId.replace(/\D+/g, '') || '5'} кл.)
                </Button>
                <Button
                  type="button"
                  variant={gradeSelectionMode === 'manual' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setGradeSelectionMode('manual')}
                >
                  Обрати класи вручну
                </Button>
              </div>

              {gradeSelectionMode === 'manual' && (
                <div className="flex flex-wrap gap-1.5 pt-1 min-w-0 max-w-full">
                  {grades.map((g) => {
                    const active = manualGradeIds.includes(g.id);
                    return (
                      <Button
                        key={g.id}
                        type="button"
                        variant={active ? 'accent' : 'outline'}
                        size="sm"
                        onClick={() => toggleManualGradeId(g.id)}
                      >
                        {g.gradeNumber} кл
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Launch trigger */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Коли запускати картки:
              </div>
              <div className="flex flex-col gap-1.5 min-w-0 max-w-full">
                {LAUNCH_OPTIONS.map((opt) => (
                  <Button
                    key={opt.id}
                    type="button"
                    variant={launchMode === opt.id ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setLaunchMode(opt.id)}
                    className="justify-start text-left min-h-[40px]"
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Cards count */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                  Кількість карток за сеанс (1–50):
                </div>
                <span className="text-xs font-bold tabular-nums text-[var(--accent)]">
                  Обрано: {cardsPerLaunchSession}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                {[3, 5, 10, 15, 20, 30].map((cnt) => (
                  <Button
                    key={cnt}
                    type="button"
                    variant={cardsPerLaunchSession === cnt ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setCardsPerLaunchSession(cnt)}
                  >
                    {cnt}
                  </Button>
                ))}
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)] ml-1">
                  <span>Своя:</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    step={1}
                    aria-label="Своя кількість карток за сеанс"
                    value={cardsPerLaunchSession}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val > 0) {
                        setCardsPerLaunchSession(val);
                      }
                    }}
                    className="input-field !w-[72px] !py-1 !px-2 text-xs text-center tabular-nums"
                  />
                </label>
              </div>
            </div>

            {/* Focus mode */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Педагогічний акцент:
              </div>
              <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
                {FOCUS_OPTIONS.map((opt) => (
                  <Button
                    key={opt.id}
                    type="button"
                    variant={focusMode === opt.id ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setFocusMode(opt.id)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Category filter (vocabulary vs rules vs dates vs custom) */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Категорії змісту (фільтр):
              </div>
              <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
                <Button
                  type="button"
                  variant={selectedCategories.length === 0 ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedCategories([])}
                >
                  Усі категорії
                </Button>
                {MICRO_FEED_CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat.id);
                  return (
                    <Button
                      key={cat.id}
                      type="button"
                      variant={active ? 'accent' : 'outline'}
                      size="sm"
                      title={cat.description}
                      onClick={() => toggleCategory(cat.id)}
                    >
                      {cat.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Role tag filter (theory vs practice vs engines vs games) */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Типи карток за роллю:
              </div>
              <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
                <Button
                  type="button"
                  variant={selectedRoleTags.length === 0 ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedRoleTags([])}
                >
                  Усі ролі
                </Button>
                {(['theory', 'practice_task', 'engine_module', 'sandbox_game'] as BlockRoleTag[]).map(
                  (role) => {
                    const active = selectedRoleTags.includes(role);
                    return (
                      <Button
                        key={role}
                        type="button"
                        variant={active ? 'accent' : 'outline'}
                        size="sm"
                        onClick={() => toggleRoleTag(role)}
                      >
                        {BLOCK_ROLE_LABELS[role]}
                      </Button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Export Video / GIF Output Size */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Вихідний розмір відео, GIF та PNG при експорті:
              </div>
              <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
                {EXPORT_RESOLUTION_OPTIONS.map((opt) => (
                  <Button
                    key={opt.id}
                    type="button"
                    variant={exportResolutionScale === opt.id ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setExportResolutionScale(opt.id)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Quality & pace toggles */}
            <div className="space-y-2.5 pt-1 min-w-0 max-w-full">
              <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
                <Button
                  type="button"
                  variant={!includeSandboxStubs ? 'accent' : 'outline'}
                  size="sm"
                  onClick={() => setIncludeSandboxStubs(!includeSandboxStubs)}
                >
                  {!includeSandboxStubs
                    ? '✓ Лише змістовні картки (без переходів у симулятор)'
                    : 'Показувати картки-переходи до симуляторів'}
                </Button>
                <Button
                  type="button"
                  variant={showPaceTimer ? 'accent' : 'outline'}
                  size="sm"
                  onClick={() => setShowPaceTimer(!showPaceTimer)}
                >
                  {showPaceTimer
                    ? paceSecondsPerSlide > 0
                      ? `✓ Таймер темпу: ${paceSecondsPerSlide} с`
                      : '✓ Таймер темпу: Авто (за карткою)'
                    : 'Таймер темпу вимкнено'}
                </Button>
                {showPaceTimer && (
                  <Button
                    type="button"
                    variant={autoAdvanceOnTimer ? 'accent' : 'outline'}
                    size="sm"
                    onClick={() => setAutoAdvanceOnTimer(!autoAdvanceOnTimer)}
                  >
                    {autoAdvanceOnTimer
                      ? '✓ Автоперехід після таймера'
                      : 'Без автопереходу (тільки підсвітка)'}
                  </Button>
                )}
                <Button
                  type="button"
                  variant={enableAnimatedComicCards ? 'accent' : 'outline'}
                  size="sm"
                  onClick={() => setEnableAnimatedComicCards(!enableAnimatedComicCards)}
                >
                  {enableAnimatedComicCards
                    ? '✓ Анімовані комікс-сценки (рух параметрів і діалоги)'
                    : 'Без анімованих комікс-сценок'}
                </Button>
                {enableAnimatedComicCards && (
                  <Button
                    type="button"
                    variant={enablePlayfulComicHumor ? 'accent' : 'outline'}
                    size="sm"
                    onClick={() => setEnablePlayfulComicHumor(!enablePlayfulComicHumor)}
                  >
                    {enablePlayfulComicHumor
                      ? '✓ Жартівливі міні-комікси (типу «хто тут тупий?»)'
                      : 'Тільки серйозні анімовані сценки'}
                  </Button>
                )}
                <Button
                  type="button"
                  variant={showLongPreparedTexts ? 'accent' : 'outline'}
                  size="sm"
                  onClick={() => setShowLongPreparedTexts(!showLongPreparedTexts)}
                >
                  {showLongPreparedTexts
                    ? '✓ Показувати повні підготовлені тексти у картках'
                    : 'Тільки стислий конспект у картках'}
                </Button>
              </div>

              {showPaceTimer && (
                <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[var(--primary-dark)]">
                      Час на 1 картку (5–180 с):
                    </span>
                    <span className="text-xs font-bold tabular-nums text-[var(--accent)]">
                      {paceSecondsPerSlide === 0 ? 'Авто (15–45 с)' : `${paceSecondsPerSlide} с`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                    {[
                      { val: 0, label: 'Авто' },
                      { val: 15, label: '15 с' },
                      { val: 30, label: '30 с' },
                      { val: 45, label: '45 с' },
                      { val: 60, label: '60 с' },
                      { val: 90, label: '90 с' },
                      { val: 120, label: '120 с' },
                    ].map((opt) => (
                      <Button
                        key={opt.val}
                        type="button"
                        variant={paceSecondsPerSlide === opt.val ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => setPaceSecondsPerSlide(opt.val)}
                      >
                        {opt.label}
                      </Button>
                    ))}
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)] ml-1">
                      <span>Свій (с):</span>
                      <input
                        type="number"
                        min={5}
                        max={180}
                        step={5}
                        aria-label="Власний час на картку у секундах"
                        value={paceSecondsPerSlide > 0 ? paceSecondsPerSlide : ''}
                        placeholder="Авто"
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (!raw) {
                            setPaceSecondsPerSlide(0);
                            return;
                          }
                          const num = Number(raw);
                          if (Number.isFinite(num)) {
                            setPaceSecondsPerSlide(num);
                          }
                        }}
                        className="input-field !w-[76px] !py-1 !px-2 text-xs text-center tabular-nums"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-[var(--border)] flex flex-wrap justify-between gap-2 min-w-0 max-w-full">
          <Button type="button" variant="outline" onClick={() => setSettingsOpen(false)}>
            Готово
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setSettingsOpen(false);
              requestOpenFeed();
            }}
          >
            ▶ Запустити стрічку ({cardsPerLaunchSession})
          </Button>
        </div>
      </div>
    </Modal>
  );
};
