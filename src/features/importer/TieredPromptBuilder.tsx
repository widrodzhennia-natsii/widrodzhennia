import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  EducationDomainId,
  findEducationSubject,
  isOfficialSubjectId,
} from '../../core/curriculum/educationSubjectCatalog';
import {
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
  const [options, setOptions] = useState<PromptComposeOptions>(() => {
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
      outputFormat: initialOutputFormat,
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
  });
  const [activePresetId, setActivePresetId] = useState<string>('custom');
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [showPreview, setShowPreview] = useState<boolean>(true);
  const [editedPromptText, setEditedPromptText] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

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
          initialEngineIds && initialEngineIds.length > 0
            ? initialEngineIds.slice(0, 3)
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
    initialEngineIds,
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
          outputPipelineStage: 'standard',
          developmentalMode: 'none',
          selectedEngineIds: prev.selectedEngineIds.filter((id) => id !== engineId),
        };
      }
      const nextIds =
        prev.selectedEngineIds.length >= 3
          ? [...prev.selectedEngineIds.slice(1), engineId]
          : [...prev.selectedEngineIds, engineId];
      return {
        ...prev,
        outputPipelineStage: 'standard',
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
              ? 'біблія курсу, masterKeys, ігри й реєстр асетів'
              : options.outputPipelineStage === 'cast_pack'
              ? 'пакет персонажів, пам’яток і сітка 2×2'
              : `${composed.includedBlockTypes.length} типів блоків, ${composed.includedWidgetIds.length} схем, ${composed.includedEngineIds.length} тренажерів`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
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
        <div className="text-[11px] px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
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
        </div>
      )}

      <PromptContextSelectors
        options={options}
        hideDestinationMetaFields={hideDestinationMetaFields}
        onUpdateOptions={updateOptions}
      />

      <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
        {PROMPT_PRESETS.map((preset) => (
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
