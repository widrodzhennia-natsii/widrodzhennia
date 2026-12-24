import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  EducationDomainId,
  findEducationSubject,
  isOfficialSubjectId,
} from '../../core/curriculum/educationSubjectCatalog';
import {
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
import { PromptCombinatorialPalette } from './PromptCombinatorialPalette';
import { PromptContextSelectors } from './PromptContextSelectors';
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
  const buildDefaultOptions = (): PromptComposeOptions => {
    const resolvedSubj = normalizePromptSubject(initialSubjectCategory);
    const hasCustomText = Boolean(
      initialCustomSubjectLabel?.trim() ||
        (initialSubjectCategory &&
          initialSubjectCategory !== 'all' &&
          !isOfficialSubjectId(initialSubjectCategory))
    );
    const fallbackDomain =
      initialSubjectDomain || findEducationSubject(initialSubjectCategory)?.domain || 'custom';
    return {
      promptScope: initialPromptScope,
      gradeBand: gradeIdToBand(initialGradeId),
      subject: hasCustomText ? 'custom' : resolvedSubj,
      customSubjectLabel:
        initialCustomSubjectLabel ||
        (hasCustomText && initialSubjectCategory !== 'custom' ? initialSubjectCategory : ''),
      subjectDomain: fallbackDomain,
      bookTitle: initialBookTitle || '',
      authorLabel: initialAuthorLabel || '',
      lessonTitle: initialLessonTitle || '',
      pedagogicalFocus: 'balanced',
      outputPipelineStage: 'standard',
      outputFormat: initialOutputFormat,
      includeStoryFrame: true,
      includeDialogueBlocks: false,
      includeCourseCanon: false,
      purePracticeNoStory: false,
      selectedEngineIds: (initialEngineIds || []).slice(0, 3),
      engineSelectionMode: 'manual',
      includeLowerGradeEngines: false,
      includeAllInlinesWithHints: true,
      includeComplexityVariation: false,
      includePlatformConceptIntro: false,
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: true,
      developmentalMode: 'none',
      includeFewShot: false,
      includeMicroAnchors: false,
    };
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
  } = usePromptBuilderPersistence(buildDefaultOptions(), defaultExpanded);
  const [copied, setCopied] = useState<boolean>(false);
  const [overrideMetaInPrompt, setOverrideMetaInPrompt] = useState<boolean>(false);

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

  const initialEngineIdsKey = (initialEngineIds || []).slice(0, 3).join(',');

  useEffect(() => {
    setOptions((prev) => {
      const nextSubj = initialSubjectCategory
        ? normalizePromptSubject(initialSubjectCategory)
        : prev.subject;
      const isCustom =
        nextSubj === 'custom' ||
        Boolean(initialCustomSubjectLabel?.trim()) ||
        Boolean(
          initialSubjectCategory &&
            initialSubjectCategory !== 'all' &&
            !isOfficialSubjectId(initialSubjectCategory)
        );
      const nextCustomLabel = !isCustom
        ? ''
        : initialCustomSubjectLabel !== undefined
        ? initialCustomSubjectLabel
        : initialSubjectCategory && initialSubjectCategory !== 'custom'
        ? initialSubjectCategory
        : '';
      const resolvedDomain =
        initialSubjectDomain ||
        (isCustom ? 'custom' : findEducationSubject(initialSubjectCategory)?.domain) ||
        prev.subjectDomain;
      return {
        ...prev,
        gradeBand: initialGradeId ? gradeIdToBand(initialGradeId) : prev.gradeBand,
        subject: isCustom ? 'custom' : nextSubj,
        customSubjectLabel: nextCustomLabel,
        subjectDomain: resolvedDomain,
        bookTitle: initialBookTitle !== undefined ? initialBookTitle : prev.bookTitle,
        authorLabel: initialAuthorLabel !== undefined ? initialAuthorLabel : prev.authorLabel,
        lessonTitle: initialLessonTitle !== undefined ? initialLessonTitle : prev.lessonTitle,
        outputFormat: initialOutputFormat || prev.outputFormat,
        selectedEngineIds:
          initialEngineIdsKey.length > 0
            ? initialEngineIdsKey.split(',')
            : prev.selectedEngineIds,
      };
    });
  }, [
    initialGradeId,
    initialSubjectCategory,
    initialCustomSubjectLabel,
    initialSubjectDomain,
    initialBookTitle,
    initialAuthorLabel,
    initialLessonTitle,
    initialOutputFormat,
    initialEngineIdsKey,
  ]);

  const composed = useMemo(() => composeTieredPrompt(options), [options]);
  const activePromptText = editedPromptText !== null ? editedPromptText : composed.promptText;
  const activeTokenCount =
    editedPromptText !== null ? estimatePromptTokens(editedPromptText) : composed.estimatedTokens;
  const activeLineCount =
    editedPromptText !== null ? editedPromptText.split('\n').length : composed.lineCount;

  const updateOptions = (updater: (prev: PromptComposeOptions) => PromptComposeOptions) => {
    setActivePresetId('custom');
    setEditedPromptText(null);
    setOptions(updater);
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
    setActivePresetId(presetId);
    setEditedPromptText(null);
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
        !allowUnlimitedEngines && prev.selectedEngineIds.length >= 3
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

  return (
    <div className="p-3 surface-subtle rounded-[var(--radius-sm)] space-y-2.5 shadow-xs min-w-0 max-w-full border border-[var(--border)]">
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
            onClick={() => setShowPreview((v) => !v)}
          >
            {showPreview ? '🙈 Сховати перегляд' : '👁️ Переглянути промт'}
          </Button>
        </div>
      </div>

      {hideDestinationMetaFields && (
        <div className="text-[11px] px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-bold text-[var(--text)]">Контекст з кроку 1:</span>
            <span>Класи {options.gradeBand}</span>
            <span>·</span>
            <span>
              {options.subject === 'custom'
                ? options.customSubjectLabel?.trim() || 'Новий предмет'
                : options.subject === 'all'
                ? 'Усі предмети'
                : findEducationSubject(options.subject)?.label || options.subject}
            </span>
            {options.bookTitle?.trim() && (
              <>
                <span>·</span>
                <span>Книга: «{options.bookTitle.trim()}»</span>
              </>
            )}
            <span>·</span>
            <span className="text-[var(--primary-dark)] font-semibold tabular-nums">
              Підтягнуто: {autoMatchedCounts.engines} руш. · {autoMatchedCounts.inlines} інл. ·{' '}
              {autoMatchedCounts.widgets} сх.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOverrideMetaInPrompt((v) => !v)}
            className="font-bold text-[var(--primary-dark)] hover:underline cursor-pointer shrink-0"
          >
            {overrideMetaInPrompt ? 'Сховати вибір предмета' : 'Змінити предмет у промті'}
          </button>
        </div>
      )}

      {(options.outputPipelineStage === 'course_blueprint' ||
        options.outputPipelineStage === 'cast_pack') &&
        options.developmentalMode === 'none' && (
          <div className="status-panel status-panel--neutral text-[11px] font-semibold">
            {IMPORT_PIPELINE_COPY.planningPromptNote}
          </div>
        )}

      <PromptContextSelectors
        options={options}
        hideDestinationMetaFields={effectiveHideMeta}
        onUpdateOptions={updateOptions}
      />

      <div className="space-y-1.5 min-w-0 max-w-full">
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
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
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
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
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
          />

          {options.developmentalMode === 'none' && (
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
          )}
        </div>
      )}

      {showPreview && (
        <div className="space-y-1.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[var(--text-muted)]">
              👁️ Фінальний текст промту (можна перевірити або підправити перед копіюванням):
            </span>
            {editedPromptText !== null && (
              <button
                type="button"
                onClick={() => setEditedPromptText(null)}
                className="font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
              >
                ↺ Скинути ручні правки
              </button>
            )}
          </div>
          <textarea
            rows={10}
            value={activePromptText}
            onChange={(e) => setEditedPromptText(e.target.value)}
            aria-label="Перегляд і редагування фінального промту перед копіюванням"
            className="input-field font-mono text-[11px] p-2.5 leading-relaxed w-full resize-y bg-[var(--surface)]"
          />
        </div>
      )}
    </div>
  );
};
