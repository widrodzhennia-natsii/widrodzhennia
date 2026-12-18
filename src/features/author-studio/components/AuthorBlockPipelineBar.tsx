import React from 'react';
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { Button } from '../../../components/ui/Button';
import { BLOCK_TYPE_TEMPLATES } from '../presets/blockTemplates';
import { SortableBlockChip } from './SortableBlockChip';

export function getHumanBlockLabel(blk: Record<string, any>): string {
  const tpl = BLOCK_TYPE_TEMPLATES.find((t) => t.type === blk?.type);
  const baseLabel = tpl ? tpl.label : String(blk?.type || 'крок').replace('block_', '');
  const parts = baseLabel.split(' ');
  const icon = parts.length > 1 ? parts[0] : '🧩';
  const shortKind = parts.length > 1 ? parts[1] : baseLabel;
  const titleHint = String(
    blk?.title || blk?.headline || blk?.question || blk?.speaker || ''
  ).trim();
  if (!titleHint) return baseLabel;
  const clipped = titleHint.length > 18 ? `${titleHint.slice(0, 18)}…` : titleHint;
  return `${icon} ${shortKind}: ${clipped}`;
}

interface AuthorBlockPipelineBarProps {
  draftBlocks: any[];
  blockSortIds: string[];
  selectedBlockIdx: number;
  onSelectBlock: (idx: number) => void;
  onAppendBlock: (blockType: string) => void;
  onInsertBlockAfter: (idx: number, blockType: string) => void;
  onDuplicateBlock: (idx: number) => void;
  onDragEndBlocks: (event: DragEndEvent) => void;
}

export const AuthorBlockPipelineBar: React.FC<AuthorBlockPipelineBarProps> = ({
  draftBlocks,
  blockSortIds,
  selectedBlockIdx,
  onSelectBlock,
  onAppendBlock,
  onInsertBlockAfter,
  onDuplicateBlock,
  onDragEndBlocks,
}) => {
  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-extrabold text-[var(--primary-dark)]">
          Кроки уроку ({draftBlocks.length}) · перетягніть для зміни порядку:
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value=""
            aria-label="Вставити новий крок після обраного"
            onChange={(e) => {
              if (!e.target.value) return;
              onInsertBlockAfter(selectedBlockIdx, e.target.value);
            }}
            className="input-field py-1 text-xs font-bold"
          >
            <option value="">+ Вставити поруч...</option>
            {BLOCK_TYPE_TEMPLATES.map((t) => (
              <option key={t.type} value={t.type}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            value=""
            aria-label="Додати новий крок у кінець уроку"
            onChange={(e) => {
              if (!e.target.value) return;
              onAppendBlock(e.target.value);
            }}
            className="input-field py-1 text-xs font-bold"
          >
            <option value="">+ У кінець...</option>
            {BLOCK_TYPE_TEMPLATES.map((t) => (
              <option key={t.type} value={t.type}>
                {t.label}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={draftBlocks.length === 0}
            onClick={() => onDuplicateBlock(selectedBlockIdx)}
            title="Створити копію поточного кроку одразу після нього"
          >
            📄 Дублювати крок
          </Button>
        </div>
      </div>

      <DndContext
        sensors={dndSensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEndBlocks}
      >
        <SortableContext items={blockSortIds} strategy={rectSortingStrategy}>
          <div className="flex flex-wrap gap-1.5">
            {draftBlocks.map((blk, idx) => (
              <SortableBlockChip
                key={blockSortIds[idx]}
                sortId={blockSortIds[idx]}
                index={idx}
                label={getHumanBlockLabel(blk)}
                isSelected={selectedBlockIdx === idx}
                onSelect={() => onSelectBlock(idx)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
};
