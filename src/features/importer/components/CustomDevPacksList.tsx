import React from 'react';
import { Button } from '../../../components/ui/Button';
import type { StoredDevelopmentalPack } from '../../../services/developmentalContentService';

export type DevelopmentalPackSummary = Pick<
  StoredDevelopmentalPack,
  'packId' | 'packTitle' | 'packType' | 'importedAt'
>;

interface CustomDevPacksListProps {
  packs: DevelopmentalPackSummary[];
  onRemovePack: (pack: DevelopmentalPackSummary) => void;
}

export const CustomDevPacksList: React.FC<CustomDevPacksListProps> = ({ packs, onRemovePack }) => {
  if (packs.length === 0) return null;

  return (
    <div className="p-3 bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2">
      <div className="font-extrabold text-[var(--primary-dark)] text-xs">
        🌿 Імпортовані розвивальні пакети (поза шкільними предметами):
      </div>
      <div className="space-y-1.5">
        {packs.map((pack) => (
          <div
            key={pack.packId}
            className="flex items-center justify-between gap-2 p-2 rounded bg-[var(--surface)] border border-[var(--border)]"
          >
            <div className="min-w-0">
              <span className="font-bold text-[var(--text)] block truncate">
                {pack.packTitle}
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">
                {pack.packType === 'life_cartridge' ? 'Життєвий картридж' : 'Розвивальний набір'}
              </span>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => onRemovePack(pack)}>
              Вилучити
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
};
