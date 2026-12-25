import React, { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  EducationDomainId,
  findEducationSubject,
  isOfficialSubjectId,
} from '../../core/curriculum/educationSubjectCatalog';
import {
  CURRICULUM_PROFILE_OPTIONS,
  extractGradeNum,
  getAllowedInlineTagsForContext,
  getAllowedWidgetsForContext,
  getRecommendedEnginesForContext,
  gradeIdToBand,
  normalizePromptSubject,
} from '../author-studio/presets/promptTagRegistry';
import {
  PROMPT_PRESETS,
  PromptComposeOptions,
  PromptOutputFormat,
  PromptScopeMode,
  composeTieredPrompt,
  estimatePromptTokens,
} from '../author-studio/presets/promptSpecComposer';
import {
  PromptSavedDraftEntry,
  deletePromptSavedDraft,
  listPromptSavedDrafts,
  upsertPromptSavedDraft,
} from '../../core/storage/draftLibraryStore';
import { PromptCombinatorialPalette } from './PromptCombinatorialPalette';
import { PromptContextSelectors } from './PromptContextSelectors';
import { PromptDraftLibraryBar } from './PromptDraftLibraryBar';
import { PromptEngineParamSelector } from './PromptEngineParamSelector';
import { usePromptBuilderPersistence } from './usePromptBuilderPersistence';
import { IMPORT_PIPELINE_COPY } from './importPipelineCopy';

interface TieredPromptBuilderProps {
  initialGradeId?: string;
  initialSubjectCategory?: string;
  initialCustomSubjectLabel?: string;
  initialSubjectDomain?: EducationDomainId;
  initialBookTitle?: string;
  initialAuthorLabel?: string;
  initialLessonTitle?: string;
  initialEngineIds?: string[];
  initialOutputFormat?: PromptOutputFormat;
  initialPromptScope?: PromptScopeMode;
  hideDestinationMetaFields?: boolean;
  defaultExpanded?: boolean;
  compactHeaderTitle?: string;
  onCopied?: () => void;
}

export const TieredPromptBuilder: React.FC<TieredPromptBuilderProps> = ({
  initialGradeId,
  initialSubjectCategory,
  initialCustomSubjectLabel,
  initialSubjectDomain,
  initialBookTitle,
  initialAuthorLabel,
  initialLessonTitle,
  initialEngineIds,
  initialOutputFormat = 'json',
  initialPromptScope = 'lesson',
  hideDestinationMetaFields = false,
  defaultExpanded = false,
  compactHeaderTitle = '🤖 Конструктор розумного промту для ШІ',
  onCopied,
}) => {
  const resolveEditorContextPatch = (includeMetaTitles: boolean): Partial<PromptComposeOptions> => {
    const resolvedSubj = normalizePromptSubject(initialSubjectCategory);
    const hasCustomText = Boolean(
      initialCustomSubjectLabel?.trim() ||
        (initialSubjectCategory &&
          initialSubjectCategory !== 'all' &&
          !isOfficialSubjectId(initialSubjectCategory))
    );
    const fallbackDomain =
      initialSubjectDomain || findEducationSubject(initialSubjectCategory)?.domain || 'custom';
    const exactGrade = extractGradeNum(initialGradeId);
    return {
      gradeBand: gradeIdToBand(initialGradeId),
      exactGrade,
      subject: hasCustomText ? 'custom' : resolvedSubj,
      customSubjectLabel:
        initialCustomSubjectLabel ||
        (hasCustomText && initialSubjectCategory !== 'custom' ? initialSubjectCategory : ''),
      subjectDomain: fallbackDomain,
      bookTitle: includeMetaTitles ? initialBookTitle || '' : '',
      authorLabel: includeMetaTitles ? initialAuthorLabel || '' : '',
      lessonTitle:
        includeMetaTitles && initialPromptScope !== 'book' ? initialLessonTitle || '' : '',
      selectedEngineIds: includeMetaTitles ? (initialEngineIds || []).slice(0, 6) : [],
    };
  };

  const buildDefaultOptions = (): PromptComposeOptions => ({
    promptScope: initialPromptScope,
    gradeBand: '5-6',
    subject: 'math',
    curriculumProfile: 'standard',
    pedagogicalFocus: 'balanced',
    outputPipelineStage: 'standard',
    outputFormat: initialOutputFormat,
    includeStoryFrame: true,
    includeDialogueBlocks: false,
    includeCourseCanon: initialPromptScope === 'book',
    purePracticeNoStory: false,
    selectedEngineIds: [],
    engineSelectionMode: 'manual',
    includeLowerGradeEngines: false,
    includeAllInlinesWithHints: true,
    includeComplexityVariation: false,
    includePlatformConceptIntro: false,
    includeVarsAndProfiles: false,
    includeAntiGuessing: false,
    includePedagogicalBridge: true,
    developmentalMode: 'none',
    wellbeingMode: 'in_scenario',
    emitCompanionDevPack: false,
    includeFewShot: false,
    includeMicroAnchors: false,
    ...resolveEditorContextPatch(!hideDestinationMetaFields),
  });

  const resolvedInitialSubjectKey = (() => {
    const hasCustomText = Boolean(
      initialCustomSubjectLabel?.trim() ||
        (initialSubjectCategory &&
          initialSubjectCategory !== 'all' &&
          !isOfficialSubjectId(initialSubjectCategory))
    );
    return hasCustomText ? 'custom' : normalizePromptSubject(initialSubjectCategory);
  })();

  const sanitizeStaleEditorMeta = (merged: PromptComposeOptions): PromptComposeOptions => {
    const editorBook = (initialBookTitle || '').trim();
    const editorLesson = (initialLessonTitle || '').trim();
    const subjMismatch = merged.subject !== resolvedInitialSubjectKey;
    const isBook = (merged.promptScope || 'lesson') === 'book';
    const nextBook =
      editorBook && (merged.bookTitle || '').trim() === editorBook && subjMismatch
        ? ''
        : merged.bookTitle;
    const nextLesson =
      (editorLesson && (merged.lessonTitle || '').trim() === editorLesson && (subjMismatch || isBook))
        ? ''
        : merged.lessonTitle;
    if (nextBook === merged.bookTitle && nextLesson === merged.lessonTitle) return merged;
    return { ...merged, bookTitle: nextBook, lessonTitle: nextLesson };
  };

  const {
    options,
    setOptions,
    activePresetId,
    setActivePresetId,
    isExpanded,
    setIsExpanded,
    showPreview,
    setShowPreview,
    editedPromptText,
    setEditedPromptText,
    restoredAt,
    resetToDefaults,
  } = usePromptBuilderPersistence(
    buildDefaultOptions(),
    defaultExpanded,
    sanitizeStaleEditorMeta
  );

  const [copied, setCopied] = useState<boolean>(false);
  const [overrideMetaInPrompt, setOverrideMetaInPrompt] = useState<boolean>(false);
  const [widePreview, setWidePreview] = useState<boolean>(false);
  const [presetApplyMode, setPresetApplyMode] = useState<'merge' | 'replace'>(
    initialPromptScope === 'book' ? 'merge' : 'replace'
  );
  const [contextNotice, setContextNotice] = useState<string | null>(null);
  const [savedPromptDrafts, setSavedPromptDrafts] = useState<PromptSavedDraftEntry[]>(() =>
    listPromptSavedDrafts()
  );
  const [activePromptDraftId, setActivePromptDraftId] = useState<string | null>(null);

  const allowUnlimitedEngines =
    options.promptScope === 'book' || Boolean(options.allowUnlimitedEngines);
  const effectiveHideMeta = hideDestinationMetaFields && !overrideMetaInPrompt;

  const autoMatchedCounts = useMemo(() => {
    const engines = getRecommendedEnginesForContext(
      options.gradeBand,
      options.subject,
      options.subjectDomain,
      Boolean(options.includeLowerGradeEngines)
    );
    const inlines = getAllowedInlineTagsForContext(
      options.gradeBand,
      options.subject,
      options.subjectDomain
    );
    const widgets = getAllowedWidgetsForContext(
      options.gradeBand,
      options.subject,
      options.subjectDomain
    );
    return {
      engines: engines.length,
      inlines: inlines.length,
      widgets: widgets.length,
    };
  }, [
    options.gradeBand,
    options.subject,
    options.subjectDomain,
    options.includeLowerGradeEngines,
  ]);

  const subjectDisplayLabel =
    options.subject === 'custom'
      ? options.customSubjectLabel?.trim() || 'Новий предмет'
      : options.subject === 'all'
      ? 'Усі предмети'
      : findEducationSubject(options.subject)?.label || options.subject;

  const gradeDisplayLabel = options.exactGrade
    ? `${options.exactGrade} кл.`
    : `Класи ${options.gradeBand}`;

  const activeProfileIds =
    options.curriculumProfiles && options.curriculumProfiles.length > 0
      ? options.curriculumProfiles
      : [options.curriculumProfile || 'standard'];

  const profileDisplayLabel = activeProfileIds
    .map(
      (id) => CURRICULUM_PROFILE_OPTIONS.find((p) => p.id === id)?.label || id
    )
    .join(' + ');

  const composed = useMemo(() => composeTieredPrompt(options), [options]);
  const activePromptText = editedPromptText !== null ? editedPromptText : composed.promptText;
  const activeTokenCount =
    editedPromptText !== null ? estimatePromptTokens(editedPromptText) : composed.estimatedTokens;
  const activeLineCount =
    editedPromptText !== null ? editedPromptText.split('\n').length : composed.lineCount;

  const flashNotice = (msg: string) => {
    setContextNotice(msg);
    window.setTimeout(() => setContextNotice((curr) => (curr === msg ? null : curr)), 2500);
  };

  const updateOptions = (updater: (prev: PromptComposeOptions) => PromptComposeOptions) => {
    setActivePresetId('custom');
    setEditedPromptText(null);
    setOptions(updater);
  };

  const handlePullEditorContext = () => {
    updateOptions((prev) => ({
      ...prev,
      ...resolveEditorContextPatch(true),
      lessonTitle: prev.promptScope === 'book' ? '' : initialLessonTitle || '',
    }));
    flashNotice('Підтягнуто клас, предмет і тему з активного уроку редактора.');
  };

  const handleClearContextMeta = () => {
    updateOptions((prev) => ({
      ...prev,
      bookTitle: '',
      lessonTitle: '',
      authorLabel: '',
      customSubjectLabel: prev.subject === 'custom' ? '' : prev.customSubjectLabel,
    }));
    flashNotice('Поля теми, книги та автора очищено.');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activePromptText);
    } catch {
      // Clipboard fallback ignored in headless tests
    }
    setCopied(true);
    onCopied?.();
    window.setTimeout(() => setCopied(false), 2500);
  };

  const applyPreset = (presetId: string) => {
    const preset = PROMPT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setEditedPromptText(null);

    if (presetApplyMode === 'merge' && preset.group !== 'special_contour') {
      setActivePresetId('custom');
      setOptions((prev) => {
        const applied = preset.apply(prev);
        const mergedFlags: Partial<PromptComposeOptions> = {};
        const booleanModuleKeys: Array<keyof PromptComposeOptions> = [
          'includePlatformConceptIntro',
          'includeDetailedPsychology',
          'includeOutputSequenceGuide',
          'includeCourseBlueprintSection',
          'includeVisualTaxonomyGuide',
          'includeFourStageArc',
          'includeAntiSpoilerRule',
          'includeAnswerFormatRules',
          'includeCastProfile',
          'includeRelicsModule',
          'includePlannedWidgetsGuide',
          'includeMinigameBible',
          'includeMinigameIntegrationSpec',
          'includeAssetManifest',
          'includePipelineGuide',
          'includeComplexityVariation',
          'includeMicroAnchors',
          'includeVarsAndProfiles',
          'includeAntiGuessing',
          'includePedagogicalBridge',
          'includeStoryFrame',
          'includeDialogueBlocks',
          'includeCourseCanon',
          'includeAllInlinesWithHints',
        ];
        for (const key of booleanModuleKeys) {
          if (applied[key]) {
            (mergedFlags as Record<string, boolean>)[key] = true;
          }
        }
        const mergedEngines = Array.from(
          new Set([...prev.selectedEngineIds, ...applied.selectedEngineIds])
        );
        return {
          ...prev,
          ...mergedFlags,
          developmentalMode: 'none',
          // Keep current scope & pipeline stage so clicking a pack never jumps scale!
          promptScope: prev.promptScope,
          outputPipelineStage:
            prev.outputPipelineStage === 'course_blueprint' ||
            prev.outputPipelineStage === 'cast_pack'
              ? prev.outputPipelineStage
              : 'standard',
          purePracticeNoStory: mergedFlags.includeStoryFrame || mergedFlags.includeDialogueBlocks
            ? false
            : prev.purePracticeNoStory,
          selectedEngineIds: mergedEngines,
        };
      });
      setIsExpanded(true);
      flashNotice(`Додано модулі з «${preset.label}» без скидання масштабу та обраних рушіїв.`);
      return;
    }

    setActivePresetId(presetId);
    setOptions((prev) =>
      preset.apply({
        ...prev,
        outputPipelineStage: 'standard',
      })
    );
  };

  const toggleEngine = (engineId: string) => {
    updateOptions((prev) => {
      const exists = prev.selectedEngineIds.includes(engineId);
      if (exists) {
        return {
          ...prev,
          developmentalMode: 'none',
          selectedEngineIds: prev.selectedEngineIds.filter((id) => id !== engineId),
        };
      }
      const nextIds =
        !allowUnlimitedEngines && prev.selectedEngineIds.length >= 6
          ? [...prev.selectedEngineIds.slice(1), engineId]
          : [...prev.selectedEngineIds, engineId];
      return {
        ...prev,
        developmentalMode: 'none',
        selectedEngineIds: nextIds,
      };
    });
  };

  const toggleParamKey = (engineId: string, paramKey: string) => {
    updateOptions((prev) => {
      const currentMap = prev.selectedEngineParamKeys || {};
      const currentKeys = currentMap[engineId] || [];
      const nextKeys = currentKeys.includes(paramKey)
        ? currentKeys.filter((k) => k !== paramKey)
        : [...currentKeys, paramKey];
      return {
        ...prev,
        selectedEngineParamKeys: { ...currentMap, [engineId]: nextKeys },
      };
    });
  };

  const handleSavePromptDraftNew = (title: string) => {
    const res = upsertPromptSavedDraft({
      title,
      gradeLabel: gradeDisplayLabel,
      subjectLabel: subjectDisplayLabel,
      activePresetId,
      editedPromptText,
      options,
    });
    if (res.saved) {
      setSavedPromptDrafts(listPromptSavedDrafts());
      setActivePromptDraftId(res.entry.id);
      flashNotice(`Чернетку промту «${res.entry.title}» збережено в базу промтера.`);
    }
  };

  const handleUpdateActivePromptDraft = () => {
    if (!activePromptDraftId) return;
    const existing = savedPromptDrafts.find((d) => d.id === activePromptDraftId);
    if (!existing) return;
    const res = upsertPromptSavedDraft({
      id: existing.id,
      title: existing.title,
      note: existing.note,
      gradeLabel: gradeDisplayLabel,
      subjectLabel: subjectDisplayLabel,
      activePresetId,
      editedPromptText,
      options,
    });
    if (res.saved) {
      setSavedPromptDrafts(listPromptSavedDrafts());
      flashNotice(`Чернетку промту «${res.entry.title}» оновлено.`);
    }
  };

  const handleLoadPromptDraft = (entry: PromptSavedDraftEntry) => {
    setActivePromptDraftId(entry.id);
    setActivePresetId(entry.activePresetId || 'custom');
    setEditedPromptText(entry.editedPromptText);
    setOptions({ ...buildDefaultOptions(), ...entry.options });
    flashNotice(`Завантажено чернетку промту «${entry.title}».`);
  };

  const handleDeletePromptDraft = (id: string) => {
    if (deletePromptSavedDraft(id)) {
      setSavedPromptDrafts(listPromptSavedDrafts());
      if (activePromptDraftId === id) setActivePromptDraftId(null);
      flashNotice('Чернетку видалено з бази промтера.');
    }
  };

  const metaTitlesVisibleInPrompt =
    options.developmentalMode === 'none' && options.outputPipelineStage !== 'cast_pack';
  const rawBookTitle = options.bookTitle?.trim() || '';
  const rawLessonTitle = options.lessonTitle?.trim() || '';
  const activeBookTitle =
    metaTitlesVisibleInPrompt &&
    rawBookTitle &&
    (editedPromptText === null || editedPromptText.includes(rawBookTitle))
      ? rawBookTitle
      : '';
  const activeLessonTitle =
    metaTitlesVisibleInPrompt &&
    rawLessonTitle &&
    (editedPromptText === null || editedPromptText.includes(rawLessonTitle))
      ? rawLessonTitle
      : '';

  const suggestedPromptDraftTitle =
    activeLessonTitle ||
    activeBookTitle ||
    `${options.promptScope === 'book' ? 'Книга' : 'Урок'} · ${subjectDisplayLabel} (${gradeDisplayLabel})`;

  return (
    <div className="p-3 surface-subtle rounded-[var(--radius-sm)] space-y-2.5 shadow-xs min-w-0 max-w-full border border-[var(--border)]">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-2 min-w-0 max-w-full">
        <div className="min-w-0 space-y-0.5">
          <span className="font-extrabold text-xs text-[var(--color-primary-dark)] block">
            {compactHeaderTitle}
          </span>
          <span className="text-[11px] text-[var(--text-muted)] tabular-nums block">
            ~{activeTokenCount} токенів · {activeLineCount} рядків ·{' '}
            {options.developmentalMode === 'external_game'
              ? 'шаблон автономної canvas-гри для портування'
              : options.developmentalMode !== 'none'
              ? 'позапрограмний контур'
              : options.outputPipelineStage === 'course_blueprint'
              ? 'підготовчий план: біблія курсу, masterKeys, ігри й реєстр асетів'
              : options.outputPipelineStage === 'cast_pack'
              ? 'підготовчий пакет: characters[], пам’ятки і сітка 2×2'
              : `${composed.includedBlockTypes.length} типів блоків, ${composed.includedWidgetIds.length} схем, ${composed.includedEngineIds.length} тренажерів`}
          </span>
          <span
            className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-[var(--radius-sm)] border ${
              options.developmentalMode === 'none' &&
              (!options.outputPipelineStage || options.outputPipelineStage === 'standard') &&
              options.outputFormat === 'json'
                ? 'bg-[var(--surface)] border-[var(--primary)] text-[var(--primary-dark)]'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            {options.developmentalMode === 'external_game'
              ? 'Спецконтур: HTML5-гра (окремий файл)'
              : options.developmentalMode !== 'none'
              ? 'Спецконтур: позапрограмний пакет'
              : options.outputPipelineStage === 'course_blueprint' ||
                options.outputPipelineStage === 'cast_pack'
              ? IMPORT_PIPELINE_COPY.planningPromptBadge
              : options.outputFormat === 'json'
              ? IMPORT_PIPELINE_COPY.promptFormatLabels.json
              : `Формат ${options.outputFormat.toUpperCase()} для імпорту`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          {(restoredAt !== null || editedPromptText !== null) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => resetToDefaults(buildDefaultOptions())}
              title="Скинути збережені налаштування конструктора промтів до стандартних"
            >
              ↺ Скинути
            </Button>
          )}
          <Button type="button" variant="accent" size="sm" onClick={handleCopy}>
            {copied ? '✅ Скопійовано' : `📋 Копіювати (~${activeTokenCount} ток.)`}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsExpanded((v) => !v)}
          >
            {isExpanded ? '▲ Згорнути деталі' : '🎛️ Налаштувати конструктор'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setShowPreview((v) => !v);
              setWidePreview(false);
            }}
          >
            {showPreview ? '🙈 Сховати перегляд' : '👁️ Переглянути промт'}
          </Button>
        </div>
      </div>

      {/* Separate Prompt Builder Draft Library */}
      <PromptDraftLibraryBar
        drafts={savedPromptDrafts}
        activeDraftId={activePromptDraftId}
        suggestedTitle={suggestedPromptDraftTitle}
        onSaveNew={handleSavePromptDraftNew}
        onUpdateActive={handleUpdateActivePromptDraft}
        onLoadDraft={handleLoadPromptDraft}
        onDeleteDraft={handleDeletePromptDraft}
      />

      {/* Context bar with explicit Pull / Clear / Edit actions (no silent overwrite!) */}
      {hideDestinationMetaFields && (
        <div className="text-[11px] p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--text-muted)]">
              <span className="font-bold text-[var(--text)]">Контекст у промті:</span>
              <span>{gradeDisplayLabel}</span>
              <span>·</span>
              <span>{profileDisplayLabel}</span>
              <span>·</span>
              <span className="font-semibold text-[var(--text)]">{subjectDisplayLabel}</span>
              {activeBookTitle && (
                <>
                  <span>·</span>
                  <span>Книга: «{activeBookTitle}»</span>
                </>
              )}
              {activeLessonTitle && (
                <>
                  <span>·</span>
                  <span>Тема: «{activeLessonTitle}»</span>
                </>
              )}
              <span>·</span>
              <span className="text-[var(--primary-dark)] font-semibold tabular-nums">
                Підтягнуто: {autoMatchedCounts.engines} руш. · {autoMatchedCounts.inlines} інл. ·{' '}
                {autoMatchedCounts.widgets} сх.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant={overrideMetaInPrompt ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setOverrideMetaInPrompt((v) => !v)}
              >
                {overrideMetaInPrompt
                  ? '✓ Сховати вибір контексту'
                  : '✏️ Змінити клас, предмет, профіль'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePullEditorContext}
                title="Вручну перенести клас, предмет, книгу й тему з активного уроку в редакторі"
              >
                ↙ Підтягнути з редактора
              </Button>
              {(options.bookTitle?.trim() || options.lessonTitle?.trim()) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClearContextMeta}
                  title="Очистити назву теми, книги та автора у промті"
                >
                  🧹 Очистити тему
                </Button>
              )}
            </div>
          </div>
          {contextNotice && (
            <div className="text-[11px] font-bold text-[var(--primary-dark)]">{contextNotice}</div>
          )}
        </div>
      )}

      {!hideDestinationMetaFields && contextNotice && (
        <div className="text-[11px] font-bold text-[var(--primary-dark)] px-1">{contextNotice}</div>
      )}

      {(options.outputPipelineStage === 'course_blueprint' ||
        options.outputPipelineStage === 'cast_pack') &&
        options.developmentalMode === 'none' && (
          <div className="status-panel status-panel--neutral text-[11px] font-semibold">
            {IMPORT_PIPELINE_COPY.planningPromptNote}
          </div>
        )}

      {/* Main workspace: side-by-side controls + enlarged preview on desktop */}
      <div
        className={`grid grid-cols-1 gap-3 items-start ${
          showPreview && !widePreview ? 'xl:grid-cols-12' : ''
        }`}
      >
        {!(showPreview && widePreview) && (
          <div
            className={`space-y-2.5 min-w-0 ${showPreview ? 'xl:col-span-6' : ''}`}
          >
            <PromptContextSelectors
              options={options}
              hideDestinationMetaFields={effectiveHideMeta}
              onScopeChanged={(nextScope) => {
                if (nextScope === 'book') {
                  setPresetApplyMode('merge');
                  setIsExpanded(true);
                }
              }}
              onUpdateOptions={updateOptions}
            />

            <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] space-y-2 min-w-0 max-w-full">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
                <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wide">
                  Швидкі набори модулів:
                </span>
                <div className="flex flex-wrap items-center gap-1 min-w-0 max-w-full">
                  <button
                    type="button"
                    onClick={() => setPresetApplyMode('merge')}
                    className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[10px] font-bold cursor-pointer transition-colors ${
                      presetApplyMode === 'merge'
                        ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
                    }`}
                  >
                    ➕ Доповнювати поточний набір
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetApplyMode('replace')}
                    className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[10px] font-bold cursor-pointer transition-colors ${
                      presetApplyMode === 'replace'
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                    }`}
                  >
                    ↻ Замінити повним шаблоном
                  </button>
                </div>
              </div>

              <div className="text-[10px] text-[var(--text-muted)]">
                {presetApplyMode === 'merge'
                  ? 'Режим доповнення: натискання додає потрібні галочки й НЕ перемикає масштаб та НЕ стирає вже обрані рушії чи тему.'
                  : 'Режим заміни: натискання застосовує готовий шаблон (може змінити масштаб «один урок / книга» та набір модулів).'}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wide mr-1">
                  Для JSON-імпорту:
                </span>
                {PROMPT_PRESETS.filter((p) => p.group === 'import_json').map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.description}
                    onClick={() => applyPreset(preset.id)}
                    className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer transition-colors ${
                      activePresetId === preset.id
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wide mr-1">
                  План / спецконтури:
                </span>
                {PROMPT_PRESETS.filter((p) => p.group !== 'import_json').map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.description}
                    onClick={() => applyPreset(preset.id)}
                    className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer transition-colors ${
                      activePresetId === preset.id
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {isExpanded && (
              <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] space-y-3 text-[11px]">
                <PromptCombinatorialPalette
                  options={options}
                  subjectDomain={options.subjectDomain}
                  onUpdateOptions={updateOptions}
                  engineSectionSlot={
                    options.developmentalMode === 'none' ? (
                      <PromptEngineParamSelector
                        gradeBand={options.gradeBand}
                        subject={options.subject}
                        subjectDomain={options.subjectDomain}
                        engineSelectionMode={options.engineSelectionMode || 'manual'}
                        includeLowerGradeEngines={Boolean(options.includeLowerGradeEngines)}
                        selectedEngineIds={options.selectedEngineIds}
                        selectedEngineParamKeys={options.selectedEngineParamKeys}
                        onChangeEngineSelectionMode={(mode) =>
                          updateOptions((p) => ({
                            ...p,
                            developmentalMode: 'none',
                            engineSelectionMode: mode,
                          }))
                        }
                        onToggleLowerGradeEngines={(checked) =>
                          updateOptions((p) => ({
                            ...p,
                            developmentalMode: 'none',
                            includeLowerGradeEngines: checked,
                          }))
                        }
                        onToggleEngine={toggleEngine}
                        onClearEngines={() =>
                          updateOptions((p) => ({
                            ...p,
                            selectedEngineIds: [],
                            selectedEngineParamKeys: undefined,
                          }))
                        }
                        onToggleParamKey={toggleParamKey}
                        allowUnlimited={allowUnlimitedEngines}
                        onResetParamKeys={(engineId) =>
                          updateOptions((p) => {
                            const next = { ...(p.selectedEngineParamKeys || {}) };
                            delete next[engineId];
                            return { ...p, selectedEngineParamKeys: next };
                          })
                        }
                      />
                    ) : undefined
                  }
                />
              </div>
            )}
          </div>
        )}

        {showPreview && (
          <div
            className={`space-y-1.5 min-w-0 xl:sticky xl:top-2 ${
              widePreview ? 'w-full' : 'xl:col-span-6'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-[var(--text-muted)]">
                👁️ Фінальний текст промту ({activeLineCount} рядків · ~{activeTokenCount} ток.):
              </span>
              <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
                {editedPromptText !== null && (
                  <button
                    type="button"
                    onClick={() => setEditedPromptText(null)}
                    className="font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
                  >
                    ↺ Скинути ручні правки
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setWidePreview((v) => !v)}
                  className="font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
                >
                  {widePreview ? '⤡ Показати налаштування' : '⤢ На всю ширину'}
                </button>
                <Button type="button" variant="accent" size="sm" onClick={handleCopy}>
                  {copied ? '✅ Скопійовано' : `📋 Копіювати (~${activeTokenCount} ток.)`}
                </Button>
              </div>
            </div>
            <textarea
              rows={widePreview ? 28 : 22}
              value={activePromptText}
              onChange={(e) => setEditedPromptText(e.target.value)}
              aria-label="Перегляд і редагування фінального промту перед копіюванням"
              className="input-field font-mono text-[12px] p-3 leading-relaxed w-full min-h-[420px] resize-y bg-[var(--surface)]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
              <span className="text-[var(--text-muted)] tabular-nums">
                {activeLineCount} рядків · ~{activeTokenCount} ток.
              </span>
              <Button type="button" variant="accent" size="sm" onClick={handleCopy}>
                {copied ? '✅ Скопійовано' : `📋 Копіювати промт (~${activeTokenCount} ток.)`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
