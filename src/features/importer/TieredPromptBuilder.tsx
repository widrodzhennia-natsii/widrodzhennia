import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  GRADE_BAND_OPTIONS,
  GradeBandId,
  PROMPT_SUBJECT_OPTIONS,
  PromptSubjectId,
  getRecommendedEnginesForContext,
  gradeIdToBand,
  normalizePromptSubject,
} from '../author-studio/presets/promptTagRegistry';
import {
  DevelopmentalPromptMode,
  PROMPT_PRESETS,
  PromptComposeOptions,
  PromptOutputFormat,
  composeTieredPrompt,
} from '../author-studio/presets/promptSpecComposer';

interface TieredPromptBuilderProps {
  initialGradeId?: string;
  initialSubjectCategory?: string;
  initialOutputFormat?: PromptOutputFormat;
  compactHeaderTitle?: string;
  onCopied?: () => void;
}

export const TieredPromptBuilder: React.FC<TieredPromptBuilderProps> = ({
  initialGradeId,
  initialSubjectCategory,
  initialOutputFormat = 'yaml',
  compactHeaderTitle = '🤖 Конструктор градованого промта для ШІ',
  onCopied,
}) => {
  const [options, setOptions] = useState<PromptComposeOptions>(() => ({
    gradeBand: gradeIdToBand(initialGradeId),
    subject: normalizePromptSubject(initialSubjectCategory),
    outputFormat: initialOutputFormat,
    selectedEngineIds: [],
    includeVarsAndProfiles: false,
    includeAntiGuessing: false,
    includePedagogicalBridge: true,
    developmentalMode: 'none',
    includeFewShot: false,
    includeMicroAnchors: false,
  }));
  const [activePresetId, setActivePresetId] = useState<string>('basic_no_engines');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (!initialGradeId && !initialSubjectCategory) return;
    setOptions((prev) => ({
      ...prev,
      gradeBand: initialGradeId ? gradeIdToBand(initialGradeId) : prev.gradeBand,
      subject: initialSubjectCategory ? normalizePromptSubject(initialSubjectCategory) : prev.subject,
    }));
  }, [initialGradeId, initialSubjectCategory]);

  const availableEngines = useMemo(
    () => getRecommendedEnginesForContext(options.gradeBand, options.subject),
    [options.gradeBand, options.subject]
  );

  const composed = useMemo(() => composeTieredPrompt(options), [options]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(composed.promptText);
    } catch {
      // Fallback ignored in headless environments
    }
    setCopied(true);
    onCopied?.();
    window.setTimeout(() => setCopied(false), 2500);
  };

  const applyPreset = (presetId: string) => {
    const preset = PROMPT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(presetId);
    setOptions((prev) => preset.apply(prev));
  };

  const toggleEngine = (engineId: string) => {
    setActivePresetId('custom');
    setOptions((prev) => {
      const exists = prev.selectedEngineIds.includes(engineId);
      if (exists) {
        return {
          ...prev,
          developmentalMode: 'none',
          selectedEngineIds: prev.selectedEngineIds.filter((id) => id !== engineId),
        };
      }
      if (prev.selectedEngineIds.length >= 3) {
        return {
          ...prev,
          developmentalMode: 'none',
          selectedEngineIds: [...prev.selectedEngineIds.slice(1), engineId],
        };
      }
      return {
        ...prev,
        developmentalMode: 'none',
        selectedEngineIds: [...prev.selectedEngineIds, engineId],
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
            ~{composed.estimatedTokens} токенів · {composed.lineCount} рядків ·{' '}
            {options.developmentalMode !== 'none'
              ? 'позапрограмний контур'
              : `${composed.includedBlockTypes.length} блоків, ${composed.includedWidgetIds.length} віджетів, ${composed.includedEngineIds.length} рушіїв`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <Button type="button" variant="accent" size="sm" onClick={handleCopy}>
            {copied ? '✅ Скопійовано' : `📋 Копіювати (~${composed.estimatedTokens} ток.)`}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsExpanded((v) => !v)}
          >
            {isExpanded ? '▲ Згорнути налаштування' : '🎛️ Налаштувати пакет'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowPreview((v) => !v)}
          >
            {showPreview ? 'Сховати текст' : '👁️ Перегляд'}
          </Button>
        </div>
      </div>

      {/* Quick Presets + Grade/Subject Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
        <label className="space-y-1 font-bold min-w-0">
          <span className="text-[var(--text-muted)] block">Вікова ланка (Клас):</span>
          <select
            value={options.gradeBand}
            onChange={(e) => {
              setActivePresetId('custom');
              setOptions((prev) => ({
                ...prev,
                gradeBand: e.target.value as GradeBandId,
              }));
            }}
            className="input-field py-1 text-xs w-full"
          >
            {GRADE_BAND_OPTIONS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 font-bold min-w-0">
          <span className="text-[var(--text-muted)] block">Предметний пакет тегів:</span>
          <select
            value={options.subject}
            onChange={(e) => {
              setActivePresetId('custom');
              setOptions((prev) => ({
                ...prev,
                subject: e.target.value as PromptSubjectId,
              }));
            }}
            className="input-field py-1 text-xs w-full"
          >
            {PROMPT_SUBJECT_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Quick Preset Pills */}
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
        <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] space-y-2.5 text-[11px]">
          {/* Layer 4 Switches & Format */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeVarsAndProfiles}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setOptions((p) => ({
                    ...p,
                    developmentalMode: 'none',
                    includeVarsAndProfiles: e.target.checked,
                  }));
                }}
              />
              <span>Шар 4: vars + 3 рівні складності</span>
            </label>

            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeAntiGuessing}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setOptions((p) => ({
                    ...p,
                    developmentalMode: 'none',
                    includeAntiGuessing: e.target.checked,
                  }));
                }}
              />
              <span>Шар 4: Діагностика й анти-вгадування</span>
            </label>

            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={options.includePedagogicalBridge}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setOptions((p) => ({
                    ...p,
                    developmentalMode: 'none',
                    includePedagogicalBridge: e.target.checked,
                  }));
                }}
              />
              <span>Місток (teacherHook + familyMission)</span>
            </label>

            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(options.includeMicroAnchors)}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setOptions((p) => ({
                    ...p,
                    developmentalMode: 'none',
                    includeMicroAnchors: e.target.checked,
                  }));
                }}
              />
              <span>⚡ Мікрострічка (microAnchors)</span>
            </label>

            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeFewShot}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setOptions((p) => ({
                    ...p,
                    developmentalMode: 'none',
                    includeFewShot: e.target.checked,
                  }));
                }}
              />
              <span>Еталонний few-shot зразок</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border)]">
            <span className="font-bold text-[var(--text-muted)]">Контур:</span>
            {[
              { id: 'none', label: 'Шкільний урок (YAML)' },
              { id: 'developmental', label: 'Розвивальний (паузи/голос)' },
              { id: 'life_cartridge', label: 'Життєвий картридж' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setActivePresetId('custom');
                  setOptions((p) => ({
                    ...p,
                    developmentalMode: mode.id as DevelopmentalPromptMode,
                  }));
                }}
                className={`px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer ${
                  options.developmentalMode === mode.id
                    ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
                }`}
              >
                {mode.label}
              </button>
            ))}

            {options.developmentalMode === 'none' && (
              <label className="inline-flex items-center gap-1 ml-auto font-bold">
                <span>Формат:</span>
                <select
                  value={options.outputFormat}
                  onChange={(e) =>
                    setOptions((p) => ({ ...p, outputFormat: e.target.value as PromptOutputFormat }))
                  }
                  className="input-field py-0.5 text-[11px] w-auto"
                >
                  <option value="yaml">YAML</option>
                  <option value="shorthand">Текстові теги + YAML</option>
                </select>
              </label>
            )}
          </div>

          {/* Layer 3 Opt-In Engines (up to 3) */}
          {options.developmentalMode === 'none' && (
            <div className="space-y-1.5 pt-1 border-t border-[var(--border)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[var(--text-muted)]">
                  Шар 3 — Підключити рушії для {options.gradeBand} кл. (макс. 3):
                </span>
                {options.selectedEngineIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOptions((p) => ({ ...p, selectedEngineIds: [] }))}
                    className="text-[11px] font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
                  >
                    Очистити ({options.selectedEngineIds.length})
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto pr-1 min-w-0 max-w-full">
                {availableEngines.map((eng) => {
                  const active = options.selectedEngineIds.includes(eng.engineId);
                  return (
                    <button
                      key={eng.engineId}
                      type="button"
                      onClick={() => toggleEngine(eng.engineId)}
                      title={eng.configSchemaSummary}
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                        active
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                          : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {eng.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {showPreview && (
        <div className="code-block-wrapper max-h-56 overflow-y-auto">
          <pre className="code-block-pre text-[11px] whitespace-pre-wrap break-words">
            {composed.promptText}
          </pre>
        </div>
      )}
    </div>
  );
};
