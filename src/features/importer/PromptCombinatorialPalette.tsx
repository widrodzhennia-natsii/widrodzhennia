import React from 'react';
import { AMBIENT_PRESETS } from '../../core/audio/bufferedAmbientEngine';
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
  WellbeingPromptMode,
} from '../author-studio/presets/promptSpecComposer';
import { IMPORT_PIPELINE_COPY } from './importPipelineCopy';
import {
  PromptInlineTagPicker,
  PromptWidgetTagPicker,
} from './PromptInlineAndWidgetPicker';

interface PromptCombinatorialPaletteProps {
  options: PromptComposeOptions;
  subjectDomain?: EducationDomainId;
  engineSectionSlot?: React.ReactNode;
  onUpdateOptions: (updater: (prev: PromptComposeOptions) => PromptComposeOptions) => void;
}

const WELLBEING_MODES: Array<{
  id: WellbeingPromptMode;
  label: string;
  hint: string;
}> = [
  {
    id: 'in_scenario',
    label: 'У самому сценарії',
    hint: 'Повноцінні блоки пауз голосу, дикції, дихання чи руху прямо в уроці.',
  },
  {
    id: 'tagged_companion',
    label: 'Лише тегові помітки',
    hint: 'У сценарії — легкі теги; детальний матеріал іде окремим пакетом поряд із предметом.',
  },
  {
    id: 'system_auto',
    label: 'Не включати (авто)',
    hint: 'Паузи не додаються в промт — застосунок системно підтягує вбудовані вправи та розминки.',
  },
];

export const PromptCombinatorialPalette: React.FC<PromptCombinatorialPaletteProps> = ({
  options,
  subjectDomain,
  engineSectionSlot,
  onUpdateOptions,
}) => {
  const allowedBlocks = getAllowedBlocksForContext(
    options.gradeBand as GradeBandId,
    options.subject as PromptSubjectId,
    subjectDomain
  ).filter((b) => b.type !== 'block_interactive_sandbox');

  const selectedBlocks = options.selectedBlockTypes || [];
  const selectedAmbients = options.preferredAmbientPresetIds || [];
  const isBookScope = options.promptScope === 'book';
  const wellbeingMode: WellbeingPromptMode = options.wellbeingMode || 'in_scenario';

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

  const toggleAmbient = (ambientId: string) => {
    onUpdateOptions((prev) => {
      const current = prev.preferredAmbientPresetIds || [];
      const next = current.includes(ambientId)
        ? current.filter((id) => id !== ambientId)
        : [...current, ambientId];
      return {
        ...prev,
        preferredAmbientPresetIds: next.length > 0 ? next : undefined,
      };
    });
  };

  const isPlanningStage =
    options.developmentalMode === 'none' &&
    (options.outputPipelineStage === 'course_blueprint' ||
      options.outputPipelineStage === 'cast_pack');

  const isStandardCurriculum =
    options.developmentalMode !== 'developmental' &&
    options.developmentalMode !== 'life_cartridge';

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

  const renderModCheckbox = (
    key: keyof PromptComposeOptions,
    label: string,
    badge?: 'усталено' | 'опційно',
    hint?: string
  ) => (
    <label
      key={String(key)}
      title={hint}
      className="inline-flex items-start gap-1.5 cursor-pointer font-semibold leading-snug"
    >
      <input
        type="checkbox"
        className="mt-0.5 shrink-0"
        checked={Boolean(options[key])}
        onChange={(e) =>
          onUpdateOptions((p) => ({
            ...p,
            [key]: e.target.checked,
          }))
        }
      />
      <span>
        {label}
        {badge && (
          <span className="ml-1 text-[9px] font-bold uppercase text-[var(--text-muted)]">
            ({badge})
          </span>
        )}
        {hint && (
          <span className="block text-[10px] font-normal text-[var(--text-muted)] leading-snug">
            {hint}
          </span>
        )}
      </span>
    </label>
  );

  return (
    <div className="space-y-2.5">
      {/* Top contour bar: school material vs separate special contour */}
      <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] flex flex-wrap items-center gap-2 min-w-0 max-w-full">
        <span className="font-bold text-[10px] text-[var(--text-muted)] uppercase tracking-wide">
          Тип виходу:
        </span>
        {[
          { id: 'none', label: 'Шкільний урок / книга' },
          { id: 'developmental', label: 'Окремий пакет пауз і дикції' },
          { id: 'life_cartridge', label: 'Окремий життєвий практикум' },
          { id: 'external_game', label: 'Стороння гра (HTML5 / порт)' },
        ].map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() =>
              onUpdateOptions((p) => ({
                ...p,
                developmentalMode: mode.id as DevelopmentalPromptMode,
                ...(mode.id === 'none' ? { outputPipelineStage: 'standard' } : {}),
              }))
            }
            className={`px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer ${
              options.developmentalMode === mode.id
                ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
            }`}
          >
            {mode.label}
          </button>
        ))}

        {options.developmentalMode === 'external_game' && (
          <div className="w-full flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[var(--border)] min-w-0 max-w-full">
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
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 1: Philosophy, concept, psychology, story & cast */}
      <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-1 border-b border-[var(--border)] pb-1">
          <span className="font-extrabold text-[11px] text-[var(--text)]">
            1. Філософія, концепція і психологія
          </span>
          <span className="text-[10px] text-[var(--text-muted)]">
            Художній намір, технічний каркас, психологія подачі, сюжет і персонажі
          </span>
        </div>

        {isStandardCurriculum && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2">
            {renderModCheckbox(
              'includePlatformConceptIntro',
              '🏛️ Філософія та концепція комбайну (художня й технічна)',
              isBookScope ? 'усталено' : 'опційно',
              'Намір навчального середовища, наскрізна структура й точні технічні правила.'
            )}
            {renderModCheckbox(
              'includeDetailedPsychology',
              '🧠 Розгорнутий психологічний підхід',
              isBookScope ? 'усталено' : 'опційно',
              'Спіраль засвоєння, 4-крокова драбина підказок, м’яка підтримка при ступорі.'
            )}
            {renderModCheckbox(
              'includeFourStageArc',
              options.includeDetailedPsychology
                ? '4-крокова подача (перекривається розгорнутою психологією)'
                : '4-крокова подача уроку (компактний варіант)',
              'опційно'
            )}
            {renderModCheckbox(
              'includeOutputSequenceGuide',
              '🧭 Послідовність видачі результату для книги',
              isBookScope ? 'усталено' : 'опційно'
            )}
            {renderModCheckbox(
              'includePipelineGuide',
              'Пам’ятка запуску (1 або кілька послідовних запитів до ШІ)',
              'опційно'
            )}
            {renderModCheckbox(
              'includePedagogicalBridge',
              '🌉 Місток для класу та родини',
              'усталено'
            )}
          </div>
        )}

        {/* Story, Dialogues, Course Canon & Standalone Cast */}
        <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
          <div className="font-bold text-[10px] text-[var(--text-muted)] uppercase tracking-wide">
            🎭 Сюжетний задум і персонажі (комбінуються окремо)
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
              <span>
                Канон курсу (світ, межі чисел, наскрізна арка)
                {isBookScope && (
                  <span className="ml-1 text-[9px] font-bold uppercase text-[var(--primary-dark)]">
                    (усталено)
                  </span>
                )}
              </span>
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
            {isStandardCurriculum &&
              renderModCheckbox(
                'includeCastProfile',
                '👤 Персонажі (characters[], унікальні ID, тон підтримки)',
                isBookScope ? 'усталено' : 'опційно',
                'Окремо від пам’яток і сітки 2×2 — можна додати до будь-якого контуру.'
              )}
          </div>
        </div>

        {/* Wellbeing / voice pauses / diction / psych exercises */}
        {options.developmentalMode === 'none' && !isPlanningStage && (
          <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
            <div className="font-bold text-[10px] text-[var(--text-muted)] uppercase tracking-wide">
              🌿 Паузи голосу, дикції, руху та психологічні вправи
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
              {WELLBEING_MODES.map((m) => {
                const active = wellbeingMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      onUpdateOptions((p) => ({
                        ...p,
                        wellbeingMode: m.id,
                        ...(m.id !== 'tagged_companion' ? { emitCompanionDevPack: false } : {}),
                      }))
                    }
                    className={`text-left p-2 rounded-[var(--radius-sm)] border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--hl-bg)] border-[var(--primary)] text-[var(--hl-text)]'
                        : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
                    }`}
                  >
                    <div className="font-bold text-[11px]">
                      {active ? '● ' : '○ '}
                      {m.label}
                    </div>
                    <div className="text-[10px] font-normal text-[var(--text-muted)] leading-snug mt-0.5">
                      {m.hint}
                    </div>
                  </button>
                );
              })}
            </div>
            {wellbeingMode === 'tagged_companion' && (
              <label className="inline-flex items-start gap-1.5 cursor-pointer font-semibold pt-1">
                <input
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  checked={Boolean(options.emitCompanionDevPack)}
                  onChange={(e) =>
                    onUpdateOptions((p) => ({ ...p, emitCompanionDevPack: e.target.checked }))
                  }
                />
                <span>
                  Також згенерувати окремий JSON-пакет вправ (для підключення поряд із предметом)
                </span>
              </label>
            )}
          </div>
        )}
      </div>

      {/* SECTION 2: Formatting, scenario wrapping & inline markup for player */}
      <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-1 border-b border-[var(--border)] pb-1">
          <span className="font-extrabold text-[11px] text-[var(--text)]">
            2. Форматування, сценарій і обгортання (для плеєра)
          </span>
          <span className="text-[10px] text-[var(--text-muted)]">
            Формат, етапи уроку, текстові теги [[...]], перевірка відповідей
          </span>
        </div>

        {options.developmentalMode === 'none' && (
          <label className="inline-flex flex-wrap items-center gap-1.5 font-bold">
            <span className="text-[11px] text-[var(--text-muted)]">Формат відповіді ШІ:</span>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
          {renderModCheckbox(
            'includeAllInlinesWithHints',
            '📋 Усі інлайни й схеми списком із поясненнями',
            'усталено'
          )}
          {isStandardCurriculum &&
            renderModCheckbox(
              'includeAnswerFormatRules',
              'Мультивідповіді, підказки в полі, depthMode',
              isBookScope ? 'усталено' : 'опційно'
            )}
          {renderModCheckbox('includeAntiGuessing', '🛟 Підказки при типових помилках учня', 'опційно')}
          {isStandardCurriculum &&
            renderModCheckbox(
              'includeAntiSpoilerRule',
              'Правило «Анти-спойлер» для схем і кроків',
              'опційно'
            )}
          {renderModCheckbox('includeVarsAndProfiles', '🎲 Автопідбір свіжих чисел у задачах', 'опційно')}
          {renderModCheckbox(
            'includeComplexityVariation',
            '🎚️ Складність, рівні й варіації завдань',
            'опційно'
          )}
          {renderModCheckbox('includeMicroAnchors', '⚡ Картки швидкого повторення', 'опційно')}
          {renderModCheckbox('includeFewShot', '📘 Еталонний зразок уроку', 'опційно')}
        </div>

        {options.developmentalMode === 'none' && !isPlanningStage && (
          <>
            <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[10px] text-[var(--text-muted)] uppercase tracking-wide">
                  🧱 Етапи уроку (не обрано = усі рекомендовані для класу й предмета)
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
              <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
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
                          : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
                      }`}
                    >
                      {active ? '✓ ' : ''}
                      {blk.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <PromptInlineTagPicker
              options={options}
              subjectDomain={subjectDomain}
              onUpdateOptions={onUpdateOptions}
            />
          </>
        )}
      </div>

      {/* SECTION 3: Engines, simulators & interactive explanatory schemes */}
      {options.developmentalMode === 'none' && !isPlanningStage && (
        <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-1 border-b border-[var(--border)] pb-1">
            <span className="font-extrabold text-[11px] text-[var(--text)]">
              3. Рушії, симулятори та інтерактивні схеми
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              Наукові й пояснювальні інструменти (можна підмішати з інших предметів/класів)
            </span>
          </div>

          <p className="text-[10px] text-[var(--text-muted)] leading-snug">
            Внутрішні рушії та інтерактивні схеми <code className="code-inline">{'{{...}}'}</code>{' '}
            слугують для наочного пояснення понять і розв’язання задач під рукою. Окремі ігрові
            мініігри налаштовуються нижче у розділі 5.
          </p>

          {engineSectionSlot}

          <PromptWidgetTagPicker
            options={options}
            subjectDomain={subjectDomain}
            onUpdateOptions={onUpdateOptions}
          />

          {isStandardCurriculum && (
            <div className="pt-1.5 border-t border-[var(--border)]">
              {renderModCheckbox(
                'includePlannedWidgetsGuide',
                'Перспективні легкі діаграми (table_calc, сили, експерименти...)',
                'опційно'
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: Illustrations & visual assets */}
      {isStandardCurriculum && (
        <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-1 border-b border-[var(--border)] pb-1">
            <span className="font-extrabold text-[11px] text-[var(--text)]">
              4. Ілюстративність і візуальні асети
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              Стиль ілюстрацій, креслення blueprint і сітка генерації 2×2
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
            {renderModCheckbox(
              'includeVisualTaxonomyGuide',
              '📐 Ілюстрації, інтерактивні інлайни й креслення blueprint',
              'опційно'
            )}
            {renderModCheckbox(
              'includeAssetManifest',
              '🖼️ Реєстр асетів і сітка генерації 2×2 (+ вільні джерела)',
              isBookScope ? 'усталено' : 'опційно',
              'Портрети персонажів (п. 1) та іконки пам’яток (п. 6) включаються за власними галочками.'
            )}
          </div>
        </div>
      )}

      {/* SECTION 5: Minigame keys & integration */}
      {isStandardCurriculum && (
        <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-1 border-b border-[var(--border)] pb-1">
            <span className="font-extrabold text-[11px] text-[var(--text)]">
              5. Ключі й інтеграція мініігор
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              Ігровий процес із темою уроку (окремо від наукових тренажерів п. 3)
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
            {renderModCheckbox(
              'includeCourseBlueprintSection',
              '🗺️ Біблія курсу, канон і masterKeys',
              isBookScope ? 'усталено' : 'опційно'
            )}
            {renderModCheckbox(
              'includeMinigameBible',
              '🎲 Біблія міні-ігор + masterKeys',
              isBookScope ? 'усталено' : 'опційно'
            )}
            {renderModCheckbox(
              'includeMinigameIntegrationSpec',
              '🧩 Повний контракт інтеграції міні-ігор (game-passport, postMessage)',
              'опційно'
            )}
          </div>
        </div>
      )}

      {/* SECTION 6: Extras, keepsakes & subject ambient soundscapes */}
      <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-1 border-b border-[var(--border)] pb-1">
          <span className="font-extrabold text-[11px] text-[var(--text)]">
            6. Додаткові опції, пам’ятки та звукові ембієнти предмета
          </span>
          <span className="text-[10px] text-[var(--text-muted)]">
            Нагороди/пам’ятки окремо від персонажів і рекомендований звуковий фон
          </span>
        </div>

        {isStandardCurriculum && (
          <div>
            {renderModCheckbox(
              'includeRelicsModule',
              '🏅 Пам’ятки / дощечки й нейтральні штампики',
              isBookScope ? 'усталено' : 'опційно',
              'Окремо від персонажів (п. 1) та сітки асетів 2×2 (п. 4).'
            )}
          </div>
        )}

        <div className="space-y-1.5 pt-1.5 border-t border-[var(--border)]">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-bold text-[10px] text-[var(--text-muted)] uppercase tracking-wide">
              🎧 Спільні звукові ембієнти предмета (зберігаються в чернетці)
            </span>
            {selectedAmbients.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onUpdateOptions((p) => ({ ...p, preferredAmbientPresetIds: undefined }))
                }
                className="text-[10px] font-bold text-[var(--primary-dark)] hover:underline cursor-pointer"
              >
                Очистити ({selectedAmbients.length})
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {AMBIENT_PRESETS.map((amb) => {
              const checked = selectedAmbients.includes(amb.id);
              return (
                <label
                  key={amb.id}
                  className={`flex items-start gap-1.5 p-1.5 rounded-[var(--radius-sm)] border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[var(--hl-bg)] border-[var(--primary)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 shrink-0"
                    checked={checked}
                    onChange={() => toggleAmbient(amb.id)}
                  />
                  <span className="min-w-0 leading-snug">
                    <span className="font-bold text-[11px] block">{amb.label}</span>
                    <span className="text-[10px] font-normal text-[var(--text-muted)]">
                      {amb.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className="text-[10px] text-[var(--text-muted)]">
            Добірка ембієнтів фіксується в чернетці промтера як орієнтир для аудіосупроводу предмета (текст самого промту зараз не змінюється).
          </p>
        </div>
      </div>

      {isPlanningStage && (
        <div className="text-[10px] text-[var(--text-muted)] pt-1">
          У планувальному режимі набір блоків і SVG-схем уроку не додається — цей промт готує JSON-канон/довідку для наступного етапу.
        </div>
      )}
    </div>
  );
};
