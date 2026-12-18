import React from 'react';
import type { BlockRoleTag } from '../../../core/contracts/campaign.contract';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import { isBlockOverloadedForAutoMicro } from '../../../core/pedagogy/microFeedExtractor';
import { BLOCK_ROLE_LABELS, resolveBlockRoleTag } from '../../story-player/blocks/blockCapabilities';
import type { FocusRegisterFn } from './InteractiveSandboxEditorForm';
import { RecommendedEnginesBar } from './RecommendedEnginesBar';
import { DiagnosticTrapsEditor } from './DiagnosticTrapsEditor';

interface BlockPedagogySettingsPanelProps {
  block: Record<string, any>;
  draftBlocks: Array<Record<string, any>>;
  gradeNum: number;
  subjectCategory?: string;
  subjectDomain?: EducationDomainId;
  onUpdateBlock: (patch: Record<string, any>) => void;
  registerFocus: FocusRegisterFn;
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

export const BlockPedagogySettingsPanel: React.FC<BlockPedagogySettingsPanelProps> = ({
  block,
  draftBlocks,
  gradeNum,
  subjectCategory,
  subjectDomain,
  onUpdateBlock,
  registerFocus,
  onNotify,
}) => {
  const effectiveRole = resolveBlockRoleTag(block);
  const theoryTargets = draftBlocks.filter(
    (b) =>
      b &&
      b !== block &&
      (b.type === 'block_theory_rule' || b.type === 'block_anchor_fact') &&
      b.id
  );
  const allBlockIds = new Set(draftBlocks.map((b) => b?.id).filter(Boolean));
  const hasBrokenTheoryRef = Boolean(block.theoryRefId && !allBlockIds.has(block.theoryRefId));
  const isSandboxGame =
    effectiveRole === 'sandbox_game' ||
    block.blockRoleTag === 'sandbox_game' ||
    block.engineId === 'sandbox-game-bridge';
  const isOverloaded = isBlockOverloadedForAutoMicro(block);
  const microSummaryLen = String(block.microSummary || '').trim().length;

  const tierLabel =
    block.difficultyTier === 'scaffold'
      ? 'Підтримка (легший)'
      : block.difficultyTier === 'extension'
      ? 'Поглиблений'
      : block.difficultyTier === 'core'
      ? 'Базовий'
      : '';

  return (
    <details className="pt-2 border-t border-[var(--border)]">
      <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
        ⚙️ Методичні та розширені налаштування (для авторів)
        {block.conceptLabel || block.conceptId ? ` · ${block.conceptLabel || block.conceptId}` : ''}
        {tierLabel ? ` · ${tierLabel}` : ''}
      </summary>

      <div className="mt-3 space-y-3">
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5">
          <div className="font-bold text-[var(--primary-dark)]">
            🧠 Тема для статистики успішності та рівень складності
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Зрозуміла назва теми
              </label>
              <input
                type="text"
                value={block.conceptLabel || ''}
                onChange={(e) =>
                  onUpdateBlock({ conceptLabel: e.target.value || undefined })
                }
                placeholder="Напр.: Додавання дробів"
                className="input-field py-1.5 text-xs w-full"
              />
            </div>
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Ключ теми (для карти знань)
              </label>
              <input
                type="text"
                value={block.conceptId || ''}
                onChange={(e) =>
                  onUpdateBlock({ conceptId: e.target.value.trim() || undefined })
                }
                placeholder="math.fractions.add"
                className="input-field py-1.5 text-xs w-full font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Рівень завдання для учня
              </label>
              <select
                value={block.difficultyTier || ''}
                onChange={(e) =>
                  onUpdateBlock({
                    difficultyTier: e.target.value
                      ? (e.target.value as 'scaffold' | 'core' | 'extension')
                      : undefined,
                  })
                }
                className="input-field py-1.5 text-xs w-full"
              >
                <option value="">Стандартний рівень</option>
                <option value="scaffold">З підказкою та опорою (легший)</option>
                <option value="core">Базовий робочий рівень</option>
                <option value="extension">Поглиблений рівень (складніший)</option>
              </select>
            </div>
          </div>

          <DiagnosticTrapsEditor
            traps={block.diagnosticTraps}
            onChange={(next) => onUpdateBlock({ diagnosticTraps: next })}
          />
        </div>

        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5">
          <div className="font-bold text-[var(--primary-dark)]">
            🏷️ Повторення у коротких картках і перехід до правила
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Призначення кроку в уроці
              </label>
              <select
                value={block.blockRoleTag || ''}
                onChange={(e) => {
                  const val = e.target.value as BlockRoleTag | '';
                  onUpdateBlock({ blockRoleTag: val || undefined });
                }}
                className="input-field py-1.5 text-xs w-full"
              >
                <option value="">Визначити автоматично ({BLOCK_ROLE_LABELS[effectiveRole]})</option>
                <option value="theory">Пояснення / правило теорії</option>
                <option value="practice_task">Тренувальна вправа для учня</option>
                <option value="engine_module">Інтерактивний тренажер або лабораторія</option>
                <option value="sandbox_game">Навчальна міні-гра</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Показувати в режимі швидкого повторення
              </label>
              <select
                value={
                  block.microEligible === true
                    ? 'true'
                    : block.microEligible === false
                    ? 'false'
                    : 'auto'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateBlock({
                    microEligible: val === 'true' ? true : val === 'false' ? false : undefined,
                  });
                }}
                className="input-field py-1.5 text-xs w-full"
              >
                <option value="auto">Автоматично (якщо стислий текст)</option>
                <option value="true">Завжди додавати у картки повторення</option>
                <option value="false">Показувати лише в повному уроці</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="font-bold text-[var(--text-muted)]">
                  Коротка теза для картки повторення
                </label>
                <span
                  className={`font-mono text-[10px] ${
                    microSummaryLen > 150 ? 'text-[var(--err-text)] font-bold' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {microSummaryLen}/150 симв.
                </span>
              </div>
              <input
                type="text"
                value={block.microSummary || ''}
                onChange={(e) =>
                  onUpdateBlock({ microSummary: e.target.value || undefined })
                }
                {...registerFocus((v) => onUpdateBlock({ microSummary: v || undefined }))}
                placeholder="1–2 речення головного правила для швидкої картки..."
                className="input-field py-1.5 text-xs w-full"
              />
            </div>

            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Образ або асоціація для пам’яті
              </label>
              <input
                type="text"
                value={block.associativeHook || ''}
                onChange={(e) =>
                  onUpdateBlock({ associativeHook: e.target.value || undefined })
                }
                {...registerFocus((v) => onUpdateBlock({ associativeHook: v || undefined }))}
                placeholder="Наприклад: уяви плитку на підлозі..."
                className="input-field py-1.5 text-xs w-full"
              />
            </div>
          </div>

          {isOverloaded && (
            <div className="status-panel status-panel--warning text-[11px]">
              ⚠️ У цьому блоці забагато тексту для однієї картки повторення. Заповніть стислу тезу (до 150 символів) вище або оберіть «Показувати лише в повному уроці».
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-[var(--text-muted)] mb-1">
                Посилання на правило (для кнопки «📖 Теорія»)
              </label>
              <div className="flex gap-1.5">
                {theoryTargets.length > 0 && (
                  <select
                    value={theoryTargets.some((t) => t.id === block.theoryRefId) ? block.theoryRefId : ''}
                    onChange={(e) =>
                      onUpdateBlock({ theoryRefId: e.target.value || undefined })
                    }
                    className="input-field py-1.5 text-xs flex-1 min-w-0"
                  >
                    <option value="">— Обрати блок із теорією —</option>
                    {theoryTargets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title || t.headline || t.id}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  value={block.theoryRefId || ''}
                  onChange={(e) =>
                    onUpdateBlock({ theoryRefId: e.target.value.trim() || undefined })
                  }
                  placeholder="Код блока правила..."
                  className="input-field py-1.5 text-xs font-mono flex-1 min-w-0"
                />
              </div>
              {hasBrokenTheoryRef && (
                <div className="mt-1 text-[11px] font-bold text-[var(--err-text)]">
                  ✕ Правило «{block.theoryRefId}» не знайдено серед кроків цього уроку.
                </div>
              )}
            </div>

            {isSandboxGame && (
              <div>
                <label className="block font-bold text-[var(--text-muted)] mb-1">
                  Кольорова схема міні-гри
                </label>
                <select
                  value={block.sandboxPalette || 'combine_theme'}
                  onChange={(e) =>
                    onUpdateBlock({
                      sandboxPalette: e.target.value as 'combine_theme' | 'game_native',
                    })
                  }
                  className="input-field py-1.5 text-xs w-full"
                >
                  <option value="combine_theme">Загальна тема застосунку (щадна для очей)</option>
                  <option value="game_native">Власна кольорова палітра гри</option>
                </select>
              </div>
            )}
          </div>

          <RecommendedEnginesBar
            subjectCategory={subjectCategory}
            subjectDomain={subjectDomain}
            gradeNum={gradeNum}
            blockType={block.type}
            currentEngineId={block.engineId}
            onSelectEngineId={(engineId, engineTitle) => {
              onUpdateBlock({ engineId });
              onNotify(`Обрано тренажер «${engineTitle}».`, 'info');
            }}
            onCopyEngineId={(engineId, engineTitle) => {
              navigator.clipboard?.writeText(engineId);
              onNotify(`Код тренажера «${engineTitle}» скопійовано.`, 'info');
            }}
          />
        </div>
      </div>
    </details>
  );
};
