import React from 'react';
import { Button } from '../../components/ui/Button';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { useEconomyAccountsStore } from './useEconomyAccountsStore';
import {
  formatWorkshopCost,
  WORKSHOP_BADGES,
  WORKSHOP_CATALOG,
  WORKSHOP_PBL_TEMPLATES,
  WorkshopCatalogItem,
} from './workshopCatalog';

interface WorkshopUnlockSectionProps {
  onOpenSimulatorLab?: () => void;
  onUsePblTemplate?: (item: WorkshopCatalogItem) => void;
  onOpenPortfolio?: () => void;
}

export const WorkshopUnlockSection: React.FC<WorkshopUnlockSectionProps> = ({
  onOpenSimulatorLab,
  onUsePblTemplate,
  onOpenPortfolio,
}) => {
  const { accounts, practical, unlockedWorkshopIds, unlockWorkshopReward } =
    useEconomyAccountsStore();
  const { notify } = useFeedbackStore();

  const handleUnlock = (item: WorkshopCatalogItem) => {
    const res = unlockWorkshopReward(item.id, item.title, item.cost);
    notify(res.message, res.ok ? 'success' : 'warning');
  };

  const renderCostButton = (item: WorkshopCatalogItem) => {
    const isUnlocked = unlockedWorkshopIds.includes(item.id);
    if (isUnlocked) {
      if (item.category === 'pbl_template' && onUsePblTemplate) {
        return (
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => onUsePblTemplate(item)}
          >
            + Створити проєкт
          </Button>
        );
      }
      if (item.category === 'badge' && onOpenPortfolio) {
        return (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onOpenPortfolio}
          >
            🎓 У портфоліо
          </Button>
        );
      }
      return (
        <span className="text-[11px] font-extrabold text-[var(--ok-text)]">
          ✅ Відкрито
        </span>
      );
    }

    const canAfford =
      accounts.investment >= (item.cost.investment ?? 0) &&
      practical.details >= (item.cost.details ?? 0) &&
      practical.tokens >= (item.cost.tokens ?? 0);

    return (
      <Button
        type="button"
        size="sm"
        variant={canAfford ? 'accent' : 'outline'}
        onClick={() => handleUnlock(item)}
      >
        🔓 Відкрити ({formatWorkshopCost(item.cost)})
      </Button>
    );
  };

  const unlockedCount = WORKSHOP_CATALOG.filter((i) => unlockedWorkshopIds.includes(i.id)).length;

  return (
    <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-extrabold text-[var(--primary-dark)]">
            🧰 Майстерня «Інвестиції дослідника» ({unlockedCount}/{WORKSHOP_CATALOG.length})
          </h4>
          <p className="text-[11px] text-[var(--text-muted)]">
            Нетоксичні бонуси: відзнаки портфоліо та розширені інженерні шаблони (основна програма завжди 100% безкоштовна).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-bold tabular-nums">
          <span className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--surface)]">
            🔩 {practical.details} дет.
          </span>
          <span className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--surface)]">
            🪙 {practical.tokens} ж.
          </span>
          <span className="px-2 py-1 rounded border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)]">
            📈 {accounts.investment} інвест.
          </span>
        </div>
      </div>

      {/* Portfolio Badges */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
          🏅 Колекційні відзнаки для сертифіката-портфоліо:
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {WORKSHOP_BADGES.map((item) => {
            const unlocked = unlockedWorkshopIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`p-2.5 rounded-[var(--radius-sm)] border flex flex-col justify-between gap-2 ${
                  unlocked
                    ? 'bg-[var(--ok-bg)] border-[var(--ok-border)]'
                    : 'bg-[var(--surface)] border-[var(--border)]'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-extrabold text-[var(--primary-dark)]">
                    {item.icon} {item.title}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                    {item.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {renderCostButton(item)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Engineering PBL Templates */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
          🛠️ Інженерні шаблони проєктів (PBL):
        </div>
        <div className="space-y-2">
          {WORKSHOP_PBL_TEMPLATES.map((item) => {
            const unlocked = unlockedWorkshopIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`p-2.5 rounded-[var(--radius-sm)] border flex flex-wrap items-center justify-between gap-2 ${
                  unlocked
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)]'
                    : 'bg-[var(--surface)] border-[var(--border)]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-extrabold text-[var(--primary-dark)]">
                    {item.icon} {item.title}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                    {item.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">{renderCostButton(item)}</div>
              </div>
            );
          })}
        </div>
      </div>

      {onOpenSimulatorLab && (
        <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--text-muted)]">
            Також інвестиційний капітал відкриває дослідницькі рівні у 38 інтерактивних моделях:
          </span>
          <Button type="button" size="sm" variant="outline" onClick={onOpenSimulatorLab}>
            🧪 Перейти до Лабораторії симуляторів
          </Button>
        </div>
      )}
    </div>
  );
};
