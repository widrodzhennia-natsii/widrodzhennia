import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button } from '../../../components/ui/Button';

interface SortableBlockChipProps {
  sortId: string;
  index: number;
  label: string;
  isSelected: boolean;
  onSelect: () => void;
}

export const SortableBlockChip: React.FC<SortableBlockChipProps> = ({
  sortId,
  index,
  label,
  isSelected,
  onSelect,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sortId,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    cursor: isDragging ? 'grabbing' : 'grab',
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="inline-flex">
      <Button
        type="button"
        variant={isSelected ? 'primary' : 'outline'}
        size="sm"
        onClick={onSelect}
        title="Натисніть для редагування або перетягніть для зміни порядку"
      >
        ⋮⋮ {index + 1}. {label}
      </Button>
    </div>
  );
};
