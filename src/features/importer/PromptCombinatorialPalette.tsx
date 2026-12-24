import React from 'react';
import { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import {
  GradeBandId,
  PromptSubjectId,
  getAllowedBlocksForContext,
} from '../author-studio/presets/promptTagRegistry';
import {
  DevelopmentalPromptMode,
  ExternalGameTier,
  PromptComposeOptions,
  PromptOutputFormat,
} from '../author-studio/presets/promptSpecComposer';
import { IMPORT_PIPELINE_COPY } from './importPipelineCopy';
import { PromptInlineAndWidgetPicker } from './PromptInlineAndWidgetPicker';

interface PromptCombinatorialPaletteProps {
  options: PromptComposeOptions;
  subjectDomain?: EducationDomainId;
  onUpdateOptions: (updater: (prev: PromptComposeOptions) => PromptComposeOptions) => void;
}

export const PromptCombinatorialPalette: React.FC<PromptCombinatorialPaletteProps> = ({
  options,
  subjectDomain,
  onUpdateOptions,
}) => {
  const allowedBlocks = getAllowedBlocksForContext(
    options.gradeBand as GradeBandId,
    options.subject as PromptSubjectId,
    subjectDomain
  ).filter((b) => b.type !== 'block_interactive_sandbox');

  const selectedBlocks = options.selectedBlockTypes || [];

  const toggleBlock = (type: string) => {
    onUpdateOptions((prev) => {
      const current = prev.selectedBlockTypes || [];
      const next = current.includes(type)
        ? current.filter((t) => t !== type)
        : [...current, type];
      return {
        ...prev,
        developmentalMode: 'none',
        selectedBlockTypes: next,
      };
    });
  };

  const isPlanningStage =
    options.developmentalMode === 'none' &&
    (options.outputPipelineStage === 'course_blueprint' ||
      options.outputPipelineStage === 'cast_pack');

  const toggleStoryFlag = (
    key: 'includeStoryFrame' | 'includeDialogueBlocks' | 'includeCourseCanon',
    checked: boolean
  ) => {
    onUpdateOptions((p) => ({
      ...p,
      [key]: checked,
      ...(checked ? { purePracticeNoStory: false } : {}),
    }));
  };

  return (
    <div className="space-y-3">
      {/* Composable story concept checkboxes */}
      <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-1.5">
        <div className="font-bold text-[10px] text-[var(--text-muted)] uppercase tracking-wide">
          Сюжетна концепція (можна комбінувати)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
          <label className="inline-flex items-start gap-1.5 cursor-pointer font-semibold leading-snug">
            <input
              type="checkbox"
              className="mt-0.5 shrink-0"
              checked={Boolean(options.includeStoryFrame)}
              onChange={(e) => toggleStoryFlag('includeStoryFrame', e.target.checked)}
            />
            <span>Вступна ситуація / репліка і зв’язок із життям</span>
          </label>
          <label className="inline-flex items-start gap-1.5 cursor-pointer font-semibold leading-snug">
            <input
              type="checkbox"
              className="mt-0.5 shrink-0"
              checked={Boolean(options.includeDialogueBlocks)}
              onChange={(e) => toggleStoryFlag('includeDialogueBlocks', e.target.checked)}
            />
            <span>Діалоги персонажів у сценарії</span>
          </label>
          <label className="inline-flex items-start gap-1.5 cursor-pointer font-semibold leading-snug">
            <input
              type="checkbox"
              className="mt-0.5 shrink-0"
              checked={Boolean(options.includeCourseCanon)}
              onChange={(e) => toggleStoryFlag('includeCourseCanon', e.target.checked)}
            />
            <span>Канон курсу (світ, межі чисел, наскрізна арка)</span>
          </label>
          <label className="inline-flex items-start gap-1.5 cursor-pointer font-semibold leading-snug">
            <input
              type="checkbox"
              className="mt-0.5 shrink-0"
              checked={Boolean(options.purePracticeNoStory)}
              onChange={(e) =>
                onUpdateOptions((p) => ({
                  ...p,
                  purePracticeNoStory: e.target.checked,
                  ...(e.target.checked
                    ? {
                        includeStoryFrame: false,
                        includeDialogueBlocks: false,
                        includeCourseCanon: false,
                      }
                    : {}),
                }))
              }
            />
            <span>Чистий практикум без персонажів і сюжету</span>
          </label>
        </div>
      </div>

      {/* Pedagogical methodology checkboxes without jargon */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={options.includeVarsAndProfiles}
            onChange={(e) =>
              onUpdateOptions((p) => ({
                ...p,
                developmentalMode: 'none',
                includeVarsAndProfiles: e.target.checked,
              }))
            }
          />
          <span>🎲 Автопідбір свіжих чисел у задачах</span>
        </label>

        <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={options.includeAntiGuessing}
            onChange={(e) =>
              onUpdateOptions((p) => ({
                ...p,
                developmentalMode: 'none',
                includeAntiGuessing: e.target.checked,
              }))
            }
          />
          <span>🛟 Підказки при типових помилках учня</span>
        </label>

        <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={options.includePedagogicalBridge}
            onChange={(e) =>
              onUpdateOptions((p) => ({
                ...p,
                developmentalMode: 'none',
                includePedagogicalBridge: e.target.checked,
              }))
            }
          />
          <span>🌉 Місток для класу та родини</span>
        </label>

        <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(options.includeMicroAnchors)}
            onChange={(e) =>
              onUpdateOptions((p) => ({
                ...p,
                developmentalMode: 'none',
                includeMicroAnchors: e.target.checked,
              }))
            }
          />
          <span>⚡ Картки швидкого повторення</span>
        </label>

        <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={options.includeFewShot}
            onChange={(e) =>
              onUpdateOptions((p) => ({
                ...p,
                developmentalMode: 'none',
                includeFewShot: e.target.checked,
              }))
            }
          />
          <span>📘 Еталонний зразок уроку</span>
        </label>

        <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(options.includeAllInlinesWithHints)}
            onChange={(e) =>
              onUpdateOptions((p) => ({
                ...p,
                developmentalMode: 'none',
                includeAllInlinesWithHints: e.target.checked,
              }))
            }
          />
          <span>📋 Усі інлайни й схеми списком із поясненнями</span>
        </label>
      </div>

      {/* Standalone composable modules (do not alter existing presets) */}
      <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
        <label className="inline-flex items-start gap-2 font-bold cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 shrink-0"
            checked={Boolean(options.includePlatformConceptIntro)}
            onChange={(e) =>
              onUpdateOptions((p) => ({
                ...p,
                includePlatformConceptIntro: e.target.checked,
              }))
            }
          />
          <span className="leading-snug">
            🏛️ Додати на початку промту концепцію та філософію платформи
            <span className="block font-normal text-[10px] text-[var(--text-muted)]">
              Пояснює ШІ суть «Відродження Нації — Навчальний простір»: активна дія замість зазубрювання, анти-вгадування, нейрокомфорт і мотивація «за науку».
            </span>
          </span>
        </label>

        <label className="inline-flex items-start gap-2 font-bold cursor-pointer pt-1.5 border-t border-[var(--border)]">
          <input
            type="checkbox"
            className="mt-0.5 shrink-0"
            checked={Boolean(options.includeComplexityVariation)}
            onChange={(e) =>
              onUpdateOptions((p) => ({
                ...p,
                developmentalMode:
                  p.developmentalMode === 'external_game' ? 'external_game' : 'none',
                includeComplexityVariation: e.target.checked,
              }))
            }
          />
          <span className="leading-snug">
            🎚️ Окремий блок: складність, рівні й варіації завдань (де доречно)
            <span className="block font-normal text-[10px] text-[var(--text-muted)]">
              Додається незалежно від шаблонів: просить ШІ варіювати числа/контексти та будувати градацію від базових до складніших завдань.
            </span>
          </span>
        </label>

        {options.developmentalMode !== 'developmental' &&
          options.developmentalMode !== 'life_cartridge' && (
            <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
              <div className="font-bold text-[10px] text-[var(--text-muted)] uppercase tracking-wide">
                Модулі сюжетного курсу, персонажів та виробництва ресурсів
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
                {[
                  {
                    key: 'includeDetailedPsychology' as const,
                    label: '🧠 Розгорнутий психологічний підхід (спіраль, драбина підказок, ролі, підтримка при ступорі)',
                  },
                  {
                    key: 'includeOutputSequenceGuide' as const,
                    label: '🧭 Послідовність видачі результату (крок за кроком для цілої книги)',
                  },
                  {
                    key: 'includeCourseBlueprintSection' as const,
                    label: '🗺️ Біблія курсу, канон і masterKeys (у загальний потік)',
                  },
                  {
                    key: 'includeVisualTaxonomyGuide' as const,
                    label: '📐 Ілюстрації, інтерактивні інлайни (tangle/hotspot) і креслення blueprint',
                  },
                  {
                    key: 'includeFourStageArc' as const,
                    label: '4-крокова подача (компактний варіант без жаргону)',
                  },
                  {
                    key: 'includeAntiSpoilerRule' as const,
                    label: 'Правило «Анти-спойлер» для схем і кроків',
                  },
                  {
                    key: 'includeAnswerFormatRules' as const,
                    label: 'Мультивідповіді, підказки в полі, depthMode',
                  },
                  {
                    key: 'includeCastProfile' as const,
                    label: 'Персонажі (characters[], унікальні ID, тон підтримки)',
                  },
                  {
                    key: 'includeRelicsModule' as const,
                    label: 'Пам’ятки / дощечки й нейтральні штампики',
                  },
                  {
                    key: 'includePlannedWidgetsGuide' as const,
                    label: 'Перспективні легкі діаграми (table_calc, сили...)',
                  },
                  {
                    key: 'includeMinigameBible' as const,
                    label: 'Біблія міні-ігор + masterKeys',
                  },
                  {
                    key: 'includeMinigameIntegrationSpec' as const,
                    label: '🧩 Повний контракт інтеграції міні-ігор (паспорт, ключі, папки)',
                  },
                  {
                    key: 'includeAssetManifest' as const,
                    label: 'Реєстр асетів (2×2 + вільні джерела)',
                  },
                  {
                    key: 'includePipelineGuide' as const,
                    label: 'Пам’ятка послідовності запуску (1 або кілька ШІ)',
                  },
                ].map((mod) => (
                  <label
                    key={mod.key}
                    className="inline-flex items-start gap-1.5 cursor-pointer font-semibold leading-snug"
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 shrink-0"
                      checked={Boolean(options[mod.key])}
                      onChange={(e) =>
                        onUpdateOptions((p) => ({
                          ...p,
                          [mod.key]: e.target.checked,
                        }))
                      }
                    />
                    <span>{mod.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
      </div>

      {/* Format & Mode */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
        <span className="font-bold text-[var(--text-muted)]">Призначення матеріалу:</span>
        {[
          { id: 'none', label: 'Шкільний урок' },
          { id: 'developmental', label: 'Паузи, голос і дикція' },
          { id: 'life_cartridge', label: 'Життєвий практикум' },
          { id: 'external_game', label: 'Стороння гра (HTML5 / порт)' },
        ].map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() =>
              onUpdateOptions((p) => ({
                ...p,
                developmentalMode: mode.id as DevelopmentalPromptMode,
              }))
            }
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
            <span>Формат відповіді ШІ:</span>
            <select
              value={options.outputFormat}
              onChange={(e) =>
                onUpdateOptions((p) => ({
                  ...p,
                  outputFormat: e.target.value as PromptOutputFormat,
                }))
              }
              className="input-field py-0.5 text-[11px] w-auto"
            >
              <option value="json">{IMPORT_PIPELINE_COPY.promptFormatLabels.json}</option>
              <option value="yaml">{IMPORT_PIPELINE_COPY.promptFormatLabels.yaml}</option>
              <option value="shorthand">{IMPORT_PIPELINE_COPY.promptFormatLabels.shorthand}</option>
            </select>
          </label>
        )}

        {options.developmentalMode === 'external_game' && (
          <div className="w-full flex flex-wrap items-center gap-1.5 pt-1.5">
            <span className="font-bold text-[var(--text-muted)]">Масштаб мінігри:</span>
            {[
              { id: 'micro_arcade', label: '⚡ Мікро-гра під слайд (15–28 КБ)' },
              { id: 'featured_boss', label: '🏆 Вітринна / фінальна гра (1–2 на предмет)' },
            ].map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() =>
                  onUpdateOptions((p) => ({
                    ...p,
                    externalGameTier: tier.id as ExternalGameTier,
                  }))
                }
                className={`px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer ${
                  (options.externalGameTier || 'micro_arcade') === tier.id
                    ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Block types combinatorial picker */}
      {options.developmentalMode === 'none' && !isPlanningStage && (
        <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[var(--text-muted)]">
              Які етапи уроку включити (не обрано = усі відповідні класу й предмету):
            </span>
            {selectedBlocks.length > 0 && (
              <button
                type="button"
                onClick={() => onUpdateOptions((p) => ({ ...p, selectedBlockTypes: undefined }))}
                className="text-[11px] font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
              >
                Усі рекомендовані
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {allowedBlocks.map((blk) => {
              const active = selectedBlocks.includes(blk.type);
              return (
                <button
                  key={blk.type}
                  type="button"
                  onClick={() => toggleBlock(blk.type)}
                  className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  {blk.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Inline markup tags [[...]] & Visual/interactive widgets {{...}} with full-base toggle */}
      {options.developmentalMode === 'none' && !isPlanningStage && (
        <PromptInlineAndWidgetPicker
          options={options}
          subjectDomain={subjectDomain}
          onUpdateOptions={onUpdateOptions}
        />
      )}
      {isPlanningStage && (
        <div className="text-[10px] text-[var(--text-muted)] pt-2 border-t border-[var(--border)]">
          У планувальному режимі набір блоків і SVG-схем уроку не додається — цей промт готує JSON-канон/довідку для наступного етапу.
        </div>
      )}
    </div>
  );
};
