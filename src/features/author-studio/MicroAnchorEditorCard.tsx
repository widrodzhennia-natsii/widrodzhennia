import React from 'react';
import { Button } from '../../components/ui/Button';
import {
  MicroAnchorSpec,
  MicroIllustrationId,
} from '../../core/contracts/microFeed.contract';

interface DraftBlockOption {
  id: string;
  label: string;
}

interface MicroAnchorEditorCardProps {
  anchor: MicroAnchorSpec;
  index: number;
  blockOptions: DraftBlockOption[];
  onChange: (patch: Partial<MicroAnchorSpec>) => void;
  onRemove: () => void;
}

export const MicroAnchorEditorCard: React.FC<MicroAnchorEditorCardProps> = ({
  anchor,
  index,
  blockOptions,
  onChange,
  onRemove,
}) => {
  return (
    <div className="surface-subtle rounded-[var(--radius-sm)] p-3 space-y-2 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[var(--accent)]">
          Вузол #{index + 1} · Урок ↔ Стрічка
        </span>
        <Button type="button" variant="outline" size="sm" onClick={onRemove}>
          Видалити
        </Button>
      </div>

      <input
        type="text"
        value={anchor.title}
        onChange={(e) => onChange({ title: e.target.value })}
        placeholder="Назва фрейма / підтеми"
        className="w-full px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm font-bold"
      />

      <textarea
        rows={2}
        value={anchor.associativeHook}
        onChange={(e) => onChange({ associativeHook: e.target.value })}
        placeholder="Асоціативний гачок (в уроці — вхід у підтему; у стрічці — образ повторення)"
        className="w-full px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
      />

      <input
        type="text"
        value={anchor.explanation || ''}
        onChange={(e) => onChange({ explanation: e.target.value })}
        placeholder="Коротке пояснення або теза-розкриття"
        className="w-full px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm"
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          value={anchor.sourceStepId || ''}
          onChange={(e) => onChange({ sourceStepId: e.target.value || undefined })}
          title="Прив'язка до кроку уроку для банера підтеми та стрибка зі стрічки"
          className="w-full px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs min-w-0"
        >
          <option value="">Крок уроку: авто / початок</option>
          {blockOptions.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={anchor.targetConceptId || ''}
          onChange={(e) => onChange({ targetConceptId: e.target.value.trim() || undefined })}
          placeholder="Вузол концепту (напр. math.fraction)"
          title="Ідентифікатор поняття (targetConceptId) для асоціативного дерева та FSRS"
          className="w-full px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs min-w-0"
        />

        <select
          value={anchor.illustrationKind || ''}
          onChange={(e) =>
            onChange({
              illustrationKind: (e.target.value || undefined) as MicroIllustrationId | undefined,
            })
          }
          className="w-full px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs min-w-0"
        >
          <option value="">Ілюстрація: немає</option>
          <option value="bird_cafe">Сизий ПТаХ у КаФе</option>
          <option value="fraction_pie">Кругова діаграма дробу</option>
          <option value="olga_scroll">Історичні блоки (Ольга)</option>
          <option value="leaf_sun">Сонце і листок</option>
          <option value="ski_pressure">Площа і тиск</option>
        </select>
      </div>
    </div>
  );
};
